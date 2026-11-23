import { analyzeNaturalInput, normalizeLocalState } from "./logic.mjs";

const MAX_REQUEST_BYTES = 5 * 1024 * 1024;
const ALLOWED_ORIGINS = new Set([
    "https://wwwatlasai.com",
    "http://localhost:8000",
    "http://127.0.0.1:8000",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]);
const VALID_MEMORY_CATEGORIES = new Set(["personal", "preferences", "work", "relationships"]);
const VALID_TASK_STATUSES = new Set(["todo", "in_progress", "done"]);
const VALID_TASK_PRIORITIES = new Set(["high", "medium", "low"]);
const VALID_ACTION_TYPES = new Set(["create_task", "create_memory"]);
const VALID_ACTION_STATUSES = new Set(["pending", "executed", "deferred"]);
const SAFE_ID = /^[A-Za-z0-9_-]{1,80}$/;

class APIError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

function responseHeaders(request) {
    const origin = request.headers.get("Origin");
    const headers = new Headers({
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "Vary": "Origin",
    });
    if (origin && ALLOWED_ORIGINS.has(origin)) {
        headers.set("Access-Control-Allow-Origin", origin);
    }
    return headers;
}

function jsonResponse(request, body, status = 200) {
    return new Response(JSON.stringify(body), { status, headers: responseHeaders(request) });
}

function requiredEnv(name) {
    const value = Deno.env.get(name);
    if (!value) throw new APIError(503, `Supabase ${name} is not configured.`);
    return value;
}

function projectKey(dictionaryName, legacyNames) {
    const raw = Deno.env.get(dictionaryName);
    if (raw) {
        try {
            const keys = JSON.parse(raw);
            if (typeof keys?.default === "string" && keys.default) return keys.default;
            const values = Object.values(keys || {}).filter((value) =>
                typeof value === "string" && value
            );
            if (values.length === 1) return values[0];
        } catch (error) {
            console.error(`Unable to parse Supabase ${dictionaryName}.`, error);
        }
    }
    for (const name of legacyNames) {
        const value = Deno.env.get(name);
        if (value) return value;
    }
    throw new APIError(503, `Supabase ${dictionaryName} is not configured.`);
}

function validId(value, label = "id") {
    if (typeof value !== "string" || !SAFE_ID.test(value)) {
        throw new APIError(400, `${label} is invalid.`);
    }
    return value;
}

function makeId(prefix) {
    return `${prefix}-${crypto.randomUUID().replaceAll("-", "").slice(0, 10)}`;
}

function text(value, label, maxLength, fallback = "") {
    if (value == null) return fallback;
    if (typeof value !== "string") throw new APIError(400, `${label} must be a string.`);
    const result = value.trim();
    if (result.length > maxLength) throw new APIError(400, `${label} is too long.`);
    return result;
}

function objectPayload(value, label = "payload") {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw new APIError(400, `${label} must be an object.`);
    }
    return value;
}

function isoDate(value) {
    if (typeof value === "string" && Number.isFinite(Date.parse(value))) {
        return new Date(value).toISOString();
    }
    return new Date().toISOString();
}

async function readEnvelope(request) {
    if (request.headers.get("Content-Type")?.split(";")[0].trim() !== "application/json") {
        throw new APIError(415, "Content-Type must be application/json.");
    }
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > MAX_REQUEST_BYTES) {
        throw new APIError(413, "Request body is too large.");
    }
    let envelope;
    try {
        envelope = JSON.parse(raw);
    } catch {
        throw new APIError(400, "Invalid JSON request.");
    }
    objectPayload(envelope, "request");
    const method = typeof envelope.method === "string" ? envelope.method.toUpperCase() : "";
    if (!["GET", "POST", "PATCH", "DELETE"].includes(method)) {
        throw new APIError(400, "Unsupported API method.");
    }
    if (typeof envelope.path !== "string" || envelope.path.length > 512) {
        throw new APIError(400, "Invalid API path.");
    }
    let pathUrl;
    try {
        pathUrl = new URL(envelope.path, "https://atlas-api.invalid");
    } catch {
        throw new APIError(400, "Invalid API path.");
    }
    if (pathUrl.origin !== "https://atlas-api.invalid" || !pathUrl.pathname.startsWith("/api/")) {
        throw new APIError(400, "Invalid API path.");
    }
    const payload = envelope.payload == null ? {} : objectPayload(envelope.payload);
    return { method, path: pathUrl.pathname, query: pathUrl.searchParams, payload };
}

