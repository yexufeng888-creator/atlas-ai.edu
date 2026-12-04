/**
 * ATLAS 2.0 Agent Architecture Studio
 * Mirrors AtlasAgentArchitectureService.swift (Topologies, SKILL.md, MCP Servers, Lifecycle Hooks)
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'atlas_agent_arch_state_v2';

  const DEFAULT_PATTERNS = [
    {
      id: 'react',
      name: 'ReAct Tool Loop',
      zhName: 'ReAct 工具循环',
      bestFor: '即时检索 · 工具调用 · 动态调整',
      steps: ['Thought 推理意图', 'Action 触发 MCP 工具', 'Observation 检查结果', 'Synthesize 产出回答'],
      desc: '轻量敏捷模式，适合常规记忆检索、日历冲突排查与快速多工具协作。'
    },
    {
      id: 'plan_verify',
      name: 'Plan & Verify',
      zhName: '规划与验证 (Codex/Work)',
      bestFor: '工程编码 · 文档重构 · 高可靠交付',
      steps: ['Inspecting 只读扫描', 'Planning 拆解计划', 'Pending Diff 确认队列', 'Verified 回滚快照'],
      desc: '先制定全局方案再进入写入确认阶段，天然隔离破坏性变更，支持逐项审阅。'
    },
    {
      id: 'supervisor',
      name: 'Supervisor Handoff',
      zhName: '主控协调分发 (Swarm)',
      bestFor: '跨领域调研 · 多智能体并行',
      steps: ['Supervisor 分析目标', 'Planner 排期任务', 'Curator 关联知识', 'Guardian 合规把关'],
      desc: '主协调器按专长路由给 Planner、Curator 与 Guardian，分别处理日程、记忆与审批边界。'
    },
    {
      id: 'evaluator_critic',
      name: 'Evaluator-Critic',
      zhName: '双智能体红队互评',
      bestFor: '复杂架构 · 战略决策 · 安全审计',
      steps: ['Generator 起草方案', 'Critic 红队挑刺', 'Refine 闭环修正', 'Final Guardrail 放行'],
      desc: '搭配 Max 推理深度使用，让生成者与批判者反复博弈消除幻觉与疏漏。'
    }
  ];

  const BUILTIN_SKILLS = [
    { cmd: '/triage', name: '收件箱智能分诊', role: 'Planner', desc: '梳理收集箱碎片，标注紧急度并建议合并或转入具体项目。', template: '# SKILL: /triage\ntrigger: /triage\nagent: Planner\ntools: [atlas.inbox.list, atlas.tasks.create]\n---\n将当前未处理收集箱条目按 P0/P1/P2 分类，并生成需用户审批的行动草案。' },
    { cmd: '/review', name: '工程代码审查', role: 'Work / Codex', desc: '排查并发竞态、输入校验漏洞与回归风险，产出最小修复建议。', template: '# SKILL: /review\ntrigger: /review\nagent: CodeReviewer\ntools: [atlas.workspace.read, github.readonly]\n---\n逐文件检查差异，输出风险等级、边界空值隐患与回滚安全建议。' },
    { cmd: '/research', name: '跨源深度调研', role: 'Curator', desc: '联合检索本地 Memory Vault、文档与 Web Fetch 生成结构化报告。', template: '# SKILL: /research\ntrigger: /research\nagent: Curator\ntools: [atlas.memory.search, web.fetch, sequential.thinking]\n---\n抽取高相关记忆节点并对照外部来源，附带可核验引用。' },
    { cmd: '/architect', name: '系统架构设计', role: 'Architect', desc: '定义模块边界、多端同步游标与幂等故障恢复策略。', template: '# SKILL: /architect\ntrigger: /architect\nagent: Architect\ntools: [sequential.thinking, atlas.workspace.read]\n---\n先产出状态机与接口契约草案，再进入 Evaluator-Critic 红队评审。' },
    { cmd: '/distill', name: '长上下文记忆提炼', role: 'Curator', desc: '从长文本、会议记录或 OCR 文档中提炼高价值持久化记忆。', template: '# SKILL: /distill\ntrigger: /distill\nagent: Curator\ntools: [atlas.memory.upsert, nl.embedding.dedup]\n---\n检测 NLEmbedding 余弦重复率，仅沉淀非冗余关键事实与偏好。' },
    { cmd: '/audit', name: '权限与密钥安全审计', role: 'Guardian', desc: '扫描提示词注入、硬编码 Secret 与高危外部外发请求。', template: '# SKILL: /audit\ntrigger: /audit\nagent: Guardian\ntools: [guardian.policy, pretooluse.redactor]\n---\n强制触发敏感凭据脱敏并对不可逆操作挂载 Approval Gate。' },
    { cmd: '/brief', name: '每日晨报汇总', role: 'Planner', desc: '汇总当日待办、日程冲突、习惯连续度与待审批提案生成日报。', template: '# SKILL: /brief\ntrigger: /brief\nagent: Planner\ntools: [atlas.tasks.list, eventkit.read, atlas.briefing.write]\n---\n生成结构化 Markdown 晨报并归档至 Memory Vault。' },
    { cmd: '/handoff', name: '项目上下文交接', role: 'Planner', desc: '整理项目里程碑、历史决策与待决事项形成标准 Handoff 文档。', template: '# SKILL: /handoff\ntrigger: /handoff\nagent: Planner\ntools: [atlas.projects.read, atlas.memories.read]\n---\n生成可直接转发协作者或切入新会话的无损上下文包。' }
  ];

  const DEFAULT_MCP_SERVERS = [
    { id: 'mcp-workspace', name: 'ATLAS Workspace', transport: 'Built-in In-Process', scope: 'Tasks · Projects · Focus · Habits · Trips', readonly: false },
    { id: 'mcp-memory', name: 'ATLAS Memory Vault', transport: 'Built-in In-Process', scope: 'Star-Map · NLEmbedding Dedup · 40p PDF', readonly: false },
    { id: 'mcp-github', name: 'GitHub Read-Only', transport: 'Streamable HTTP', scope: 'Repo Tree · PR Diff · Issue Context', readonly: true },
    { id: 'mcp-thinking', name: 'Sequential Thinking', transport: 'Stdio Bridge', scope: 'Multi-step Reasoning Scratchpad', readonly: true },
    { id: 'mcp-webfetch', name: 'Web Fetch (Sanitized)', transport: 'Streamable HTTP', scope: 'Allowlisted Documentation Fetch', readonly: true },
    { id: 'mcp-guardian', name: 'Guardian Policy Engine', transport: 'Built-in Hook', scope: 'Secret Redactor · Rate & Quota Clamp', readonly: true }
  ];

  const DEFAULT_HOOKS = [
    { id: 'hook-redact', stage: 'PreToolUse', name: 'AtlasSecurityRedactor 自动脱敏', desc: '拦截并打码所有 Bearer / sk- / Private API Key，防止密钥泄漏到日志或外发负载。', locked: true },
    { id: 'hook-gate', stage: 'PreToolUse', name: 'Approval Gate 高危人工审批门', desc: '凡涉及外发 Webhook、批量修改任务或文件写入，强制挂起到待审批队列。', locked: false },
    { id: 'hook-ceil', stage: 'PreDispatch', name: 'Model Ceiling & 配额预检', desc: '根据订阅等级与模型能力校验推理深度上限，端侧/BYOK 免扣云端额度。', locked: false },
    { id: 'hook-risk', stage: 'PostPlan', name: 'PostPlan 风险影响评分', desc: '执行计划生成后自动计算影响面并生成可回滚检查清单。', locked: false },
    { id: 'hook-recover', stage: 'OnFailure', name: 'Idempotent Recovery 幂等恢复', desc: '网络中断或云端限流时自动回退本地缓存草案并排队增量同步。', locked: false }
  ];

  const BLUEPRINTS = [
    { org: 'Anthropic Agent Skills', summary: '标准化 SKILL.md 前置元数据与按需渐进加载，兼容自定义技能导入导出。' },
    { org: 'Model Context Protocol (MCP)', summary: '统一工具、资源与提示模板契约，支持 Streamable HTTP 与本地 Stdio Bridge。' },
    { org: 'LangGraph Stateful Flow', summary: '显式状态图与中断检查点（Human-in-the-loop Checkpoint），随时暂停审阅再恢复。' },
    { org: 'OpenAI Swarm / Agents SDK', summary: '轻量交接 Handoff 原语，让 Planner / Curator / Guardian 无缝移交对话控制权。' },
    { org: 'Claude Code Work Mode', summary: 'Inspect → Plan → Diff → Verify 工程流与 Read-Only / Ask-First 安全权限梯度。' },
    { org: 'CrewAI Role Collaboration', summary: '明确角色职责边界、记忆共享规范与阶段产出品结构化校验。' }
  ];

  function loadArchState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return {
        pattern: saved.pattern || 'supervisor',
        enabledSkills: Array.isArray(saved.enabledSkills) ? saved.enabledSkills : BUILTIN_SKILLS.map((s) => s.cmd),
        customSkills: Array.isArray(saved.customSkills) ? saved.customSkills : [],
        enabledMcps: Array.isArray(saved.enabledMcps) ? saved.enabledMcps : DEFAULT_MCP_SERVERS.map((m) => m.id),
        customMcps: Array.isArray(saved.customMcps) ? saved.customMcps : [],
        enabledHooks: Array.isArray(saved.enabledHooks) ? saved.enabledHooks : DEFAULT_HOOKS.map((h) => h.id)
      };
    } catch (_) {
      return {
        pattern: 'supervisor',
        enabledSkills: BUILTIN_SKILLS.map((s) => s.cmd),
        customSkills: [],
        enabledMcps: DEFAULT_MCP_SERVERS.map((m) => m.id),
        customMcps: [],
        enabledHooks: DEFAULT_HOOKS.map((h) => h.id)
      };
    }
  }

  function saveArchState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      // ignore storage failure
    }
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function mountArchitectureStudio() {
    const mount = document.getElementById('atlasAgentArchitectureStudio');
    if (!mount) return;

    const arch = loadArchState();
    let activeTab = 'topologies';
    let selectedSkillCmd = BUILTIN_SKILLS[0].cmd;

    const render = () => {
      const allSkills = [...BUILTIN_SKILLS, ...arch.customSkills];
      const allMcps = [...DEFAULT_MCP_SERVERS, ...arch.customMcps];
      const activePattern = DEFAULT_PATTERNS.find((p) => p.id === arch.pattern) || DEFAULT_PATTERNS[2];
      const selectedSkill = allSkills.find((s) => s.cmd === selectedSkillCmd) || allSkills[0];

      mount.innerHTML = `
        <div class="atlas-arch-head" style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:1rem;margin-bottom:1.25rem;">
          <div>
            <p class="atlas-mono-badge" style="margin:0 0 .35rem;font-size:.72rem;font-weight:700;color:#38bdf8;letter-spacing:.08em;">NEXT-GEN AGENT ARCHITECTURE · 对标 6 大开源智能体标准</p>
            <h2 style="margin:0;font-size:clamp(1.3rem,2.4vw,1.7rem);font-weight:720;">编排拓扑 · Skills (SKILL.md) · MCP 服务 · Lifecycle Hooks</h2>
          </div>
          <div style="display:flex;gap:.45rem;flex-wrap:wrap;" role="tablist" aria-label="Agent 架构面板切换">
            <button type="button" role="tab" aria-selected="${activeTab === 'topologies'}" class="atlas-arch-tab ${activeTab === 'topologies' ? 'is-active' : ''}" data-arch-tab="topologies">编排拓扑 (${DEFAULT_PATTERNS.length})</button>
            <button type="button" role="tab" aria-selected="${activeTab === 'skills'}" class="atlas-arch-tab ${activeTab === 'skills' ? 'is-active' : ''}" data-arch-tab="skills">Skills 目录 (${allSkills.length})</button>
            <button type="button" role="tab" aria-selected="${activeTab === 'mcp'}" class="atlas-arch-tab ${activeTab === 'mcp' ? 'is-active' : ''}" data-arch-tab="mcp">MCP 服务器 (${allMcps.length})</button>
            <button type="button" role="tab" aria-selected="${activeTab === 'hooks'}" class="atlas-arch-tab ${activeTab === 'hooks' ? 'is-active' : ''}" data-arch-tab="hooks">安全 Hooks (${DEFAULT_HOOKS.length})</button>
          </div>
        </div>

        <div class="atlas-arch-body">
          ${activeTab === 'topologies' ? `
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:.85rem;margin-bottom:1.2rem;">
              ${DEFAULT_PATTERNS.map((p) => `
                <button type="button" class="atlas-arch-card ${arch.pattern === p.id ? 'is-selected' : ''}" data-pattern-pick="${p.id}" style="text-align:left;cursor:pointer;">
                  <div style="font-size:.74rem;font-weight:700;color:#38bdf8;margin-bottom:.25rem;">${esc(p.name)}</div>
                  <strong style="display:block;font-size:1rem;margin-bottom:.35rem;">${esc(p.zhName)}</strong>
                  <p style="margin:0;font-size:.82rem;opacity:.8;line-height:1.5;">${esc(p.bestFor)}</p>
                </button>
              `).join('')}
            </div>
            <div class="atlas-arch-detail">
              <strong style="font-size:.96rem;">当前激活拓扑：${esc(activePattern.zhName)} (${esc(activePattern.name)})</strong>
              <p style="margin:.4rem 0 .8rem;font-size:.88rem;opacity:.85;">${esc(activePattern.desc)}</p>
              <div style="display:flex;flex-wrap:wrap;gap:.5rem;margin-bottom:1rem;">
                ${activePattern.steps.map((s, i) => `<span class="atlas-sandbox-tag">Step ${i + 1}: ${esc(s)}</span>`).join('')}
              </div>
              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:.65rem;">
                ${BLUEPRINTS.map((bp) => `
                  <div style="padding:.75rem;border-radius:12px;background:rgba(56,189,248,.10);border:1px solid rgba(56,189,248,.24);font-size:.8rem;color:inherit;">
                    <strong style="display:block;margin-bottom:.2rem;color:#38bdf8;">${esc(bp.org)}</strong>
                    <span style="opacity:.9;line-height:1.45;">${esc(bp.summary)}</span>
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}

          ${activeTab === 'skills' ? `
            <div style="display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr);gap:1rem;">
              <div style="display:grid;gap:.55rem;">
                ${allSkills.map((sk) => {
                  const on = arch.enabledSkills.includes(sk.cmd);
                  const active = selectedSkill.cmd === sk.cmd;
                  return `
                    <div class="atlas-arch-row ${active ? 'is-selected' : ''}" style="display:flex;align-items:center;justify-content:space-between;gap:.65rem;">
                      <button type="button" data-skill-inspect="${esc(sk.cmd)}" style="background:none;border:none;color:inherit;text-align:left;cursor:pointer;flex:1;padding:0;">
                        <strong style="font-family:monospace;color:#38bdf8;">${esc(sk.cmd)}</strong> · <span>${esc(sk.name)}</span>
                        <div style="font-size:.78rem;opacity:.78;margin-top:.15rem;">主理：${esc(sk.role)} · ${esc(sk.desc)}</div>
                      </button>
                      <button type="button" data-skill-toggle="${esc(sk.cmd)}" class="${on ? 'action-demo-confirm' : 'action-demo-edit'}" style="padding:.35rem .7rem;font-size:.75rem;">
                        ${on ? '已启用' : '已停用'}
                      </button>
                    </div>
                  `;
                }).join('')}
                <div style="display:flex;gap:.5rem;margin-top:.4rem;flex-wrap:wrap;">
                  <button type="button" id="atlasAddSkillBtn" class="action-demo-edit">+ 新增自定义 SKILL.md</button>
                  <button type="button" id="atlasExportSkillsBtn" class="action-demo-edit">导出全部 SKILL.md Bundle</button>
                </div>
              </div>
              <div class="atlas-arch-detail">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.6rem;gap:.5rem;">
                  <strong>SKILL.md 规范预览 (${esc(selectedSkill.cmd)})</strong>
                  <button type="button" id="atlasRunSelectedSkillBtn" class="action-demo-confirm" style="padding:.38rem .75rem;font-size:.78rem;">派发到审批队列 →</button>
                </div>
                <pre style="margin:0;padding:.9rem;border-radius:12px;background:#0b1220;color:#dbeafe;font-size:.78rem;line-height:1.55;overflow-x:auto;white-space:pre-wrap;">${esc(selectedSkill.template)}</pre>
              </div>
            </div>
          ` : ''}

          ${activeTab === 'mcp' ? `
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:.8rem;margin-bottom:1rem;">
              ${allMcps.map((mcp) => {
                const enabled = arch.enabledMcps.includes(mcp.id);
                return `
                  <div class="atlas-arch-row" style="display:flex;flex-direction:column;justify-content:space-between;gap:.65rem;">
                    <div>
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:.5rem;">
                        <strong>${esc(mcp.name)}</strong>
                        <span class="atlas-sandbox-tag" style="font-size:.7rem;">${mcp.readonly ? '只读 Read-Only' : '需审批 R/W'}</span>
                      </div>
                      <div style="font-size:.75rem;color:#38bdf8;font-family:monospace;margin:.25rem 0;">${esc(mcp.transport)}</div>
                      <div style="font-size:.82rem;opacity:.82;">${esc(mcp.scope)}</div>
                    </div>
                    <button type="button" data-mcp-toggle="${esc(mcp.id)}" class="${enabled ? 'action-demo-confirm' : 'action-demo-edit'}" style="padding:.38rem .75rem;font-size:.78rem;">
                      ${enabled ? '已挂载 · 点击卸载' : '未挂载 · 点击启用'}
                    </button>
                  </div>
                `;
              }).join('')}
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:.6rem;align-items:center;">
              <input id="atlasCustomMcpName" type="text" placeholder="自定义 MCP 名称（如 Linear Read-Only）" style="padding:.5rem .75rem;border-radius:10px;border:1px solid rgba(148,184,224,.35);background:rgba(15,23,42,.65);color:inherit;min-width:210px;">
              <input id="atlasCustomMcpEndpoint" type="text" placeholder="Streamable HTTP URL 或 stdio 命令" style="padding:.5rem .75rem;border-radius:10px;border:1px solid rgba(148,184,224,.35);background:rgba(15,23,42,.65);color:inherit;flex:1;min-width:220px;">
              <button type="button" id="atlasAddMcpBtn" class="action-demo-confirm">+ 注册 MCP Bridge（零凭据持久化）</button>
            </div>
          ` : ''}

          ${activeTab === 'hooks' ? `
            <div style="display:grid;gap:.7rem;">
              ${DEFAULT_HOOKS.map((hook) => {
                const enabled = arch.enabledHooks.includes(hook.id);
                return `
                  <div class="atlas-arch-row" style="display:flex;align-items:center;justify-content:space-between;gap:1rem;">
                    <div>
                      <span class="atlas-sandbox-tag" style="font-size:.72rem;font-family:monospace;margin-right:.45rem;">${esc(hook.stage)}</span>
                      <strong>${esc(hook.name)}</strong>
                      <p style="margin:.3rem 0 0;font-size:.83rem;opacity:.82;">${esc(hook.desc)}</p>
                    </div>
                    <button type="button" data-hook-toggle="${esc(hook.id)}" ${hook.locked ? 'disabled' : ''} class="${enabled ? 'action-demo-confirm' : 'action-demo-edit'}" style="padding:.4rem .8rem;font-size:.78rem;">
                      ${hook.locked ? '强制锁定启用' : (enabled ? '已开启' : '已关闭')}
                    </button>
                  </div>
                `;
              }).join('')}
            </div>
          ` : ''}
        </div>
      `;

      if (window.ATLAS_I18N && typeof window.ATLAS_I18N.apply === 'function') {
        window.ATLAS_I18N.apply(mount);
      }

      // Bind interactive handlers
      mount.querySelectorAll('[data-arch-tab]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeTab = btn.dataset.archTab;
          render();
        });
      });

      mount.querySelectorAll('[data-pattern-pick]').forEach((btn) => {
        btn.addEventListener('click', () => {
          arch.pattern = btn.dataset.patternPick;
          saveArchState(arch);
          render();
        });
      });

      mount.querySelectorAll('[data-skill-inspect]').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedSkillCmd = btn.dataset.skillInspect;
          render();
        });
      });

      mount.querySelectorAll('[data-skill-toggle]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const cmd = btn.dataset.skillToggle;
          const idx = arch.enabledSkills.indexOf(cmd);
          if (idx >= 0) arch.enabledSkills.splice(idx, 1);
          else arch.enabledSkills.push(cmd);
          saveArchState(arch);
          render();
        });
      });

      mount.querySelectorAll('[data-mcp-toggle]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.mcpToggle;
          const idx = arch.enabledMcps.indexOf(id);
          if (idx >= 0) arch.enabledMcps.splice(idx, 1);
          else arch.enabledMcps.push(id);
          saveArchState(arch);
          render();
        });
      });

      mount.querySelectorAll('[data-hook-toggle]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.hookToggle;
          const idx = arch.enabledHooks.indexOf(id);
          if (idx >= 0) arch.enabledHooks.splice(idx, 1);
          else arch.enabledHooks.push(id);
          saveArchState(arch);
          render();
        });
      });

      document.getElementById('atlasRunSelectedSkillBtn')?.addEventListener('click', async () => {
        const goalInput = document.querySelector('[data-agent-goal-input]');
        if (goalInput) {
          goalInput.value = `${selectedSkill.cmd} ${selectedSkill.name} · 按「${activePattern.zhName}」拓扑执行检查`;
          goalInput.focus();
          goalInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } else if (window.AtlasOS?.addAgentAction) {
          await window.AtlasOS.addAgentAction(`${selectedSkill.cmd} ${selectedSkill.name}`);
        }
      });

      document.getElementById('atlasAddSkillBtn')?.addEventListener('click', () => {
        const cmdRaw = window.prompt('输入斜杠技能命令（例如 /weekly）：', '/weekly');
        if (!cmdRaw) return;
        const cmd = cmdRaw.startsWith('/') ? cmdRaw.trim() : `/${cmdRaw.trim()}`;
        const name = window.prompt('输入技能名称（例如 周报复盘）：', '自定义技能') || '自定义技能';
        const desc = window.prompt('输入一句话触发描述：', '自动梳理本周任务完成率并总结遗留风险') || '';
        arch.customSkills.push({
          cmd,
          name,
          role: 'Custom',
          desc,
          template: `# SKILL: ${cmd}\ntrigger: ${cmd}\nagent: Custom\n---\n${desc}`
        });
        arch.enabledSkills.push(cmd);
        selectedSkillCmd = cmd;
        saveArchState(arch);
        render();
      });

      document.getElementById('atlasExportSkillsBtn')?.addEventListener('click', () => {
        const markdown = [...BUILTIN_SKILLS, ...arch.customSkills]
          .map((s) => s.template)
          .join('\n\n====================\n\n');
        const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'atlas-agent-skills-bundle.md';
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      });

      document.getElementById('atlasAddMcpBtn')?.addEventListener('click', () => {
        const nameEl = document.getElementById('atlasCustomMcpName');
        const epEl = document.getElementById('atlasCustomMcpEndpoint');
        const name = (nameEl?.value || '').trim();
        const ep = (epEl?.value || '').trim();
        if (!name || !ep) return;
        const redactedEp = ep.replace(/(sk-[a-zA-Z0-9_-]{8,}|ghp_[a-zA-Z0-9]{10,}|Bearer\s+\S+)/gi, '[REDACTED_SECRET]');
        const id = `mcp-custom-${Date.now()}`;
        arch.customMcps.push({
          id,
          name,
          transport: /^https?:\/\//i.test(redactedEp) ? 'Streamable HTTP' : 'Stdio Bridge',
          scope: redactedEp,
          readonly: true
        });
        arch.enabledMcps.push(id);
        saveArchState(arch);
        render();
      });
    };

    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountArchitectureStudio);
  } else {
    mountArchitectureStudio();
  }
})();
