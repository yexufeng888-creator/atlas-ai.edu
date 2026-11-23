import assert from 'node:assert/strict';
import test from 'node:test';
import { analyzeNaturalInput, normalizeLocalState } from './logic.mjs';

test('natural input extracts urgency, date, and project', () => {
    const result = analyzeNaturalInput('明天 14:00 完成重要产品评审材料');

    assert.equal(result.intent, 'collaborative_task');
    assert.equal(result.extracted_task.due_date, '明天');
    assert.equal(result.extracted_task.priority, 'high');
    assert.equal(result.extracted_task.project, '产品评审');
});

test('preference prompts become memory proposals', () => {
    const result = analyzeNaturalInput('记住我喜欢结论先行的沟通方式');

    assert.equal(result.intent, 'memory');
    assert.equal(result.extracted_memory.category, 'preferences');
});

test('rejects empty or oversized analyzer input', () => {
    assert.throws(() => analyzeNaturalInput('   '), /1 to 500 characters/);
    assert.throws(() => analyzeNaturalInput('a'.repeat(501)), /1 to 500 characters/);
});

test('local state import keeps stable IDs and rejects invalid status', () => {
    const state = normalizeLocalState({
        memories: [{
            id: 'mem-local-1',
            category: 'work',
            title: '项目偏好',
            content: '结论先行',
            tags: ['沟通'],
            confidence: 0.9,
            created_at: '2026-11-20T00:00:00.000Z',
            updated_at: '2026-11-20T00:00:00.000Z'
        }],
        tasks: [{
            id: 'task-local-1',
            title: '检查部署',
            status: 'todo',
            priority: 'high',
            created_at: '2026-11-20T00:00:00.000Z',
            updated_at: '2026-11-20T00:00:00.000Z'
        }],
        inbox: [{
            id: 'inb-local-1',
            text: '明天检查部署',
            parsed_type: 'task',
            status: 'pending',
            created_at: '2026-11-20T00:00:00.000Z'
        }],
        agent_actions: [{
            id: 'act-local-1',
            agent_name: '规划智能体 · Planner',
            title: '检查部署',
            summary: '确认部署状态',
            action_type: 'create_task',
            payload: { title: '检查部署', priority: 'high' },
            status: 'pending',
            created_at: '2026-11-20T00:00:00.000Z',
            updated_at: '2026-11-20T00:00:00.000Z'
        }]
    });

    assert.equal(state.tasks[0].id, 'task-local-1');
    assert.equal(state.memories[0].id, 'mem-local-1');
    assert.equal(state.inbox[0].id, 'inb-local-1');
    assert.equal(state.agent_actions[0].id, 'act-local-1');
    assert.throws(() => normalizeLocalState({
        tasks: [{ id: 'task-bad', title: 'X', status: 'unknown', priority: 'high' }]
    }), /status or priority is invalid/);
});