async function authenticatedUserId(request) {
    const authorization = request.headers.get("Authorization") ?? "";
    const match = authorization.match(/^Bearer\s+(.+)$/i);
    if (!match || match[1].length > 8192) return null;

    const supabaseUrl = requiredEnv("SUPABASE_URL").replace(/\/+$/, "");
    const publicKey = projectKey("SUPABASE_PUBLISHABLE_KEYS", [
        "SUPABASE_PUBLISHABLE_KEY",
        "SUPABASE_ANON_KEY",
    ]);

    let response;
    try {
        response = await fetch(`${supabaseUrl}/auth/v1/user`, {
            headers: {
                apikey: publicKey,
                Authorization: `Bearer ${match[1]}`,
            },
            signal: AbortSignal.timeout(10_000),
        });
    } catch {
        throw new APIError(503, "Supabase authentication is temporarily unavailable.");
    }
    if (response.status === 401 || response.status === 403) return null;
    if (!response.ok) {
        throw new APIError(503, `Supabase authentication returned HTTP ${response.status}.`);
    }

    let user;
    try {
        user = await response.json();
    } catch {
        throw new APIError(503, "Supabase authentication returned an invalid response.");
    }
    const userId = user?.id;
    return typeof userId === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)
        ? userId
        : null;
}

function serviceHeaders(prefer) {
    const key = projectKey("SUPABASE_SECRET_KEYS", ["SUPABASE_SERVICE_ROLE_KEY"]);
    const headers = new Headers({
        apikey: key,
        Authorization: `Bearer ${key}`,
        Accept: "application/json",
    });
    if (prefer) headers.set("Prefer", prefer);
    return headers;
}

async function databaseRequest(path, { method = "GET", body, prefer } = {}) {
    const baseUrl = requiredEnv("SUPABASE_URL").replace(/\/+$/, "");
    const headers = serviceHeaders(prefer);
    if (body !== undefined) headers.set("Content-Type", "application/json");

    let response;
    try {
        response = await fetch(`${baseUrl}/rest/v1/${path}`, {
            method,
            headers,
            body: body === undefined ? undefined : JSON.stringify(body),
            signal: AbortSignal.timeout(10_000),
        });
    } catch {
        throw new APIError(503, "Supabase data service is temporarily unavailable.");
    }

    const raw = await response.text();
    let data = null;
    if (raw) {
        try {
            data = JSON.parse(raw);
        } catch {
            throw new APIError(503, "Supabase returned an unreadable data response.");
        }
    }
    if (!response.ok) {
        const detail = typeof data?.message === "string" ? data.message : "";
        const status = response.status === 409
            ? 409
            : response.status === 400
                ? 400
                : 503;
        throw new APIError(
            status,
            detail || `Supabase data request failed (HTTP ${response.status}).`
        );
    }
    return data;
}

function tablePath(table, userId, filters = {}) {
    const query = new URLSearchParams({
        select: "*",
        user_id: `eq.${userId}`,
    });
    for (const [key, value] of Object.entries(filters)) {
        query.set(key, value);
    }
    return `${table}?${query.toString()}`;
}

async function listRows(table, userId, filters = {}) {
    const result = await databaseRequest(tablePath(table, userId, filters));
    if (!Array.isArray(result)) throw new APIError(503, "Supabase returned an invalid collection.");
    return result;
}

function withoutUserId(row) {
    if (!row || typeof row !== "object") return row;
    const { user_id: _userId, ...result } = row;
    return result;
}

function sortTasks(rows) {
    const order = { in_progress: 0, todo: 1, done: 2 };
    return rows.sort((a, b) =>
        (order[a.status] ?? 3) - (order[b.status] ?? 3) ||
        String(b.updated_at).localeCompare(String(a.updated_at))
    );
}

function sortActions(rows) {
    const order = { pending: 0, executed: 1, deferred: 2 };
    return rows.sort((a, b) =>
        (order[a.status] ?? 3) - (order[b.status] ?? 3) ||
        String(b.updated_at).localeCompare(String(a.updated_at))
    );
}

