(function () {
  'use strict';

  const list = document.getElementById('bmLeaderboardList');
  if (!list) return;

  const rows = Array.from(list.querySelectorAll('.bm-row'));
  const presetBtns = Array.from(document.querySelectorAll('[data-filter-preset]'));
  const vendorSelect = document.getElementById('bmVendorFilter');
  const searchInput = document.getElementById('bmSearchInput');
  const sortToggle = document.getElementById('bmSortToggle');
  const statusCount = document.getElementById('bmStatusCount');
  const emptyState = document.getElementById('bmEmptyState');
  const resetBtn = document.getElementById('bmResetFilters');

  const rawLang = (
    (window.ATLAS && window.ATLAS.Shell && window.ATLAS.Shell.currentLang) ||
    document.documentElement.lang ||
    'zh-cn'
  ).toLowerCase();
  const locale = rawLang.startsWith('zh-hk') ? 'zh-hk'
    : rawLang.startsWith('zh-tw') ? 'zh-tw'
    : rawLang.startsWith('ja') ? 'ja'
    : rawLang.startsWith('ko') ? 'ko'
    : rawLang.startsWith('en') ? 'en'
    : 'zh-cn';

  const COPY = {
    'zh-cn': {
      title: '模型跑分榜单 - ATLAS',
      heroTitle: '<span class="bm-hero-break">十九款模型</span> <span class="bm-hero-break">最新跑分榜单</span>',
      heroLead: '汇总十一家主流模型家族内部综合评测成绩（覆盖推理深度、代码工程、长上下文与工具协同），呈现从 Claude Fable 5.2 的 92 分到 GLM-5.3 的 55 分完整位次。',
      heroPrimary: '查看完整榜单',
      heroSecondary: '进入 Ask 对话测试',
      atlasFlagshipVendor: 'Atlas 旗舰自研',
      atlasDeepVendor: 'Atlas 深度推理',
      inHouseTag: '自研',
      stat1Label: '榜首最高得分',
      stat2Label: '参评模型总数',
      stat2Sub: '分数区间 55 至 92',
      stat3Label: '独立模型家族',
      stat3Sub: '海内外主力体系',
      stat4Label: 'Atlas 2 最高得分',
      stat4Sub: 'Atlas 2 Orvynt 位列第 11',
      boardTitle: '全量模型跑分榜与横向刻度',
      boardLead: '按 ATLAS 内部综合评测套装（推理深度、工程代码、长上下文检索与工具调用）得分从高到低排列，每个条目均标注所属厂商图标、实测总分与距榜首分差。',
      presetAll: '全部 19 款',
      presetAtlas: 'Atlas 自研',
      presetTop80: '80 分及以上',
      presetCn: '国产模型体系',
      searchPlaceholder: '搜索模型或厂商',
      sortDesc: '降序排列',
      sortAsc: '升序排列',
      scaleNote: '刻度基准 0 至 100 分 · ATLAS 内部综合评估',
      colRank: '位次',
      colModel: '模型与所属厂商',
      colBar: '得分刻度',
      colScore: '得分与分差',
      topBadge: '榜首',
      atlasBriefTitle: 'Atlas 2 自研引擎在本榜中的表现',
      atlasBriefCopy: 'Orvynt 稳定跻身 70 分以上阵营，负责旗舰 1M 长程推理；Astryv (~1B) 与 Kerovi (~4B) 主打本机 Apple Silicon 端侧零配额极速响应，未列入重型云端模型榜单。',
      closeTitle: '在同一工作台实测各家模型',
      closeDesc: '内置 Atlas 2 自研引擎并支持主流第三方模型密钥接入，按场景切换不同推理档位。',
      closePrimary: '打开 Ask 多模型对话',
      closeSecondary: '查看产品能力全景',
      countFmt: (n) => `当前显示 ${n} 款模型`,
      emptyMsg: '没有找到匹配当前筛选条件或关键词的模型记录。',
      resetBtn: '恢复全部 19 款'
    },
    'zh-hk': {
      title: '模型跑分榜單 - ATLAS',
      heroTitle: '<span class="bm-hero-break">十九款模型</span> <span class="bm-hero-break">最新跑分榜單</span>',
      heroLead: '匯總十一家主流模型家族內部綜合評測成績（涵蓋推理深度、代碼工程、長上下文與工具協同），呈現從 Claude Fable 5.2 的 92 分到 GLM-5.3 的 55 分完整位次。',
      heroPrimary: '查看完整榜單',
      heroSecondary: '進入 Ask 對話測試',
      atlasFlagshipVendor: 'Atlas 旗艦自研',
      atlasDeepVendor: 'Atlas 深度推理',
      inHouseTag: '自研',
      stat1Label: '榜首最高得分',
      stat2Label: '參評模型總數',
      stat2Sub: '分數區間 55 至 92',
      stat3Label: '獨立模型家族',
      stat3Sub: '海內外主力體系',
      stat4Label: 'Atlas 2 最高得分',
      stat4Sub: 'Atlas 2 Orvynt 位列第 11',
      boardTitle: '全量模型跑分榜與橫向刻度',
      boardLead: '按 ATLAS 內部綜合評測套裝得分由高至低排列，每個條目標註所屬廠商圖示、實測總分與距榜首分差。',
      presetAll: '全部 19 款',
      presetAtlas: 'Atlas 自研',
      presetTop80: '80 分及以上',
      presetCn: '國產模型體系',
      searchPlaceholder: '搜尋模型或廠商',
      sortDesc: '降序排列',
      sortAsc: '升序排列',
      scaleNote: '刻度基準 0 至 100 分 · ATLAS 內部綜合評估',
      colRank: '位次',
      colModel: '模型與所屬廠商',
      colBar: '得分刻度',
      colScore: '得分與分差',
      topBadge: '榜首',
      atlasBriefTitle: 'Atlas 2 自研引擎在本榜中的表現',
      atlasBriefCopy: 'Orvynt 穩定躋身 70 分以上陣營，負責旗艦 1M 長程推理；Astryv (~1B) 與 Kerovi (~4B) 主打本機 Apple Silicon 端側零配額極速響應。',
      closeTitle: '在同一工作台實測各家模型',
      closeDesc: '內置 Atlas 2 自研引擎並支援主流第三方模型密鑰接入，按場景切換推理檔位。',
      closePrimary: '開啟 Ask 多模型對話',
      closeSecondary: '查看產品能力全景',
      countFmt: (n) => `目前顯示 ${n} 款模型`,
      emptyMsg: '找不到符合目前篩選條件或關鍵詞的模型記錄。',
      resetBtn: '恢復全部 19 款'
    },
    'zh-tw': {
      title: '模型跑分榜單 - ATLAS',
      heroTitle: '<span class="bm-hero-break">十九款模型</span> <span class="bm-hero-break">最新跑分榜單</span>',
      heroLead: '彙總十一家主流模型家族內部綜合評測成績（涵蓋推理深度、程式工程、長上下文與工具協同），呈現從 Claude Fable 5.2 的 92 分到 GLM-5.3 的 55 分完整位次。',
      heroPrimary: '查看完整榜單',
      heroSecondary: '進入 Ask 對話測試',
      atlasFlagshipVendor: 'Atlas 旗艦自研',
      atlasDeepVendor: 'Atlas 深度推理',
      inHouseTag: '自研',
      stat1Label: '榜首最高得分',
      stat2Label: '參評模型總數',
      stat2Sub: '分數區間 55 至 92',
      stat3Label: '獨立模型家族',
      stat3Sub: '海內外主力體系',
      stat4Label: 'Atlas 2 最高得分',
      stat4Sub: 'Atlas 2 Orvynt 位列第 11',
      boardTitle: '全量模型跑分榜與橫向刻度',
      boardLead: '依 ATLAS 內部綜合評測套件得分由高至低排列，每個條目標註所屬廠商圖示、實測總分與距榜首分差。',
      presetAll: '全部 19 款',
      presetAtlas: 'Atlas 自研',
      presetTop80: '80 分及以上',
      presetCn: '國產模型體系',
      searchPlaceholder: '搜尋模型或廠商',
      sortDesc: '降序排列',
      sortAsc: '升序排列',
      scaleNote: '刻度基準 0 至 100 分 · ATLAS 內部綜合評估',
      colRank: '位次',
      colModel: '模型與所屬廠商',
      colBar: '得分刻度',
      colScore: '得分與分差',
      topBadge: '榜首',
      atlasBriefTitle: 'Atlas 2 自研引擎在本榜中的表現',
      atlasBriefCopy: 'Orvynt 穩定躋身 70 分以上陣營，負責旗艦 1M 長程推理；Astryv (~1B) 與 Kerovi (~4B) 主打本機 Apple Silicon 端側零配額極速回應。',
      closeTitle: '在同一工作台實測各家模型',
      closeDesc: '內建 Atlas 2 自研引擎並支援主流第三方模型金鑰接入，依情境切換推理檔位。',
      closePrimary: '開啟 Ask 多模型對話',
      closeSecondary: '查看產品能力全景',
      countFmt: (n) => `目前顯示 ${n} 款模型`,
      emptyMsg: '沒有找到符合目前篩選條件或關鍵字的模型記錄。',
      resetBtn: '恢復全部 19 款'
    },
    en: {
      title: 'Model Benchmarks - ATLAS',
      heroTitle: '<span class="bm-hero-break">19 Models</span> <span class="bm-hero-break">Benchmark Leaderboard</span>',
      heroLead: 'Internal composite evaluation across 11 model families (reasoning depth, software engineering, long-context synthesis, and tool execution) — from Claude Fable 5.2 at 92 to GLM-5.3 at 55.',
      heroPrimary: 'View Leaderboard',
      heroSecondary: 'Test in Ask Workspace',
      atlasFlagshipVendor: 'Atlas Flagship Engine',
      atlasDeepVendor: 'Atlas Deep Reasoning',
      inHouseTag: 'In-House',
      stat1Label: 'Top Score',
      stat2Label: 'Evaluated Models',
      stat2Sub: 'Score range 55 – 92',
      stat3Label: 'Model Families',
      stat3Sub: 'Global & domestic ecosystems',
      stat4Label: 'Atlas 2 Best Score',
      stat4Sub: 'Atlas 2 Orvynt ranked #11',
      boardTitle: 'Full Leaderboard & Scale',
      boardLead: 'Ranked highest to lowest on the ATLAS internal composite benchmark suite, showing vendor badge, composite score, and delta vs. #1.',
      presetAll: 'All 19',
      presetAtlas: 'Atlas In-House',
      presetTop80: 'Score 80+',
      presetCn: 'Chinese Ecosystem',
      searchPlaceholder: 'Search model or vendor',
      sortDesc: 'Highest First',
      sortAsc: 'Lowest First',
      scaleNote: '0–100 Scale · ATLAS Internal Suite',
      colRank: 'Rank',
      colModel: 'Model & Vendor',
      colBar: 'Score Scale',
      colScore: 'Score / Delta',
      topBadge: '#1',
      atlasBriefTitle: 'How Atlas 2 In-House Engines Rank',
      atlasBriefCopy: 'Orvynt reaches 72 points for 1M-context flagship synthesis. Astryv (~1B) and Kerovi (~4B) focus on zero-quota Apple Silicon on-device speed and are excluded from heavy cloud rankings.',
      closeTitle: 'Compare Every Engine Inside One Workspace',
      closeDesc: 'Switch between Atlas 2 engines and 8+ BYOK channels with 6 discrete reasoning depths inside Ask.',
      closePrimary: 'Open Ask Workspace',
      closeSecondary: 'Explore Product Architecture',
      countFmt: (n) => `Showing ${n} models`,
      emptyMsg: 'No models match your current filter or search query.',
      resetBtn: 'Reset All 19'
    },
    ja: {
      title: 'モデルベンチマーク - ATLAS',
      heroTitle: '<span class="bm-hero-break">19 モデル</span> <span class="bm-hero-break">ベンチマーク順位表</span>',
      heroLead: '主要 11 モデルファミリーの社内総合評価スコア（推論深度・コード生成・長文脈統合・ツール実行）。Claude Fable 5.2 の 92 点から GLM-5.3 の 55 点までを網羅します。',
      heroPrimary: '順位表を見る',
      heroSecondary: 'Ask で試す',
      atlasFlagshipVendor: 'Atlas 自社フラッグシップ',
      atlasDeepVendor: 'Atlas 深度推論',
      inHouseTag: '自社開発',
      stat1Label: '最高スコア',
      stat2Label: '評価モデル数',
      stat2Sub: 'スコア帯 55〜92',
      stat3Label: 'モデルファミリー',
      stat3Sub: '国内外の主要体系',
      stat4Label: 'Atlas 2 最高スコア',
      stat4Sub: 'Atlas 2 Orvynt が 11 位',
      boardTitle: '全モデルスコア一覧',
      boardLead: 'ATLAS 総合評価スイートのスコア順に表示。各モデルのベンダーアイコン、総合点、首位との差を確認できます。',
      presetAll: '全 19 モデル',
      presetAtlas: 'Atlas 自社開発',
      presetTop80: '80 点以上',
      presetCn: '中国系モデル',
      searchPlaceholder: 'モデル・ベンダーを検索',
      sortDesc: '降順',
      sortAsc: '昇順',
      scaleNote: '0–100 スケール · ATLAS 社内評価',
      colRank: '順位',
      colModel: 'モデルとベンダー',
      colBar: 'スコアバー',
      colScore: 'スコア / 差',
      topBadge: '首位',
      atlasBriefTitle: 'Atlas 2 自社エンジンの位置づけ',
      atlasBriefCopy: 'Orvynt は 1M 文脈のフラッグシップ推論で 72 点を記録。Astryv (~1B) と Kerovi (~4B) は Apple Silicon 端末内・消費ゼロの高速応答に特化しています。',
      closeTitle: 'ひとつのワークスペースで各社モデルを実測',
      closeDesc: 'Atlas 2 自社エンジンと主要 BYOK チャネルを 6 段階の推論深度で切り替えられます。',
      closePrimary: 'Ask 会話を開く',
      closeSecondary: '製品機能を見る',
      countFmt: (n) => `${n} モデルを表示中`,
      emptyMsg: '条件に一致するモデルが見つかりませんでした。',
      resetBtn: '全 19 モデルを表示'
    },
    ko: {
      title: '모델 벤치마크 순위 - ATLAS',
      heroTitle: '<span class="bm-hero-break">19개 모델</span> <span class="bm-hero-break">벤치마크 리더보드</span>',
      heroLead: '11개 주요 모델 패밀리의 내부 종합 평가 점수(추론 깊이, 코드 엔지니어링, 긴 컨텍스트 통합, 도구 실행). Claude Fable 5.2(92점)부터 GLM-5.3(55점)까지 한눈에 비교하세요.',
      heroPrimary: '전체 순위 보기',
      heroSecondary: 'Ask에서 테스트',
      atlasFlagshipVendor: 'Atlas 플래그십 자체 모델',
      atlasDeepVendor: 'Atlas 심층 추론',
      inHouseTag: '자체 개발',
      stat1Label: '최고 점수',
      stat2Label: '평가 모델 수',
      stat2Sub: '점수 구간 55 – 92',
      stat3Label: '독립 모델 패밀리',
      stat3Sub: '글로벌 및 중국 주요 생태계',
      stat4Label: 'Atlas 2 최고 점수',
      stat4Sub: 'Atlas 2 Orvynt 11위',
      boardTitle: '전체 모델 순위표',
      boardLead: 'ATLAS 내부 종합 평가 기준 높은 점수순으로 정렬되며, 벤더 아이콘, 종합 점수 및 1위와의 격차를 표시합니다.',
      presetAll: '전체 19개',
      presetAtlas: 'Atlas 자체 모델',
      presetTop80: '80점 이상',
      presetCn: '중국 모델 체계',
      searchPlaceholder: '모델 또는 벤더 검색',
      sortDesc: '높은 순',
      sortAsc: '낮은 순',
      scaleNote: '0–100 기준 · ATLAS 내부 종합 평가',
      colRank: '순위',
      colModel: '모델 및 벤더',
      colBar: '점수 스케일',
      colScore: '점수 / 격차',
      topBadge: '1위',
      atlasBriefTitle: 'Atlas 2 자체 엔진 포지셔닝',
      atlasBriefCopy: 'Orvynt는 1M 컨텍스트 플래그십 추론으로 72점을 기록했습니다. Astryv(~1B)와 Kerovi(~4B)는 Apple Silicon 온디바이스 0 소모 초고속 응답을 담당합니다.',
      closeTitle: '하나의 워크스페이스에서 모든 모델 비교',
      closeDesc: 'Atlas 2 자체 엔진과 주요 BYOK 채널을 6단계 추론 깊이로 전환해 보세요.',
      closePrimary: 'Ask 대화 열기',
      closeSecondary: '제품 전체 보기',
      countFmt: (n) => `${n}개 모델 표시 중`,
      emptyMsg: '현재 필터 또는 검색어와 일치하는 모델이 없습니다.',
      resetBtn: '전체 19개 복원'
    }
  };

  const t = COPY[locale] || COPY['zh-cn'];
  if (locale !== 'zh-cn') {
    document.title = t.title;
    document.querySelectorAll('[data-bm]').forEach((el) => {
      const key = el.dataset.bm;
      if (!key || t[key] == null) return;
      if (key === 'heroTitle') el.innerHTML = t[key];
      else el.textContent = t[key];
    });
    if (searchInput) searchInput.placeholder = t.searchPlaceholder;
    if (sortToggle) sortToggle.textContent = t.sortDesc;
    if (emptyState) {
      const span = emptyState.querySelector('span');
      if (span) span.textContent = t.emptyMsg;
    }
    if (resetBtn) resetBtn.textContent = t.resetBtn;
  }

  const state = {
    preset: 'all',
    vendor: 'all',
    query: '',
    sortAsc: false
  };

  function applyFilters() {
    const query = state.query.trim().toLowerCase();
    let visibleCount = 0;

    const ordered = rows.slice().sort((a, b) => {
      const scoreA = Number(a.dataset.score || 0);
      const scoreB = Number(b.dataset.score || 0);
      return state.sortAsc ? scoreA - scoreB : scoreB - scoreA;
    });

    const fragment = document.createDocumentFragment();
    ordered.forEach((row) => {
      const score = Number(row.dataset.score || 0);
      const vendor = row.dataset.vendor || '';
      const group = row.dataset.group || '';
      const searchText = (row.dataset.name || '').toLowerCase();

      let matchPreset = true;
      if (state.preset === 'atlas') matchPreset = vendor === 'atlas';
      else if (state.preset === 'top80') matchPreset = score >= 80;
      else if (state.preset === 'cn') matchPreset = group === 'cn';

      const matchVendor = state.vendor === 'all' || vendor === state.vendor;
      const matchQuery = !query || searchText.includes(query);

      const show = matchPreset && matchVendor && matchQuery;
      row.hidden = !show;
      if (show) visibleCount += 1;
      fragment.appendChild(row);
    });

    list.appendChild(fragment);
    if (statusCount) {
      statusCount.textContent = t.countFmt(visibleCount);
    }
    if (emptyState) {
      emptyState.hidden = visibleCount > 0;
    }
  }

  presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.preset = btn.dataset.filterPreset || 'all';
      presetBtns.forEach((item) => {
        item.setAttribute('aria-pressed', String(item === btn));
      });
      if (state.preset === 'atlas' && vendorSelect) {
        state.vendor = 'all';
        vendorSelect.value = 'all';
      }
      applyFilters();
    });
  });

  if (vendorSelect) {
    vendorSelect.addEventListener('change', () => {
      state.vendor = vendorSelect.value || 'all';
      if (state.vendor !== 'all') {
        state.preset = 'all';
        presetBtns.forEach((item) => {
          item.setAttribute('aria-pressed', String(item.dataset.filterPreset === 'all'));
        });
      }
      applyFilters();
    });
  }

  if (searchInput) {
    searchInput.addEventListener('input', () => {
      state.query = searchInput.value || '';
      applyFilters();
    });
  }

  if (sortToggle) {
    sortToggle.addEventListener('click', () => {
      state.sortAsc = !state.sortAsc;
      sortToggle.setAttribute('aria-pressed', String(state.sortAsc));
      sortToggle.textContent = state.sortAsc ? t.sortAsc : t.sortDesc;
      applyFilters();
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      state.preset = 'all';
      state.vendor = 'all';
      state.query = '';
      state.sortAsc = false;
      presetBtns.forEach((item) => {
        item.setAttribute('aria-pressed', String(item.dataset.filterPreset === 'all'));
      });
      if (vendorSelect) vendorSelect.value = 'all';
      if (searchInput) searchInput.value = '';
      if (sortToggle) {
        sortToggle.setAttribute('aria-pressed', 'false');
        sortToggle.textContent = t.sortDesc;
      }
      applyFilters();
    });
  }

  applyFilters();
})();
