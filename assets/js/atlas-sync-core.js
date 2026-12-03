/**
 * ATLAS 2.0 Cross-Platform Synchronization Core (Web Client)
 * Implements incremental sync, version tracking, idempotent operation queue,
 * exponential-backoff retry, deletion tombstones, explicit 4-entity conflict
 * detection & resolution, auth renewal, and honest offline AI/Agent boundaries.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.AtlasSyncCore = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  'use strict';

  const CONFLICT_POLICIES = Object.freeze({
    task: 'field_merge_or_prompt',
    project: 'preserve_and_prompt_rename',
    memory: 'preserve_both_or_prompt',
    preferences: 'per_field_merge_and_prompt',
    habit: 'field_merge_or_prompt',
    focus_session: 'field_merge_or_prompt',
    document: 'preserve_both_or_prompt',
    trip: 'field_merge_or_prompt',
    thread: 'field_merge_or_prompt'
  });

  const TRACKED_FIELDS = Object.freeze({
    task: [
      'title', 'notes', 'status', 'priority', 'due_date', 'project', 'project_id', 'archived_at',
      'subtasks', 'recurrence_rule', 'blocked_by_task_ids',
      'scheduled_start_at', 'scheduled_duration_minutes', 'calendar_event_id', 'reminder_id'
    ],
    project: ['name', 'description', 'color_hex', 'status'],
    memory: [
      'category', 'title', 'content', 'tags', 'confidence',
      'related_task_ids', 'related_memory_ids', 'related_document_ids', 'related_thread_ids'
    ],
    preferences: [
      'theme_mode',
      'language',
      'accent_color',
      'layout_density',
      'ai_reasoning_depth',
      'execution_policy',
      'overview_widgets'
    ],
    habit: ['title', 'icon', 'target_days_per_week', 'completed_day_keys', 'archived_at'],
    focus_session: ['task_id', 'task_title', 'project_name', 'duration_minutes', 'ambient_sound', 'started_at', 'completed_at'],
    document: ['title', 'category', 'content_markdown', 'extracted_text', 'source_kind', 'is_starred', 'related_task_ids', 'related_memory_ids'],
    trip: ['destination', 'date_range', 'purpose', 'transport_hint', 'is_upcoming', 'calendar_event_id'],
    thread: ['title', 'mode', 'reasoning_depth', 'persona', 'archived_at']
  });

  const OFFLINE_CAPABILITIES = Object.freeze({
    tasks: { offlineSupported: true, label: '缓存读取 + 离线排队新增/编辑/删除' },
    projects: { offlineSupported: true, label: '缓存读取 + 离线排队创建/重命名/归档' },
    memories: { offlineSupported: true, label: '缓存读取 + 离线排队编辑（冲突保留双份）' },
    preferences: { offlineSupported: true, label: '本机生效 + 离线排队（同键冲突提示确认）' },
    ai_chat: { offlineSupported: false, label: '云端 AI 对话需联网连接模型服务，不支持离线完整执行' },
    agent_execution: { offlineSupported: false, label: '智能体派发与服务端审批执行需联网鉴权，离线时不可执行' }
  });

  function makeId(prefix) {
    const raw =
      typeof globalThis.crypto?.randomUUID === 'function'
        ? globalThis.crypto.randomUUID().replaceAll('-', '').slice(0, 12)
        : Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    return `${prefix}-${raw}`;
  }

  function makeIdempotencyKey(deviceId = 'web') {
    const cleanDevice = String(deviceId || 'web').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 20) || 'web';
    const rand =
      typeof globalThis.crypto?.randomUUID === 'function'
        ? globalThis.crypto.randomUUID().replaceAll('-', '')
        : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
    return `idem-${cleanDevice}-${rand}`.slice(0, 96);
  }

  function valuesEqual(a, b) {
    if (a === b) return true;
    if ((a == null) !== (b == null)) return false;
    if (a == null && b == null) return true;
    if (typeof a !== typeof b) return false;
    if (typeof a !== 'object') return a === b;
    if (Array.isArray(a) !== Array.isArray(b)) return false;
    if (Array.isArray(a)) {
      if (a.length !== b.length) return false;
      return a.every((item, idx) => valuesEqual(item, b[idx]));
    }
    const keysA = Object.keys(a).filter((k) => a[k] !== undefined);
    const keysB = Object.keys(b).filter((k) => b[k] !== undefined);
    if (keysA.length !== keysB.length) return false;
    return keysA.every((k) => Object.hasOwn(b, k) && valuesEqual(a[k], b[k]));
  }

  function computeRetryDelayMs(retryCount, jitterMs = 0) {
    const count = Math.max(1, Number(retryCount) || 1);
    const base = Math.min(60_000, 2000 * Math.pow(2, count - 1));
    return base + Math.max(0, Math.min(1000, Number(jitterMs) || 0));
  }

  function isTransientError(error) {
    if (!error) return false;
    const status = Number(error.status || 0);
    if (status === 408 || status === 429 || status >= 500) return true;
    if (status >= 400 && status < 500) return false;
    const msg = String(error.message || '').toLowerCase();
    return (
      msg.includes('network') ||
      msg.includes('fetch') ||
      msg.includes('timeout') ||
      msg.includes('offline') ||
      msg.includes('unavailable') ||
      status === 0
    );
  }

  function snapshotForEntity(entityType, record) {
    if (!record || typeof record !== 'object') return null;
    const fields = TRACKED_FIELDS[entityType];
    if (!fields) return structuredClone(record);
    const snap = {};
    for (const f of fields) {
      if (Object.hasOwn(record, f)) snap[f] = structuredClone(record[f]);
    }
    return snap;
  }

  function enqueueOperation(queue, incoming, deviceId = 'web') {
    const nextQueue = Array.isArray(queue) ? queue.map((item) => ({ ...item })) : [];
    const nowIso = new Date().toISOString();
    const op = {
      id: incoming.id || makeId('op'),
      idempotency_key: incoming.idempotency_key || makeIdempotencyKey(deviceId),
      entity_type: incoming.entity_type,
      entity_id: incoming.entity_id,
      operation: incoming.operation,
      base_version: incoming.base_version ?? null,
      base_snapshot: incoming.base_snapshot ?? null,
      payload: { ...(incoming.payload || {}) },
      device_id: incoming.device_id || deviceId,
      status: 'queued',
      retry_count: 0,
      next_retry_at: null,
      last_error: null,
      created_at: incoming.created_at || nowIso,
      updated_at: nowIso
    };

    // Coalesce ONLY with queued/retry_scheduled operations (never mutate an in_flight op!)
    const existingIdx = nextQueue.findIndex(
      (item) =>
        item.entity_type === op.entity_type &&
        item.entity_id === op.entity_id &&
        (item.status === 'queued' || item.status === 'retry_scheduled')
    );

    if (existingIdx === -1) {
      nextQueue.push(op);
      return nextQueue;
    }

    const existing = nextQueue[existingIdx];
    // create + update -> keep create with merged payload and original stable id + idempotency_key
    if (existing.operation === 'create' && (op.operation === 'update' || op.operation === 'rename')) {
      nextQueue[existingIdx] = {
        ...existing,
        payload: { ...existing.payload, ...op.payload },
        status: 'queued',
        next_retry_at: null,
        updated_at: nowIso
      };
      return nextQueue;
    }
    // create + delete (never reached server yet) -> remove pending create completely
    if (existing.operation === 'create' && op.operation === 'delete') {
      nextQueue.splice(existingIdx, 1);
      return nextQueue;
    }
    // update + update -> merge payload while preserving earliest base_version & base_snapshot
    if (
      (existing.operation === 'update' || existing.operation === 'rename') &&
      (op.operation === 'update' || op.operation === 'rename')
    ) {
      nextQueue[existingIdx] = {
        ...existing,
        operation: op.operation === 'rename' ? 'rename' : existing.operation,
        payload: { ...existing.payload, ...op.payload },
        idempotency_key: makeIdempotencyKey(deviceId),
        status: 'queued',
        retry_count: 0,
        next_retry_at: null,
        last_error: null,
        updated_at: nowIso
      };
      return nextQueue;
    }
    // update + delete -> convert to delete keeping earliest base_version & base_snapshot
    if ((existing.operation === 'update' || existing.operation === 'rename') && op.operation === 'delete') {
      nextQueue[existingIdx] = {
        ...existing,
        operation: 'delete',
        payload: {},
        idempotency_key: makeIdempotencyKey(deviceId),
        status: 'queued',
        retry_count: 0,
        next_retry_at: null,
        last_error: null,
        updated_at: nowIso
      };
      return nextQueue;
    }

    nextQueue.push(op);
    return nextQueue;
  }

  function detectLocalVsRemoteConflict({
    entityType,
    entityId,
    localRecord,
    remoteRecord,
    pendingOp,
    lastSyncedSnapshot
  }) {
    const policy = CONFLICT_POLICIES[entityType] || 'field_merge_or_prompt';
    const fields = TRACKED_FIELDS[entityType] || [];
    const baseSnapshot = pendingOp?.base_snapshot || lastSyncedSnapshot || null;
    const baseVersion = pendingOp?.base_version ?? localRecord?.version ?? 0;

    if (remoteRecord.deleted_at != null) {
      if (pendingOp?.operation === 'delete') {
        return { kind: 'converged_delete' };
      }
      return {
        kind: 'conflict',
        conflict: {
          id: makeId('conf'),
          entity_type: entityType,
          entity_id: entityId,
          policy,
          reason: 'edit_vs_delete',
          base_version: baseVersion,
          server_version: remoteRecord.version,
          conflicting_fields: ['deleted_at', ...fields.filter((f) => pendingOp?.payload && Object.hasOwn(pendingOp.payload, f))],
          server_record: remoteRecord,
          local_payload: pendingOp?.payload || snapshotForEntity(entityType, localRecord),
          base_snapshot: baseSnapshot,
          detected_at: new Date().toISOString(),
          status: 'unresolved'
        }
      };
    }

    if (pendingOp?.operation === 'delete') {
      if (Number(remoteRecord.version) > Number(baseVersion)) {
        return {
          kind: 'conflict',
          conflict: {
            id: makeId('conf'),
            entity_type: entityType,
            entity_id: entityId,
            policy,
            reason: 'delete_vs_edit',
            base_version: baseVersion,
            server_version: remoteRecord.version,
            conflicting_fields: ['deleted_at'],
            server_record: remoteRecord,
            local_payload: { deleted: true, ...(baseSnapshot || {}) },
            base_snapshot: baseSnapshot,
            detected_at: new Date().toISOString(),
            status: 'unresolved'
          }
        };
      }
      return { kind: 'keep_local_pending' };
    }

    const localEditedPayload = pendingOp?.payload || snapshotForEntity(entityType, localRecord) || {};
    const changedByLocal = baseSnapshot
      ? fields.filter((f) => Object.hasOwn(localEditedPayload, f) && !valuesEqual(localEditedPayload[f], baseSnapshot[f]))
      : fields.filter((f) => Object.hasOwn(localEditedPayload, f));

    const differsFromRemote = changedByLocal.filter((f) => !valuesEqual(localEditedPayload[f], remoteRecord[f]));
    if (!differsFromRemote.length) {
      return { kind: 'converged' };
    }

    if (Number(remoteRecord.version) <= Number(baseVersion)) {
      return { kind: 'keep_local_pending' };
    }

    if (!baseSnapshot) {
      return {
        kind: 'conflict',
        conflict: {
          id: makeId('conf'),
          entity_type: entityType,
          entity_id: entityId,
          policy,
          reason: 'version_mismatch',
          base_version: baseVersion,
          server_version: remoteRecord.version,
          conflicting_fields: differsFromRemote,
          server_record: remoteRecord,
          local_payload: localEditedPayload,
          base_snapshot: null,
          detected_at: new Date().toISOString(),
          status: 'unresolved'
        }
      };
    }

    const changedByRemote = fields.filter((f) => !valuesEqual(remoteRecord[f], baseSnapshot[f]));
    const overlapping = changedByLocal.filter(
      (f) => changedByRemote.includes(f) && !valuesEqual(localEditedPayload[f], remoteRecord[f])
    );

    const canAutoMergeDisjoint =
      overlapping.length === 0 &&
      (policy === 'field_merge_or_prompt' ||
        policy === 'per_field_merge_and_prompt' ||
        (policy === 'preserve_and_prompt_rename' &&
          !changedByLocal.includes('name') &&
          !changedByRemote.includes('name')) ||
        (policy === 'preserve_both_or_prompt' &&
          !(
            changedByLocal.some((f) => ['title', 'content', 'category'].includes(f)) &&
            changedByRemote.some((f) => ['title', 'content', 'category'].includes(f))
          )));

    if (canAutoMergeDisjoint) {
      const mergedRecord = { ...remoteRecord };
      for (const f of changedByLocal) {
        mergedRecord[f] = localEditedPayload[f];
      }
      return {
        kind: 'merged',
        mergedRecord,
        nextBaseVersion: remoteRecord.version,
        nextBaseSnapshot: snapshotForEntity(entityType, remoteRecord),
        mergedFields: changedByLocal
      };
    }

    return {
      kind: 'conflict',
      conflict: {
        id: makeId('conf'),
        entity_type: entityType,
        entity_id: entityId,
        policy,
        reason: policy === 'preserve_both_or_prompt'
          ? 'memory_concurrent_edit'
          : policy === 'preserve_and_prompt_rename'
            ? 'project_rename_conflict'
            : policy === 'per_field_merge_and_prompt'
              ? 'preferences_concurrent_edit'
              : 'version_mismatch',
        base_version: baseVersion,
        server_version: remoteRecord.version,
        conflicting_fields: overlapping.length ? overlapping : differsFromRemote,
        server_record: remoteRecord,
        local_payload: localEditedPayload,
        base_snapshot: baseSnapshot,
        detected_at: new Date().toISOString(),
        status: 'unresolved'
      }
    };
  }

  function applyIncrementalDelta(state, deltaResponse) {
    const next = {
      ...state,
      memories: [...(state.memories || [])],
      projects: [...(state.projects || [])],
      tasks: [...(state.tasks || [])],
      inbox: [...(state.inbox || [])],
      agent_actions: [...(state.agent_actions || [])],
      habits: [...(state.habits || [])],
      focus_sessions: [...(state.focus_sessions || [])],
      documents: [...(state.documents || [])],
      trips: [...(state.trips || [])],
      threads: [...(state.threads || [])],
      preferences: state.preferences ? { ...state.preferences } : null,
      pending_operations: [...(state.pending_operations || [])],
      conflicts: [...(state.conflicts || [])],
      snapshots: { ...(state.snapshots || {}) },
      tombstones: { ...(state.tombstones || {}) }
    };

    const changes = deltaResponse?.changes || {};
    const collections = [
      ['tasks', 'task'],
      ['projects', 'project'],
      ['memories', 'memory'],
      ['inbox', 'inbox'],
      ['agent_actions', 'agent_action'],
      ['habits', 'habit'],
      ['focus_sessions', 'focus_session'],
      ['documents', 'document'],
      ['trips', 'trip'],
      ['threads', 'thread']
    ];

    for (const [listKey, entityType] of collections) {
      const incomingList = Array.isArray(changes[listKey]) ? changes[listKey] : [];
      for (const remoteRecord of incomingList) {
        if (!remoteRecord || typeof remoteRecord.id !== 'string') continue;
        const snapKey = `${entityType}:${remoteRecord.id}`;
        const pendingIdx = next.pending_operations.findIndex(
          (op) => op.entity_type === entityType && op.entity_id === remoteRecord.id && op.status !== 'blocked_conflict'
        );
        const existingConflict = next.conflicts.find(
          (c) => c.entity_type === entityType && c.entity_id === remoteRecord.id && c.status === 'unresolved'
        );
        const localIdx = next[listKey].findIndex((item) => item.id === remoteRecord.id);
        const localRecord = localIdx >= 0 ? next[listKey][localIdx] : null;

        if (existingConflict) {
          existingConflict.server_record = remoteRecord;
          existingConflict.server_version = remoteRecord.version;
          continue;
        }

        if (pendingIdx >= 0) {
          const pendingOp = next.pending_operations[pendingIdx];
          const evaluation = detectLocalVsRemoteConflict({
            entityType,
            entityId: remoteRecord.id,
            localRecord,
            remoteRecord,
            pendingOp,
            lastSyncedSnapshot: next.snapshots[snapKey]
          });

          if (evaluation.kind === 'converged') {
            next.pending_operations.splice(pendingIdx, 1);
            next.snapshots[snapKey] = snapshotForEntity(entityType, remoteRecord);
            if (localIdx >= 0) next[listKey][localIdx] = { ...remoteRecord, sync_status: 'synced' };
            else next[listKey].unshift({ ...remoteRecord, sync_status: 'synced' });
          } else if (evaluation.kind === 'converged_delete') {
            next.pending_operations.splice(pendingIdx, 1);
            if (localIdx >= 0) next[listKey].splice(localIdx, 1);
            next.tombstones[snapKey] = remoteRecord.deleted_at;
            delete next.snapshots[snapKey];
          } else if (evaluation.kind === 'merged') {
            next[listKey][localIdx >= 0 ? localIdx : 0] = {
              ...evaluation.mergedRecord,
              sync_status: 'pending_upload'
            };
            next.pending_operations[pendingIdx] = {
              ...pendingOp,
              base_version: evaluation.nextBaseVersion,
              base_snapshot: evaluation.nextBaseSnapshot,
              status: 'queued'
            };
            next.snapshots[snapKey] = evaluation.nextBaseSnapshot;
          } else if (evaluation.kind === 'conflict') {
            next.pending_operations[pendingIdx] = {
              ...pendingOp,
              status: 'blocked_conflict',
              last_error: 'Conflict detected during incremental sync'
            };
            next.conflicts.push(evaluation.conflict);
            if (localIdx >= 0) {
              next[listKey][localIdx] = { ...localRecord, sync_status: 'conflict' };
            }
          }
          continue;
        }

        // No pending local edit: apply authoritative server state or tombstone
        if (remoteRecord.deleted_at != null) {
          if (localIdx >= 0) next[listKey].splice(localIdx, 1);
          next.tombstones[snapKey] = remoteRecord.deleted_at;
          delete next.snapshots[snapKey];
        } else {
          delete next.tombstones[snapKey];
          next.snapshots[snapKey] = snapshotForEntity(entityType, remoteRecord);
          const hydrated = { ...remoteRecord, sync_status: 'synced' };
          if (localIdx >= 0) next[listKey][localIdx] = hydrated;
          else next[listKey].unshift(hydrated);
        }
      }
    }

    if (changes.preferences && typeof changes.preferences === 'object') {
      const remotePrefs = changes.preferences;
      const snapKey = 'preferences:preferences';
      const pendingIdx = next.pending_operations.findIndex(
        (op) => op.entity_type === 'preferences' && op.status !== 'blocked_conflict'
      );
      if (pendingIdx >= 0) {
        const pendingOp = next.pending_operations[pendingIdx];
        const evaluation = detectLocalVsRemoteConflict({
          entityType: 'preferences',
          entityId: 'preferences',
          localRecord: next.preferences,
          remoteRecord: remotePrefs,
          pendingOp,
          lastSyncedSnapshot: next.snapshots[snapKey]
        });
        if (evaluation.kind === 'converged') {
          next.pending_operations.splice(pendingIdx, 1);
          next.preferences = { ...remotePrefs, sync_status: 'synced' };
          next.snapshots[snapKey] = snapshotForEntity('preferences', remotePrefs);
        } else if (evaluation.kind === 'merged') {
          next.preferences = { ...evaluation.mergedRecord, sync_status: 'pending_upload' };
          next.pending_operations[pendingIdx] = {
            ...pendingOp,
            base_version: evaluation.nextBaseVersion,
            base_snapshot: evaluation.nextBaseSnapshot,
            status: 'queued'
          };
          next.snapshots[snapKey] = evaluation.nextBaseSnapshot;
        } else if (evaluation.kind === 'conflict') {
          next.pending_operations[pendingIdx] = {
            ...pendingOp,
            status: 'blocked_conflict'
          };
          next.conflicts.push(evaluation.conflict);
        }
      } else {
        next.preferences = { ...remotePrefs, sync_status: 'synced' };
        next.snapshots[snapKey] = snapshotForEntity('preferences', remotePrefs);
      }
    }

    if (deltaResponse?.cursor_seq != null) {
      next.sync_seq = Math.max(Number(next.sync_seq || 0), Number(deltaResponse.cursor_seq || 0));
    }
    if (deltaResponse?.server_time) {
      next.last_sync_at = deltaResponse.server_time;
    }
    next.syncedWithCloud = true;
    return next;
  }

  /**
   * Single-flight auth renewal wrapper: proactively renews near expiry and retries 401 once.
   */
  function createAuthRenewer({ getSession, refreshSession, onAuthExpired, leewayMs = 90_000 }) {
    let inflightRefresh = null;

    async function refreshSingleFlight() {
      if (!inflightRefresh) {
        inflightRefresh = (async () => {
          try {
            const refreshed = await refreshSession();
            if (!refreshed?.access_token) {
              throw new Error('Authentication session expired; please sign in again.');
            }
            return refreshed;
          } catch (error) {
            if (typeof onAuthExpired === 'function') onAuthExpired(error);
            throw error;
          } finally {
            inflightRefresh = null;
          }
        })();
      }
      return inflightRefresh;
    }

    async function ensureFreshToken() {
      const session = await getSession();
      if (!session?.access_token) return null;
      const expiresAtMs = session.expires_at ? Number(session.expires_at) * 1000 : null;
      if (expiresAtMs && expiresAtMs - Date.now() <= leewayMs) {
        const refreshed = await refreshSingleFlight();
        return refreshed.access_token;
      }
      return session.access_token;
    }

    async function runAuthenticated(fn) {
      let token = await ensureFreshToken();
      if (!token) {
        const err = new Error('Please sign in to synchronize with ATLAS.');
        err.status = 401;
        throw err;
      }
      try {
        return await fn(token);
      } catch (error) {
        if (Number(error?.status) === 401) {
          const refreshed = await refreshSingleFlight();
          token = refreshed.access_token;
          return await fn(token);
        }
        throw error;
      }
    }

    return { ensureFreshToken, refreshSingleFlight, runAuthenticated };
  }

  function buildOfflineBoundaryError(feature) {
    const info = OFFLINE_CAPABILITIES[feature] || {
      offlineSupported: false,
      label: 'This action requires an active server connection.'
    };
    const err = new Error(info.label);
    err.status = 503;
    err.code = 'OFFLINE_SERVER_REQUIRED';
    return err;
  }

  return {
    CONFLICT_POLICIES,
    TRACKED_FIELDS,
    OFFLINE_CAPABILITIES,
    makeId,
    makeIdempotencyKey,
    valuesEqual,
    computeRetryDelayMs,
    isTransientError,
    snapshotForEntity,
    enqueueOperation,
    detectLocalVsRemoteConflict,
    applyIncrementalDelta,
    createAuthRenewer,
    buildOfflineBoundaryError
  };
});