async function getState(userId) {
    const [memories, tasks, inbox, actions, imports] = await Promise.all([
        listRows("atlas_memories", userId, { order: "updated_at.desc" }),
        listRows("atlas_tasks", userId, { order: "updated_at.desc" }),
        listRows("atlas_inbox_items", userId, { order: "created_at.desc" }),
        listRows("atlas_agent_actions", userId, { order: "updated_at.desc" }),
        databaseRequest(tablePath("atlas_state_imports", userId, { limit: "1" })),
    ]);
    const cleanMemories = memories.map(withoutUserId);
    const cleanTasks = sortTasks(tasks).map(withoutUserId);
    const cleanInbox = inbox.map(withoutUserId);
    const cleanActions = sortActions(actions).map(withoutUserId);
    return {
        initialized: Array.isArray(imports) && imports.length > 0,
        memories: cleanMemories,
        tasks: cleanTasks,
        inbox: cleanInbox,
        agent_actions: cleanActions,
        summary: {
            total_memories: cleanMemories.length,
            active_tasks: cleanTasks.filter((task) => task.status !== "done").length,
            completed_tasks: cleanTasks.filter((task) => task.status === "done").length,
            pending_inbox: cleanInbox.filter((item) => item.status === "pending").length,
            pending_actions: cleanActions.filter((action) => action.status === "pending").length,
        },
    };
}

async function importLocalState(userId, payload) {
    let state;
    try {
        state = normalizeLocalState(payload);
    } catch (error) {
        throw new APIError(400, error instanceof Error ? error.message : "Invalid local state.");
    }
    const imported = await databaseRequest("rpc/import_atlas_local_state", {
        method: "POST",
        body: { p_user_id: userId, p_state: state },
    });
    if (imported !== true) {
        throw new APIError(409, "Cloud state was already initialized; local import was not applied.");
    }
    return getState(userId);
}

function sanitizeTags(value, maxCount = 8) {
    if (value == null) return [];
    if (!Array.isArray(value)) throw new APIError(400, "tags must be an array.");
    return value
        .map((tag) => String(tag).trim().slice(0, 32))
        .filter(Boolean)
        .slice(0, maxCount);
}

function validEntityId(value, prefix) {
    if (value == null) return makeId(prefix);
    return validId(value);
}

async function insertRow(table, row, { upsert = true } = {}) {
    const path = upsert
        ? `${table}?${new URLSearchParams({ on_conflict: "user_id,id" }).toString()}`
        : table;
    const rows = await databaseRequest(path, {
        method: "POST",
        body: row,
        prefer: upsert ? "resolution=merge-duplicates,return=representation" : "return=representation",
    });
    if (!Array.isArray(rows) || !rows[0]) {
        throw new APIError(503, "Supabase did not return the saved record.");
    }
    return withoutUserId(rows[0]);
}

async function findRow(table, userId, entityId) {
    const rows = await listRows(table, userId, {
        id: `eq.${entityId}`,
        limit: "1",
    });
    return rows[0] || null;
}

async function createMemory(userId, payload) {
    const category = text(payload.category || "personal", "category", 32).toLowerCase();
    if (!VALID_MEMORY_CATEGORIES.has(category)) {
        throw new APIError(400, "category must be personal, preferences, work, or relationships.");
    }
    const title = text(payload.title, "title", 160);
    const content = text(payload.content || title, "content", 1000);
    if (!title || !content) throw new APIError(400, "title and content are required.");
    const confidence = payload.confidence == null ? 0.96 : Number(payload.confidence);
    if (!Number.isFinite(confidence) || confidence < 0 || confidence > 1) {
        throw new APIError(400, "confidence must be between 0 and 1.");
    }
    const now = new Date().toISOString();
    return insertRow("atlas_memories", {
        user_id: userId,
        id: validEntityId(payload.id, "mem"),
        category,
        title,
        content,
        tags: sanitizeTags(payload.tags),
        confidence,
        created_at: isoDate(payload.created_at),
        updated_at: now,
    });
}

