(() => {
  const root = document.querySelector('.workflow-demo');
  if (!(root instanceof HTMLElement)) return;

  const steps = [...root.querySelectorAll('[data-workflow-step]')];
  const panels = [...root.querySelectorAll('[data-workflow-panel]')];
  const statusText = root.querySelector('[data-workflow-status]');
  const statusGroup = statusText?.parentElement;
  const confirmButton = root.querySelector('[data-workflow-confirm]');
  const deferButton = root.querySelector('[data-workflow-defer]');

  if (steps.length !== 5 || panels.length !== steps.length ||
      !(statusText instanceof HTMLElement) ||
      !(statusGroup instanceof HTMLElement) ||
      !(confirmButton instanceof HTMLButtonElement) ||
      !(deferButton instanceof HTMLButtonElement)) {
    console.error('The ATLAS workflow demo is missing a step, panel, or confirmation control.');
    return;
  }

  const setActiveStep = (activeIndex) => {
    steps.forEach((step, index) => {
      const active = index === activeIndex;
      step.classList.toggle('is-active', active);
      step.setAttribute('aria-pressed', String(active));
      panels[index].classList.toggle('is-active', active);
      panels[index].hidden = !active;
    });
  };

  const WORKFLOW_COPY = {
    'zh-CN': {
      title: '核对新版用户流程与产品评审待确认问题',
      notes: '由首页 5 步工作流演练确认生成',
      dueDate: '周五评审前',
      project: '产品评审',
      toastConfirmed: '已确认建议并写入工作台待办任务！',
      statusConfirmed: '已添加到工作台待办',
      toastDeferred: '已标记为暂不采用',
      statusDeferred: '已标记为暂不采用；没有更改工作台任务数据'
    },
    'zh-HK': {
      title: '核對新版用戶流程與產品評審待確認問題',
      notes: '由首頁 5 步工作流演練確認生成',
      dueDate: '週五評審前',
      project: '產品評審',
      toastConfirmed: '已確認建議並寫入工作台待辦任務！',
      statusConfirmed: '已加入工作台待辦',
      toastDeferred: '已標記為暫不採用',
      statusDeferred: '已標記為暫不採用；未更改工作台任務資料'
    },
    'zh-TW': {
      title: '核對新版使用者流程與產品評審待確認問題',
      notes: '由首頁 5 步工作流程演練確認產生',
      dueDate: '週五評審前',
      project: '產品評審',
      toastConfirmed: '已確認建議並寫入工作台待辦任務！',
      statusConfirmed: '已加入工作台待辦',
      toastDeferred: '已標記為暫不採用',
      statusDeferred: '已標記為暫不採用；未更動工作台任務資料'
    },
    en: {
      title: 'Verify updated onboarding flow and open review questions',
      notes: 'Created from the 5-step interactive homepage workflow demo',
      dueDate: 'Before Friday review',
      project: 'Product Review',
      toastConfirmed: 'Approved proposal and added task to your Workspace!',
      statusConfirmed: 'Added to workspace tasks',
      toastDeferred: 'Marked as deferred for now',
      statusDeferred: 'Deferred; your Workspace task data remains unchanged'
    },
    ja: {
      title: '新版ユーザーフローと製品レビュー未確認事項の照合',
      notes: 'トップページの 5 ステップワークフロー演習から生成',
      dueDate: '金曜レビュー前',
      project: '製品レビュー',
      toastConfirmed: '提案を承認し、ワークスペースのタスクに追加しました！',
      statusConfirmed: 'タスクを追加しました',
      toastDeferred: '今回は見送りとしてマークしました',
      statusDeferred: '保留中として記録しました（ワークスペースのデータは変更されていません）'
    },
    ko: {
      title: '신규 사용자 흐름 및 제품 리뷰 미확인 사항 점검',
      notes: '홈페이지 5단계 워크플로 데모에서 승인 생성됨',
      dueDate: '금요일 리뷰 전',
      project: '제품 리뷰',
      toastConfirmed: '제안을 승인하고 워크스페이스 할 일에 저장했습니다!',
      statusConfirmed: '워크스페이스에 작업을 추가했습니다',
      toastDeferred: '보류 상태로 표시했습니다',
      statusDeferred: '보류 처리되었습니다 (워크스페이스 작업 데이터는 변경되지 않음)'
    }
  };

  const getWorkflowCopy = () => {
    const lang = document.documentElement.lang || 'zh-CN';
    return WORKFLOW_COPY[lang] || WORKFLOW_COPY[lang.split('-')[0]] || WORKFLOW_COPY['zh-CN'];
  };

  const updateConfirmation = (nextState) => {
    const copy = getWorkflowCopy();
    if (nextState === 'confirmed' && !window.AtlasOS) return;
    statusText.dataset.state = nextState;
    statusGroup.classList.toggle('is-confirmed', nextState === 'confirmed');
    statusGroup.classList.toggle('is-deferred', nextState === 'deferred');
    if (nextState === 'confirmed') {
      if (window.AtlasOS) {
        window.AtlasOS.addTask({
          title: copy.title,
          notes: copy.notes,
          priority: 'high',
          due_date: copy.dueDate,
          project: copy.project,
          source: 'workflow_demo'
        });
        if (typeof window.AtlasOS.toast === 'function') {
          window.AtlasOS.toast(copy.toastConfirmed);
        }
      }
      statusText.textContent = copy.statusConfirmed;
    } else if (nextState === 'deferred') {
      if (window.AtlasOS && typeof window.AtlasOS.toast === 'function') {
        window.AtlasOS.toast(copy.toastDeferred);
      }
      statusText.textContent = copy.statusDeferred;
    }
    confirmButton.disabled = nextState !== 'waiting';
    deferButton.disabled = nextState !== 'waiting';
  };

  steps.forEach((step, index) => {
    step.addEventListener('click', () => setActiveStep(index));
  });
  // The state module loads asynchronously. Do not promise a save before it is ready.
  const enableSave = () => {
    confirmButton.disabled = !window.AtlasOS || statusText.dataset.state === 'deferred';
  };
  if (window.AtlasOS) enableSave();
  else window.addEventListener('atlas:state-ready', enableSave, { once: true });
  confirmButton.addEventListener('click', () => updateConfirmation('confirmed'));
  deferButton.addEventListener('click', () => updateConfirmation('deferred'));
})();
