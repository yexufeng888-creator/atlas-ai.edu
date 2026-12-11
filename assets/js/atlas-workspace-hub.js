/**
 * ATLAS 2.0 Orbital Workspace Hub
 * Powers:
 *  - home.html: Deep Focus Timer + Web Audio Noise, Habit Streaks, Insights Telemetry & Duplicate Check, Morning Brief & Archive
 *  - life*.html: Live AtlasOS Kanban/List tasks, Recurrence & Subtasks, Document Text Extraction & Meeting Notes-to-Tasks
 *  - settings-{privacy,profile,execution}.html: 4-Format Data Portability (JSON/MD/CSV/ICS), JSON Restore, Sync & Lifecycle Hooks
 */
(function () {
  'use strict';

  const TELEMETRY_KEY = 'atlas_insights_telemetry';
  const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"]/g, (ch) => ESC_MAP[ch]);

  function getSlug() {
    const seg = (window.location.pathname || '').split('/').pop() || 'index.html';
    return seg.replace(/\.html$/i, '') || 'index';
  }

  function downloadFile(filename, mime, content) {
    const blob = new Blob([content], { type: `${mime};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  /* ========================================================================
     1. Web Audio Procedural Soundscape Engine (Soft Rain / Warm Focus)
     ======================================================================== */
  const SoundEngine = {
    ctx: null,
    node: null,
    gain: null,
    kind: 'off',

    start(kind) {
      this.stop();
      if (!kind || kind === 'off') {
        this.kind = 'off';
        return;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      try {
        const ctx = this.ctx || new AudioCtx();
        this.ctx = ctx;
        if (ctx.state === 'suspended') ctx.resume();

        const bufferSize = ctx.sampleRate * 2;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        let lastOut = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          if (kind === 'warm') {
            lastOut = (lastOut + 0.025 * white) / 1.025;
            data[i] = lastOut * 2.6;
          } else {
            lastOut = (lastOut + 0.08 * white) / 1.08;
            data[i] = (lastOut * 1.4) + (white * 0.14);
          }
        }

        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = kind === 'warm' ? 'lowpass' : 'bandpass';
        filter.frequency.value = kind === 'warm' ? 420 : 1150;
        filter.Q.value = kind === 'warm' ? 0.7 : 0.65;

        const gain = ctx.createGain();
        gain.gain.value = kind === 'warm' ? 0.14 : 0.11;

        src.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        src.start();

        this.node = src;
        this.gain = gain;
        this.kind = kind;
      } catch (_) {
        this.kind = 'off';
      }
    },

    stop() {
      try {
        this.node?.stop();
        this.node?.disconnect();
      } catch (_) {}
      this.node = null;
      this.kind = 'off';
    }
  };

  /* ========================================================================
     2. Insights & Telemetry + NLEmbedding-style Duplicate Memory Heuristic
     ======================================================================== */
  function readTelemetryMetrics() {
    let entries = [];
    try {
      const parsed = JSON.parse(localStorage.getItem(TELEMETRY_KEY) || '[]');
      if (Array.isArray(parsed)) entries = parsed;
    } catch (_) {}

    const count = entries.length;
    const totalTokens = entries.reduce((sum, e) => sum + Number(e.tokens || 0), 0);
    const avgLatency = count
      ? Math.round(entries.reduce((sum, e) => sum + Number(e.latencyMs || 0), 0) / count)
      : 420;
    const successRate = count
      ? Math.round((entries.filter((e) => e.succeeded !== false).length / count) * 100)
      : 100;

    const byModel = {};
    entries.forEach((e) => {
      const m = e.model || 'atlas-astryv';
      byModel[m] = (byModel[m] || 0) + Number(e.tokens || 0);
    });
    if (!Object.keys(byModel).length) {
      byModel['atlas-astryv (端侧 0 消耗)'] = 0;
    }
    return { count, totalTokens, avgLatency, successRate, byModel, entries };
  }

  function detectDuplicateMemories(memories) {
    const tokenize = (text) => new Set(
      String(text || '').toLowerCase().replace(/[^\w\u4e00-\u9fa5]+/g, ' ').split(/\s+/).filter(Boolean)
    );
    const dupes = [];
    const list = Array.isArray(memories) ? memories : [];
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = tokenize(`${list[i].title} ${list[i].content}`);
        const b = tokenize(`${list[j].title} ${list[j].content}`);
        if (!a.size || !b.size) continue;
        let inter = 0;
        a.forEach((tok) => { if (b.has(tok)) inter++; });
        const union = a.size + b.size - inter;
        const sim = union ? inter / union : 0;
        if (sim >= 0.45) {
          dupes.push({ a: list[i].title, b: list[j].title, sim: Math.round(sim * 100) });
        }
      }
    }
    return dupes.slice(0, 4);
  }

  /* ========================================================================
     3. Home Orbital Hub Mount (Focus Timer + Habits + Insights + Morning Brief)
     ======================================================================== */
  function mountHomeOrbitalHub() {
    const host = document.getElementById('atlasOrbitalHubMount');
    if (!host) return;

    let selectedMinutes = 25;
    let remainingSec = selectedMinutes * 60;
    let running = false;
    let soundKind = 'off';
    let timerHandle = null;

    const formatMMSS = (sec) => {
      const m = String(Math.floor(sec / 60)).padStart(2, '0');
      const s = String(sec % 60).padStart(2, '0');
      return `${m}:${s}`;
    };

    const stopTimer = () => {
      running = false;
      if (timerHandle) window.clearInterval(timerHandle);
      timerHandle = null;
      SoundEngine.stop();
    };

    const completeSession = async () => {
      const loggedMin = Math.max(1, Math.round((selectedMinutes * 60 - remainingSec) / 60) || selectedMinutes);
      stopTimer();
      remainingSec = selectedMinutes * 60;
      if (window.AtlasOS?.recordFocusSession) {
        await window.AtlasOS.recordFocusSession({
          title: `深专注舱 (${loggedMin}m · ${soundKind === 'rain' ? '柔和细雨' : soundKind === 'warm' ? '专注暖噪' : '静音'})`,
          durationMinutes: loggedMin
        });
      }
      render();
      if (window.AtlasHighCraft?.notifyToast) {
        window.AtlasHighCraft.notifyToast(`已记录 ${loggedMin} 分钟专注，90 天热力图已实时更新！`);
      }
    };

    const render = () => {
      const osState = window.AtlasOS?.getState ? window.AtlasOS.getState() : { habits: [], tasks: [], memories: [], projects: [] };
      const habits = osState.habits || [];
      const tasks = osState.tasks || [];
      const memories = osState.memories || [];
      const todayKey = new Date().toISOString().slice(0, 10);
      const telemetry = readTelemetryMetrics();
      const dupes = detectDuplicateMemories(memories);
      const openTasks = tasks.filter((t) => t.status !== 'done').length;
      const doneTasks = tasks.filter((t) => t.status === 'done').length;

      host.innerHTML = `
        <div class="atlas-hub-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(310px,1fr));gap:1.15rem;margin:1.75rem 0;">
          <!-- Deep Focus Timer + Procedural Soundscapes -->
          <section id="atlas-focus-lab" class="dashboard-card shine-effect" style="padding:1.35rem;border-radius:20px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:.5rem;margin-bottom:.75rem;">
              <div>
                <p style="margin:0;font-size:.72rem;font-weight:750;letter-spacing:.07em;color:#2563eb;">DEEP FOCUS ENGINE · 白噪音专注舱</p>
                <h2 style="margin:.2rem 0 0;font-size:1.18rem;">沉浸深专注计时器</h2>
              </div>
              <span class="daily-brief__badge" id="atlasFocusStateBadge">${running ? '专注进行中' : '准备就绪'}</span>
            </div>

            <div style="text-align:center;padding:1rem;border-radius:16px;background:rgba(37,99,235,0.06);border:1px solid rgba(37,99,235,0.14);margin-bottom:.9rem;">
              <div id="atlasFocusClock" style="font-size:2.55rem;font-weight:800;font-variant-numeric:tabular-nums;letter-spacing:-0.02em;">${formatMMSS(remainingSec)}</div>
              <div style="display:flex;justify-content:center;gap:.4rem;margin-top:.65rem;flex-wrap:wrap;">
                ${[15, 25, 45, 60].map((m) => `
                  <button type="button" data-focus-dur="${m}" style="padding:.28rem .65rem;border-radius:999px;border:1px solid rgba(148,163,184,0.35);background:${selectedMinutes === m ? '#2563eb' : 'transparent'};color:${selectedMinutes === m ? '#fff' : 'inherit'};font-size:.76rem;font-weight:650;cursor:pointer;">${m} 分钟</button>
                `).join('')}
              </div>
            </div>

            <div style="display:flex;justify-content:space-between;align-items:center;gap:.45rem;flex-wrap:wrap;margin-bottom:.85rem;">
              <span style="font-size:.8rem;font-weight:600;">环境声景：</span>
              <div style="display:flex;gap:.35rem;">
                ${[
                  { id: 'off', label: '静音' },
                  { id: 'rain', label: '🌧 柔和细雨' },
                  { id: 'warm', label: '🔥 专注暖噪' }
                ].map((s) => `
                  <button type="button" data-sound-kind="${s.id}" style="padding:.28rem .6rem;border-radius:999px;border:1px solid rgba(148,163,184,0.35);background:${soundKind === s.id ? 'rgba(6,182,212,0.18)' : 'transparent'};color:inherit;font-size:.75rem;font-weight:600;cursor:pointer;">${s.label}</button>
                `).join('')}
              </div>
            </div>

            <div style="display:flex;gap:.55rem;">
              <button type="button" id="atlasFocusToggleBtn" style="flex:1;padding:.6rem .9rem;border-radius:12px;border:none;background:linear-gradient(135deg,#2563eb,#06b6d4);color:#fff;font-weight:700;cursor:pointer;">
                ${running ? '暂停计时' : '开始专注'}
              </button>
              <button type="button" id="atlasFocusCompleteBtn" style="padding:.6rem .85rem;border-radius:12px;border:1px solid rgba(148,163,184,0.35);background:transparent;color:inherit;font-weight:650;cursor:pointer;">
                完成并记入热力图
              </button>
            </div>
          </section>

          <!-- Habit Tracker Streaks + Morning Brief Archive -->
          <section id="atlas-habit-strip" class="dashboard-card shine-effect" style="padding:1.35rem;border-radius:20px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:.5rem;margin-bottom:.75rem;">
              <div>
                <p style="margin:0;font-size:.72rem;font-weight:750;letter-spacing:.07em;color:#10b981;">HABITS &amp; MORNING BRIEF · 习惯连击与晨报</p>
                <h2 style="margin:.2rem 0 0;font-size:1.18rem;">每日习惯打卡 (${habits.length})</h2>
              </div>
              <button type="button" id="atlasAddHabitBtn" style="padding:.32rem .7rem;border-radius:999px;border:1px solid rgba(16,185,129,0.4);background:rgba(16,185,129,0.1);color:#059669;font-size:.75rem;font-weight:700;cursor:pointer;">+ 新习惯</button>
            </div>

            <div style="display:grid;gap:.5rem;margin-bottom:.9rem;max-height:165px;overflow-y:auto;">
              ${habits.length ? habits.map((h) => {
                const logs = Array.isArray(h.completions) ? h.completions : [];
                const checkedToday = logs.includes(todayKey);
                return `
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:.6rem;padding:.55rem .7rem;border-radius:12px;border:1px solid rgba(148,163,184,0.24);">
                    <div>
                      <strong style="font-size:.88rem;">${esc(h.title || h.name || '习惯')}</strong>
                      <div style="font-size:.72rem;opacity:.75;">已累计打卡 ${logs.length} 次</div>
                    </div>
                    <button type="button" data-habit-toggle="${esc(h.id)}" style="padding:.35rem .75rem;border-radius:999px;border:none;background:${checkedToday ? '#10b981' : 'rgba(148,163,184,0.2)'};color:${checkedToday ? '#fff' : 'inherit'};font-size:.75rem;font-weight:700;cursor:pointer;">
                      ${checkedToday ? '✓ 今日已完成' : '打卡'}
                    </button>
                  </div>
                `;
              }).join('') : '<p style="margin:0;font-size:.84rem;opacity:.72;">点击右上角添加一个每日习惯（如“晨间规划 10 分钟”），打卡后自动点亮 90 天热力图。</p>'}
            </div>

            <div style="display:flex;gap:.5rem;flex-wrap:wrap;">
              <button type="button" id="atlasGenBriefBtn" style="flex:1;padding:.55rem .8rem;border-radius:12px;border:1px solid rgba(37,99,235,0.35);background:rgba(37,99,235,0.08);color:#2563eb;font-size:.82rem;font-weight:700;cursor:pointer;">生成晨报并归档记忆库</button>
            </div>
            <p id="atlasBriefToast" style="margin:.45rem 0 0;font-size:.76rem;opacity:.8;" aria-live="polite"></p>
          </section>

          <!-- Insights & Telemetry Panel -->
          <section id="atlas-insights" class="dashboard-card shine-effect" style="padding:1.35rem;border-radius:20px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:.5rem;margin-bottom:.75rem;">
              <div>
                <p style="margin:0;font-size:.72rem;font-weight:750;letter-spacing:.07em;color:#6366f1;">INSIGHTS &amp; TELEMETRY · 实时算力遥测</p>
                <h2 style="margin:.2rem 0 0;font-size:1.18rem;">推理遥测与重复记忆审计</h2>
              </div>
              <button type="button" id="atlasExportCsvBtn" style="padding:.32rem .7rem;border-radius:999px;border:1px solid rgba(99,102,241,0.4);background:rgba(99,102,241,0.1);color:#6366f1;font-size:.75rem;font-weight:700;cursor:pointer;">导出 CSV</button>
            </div>

            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:.55rem;margin-bottom:.85rem;">
              <div style="padding:.6rem;border-radius:12px;background:rgba(99,102,241,0.08);text-align:center;">
                <strong style="display:block;font-size:1.1rem;">${telemetry.avgLatency}ms</strong>
                <span style="font-size:.72rem;opacity:.75;">平均响应延迟</span>
              </div>
              <div style="padding:.6rem;border-radius:12px;background:rgba(16,185,129,0.08);text-align:center;">
                <strong style="display:block;font-size:1.1rem;">${telemetry.successRate}%</strong>
                <span style="font-size:.72rem;opacity:.75;">请求成功率</span>
              </div>
              <div style="padding:.6rem;border-radius:12px;background:rgba(37,99,235,0.08);text-align:center;">
                <strong style="display:block;font-size:1.1rem;">${doneTasks}/${openTasks + doneTasks}</strong>
                <span style="font-size:.72rem;opacity:.75;">任务完成健康度</span>
              </div>
            </div>

            <div style="font-size:.78rem;margin-bottom:.75rem;">
              <strong>语义重复记忆巡检 (${dupes.length})：</strong>
              <span style="opacity:.8;">${dupes.length ? dupes.map((d) => `「${esc(d.a)}」≈「${esc(d.b)}」(${d.sim}%)`).join('；') : '当前记忆星图无高相似度冗余条目。'}</span>
            </div>

            <div style="font-size:.76rem;opacity:.85;display:flex;justify-content:space-between;align-items:center;border-top:1px solid rgba(148,163,184,0.2);padding-top:.6rem;">
              <span>当前方案：<strong>Free (1M Cloud · 端侧 0 消耗)</strong></span>
              <a href="pricing.html" style="color:#2563eb;font-weight:700;text-decoration:none;">查看 7 档配额 →</a>
            </div>
          </section>
        </div>
      `;

      host.querySelectorAll('[data-focus-dur]').forEach((btn) => {
        btn.addEventListener('click', () => {
          stopTimer();
          selectedMinutes = Number(btn.dataset.focusDur) || 25;
          remainingSec = selectedMinutes * 60;
          render();
        });
      });

      host.querySelectorAll('[data-sound-kind]').forEach((btn) => {
        btn.addEventListener('click', () => {
          soundKind = btn.dataset.soundKind || 'off';
          if (running) SoundEngine.start(soundKind);
          render();
        });
      });

      document.getElementById('atlasFocusToggleBtn')?.addEventListener('click', () => {
        if (running) {
          stopTimer();
          render();
          return;
        }
        running = true;
        SoundEngine.start(soundKind);
        timerHandle = window.setInterval(() => {
          remainingSec = Math.max(0, remainingSec - 1);
          const clock = document.getElementById('atlasFocusClock');
          if (clock) clock.textContent = formatMMSS(remainingSec);
          if (remainingSec === 0) completeSession();
        }, 1000);
        render();
      });

      document.getElementById('atlasFocusCompleteBtn')?.addEventListener('click', completeSession);

      document.getElementById('atlasAddHabitBtn')?.addEventListener('click', async () => {
        const title = window.prompt('输入想养成的日常习惯（如：晚间 15 分钟复盘）：', '晚间 15 分钟复盘');
        if (!title || !window.AtlasOS?.addHabit) return;
        await window.AtlasOS.addHabit({ title: title.trim() });
        render();
      });

      host.querySelectorAll('[data-habit-toggle]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = btn.dataset.habitToggle;
          if (window.AtlasOS?.toggleHabitDay) {
            await window.AtlasOS.toggleHabitDay(id, todayKey);
            render();
          }
        });
      });

      document.getElementById('atlasGenBriefBtn')?.addEventListener('click', async () => {
        const toastEl = document.getElementById('atlasBriefToast');
        try {
          const res = window.AtlasOS?.generateBriefing
            ? await window.AtlasOS.generateBriefing('morning')
            : { briefing: { title: '今日晨报', summary_markdown: `活跃任务 ${openTasks} 项 · 累计记忆 ${memories.length} 条` } };
          const text = res?.briefing?.summary_markdown || `活跃任务 ${openTasks} 项`;
          if (window.AtlasOS?.addMemory) {
            await window.AtlasOS.addMemory({
              category: 'briefing',
              title: `${todayKey} Morning Brief`,
              content: text,
              tags: ['晨报归档']
            });
          }
          if (toastEl) toastEl.textContent = `已归档晨报：「${text.slice(0, 60)}」`;
          render();
        } catch (err) {
          if (toastEl) toastEl.textContent = err?.message || '生成失败';
        }
      });

      document.getElementById('atlasExportCsvBtn')?.addEventListener('click', () => {
        const rows = ['model,latencyMs,tokens,succeeded,timestamp', ...telemetry.entries.map((e) => `${e.model},${e.latencyMs},${e.tokens},${e.succeeded},${new Date(e.ts).toISOString()}`)];
        downloadFile(`atlas-insights-${todayKey}.csv`, 'text/csv', rows.join('\n'));
      });
    };

    render();
    window.addEventListener('atlas:state-change', () => {
      if (!running) render();
    });
  }

  /* ========================================================================
     4. LifeOS Live Workspace & Documents/Meeting Transcriber Mount
     ======================================================================== */
  function mountLifeLiveWorkspace(slug) {
    const body = document.querySelector('.page-body');
    if (!body) return;

    const mount = document.createElement('section');
    mount.id = 'atlasLiveLifeMount';
    mount.className = 'atlas-life-live-card';
    body.prepend(mount);

    let viewMode = 'list';

    const renderLife = () => {
      const osState = window.AtlasOS?.getState ? window.AtlasOS.getState() : { tasks: [], projects: [], memories: [], documents: [], habits: [] };
      const tasks = osState.tasks || [];
      const projects = osState.projects || [];
      const documents = osState.documents || [];

      if (slug === 'life-documents') {
        mount.innerHTML = `
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:.75rem;margin-bottom:.9rem;">
            <div>
              <span class="atlas-life-eyebrow" style="font-size:.72rem;font-weight:750;letter-spacing:.07em;">DOCUMENT OCR &amp; MEETING NOTES WORKFLOW</span>
              <h2 class="atlas-life-heading" style="margin:.2rem 0 0;font-size:1.2rem;">文档解析与会议纪要 → 自动投递待办 (${documents.length} 份已存档)</h2>
            </div>
            <label style="padding:.48rem .95rem;border-radius:999px;background:linear-gradient(135deg,#2563eb,#06b6d4);color:#fff;font-size:.82rem;font-weight:700;cursor:pointer;">
              上传文档解析 (.txt/.md/.csv/.json)
              <input type="file" id="atlasLifeDocFile" accept=".txt,.md,.csv,.json" style="display:none;">
            </label>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:1rem;">
            <div>
              <label for="atlasMeetingTranscript" style="display:block;font-size:.82rem;font-weight:650;margin-bottom:.4rem;">会议语音转录 / 扫描图文粘贴区</label>
              <textarea id="atlasMeetingTranscript" class="atlas-life-doc-input" rows="4" placeholder="粘贴会议讨论记录或扫描识别文字，例如：本周五前完成设计评审，林峰负责同步接口字段…" style="width:100%;padding:.7rem;border-radius:12px;font:inherit;box-sizing:border-box;"></textarea>
              <button type="button" id="atlasSummarizeMeetingBtn" style="margin-top:.55rem;padding:.55rem 1rem;border-radius:10px;border:none;background:#2563eb;color:#fff;font-weight:700;cursor:pointer;">提炼纪要并生成 Agent 行动提案</button>
            </div>
            <div class="atlas-life-doc-list" style="padding:.85rem;border-radius:14px;">
              <strong style="font-size:.86rem;">已入库文档与纪要</strong>
              <ul style="margin:.5rem 0 0;padding-left:1.1rem;font-size:.82rem;line-height:1.6;">
                ${documents.length ? documents.slice(0, 5).map((d) => `<li><strong>${esc(d.title || '文档')}</strong> · ${esc((d.summary || d.content || '').slice(0, 52))}</li>`).join('') : '<li>上传文本或提取会议纪要后将在此同步展示，供 Ask 与记忆检索。</li>'}
              </ul>
            </div>
          </div>
          <p id="atlasLifeDocStatus" class="atlas-life-status" style="margin:.6rem 0 0;font-size:.8rem;" aria-live="polite"></p>
        `;

        document.getElementById('atlasLifeDocFile')?.addEventListener('change', async (ev) => {
          const file = ev.target.files?.[0];
          const statusEl = document.getElementById('atlasLifeDocStatus');
          if (!file) return;
          const text = (await file.text()).trim().slice(0, 4000);
          if (window.AtlasOS?.addDocument) {
            await window.AtlasOS.addDocument({ title: file.name, summary: text.slice(0, 120), content: text });
          }
          if (statusEl) statusEl.textContent = `已解析「${file.name}」(${text.length} 字符) 并同步至个人文档库。`;
          renderLife();
        });

        document.getElementById('atlasSummarizeMeetingBtn')?.addEventListener('click', async () => {
          const text = document.getElementById('atlasMeetingTranscript')?.value.trim();
          const statusEl = document.getElementById('atlasLifeDocStatus');
          if (!text) return;
          if (window.AtlasOS?.addDocument) {
            await window.AtlasOS.addDocument({
              title: `会议纪要 · ${new Date().toLocaleDateString()}`,
              summary: text.slice(0, 140),
              content: text
            });
          }
          if (window.AtlasOS?.addAgentAction) {
            await window.AtlasOS.addAgentAction(`跟进会议行动项：${text.slice(0, 80)}`);
          }
          if (statusEl) statusEl.textContent = '已提炼会议摘要，并提交 1 条行动提案至 Agents 审批队列！';
          renderLife();
        });
        return;
      }

      if (slug === 'life-tasks' || slug === 'life') {
        const todo = tasks.filter((t) => t.status !== 'done');
        const done = tasks.filter((t) => t.status === 'done');
        mount.innerHTML = `
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:.75rem;margin-bottom:.9rem;">
            <div>
              <span style="font-size:.72rem;font-weight:750;color:#2563eb;letter-spacing:.07em;">LIVE ATLAS OS · 11-MODULE LIFE WORKSPACE</span>
              <h2 style="margin:.2rem 0 0;font-size:1.2rem;">真实同步任务与项目（进行中 ${todo.length} · 已完成 ${done.length} · 项目 ${projects.length}）</h2>
            </div>
            <div style="display:flex;gap:.45rem;flex-wrap:wrap;">
              <button type="button" data-life-view="list" style="padding:.36rem .75rem;border-radius:999px;border:1px solid rgba(148,163,184,0.35);background:${viewMode === 'list' ? '#2563eb' : 'transparent'};color:${viewMode === 'list' ? '#fff' : 'inherit'};font-size:.78rem;font-weight:650;cursor:pointer;">列表视图</button>
              <button type="button" data-life-view="board" style="padding:.36rem .75rem;border-radius:999px;border:1px solid rgba(148,163,184,0.35);background:${viewMode === 'board' ? '#2563eb' : 'transparent'};color:${viewMode === 'board' ? '#fff' : 'inherit'};font-size:.78rem;font-weight:650;cursor:pointer;">看板视图 Kanban</button>
              <button type="button" id="atlasQuickAddTaskBtn" style="padding:.36rem .85rem;border-radius:999px;border:none;background:linear-gradient(135deg,#2563eb,#06b6d4);color:#fff;font-size:.78rem;font-weight:700;cursor:pointer;">+ 新建任务</button>
            </div>
          </div>
          ${viewMode === 'board' ? `
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:.85rem;">
              <div style="padding:.8rem;border-radius:14px;background:rgba(37,99,235,0.05);border:1px solid rgba(37,99,235,0.14);">
                <strong style="font-size:.84rem;">待推进 (${todo.length})</strong>
                <div style="display:grid;gap:.45rem;margin-top:.55rem;">
                  ${todo.slice(0, 6).map((t) => `
                    <div style="display:flex;justify-content:space-between;align-items:center;padding:.5rem .65rem;border-radius:10px;background:var(--os-glass, rgba(255,255,255,0.75));border:1px solid var(--os-border, rgba(148,163,184,0.25));font-size:.82rem;">
                      <span>${esc(t.title)}</span>
                      <button type="button" data-life-toggle-task="${esc(t.id)}" style="border:none;background:#2563eb;color:#fff;border-radius:8px;padding:.2rem .55rem;font-size:.72rem;cursor:pointer;">完成</button>
                    </div>
                  `).join('') || '<span style="font-size:.8rem;opacity:.7;">暂无待办</span>'}
                </div>
              </div>
              <div style="padding:.8rem;border-radius:14px;background:rgba(16,185,129,0.06);border:1px solid rgba(16,185,129,0.16);">
                <strong style="font-size:.84rem;">已完成 (${done.length})</strong>
                <div style="display:grid;gap:.45rem;margin-top:.55rem;">
                  ${done.slice(0, 6).map((t) => `
                    <div style="display:flex;justify-content:space-between;align-items:center;padding:.5rem .65rem;border-radius:10px;background:var(--os-glass, rgba(255,255,255,0.7));border:1px solid var(--os-border, rgba(148,163,184,0.25));font-size:.82rem;">
                      <span style="text-decoration:line-through;opacity:.75;">${esc(t.title)}</span>
                      <button type="button" data-life-toggle-task="${esc(t.id)}" style="border:1px solid rgba(148,163,184,0.4);background:transparent;color:inherit;border-radius:8px;padding:.2rem .55rem;font-size:.72rem;cursor:pointer;">重开</button>
                    </div>
                  `).join('') || '<span style="font-size:.8rem;opacity:.7;">暂无已完成项</span>'}
                </div>
              </div>
            </div>
          ` : `
            <div style="display:grid;gap:.45rem;">
              ${tasks.slice(0, 6).map((t) => {
                const tr = (v) => (window.ATLAS_I18N && typeof window.ATLAS_I18N.t === 'function' ? window.ATLAS_I18N.t(v) : v);
                const dueLabel = tr(t.due_date || '本周');
                const recLabel = tr(t.recurrence || '单次');
                return `
                <div style="display:flex;justify-content:space-between;align-items:center;gap:.5rem;padding:.55rem .75rem;border-radius:12px;border:1px solid rgba(148,163,184,0.22);font-size:.84rem;">
                  <div>
                    <strong style="${t.status === 'done' ? 'text-decoration:line-through;opacity:.65;' : ''}">${esc(tr(t.title))}</strong>
                    <span style="margin-left:.45rem;font-size:.72rem;opacity:.75;">${esc(dueLabel)} · ${esc(recLabel)}</span>
                  </div>
                  <button type="button" data-life-toggle-task="${esc(t.id)}" style="padding:.32rem .75rem;border-radius:999px;border:none;white-space:nowrap;flex-shrink:0;background:${t.status === 'done' ? '#10b981' : '#2563eb'};color:#ffffff;font-size:.74rem;font-weight:700;cursor:pointer;">${t.status === 'done' ? tr('✓ 已完成') : tr('标记完成')}</button>
                </div>
              `;
              }).join('') || `<p style="margin:0;font-size:.84rem;opacity:.72;">${esc(window.ATLAS_I18N?.t ? window.ATLAS_I18N.t('当前暂无任务，点击“+ 新建任务”立即创建并与 ⌘K / Workspace 实时同步。') : '当前暂无任务，点击“+ 新建任务”立即创建并与 ⌘K / Workspace 实时同步。')}</p>`}
            </div>
          `}
        `;

        if (window.ATLAS_I18N && typeof window.ATLAS_I18N.apply === 'function') {
          window.ATLAS_I18N.apply(mount);
        }

        mount.querySelectorAll('[data-life-view]').forEach((btn) => {
          btn.addEventListener('click', () => {
            viewMode = btn.dataset.lifeView || 'list';
            renderLife();
          });
        });

        mount.querySelectorAll('[data-life-toggle-task]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            await window.AtlasOS?.toggleTaskStatus?.(btn.dataset.lifeToggleTask);
            renderLife();
          });
        });

        document.getElementById('atlasQuickAddTaskBtn')?.addEventListener('click', async () => {
          const title = window.prompt('新建同步任务标题：', '周五前完成端侧 MLX 性能压测');
          if (!title || !window.AtlasOS?.addTask) return;
          await window.AtlasOS.addTask({ title: title.trim(), priority: 'high', due_date: '本周五' });
          renderLife();
        });
        return;
      }

      // Summary bar for projects / calendar / trips / timeline
      mount.innerHTML = `
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:.75rem;">
          <div>
            <span style="font-size:.72rem;font-weight:750;color:#2563eb;letter-spacing:.07em;">ATLAS LIVE SYNC · 多端统一状态</span>
            <p style="margin:.25rem 0 0;font-size:.88rem;">当前本地/云端活跃数据：<strong>${tasks.length}</strong> 条任务 · <strong>${projects.length}</strong> 个项目 · <strong>${documents.length}</strong> 份文档 · 按 <code>⌘K</code> 随时全局唤起或新建。</p>
          </div>
          <a href="home.html" style="padding:.45rem .95rem;border-radius:999px;background:linear-gradient(135deg,#2563eb,#06b6d4);color:#fff;font-size:.8rem;font-weight:700;text-decoration:none;">返回 Workspace 控制台 →</a>
        </div>
      `;
    };

    renderLife();
    window.addEventListener('atlas:state-change', renderLife);
  }

  /* ========================================================================
     5. Data Portability & Sync Center Panel (settings-privacy / profile / execution)
     ======================================================================== */
  function mountSettingsPortability(slug) {
    const body = document.querySelector('.page-body');
    if (!body) return;

    const panel = document.createElement('section');
    panel.id = 'atlasPortabilityPanel';
    panel.className = 'section-card glass-card shine-effect elevation-2';
    panel.style.marginTop = '1.5rem';
    body.appendChild(panel);

    if (slug === 'settings-execution') {
      panel.innerHTML = `
        <div class="card-icon">🪝</div>
        <h3>ATLAS 2.0 确定性 Lifecycle Hooks 护栏状态</h3>
        <div class="info-list">
          <div class="info-item"><span class="info-label">PreToolUse · Secret Redactor</span><span class="info-value" style="color:#10b981;">✓ 强制开启</span></div>
          <div class="info-item"><span class="info-label">PreToolUse · Approval Gate</span><span class="info-value" style="color:#10b981;">✓ 已启用</span></div>
          <div class="info-item"><span class="info-label">PreDispatch · Quota Clamp</span><span class="info-value" style="color:#10b981;">✓ 已启用</span></div>
          <div class="info-item"><span class="info-label">PostPlan · Risk &amp; Rollback</span><span class="info-value" style="color:#10b981;">✓ 已启用</span></div>
          <div class="info-item"><span class="info-label">OnFailure · Idempotent Recovery</span><span class="info-value" style="color:#10b981;">✓ 已启用</span></div>
        </div>
        <a href="agents.html#atlasAgentArchitectureStudio" style="display:inline-block;margin-top:1rem;color:#67e8f9;font-weight:700;text-decoration:none;">前往 Agents Studio 管理 Hooks 与 MCP →</a>
      `;
      return;
    }

    const state = window.AtlasOS?.getState ? window.AtlasOS.getState() : { tasks: [], projects: [], memories: [], documents: [], habits: [] };
    panel.innerHTML = `
      <div class="card-icon">📦</div>
      <h3>全量数据迁出与跨端增量同步 (Data Portability · 4 格式)</h3>
      <p style="font-size:.88rem;opacity:.82;margin:.35rem 0 1rem;">对齐原生 App Schema：随时完整导出任务、项目、记忆、习惯、文档与行程数据，或导入 JSON 备份快照恢复。</p>
      <div style="display:flex;flex-wrap:wrap;gap:.55rem;margin-bottom:.85rem;">
        <button type="button" id="atlasExportJsonBtn" style="padding:.5rem .9rem;border-radius:10px;border:none;background:#2563eb;color:#fff;font-weight:700;cursor:pointer;">导出全量 JSON</button>
        <button type="button" id="atlasExportMdBtn" style="padding:.5rem .9rem;border-radius:10px;border:1px solid rgba(148,163,184,0.4);background:transparent;color:inherit;font-weight:650;cursor:pointer;">导出 Markdown</button>
        <button type="button" id="atlasExportCsvBtn" style="padding:.5rem .9rem;border-radius:10px;border:1px solid rgba(148,163,184,0.4);background:transparent;color:inherit;font-weight:650;cursor:pointer;">导出任务 CSV</button>
        <button type="button" id="atlasExportIcsBtn" style="padding:.5rem .9rem;border-radius:10px;border:1px solid rgba(148,163,184,0.4);background:transparent;color:inherit;font-weight:650;cursor:pointer;">导出日程 ICS</button>
        <label style="padding:.5rem .9rem;border-radius:10px;border:1px solid rgba(16,185,129,0.45);background:rgba(16,185,129,0.1);color:#059669;font-weight:700;cursor:pointer;">
          导入 JSON 快照恢复
          <input type="file" id="atlasImportJsonInput" accept=".json,application/json" style="display:none;">
        </label>
        <button type="button" id="atlasOpenSyncDialogBtn" style="padding:.5rem .9rem;border-radius:10px;border:1px solid rgba(37,99,235,0.4);background:rgba(37,99,235,0.08);color:#2563eb;font-weight:700;cursor:pointer;">打开同步冲突中心</button>
      </div>
      <p id="atlasPortabilityMsg" style="margin:0;font-size:.82rem;opacity:.9;">当前包含 ${state.tasks?.length || 0} 任务 · ${state.memories?.length || 0} 记忆 · ${state.habits?.length || 0} 习惯 · <a href="pricing.html" style="color:#67e8f9;font-weight:700;">查看订阅与算力配额</a></p>
    `;

    const msgEl = document.getElementById('atlasPortabilityMsg');
    const day = new Date().toISOString().slice(0, 10);

    document.getElementById('atlasExportJsonBtn')?.addEventListener('click', async () => {
      const payload = window.AtlasOS?.exportData ? await window.AtlasOS.exportData('json') : { bundle: state };
      downloadFile(`atlas-backup-${day}.json`, 'application/json', JSON.stringify(payload.bundle || payload, null, 2));
      if (msgEl) msgEl.textContent = `已导出 atlas-backup-${day}.json 全量快照。`;
    });

    document.getElementById('atlasExportMdBtn')?.addEventListener('click', () => {
      const st = window.AtlasOS?.getState ? window.AtlasOS.getState() : state;
      const md = [
        `# ATLAS Personal OS Export (${day})`,
        `## Tasks (${st.tasks?.length || 0})`,
        ...(st.tasks || []).map((t) => `- [${t.status === 'done' ? 'x' : ' '}] ${t.title} (${t.due_date || ''})`),
        `\n## Memories (${st.memories?.length || 0})`,
        ...(st.memories || []).map((m) => `- **${m.title}**: ${m.content || ''}`)
      ].join('\n');
      downloadFile(`atlas-vault-${day}.md`, 'text/markdown', md);
      if (msgEl) msgEl.textContent = `已导出 Markdown Vault (${day})。`;
    });

    document.getElementById('atlasExportCsvBtn')?.addEventListener('click', () => {
      const st = window.AtlasOS?.getState ? window.AtlasOS.getState() : state;
      const csv = ['title,status,priority,due_date', ...(st.tasks || []).map((t) => `"${String(t.title || '').replace(/"/g, '""')}",${t.status},${t.priority},${t.due_date || ''}`)].join('\n');
      downloadFile(`atlas-tasks-${day}.csv`, 'text/csv', csv);
    });

    document.getElementById('atlasExportIcsBtn')?.addEventListener('click', () => {
      const st = window.AtlasOS?.getState ? window.AtlasOS.getState() : state;
      const stamp = day.replace(/-/g, '');
      const events = (st.tasks || []).slice(0, 20).map((t, i) => [
        'BEGIN:VEVENT',
        `UID:atlas-task-${t.id || i}@atlas-os`,
        `DTSTART;VALUE=DATE:${stamp}`,
        `SUMMARY:${String(t.title || 'ATLAS Task').replace(/\n/g, ' ')}`,
        'END:VEVENT'
      ].join('\r\n'));
      const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ATLAS OS//Export//EN', ...events, 'END:VCALENDAR'].join('\r\n');
      downloadFile(`atlas-schedule-${day}.ics`, 'text/calendar', ics);
    });

    document.getElementById('atlasImportJsonInput')?.addEventListener('change', async (ev) => {
      const file = ev.target.files?.[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        if (window.AtlasOS?.importData) {
          window.AtlasOS.importData(parsed);
          if (msgEl) msgEl.textContent = `成功恢复备份文件「${file.name}」！`;
        }
      } catch (err) {
        if (msgEl) msgEl.textContent = `导入失败：${err?.message || 'JSON 格式无效'}`;
      }
    });

    document.getElementById('atlasOpenSyncDialogBtn')?.addEventListener('click', () => {
      window.AtlasHighCraft?.openSyncCenter?.();
    });
  }

  function syncDemoNoticesWithAuth() {
    const isSynced = Boolean(window.AtlasOS?.getSyncStatus?.()?.isAuthenticated);
    document.querySelectorAll('.page-demo-notice, .settings-notice, .knowledge-graph-note').forEach((el) => {
      el.hidden = isSynced;
    });
  }

  function bootWorkspaceHub() {
    syncDemoNoticesWithAuth();
    window.addEventListener('atlas:state-change', syncDemoNoticesWithAuth);
    window.addEventListener('atlas-os-state-changed', syncDemoNoticesWithAuth);
    if (document.getElementById('atlasLiveLifeMount') || document.getElementById('atlasPortabilityPanel')) return;
    const slug = getSlug();
    if (slug === 'home') mountHomeOrbitalHub();
    else if (slug === 'life' || slug.startsWith('life-')) mountLifeLiveWorkspace(slug);
    else if (['settings-privacy', 'settings-profile', 'settings-execution'].includes(slug)) {
      mountSettingsPortability(slug);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootWorkspaceHub);
  } else {
    bootWorkspaceHub();
  }

  window.AtlasFocusSound = SoundEngine;
})();