async function createTask(userId, payload) {
    const title = text(payload.title, "title", 200);
    if (!title) throw new APIError(400, "title is required.");
    const status = text(payload.status || "todo", "status", 24);
    const priority = text(payload.priority || "medium", "priority", 24);
    if (!VALID_TASK_STATUSES.has(status) || !VALID_TASK_PRIORITIES.has(priority)) {
        throw new APIError(400, "task status or priority is invalid.");
    }
    const now = new Date().toISOString();
    return insertRow("atlas_tasks", {
        user_id: userId,
        id: validEntityId(payload.id, "task"),
        title,
        notes: text(payload.notes, "notes", 800),
        status,
        priority,
        due_date: text(payload.due_date || "待排期", "due_date", 64),
        project: text(payload.project || "个人工作台", "project", 64),
        source: text(payload.source || "manual", "source", 32),
        created_at: isoDate(payload.created_at),
        updated_at: now,
    });
}

async function createInboxItem(userId, payload) {
    const itemText = text(payload.text, "text", 240);
    if (!itemText) throw new APIError(400, "text is required.");
    const analysis = analyzeNaturalInput(itemText);
    const item = await insertRow("atlas_inbox_items", {
        user_id: userId,
        id: validEntityId(payload.id, "inb"),
        text: itemText,
        parsed_type: analysis.intent,
        status: "pending",
        created_at: isoDate(payload.created_at),
    });
    return { ...item, analysis };
}

async function createAgentAction(userId, payload) {
    const goal = text(payload.goal || payload.title, "goal", 240);
    if (!goal) throw new APIError(400, "goal must contain 1 to 240 characters.");
    const memories = (await listRows("atlas_memories", userId, { order: "updated_at.desc" }))
        .map(withoutUserId);
    const analysis = analyzeNaturalInput(goal, memories);
    const isMemory = analysis.intent === "memory";
    const now = new Date().toISOString();
    const action = {
        user_id: userId,
        id: validEntityId(payload.id, "act"),
        agent_name: isMemory ? "记忆整理智能体 · Curator" : "规划智能体 · Planner",
        title: analysis.suggested_action.title,
        summary: analysis.suggested_action.summary,
        action_type: isMemory ? "create_memory" : "create_task",
        payload: isMemory ? analysis.extracted_memory : analysis.extracted_task,
        status: "pending",
        created_at: now,
        updated_at: now,
    };
    try {
        return await insertRow("atlas_agent_actions", action, { upsert: false });
    } catch (error) {
        if (!(error instanceof APIError) || error.status !== 409) throw error;
        const existing = await findRow("atlas_agent_actions", userId, action.id);
        const sameRequest = existing &&
            existing.title === action.title &&
            existing.action_type === action.action_type;
        if (sameRequest) return withoutUserId(existing);
        throw new APIError(409, "This Agent request conflicts with an existing action.");
    }
}

async function updateTask(userId, taskId, payload) {
    const current = await findRow("atlas_tasks", userId, taskId);
    if (!current) throw new APIError(404, "Task not found.");
    const patch = {};
    for (const field of ["title", "notes", "due_date", "project", "source"]) {
        if (Object.hasOwn(payload, field)) {
            const maxLength = { title: 200, notes: 800, due_date: 64, project: 64, source: 32 }[field];
            const value = text(payload[field], field, maxLength);
            if (field === "title" && !value) throw new APIError(400, "title cannot be empty.");
            patch[field] = value;
        }
    }
    if (Object.hasOwn(payload, "status")) {
        const status = text(payload.status, "status", 24);
        if (!VALID_TASK_STATUSES.has(status)) throw new APIError(400, "task status is invalid.");
        patch.status = status;
    }
    if (Object.hasOwn(payload, "priority")) {
        const priority = text(payload.priority, "priority", 24);
        if (!VALID_TASK_PRIORITIES.has(priority)) throw new APIError(400, "task priority is invalid.");
        patch.priority = priority;
    }
    if (!Object.keys(patch).length) throw new APIError(400, "No supported task fields were provided.");
    patch.updated_at = new Date().toISOString();
    const path = tablePath("atlas_tasks", userId, { id: `eq.${taskId}` });
    const rows = await databaseRequest(path, {
        method: "PATCH",
        body: patch,
        prefer: "return=representation",
    });
    if (!Array.isArray(rows) || !rows[0]) throw new APIError(404, "Task not found.");
    return withoutUserId(rows[0]);
}

async function deleteRow(table, userId, entityId) {
    const path = tablePath(table, userId, { id: `eq.${entityId}` });
    const rows = await databaseRequest(path, {
        method: "DELETE",
        prefer: "return=representation",
    });
    if (!Array.isArray(rows) || !rows.length) throw new APIError(404, "Item not found.");
    return { deleted: true };
}

async function promoteInboxItem(userId, itemId, suppliedTask) {
    const item = await findRow("atlas_inbox_items", userId, itemId);
    if (!item) throw new APIError(404, "Inbox item not found.");
    const analysis = analyzeNaturalInput(item.text);
    const taskPayload = suppliedTask == null ? {} : objectPayload(suppliedTask, "task");
    const task = {
        id: validEntityId(taskPayload.id, "task"),
        title: text(taskPayload.title || analysis.extracted_task.title, "task.title", 200),
        notes: text(taskPayload.notes || `由随手收集箱自动结构化升级（原记录：${item.text}）`, "task.notes", 800),
        status: text(taskPayload.status || "todo", "task.status", 24),
        priority: text(taskPayload.priority || analysis.extracted_task.priority, "task.priority", 24),
        due_date: text(taskPayload.due_date || analysis.extracted_task.due_date, "task.due_date", 64),
        project: text(taskPayload.project || analysis.extracted_task.project, "task.project", 64),
        source: text(taskPayload.source || "inbox_promoted", "task.source", 32),
    };
    if (!VALID_TASK_STATUSES.has(task.status) || !VALID_TASK_PRIORITIES.has(task.priority)) {
        throw new APIError(400, "Promoted task status or priority is invalid.");
    }
    const result = await databaseRequest("rpc/promote_atlas_inbox_item", {
        method: "POST",
        body: { p_user_id: userId, p_item_id: itemId, p_task: task },
    });
    if (!result || typeof result !== "object") throw new APIError(404, "Inbox item not found.");
    return {
        ...result,
        task: result.task ? withoutUserId(result.task) : null,
    };
}

async function decideAgentAction(userId, actionId, decision) {
    const result = await databaseRequest("rpc/decide_atlas_agent_action", {
        method: "POST",
        body: { p_user_id: userId, p_action_id: actionId, p_decision: decision },
    });
    if (!result) throw new APIError(404, "Agent action not found.");
    return {
        action: result.action ? withoutUserId(result.action) : null,
        created_entity: result.created_entity ? withoutUserId(result.created_entity) : null,
    };
}

function collectionResponse(rows, key) {
    return { [key]: rows.map(withoutUserId) };
}

async function dispatch(request, envelope) {
    const { method, path, query, payload } = envelope;
    if (path === "/api/analyze" && method === "POST") {
        try {
            return { status: 200, body: { analysis: analyzeNaturalInput(payload.text) } };
        } catch (error) {
            throw new APIError(400, error instanceof Error ? error.message : "Invalid analysis input.");
        }
    }
    if (path === "/api/chat" || path === "/api/usage") {
        throw new APIError(410, "ATLAS server chat was replaced; choose a configured browser model provider.");
    }

    const userId = await authenticatedUserId(request);
    if (!userId) throw new APIError(401, "Please sign in to use ATLAS.");

    if (path === "/api/state" && method === "GET") {
        return { status: 200, body: await getState(userId) };
    }
    if (path === "/api/state" && method === "POST") {
        return { status: 200, body: await importLocalState(userId, payload) };
    }
    if (path === "/api/memories" && method === "GET") {
        const category = query.get("category");
        const filters = category && VALID_MEMORY_CATEGORIES.has(category)
            ? { category: `eq.${category}`, order: "updated_at.desc" }
            : { order: "updated_at.desc" };
        const rows = await listRows("atlas_memories", userId, filters);
        return { status: 200, body: collectionResponse(rows, "memories") };
    }
    if (path === "/api/memories" && method === "POST") {
        return { status: 201, body: { memory: await createMemory(userId, payload) } };
    }
    if (path === "/api/tasks" && method === "GET") {
        const rows = await listRows("atlas_tasks", userId, { order: "updated_at.desc" });
        const statusOrder = { in_progress: 0, todo: 1, done: 2 };
        rows.sort((a, b) =>
            (statusOrder[a.status] ?? 3) - (statusOrder[b.status] ?? 3) ||
            String(b.updated_at).localeCompare(String(a.updated_at))
        );
        return { status: 200, body: collectionResponse(rows, "tasks") };
    }
    if (path === "/api/tasks" && method === "POST") {
        return { status: 201, body: { task: await createTask(userId, payload) } };
    }
    if (path === "/api/inbox" && method === "GET") {
        const rows = await listRows("atlas_inbox_items", userId, { order: "created_at.desc" });
        return { status: 200, body: collectionResponse(rows, "inbox") };
    }
    if (path === "/api/inbox" && method === "POST") {
        return { status: 201, body: { item: await createInboxItem(userId, payload) } };
    }
    if (path === "/api/agents/actions" && method === "GET") {
        const rows = await listRows("atlas_agent_actions", userId, { order: "updated_at.desc" });
        const statusOrder = { pending: 0, executed: 1, deferred: 2 };
        rows.sort((a, b) =>
            (statusOrder[a.status] ?? 3) - (statusOrder[b.status] ?? 3) ||
            String(b.updated_at).localeCompare(String(a.updated_at))
        );
        return { status: 200, body: collectionResponse(rows, "agent_actions") };
    }
    if (path === "/api/agents/actions" && method === "POST") {
        return { status: 201, body: { action: await createAgentAction(userId, payload) } };
    }

    const taskMatch = path.match(/^\/api\/tasks\/([A-Za-z0-9_-]+)$/);
    if (taskMatch && method === "PATCH") {
        return { status: 200, body: { task: await updateTask(userId, taskMatch[1], payload) } };
    }
    if (taskMatch && method === "DELETE") {
        return { status: 200, body: await deleteRow("atlas_tasks", userId, taskMatch[1]) };
    }

    const memoryMatch = path.match(/^\/api\/memories\/([A-Za-z0-9_-]+)$/);
    if (memoryMatch && method === "DELETE") {
        return { status: 200, body: await deleteRow("atlas_memories", userId, memoryMatch[1]) };
    }

    const inboxMatch = path.match(/^\/api\/inbox\/([A-Za-z0-9_-]+)$/);
    if (inboxMatch && method === "DELETE") {
        return { status: 200, body: await deleteRow("atlas_inbox_items", userId, inboxMatch[1]) };
    }

    const promoteMatch = path.match(/^\/api\/inbox\/([A-Za-z0-9_-]+)\/promote$/);
    if (promoteMatch && method === "POST") {
        return { status: 200, body: await promoteInboxItem(userId, promoteMatch[1], payload.task) };
    }

    const decisionMatch = path.match(/^\/api\/agents\/actions\/([A-Za-z0-9_-]+)\/decision$/);
    if (decisionMatch && method === "POST") {
        const decision = text(payload.decision, "decision", 16).toLowerCase();
        if (decision !== "approve" && decision !== "defer") {
            throw new APIError(400, "decision must be approve or defer.");
        }
        return { status: 200, body: await decideAgentAction(userId, decisionMatch[1], decision) };
    }

    throw new APIError(404, "Not found.");
}

Deno.serve(async (request) => {
    const origin = request.headers.get("Origin");
    const headers = responseHeaders(request);
    if (origin && !ALLOWED_ORIGINS.has(origin)) {
        return new Response(JSON.stringify({ error: "This website origin is not allowed." }), {
            status: 403,
            headers,
        });
    }
    if (request.method === "OPTIONS") {
        headers.set("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
        headers.set("Access-Control-Allow-Headers", "Authorization, apikey, x-client-info, Content-Type");
        headers.set("Access-Control-Max-Age", "600");
        return new Response(null, { status: 204, headers });
    }
    if (request.method === "GET" && new URL(request.url).pathname.endsWith("/health")) {
        return jsonResponse(request, { status: "ok" });
    }
    if (request.method !== "POST") {
        return jsonResponse(request, { error: "Method not allowed." }, 405);
    }

    try {
        const envelope = await readEnvelope(request);
        const result = await dispatch(request, envelope);
        return jsonResponse(request, result.body, result.status);
    } catch (error) {
        if (error instanceof APIError) {
            return jsonResponse(request, { error: error.message }, error.status);
        }
        console.error(error instanceof Error ? error.message : "Unexpected ATLAS API error");
        return jsonResponse(request, { error: "ATLAS is temporarily unavailable. Please try again later." }, 503);
    }
});
