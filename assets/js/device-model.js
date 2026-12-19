(function (window, document) {
  'use strict';

  const stage = document.querySelector('[data-phone-stage]');
  const viewer = stage?.querySelector('[data-phone-model]');

  if (!(stage instanceof HTMLElement) || !(viewer instanceof HTMLElement)) {
    return;
  }

  const LOCALES = {
    'zh-CN': {
      duo: {
        label: 'iPhone Duo',
        alt: 'iPhone Duo 标准折叠屏上运行的 ATLAS 双屏工作台',
        kicker: 'ATLAS · 多端硬件协同',
        headlineFirst: '合上轻装，',
        headlineSecond: '展开从容。',
        description: '查看折叠屏（iPhone Duo）形态下的界面布局；iOS 端涵盖 iPhone、iPhone Duo 与 iPad，具体推出时间依据 Apple 审批进度而定。',
        readyHint: '可拖动旋转查看 3D 设备形态 · 点击播放折叠演示',
        loadErrorHint: '3D 模型暂不可用 · 当前显示标准机型预览'
      },
      'iphone-18-pro-max': {
        label: 'iPhone 18 Pro Max',
        alt: '手机模型，屏幕展示 ATLAS 移动工作台界面',
        kicker: 'ATLAS · 移动体验',
        headlineFirst: '重要的事，',
        headlineSecond: '随时在手边。',
        description: '查看移动工作台的界面布局；macOS 桌面端现已开放下载，iOS 端（iPhone / iPhone Duo / iPad）上线时间视审批而定。',
        readyHint: '可拖动旋转查看 3D 设备形态',
        textureErrorHint: 'ATLAS 屏幕贴图暂不可用 · 仍可旋转查看'
      },
      decompressing: (l) => `正在下载并解压 ${l} 三维模型…`,
      fallbackRaw: (l) => `压缩模型不可用，正在加载 ${l} 原始模型…`,
      loading: (l) => `正在加载 ${l} 三维模型…`,
      progress: (l, p) => `正在加载 ${l} 三维模型 ${p}%…`,
      retryRaw: (l) => `压缩模型加载失败，正在重试 ${l} 原始模型…`,
      unavailable: (l) => `${l} 3D 模型暂不可用 · 当前显示静态预览`
    },
    'zh-HK': {
      duo: {
        label: 'iPhone Duo',
        alt: 'iPhone Duo 標準摺疊屏上運行的 ATLAS 雙屏工作台',
        kicker: 'ATLAS · 多端硬件協同',
        headlineFirst: '合上輕裝，',
        headlineSecond: '展開從容。',
        description: '預覽摺疊屏（iPhone Duo）形態下的介面佈局；iOS 端涵蓋 iPhone、iPhone Duo 與 iPad，具體推出時間視 Apple 審批時間而定。',
        readyHint: '可拖動旋轉預覽 3D 裝置形態 · 點擊播放摺疊示範',
        loadErrorHint: '3D 模型暫不可用 · 目前顯示標準機型預覽'
      },
      'iphone-18-pro-max': {
        label: 'iPhone 18 Pro Max',
        alt: '手機模型，螢幕展示 ATLAS 流動工作台介面',
        kicker: 'ATLAS · 流動體驗',
        headlineFirst: '重要的事，',
        headlineSecond: '隨時在手邊。',
        description: '預覽流動工作台的介面佈局；macOS 桌面端現已開放下載，iOS 端（iPhone / iPhone Duo / iPad）上線時間視審批而定。',
        readyHint: '可拖動旋轉檢視 3D 裝置形態',
        textureErrorHint: 'ATLAS 螢幕貼圖暫不可用 · 仍可旋轉預覽'
      },
      decompressing: (l) => `正在下載並解壓 ${l} 3D 模型…`,
      fallbackRaw: (l) => `壓縮模型暫不可用，正在載入 ${l} 原始模型…`,
      loading: (l) => `正在載入 ${l} 3D 模型…`,
      progress: (l, p) => `正在載入 ${l} 3D 模型 ${p}%…`,
      retryRaw: (l) => `壓縮模型載入失敗，正在重試 ${l} 原始模型…`,
      unavailable: (l) => `${l} 3D 模型暫不可用 · 目前顯示靜態預覽`
    },
    'zh-TW': {
      duo: {
        label: 'iPhone Duo',
        alt: 'iPhone Duo 標準摺疊機上執行的 ATLAS 雙螢幕工作台',
        kicker: 'ATLAS · 跨裝置硬體協同',
        headlineFirst: '闔上輕裝，',
        headlineSecond: '展開從容。',
        description: '檢視摺疊螢幕（iPhone Duo）形態下的介面佈局；iOS 端涵蓋 iPhone、iPhone Duo 與 iPad，推出時間將依 Apple 審核時間而定。',
        readyHint: '可拖曳旋轉檢視 3D 裝置形態 · 點擊播放摺疊展示',
        loadErrorHint: '3D 模型暫不可用 · 目前顯示標準機型預覽'
      },
      'iphone-18-pro-max': {
        label: 'iPhone 18 Pro Max',
        alt: '手機模型，螢幕展示 ATLAS 行動工作台介面',
        kicker: 'ATLAS · 行動體驗',
        headlineFirst: '重要的事，',
        headlineSecond: '隨時在手邊。',
        description: '檢視行動工作台的介面佈局；macOS 桌面端現已開放下載，iOS 端（iPhone / iPhone Duo / iPad）上線時間依審核時間而定。',
        readyHint: '可拖曳旋轉檢視 3D 裝置形態',
        textureErrorHint: 'ATLAS 螢幕貼圖暫不可用 · 仍可旋轉檢視'
      },
      decompressing: (l) => `正在下載並解壓縮 ${l} 3D 模型…`,
      fallbackRaw: (l) => `壓縮模型不可用，正在載入 ${l} 原始模型…`,
      loading: (l) => `正在載入 ${l} 3D 模型…`,
      progress: (l, p) => `正在載入 ${l} 3D 模型 ${p}%…`,
      retryRaw: (l) => `壓縮模型載入失敗，正在重試 ${l} 原始模型…`,
      unavailable: (l) => `${l} 3D 模型暫不可用 · 目前顯示靜態預覽`
    },
    en: {
      duo: {
        label: 'Foldable View',
        alt: 'Foldable Apple iPhone Duo showing ATLAS dual-screen layout',
        kicker: 'ATLAS · MULTI-FORM WORKSPACE',
        headlineFirst: 'Compact when folded,',
        headlineSecond: 'expansive when open.',
        description: 'See how ATLAS adapts across foldable outer and inner screens (iPhone Duo). iOS support covers iPhone, iPhone Duo, and iPad; launch timing depends on Apple approval.',
        readyHint: 'Drag to orbit · Click to play fold animation',
        loadErrorHint: '3D view unavailable · Showing standard device preview'
      },
      'iphone-18-pro-max': {
        label: 'iPhone View',
        alt: 'iPhone 18 Pro Max displaying the ATLAS mobile workspace screen',
        kicker: 'ATLAS · MOBILE WORKSPACE',
        headlineFirst: 'Everything essential,',
        headlineSecond: 'always within reach.',
        description: 'Inspect how your workspace adapts on iPhone. ATLAS for macOS is ready to download; iOS (iPhone, iPhone Duo, iPad) launches subject to Apple approval.',
        readyHint: 'Drag to orbit 3D hardware view',
        textureErrorHint: 'Screen texture unavailable · Model can still orbit'
      },
      decompressing: (l) => `Downloading & decompressing ${l} 3D model…`,
      fallbackRaw: (l) => `Compressed model unavailable, loading raw ${l} model…`,
      loading: (l) => `Loading ${l} 3D model…`,
      progress: (l, p) => `Loading ${l} 3D model ${p}%…`,
      retryRaw: (l) => `Compressed load failed, retrying raw ${l} model…`,
      unavailable: (l) => `${l} 3D preview unavailable · Showing static image`
    },
    ja: {
      duo: {
        label: 'フォルダブル表示',
        alt: '内外スクリーンに ATLAS 画面を表示する iPhone Duo モデル',
        kicker: 'ATLAS · マルチフォーム表示',
        headlineFirst: '閉じれば軽快、',
        headlineSecond: '開けば余裕。',
        description: 'フォルダブル（iPhone Duo）形態における画面レイアウトです。iOS 版は iPhone・iPhone Duo・iPad に対応予定で、発売時期は Apple の承認スケジュールによります。',
        readyHint: 'ドラッグで回転表示 · クリックで開閉アニメ再生',
        loadErrorHint: '3D 表示が利用できません · 標準デバイス画像を表示中'
      },
      'iphone-18-pro-max': {
        label: 'iPhone 表示',
        alt: 'ATLAS モバイルワークスペースを表示する iPhone 18 Pro Max モデル',
        kicker: 'ATLAS · モバイル体験',
        headlineFirst: '大切なことを、',
        headlineSecond: 'いつでも手元に。',
        description: 'モバイルワークスペースのレイアウトです。macOS 版は今すぐダウンロード可能、iOS 版（iPhone / iPhone Duo / iPad）は承認時期に準じます。',
        readyHint: 'ドラッグで 3D モデルを回転表示',
        textureErrorHint: 'スクリーンテクスチャを読み込めません · 回転表示は可能です'
      },
      decompressing: (l) => `${l} 3D モデルをダウンロード・展開中…`,
      fallbackRaw: (l) => `圧縮モデルが利用できないため ${l} 元データを読み込み中…`,
      loading: (l) => `${l} 3D モデルを読み込み中…`,
      progress: (l, p) => `${l} 3D モデルを読み込み中 ${p}%…`,
      retryRaw: (l) => `圧縮モデルの読み込みに失敗したため ${l} 元データを再試行中…`,
      unavailable: (l) => `${l} 3D モデルを利用できません · 静止プレビューを表示中`
    },
    ko: {
      duo: {
        label: '폴더블 보기',
        alt: '내외부 화면에 ATLAS UI를 표시하는 iPhone Duo 모델',
        kicker: 'ATLAS · 멀티 폼팩터',
        headlineFirst: '접으면 가볍게,',
        headlineSecond: '펼치면 여유롭게.',
        description: '폴더블(iPhone Duo) 폼팩터의 인터페이스 레이아웃입니다. iOS 버전은 iPhone, iPhone Duo, iPad를 포함하며 출시 시기는 Apple 심사 일정에 따라 결정됩니다.',
        readyHint: '드래그하여 회전 · 클릭해 폴딩 애니메이션 재생',
        loadErrorHint: '3D 모델을 불러올 수 없습니다 · 표준 기기 프리뷰 표시 중'
      },
      'iphone-18-pro-max': {
        label: 'iPhone 보기',
        alt: 'ATLAS 모바일 워크스페이스를 표시하는 iPhone 18 Pro Max 모델',
        kicker: 'ATLAS · 모바일 경험',
        headlineFirst: '중요한 일은,',
        headlineSecond: '언제나 손끝에.',
        description: '모바일 워크스페이스 레이아웃입니다. macOS 버전은 지금 다운로드할 수 있으며, iOS(iPhone / iPhone Duo / iPad)는 심사 일정에 맞춰 출시됩니다.',
        readyHint: '드래그하여 3D 모델 회전 보기',
        textureErrorHint: '화면 텍스처를 불러올 수 없지만 회전은 가능합니다'
      },
      decompressing: (l) => `${l} 3D 모델 다운로드 및 압축 해제 중…`,
      fallbackRaw: (l) => `압축 모델을 사용할 수 없어 ${l} 원본 모델을 불러오는 중…`,
      loading: (l) => `${l} 3D 모델을 불러오는 중…`,
      progress: (l, p) => `${l} 3D 모델 불러오는 중 ${p}%…`,
      retryRaw: (l) => `압축 모델 로드 실패로 ${l} 원본 모델을 다시 시도하는 중…`,
      unavailable: (l) => `${l} 3D 프리뷰를 사용할 수 없습니다 · 정적 이미지 표시 중`
    }
  };

  const lang = document.documentElement.lang || 'zh-CN';
  const loc = LOCALES[lang] || LOCALES[lang.split('-')[0]] || LOCALES['zh-CN'];
  const texMap = { 'zh-HK': '-hk', 'zh-TW': '-tw', en: '-en', ja: '-ja', ko: '-ko' };
  const texSuffix = texMap[lang] || texMap[lang.split('-')[0]] || '';

  const models = {
    duo: {
      id: 'duo',
      ...loc.duo,
      src: 'assets/models/apple-iphone-duo-fold-star-white.glb',
      compressedSrc: 'assets/models/apple-iphone-duo-fold-star-white.glb.gz',
      animationName: 'open-close',
      cameraOrbit: '0deg 75deg 145%',
      fieldOfView: '32deg'
    },
    'iphone-18-pro-max': {
      id: 'iphone-18-pro-max',
      ...loc['iphone-18-pro-max'],
      src: 'assets/models/atlas-iphone-18-pro-max-burgundy.glb',
      compressedSrc: 'assets/models/atlas-iphone-18-pro-max-burgundy.glb.gz',
      screenMaterialName: 'COLOUR_Cherry_Screen',
      screenTexture: `assets/img/atlas-iphone-screen${texSuffix}.jpg`,
      cameraOrbit: '0deg 75deg 115%',
      fieldOfView: '28deg'
    }
  };

  const modelButtons = Array.from(stage.querySelectorAll('[data-phone-choice]'));
  const fallbackViews = Array.from(stage.querySelectorAll('[data-phone-fallback]'));
  const kicker = stage.querySelector('[data-phone-kicker]');
  const headlineFirst = stage.querySelector('[data-phone-headline-first]');
  const headlineSecond = stage.querySelector('[data-phone-headline-second]');
  const description = stage.querySelector('[data-phone-description]');
  const hint = stage.querySelector('[data-phone-hint]');
  const toggle = stage.querySelector('[data-phone-animation-toggle]');
  const modelViewerRuntime = 'https://cdn.jsdelivr.net/npm/@google/model-viewer@4.1.0/dist/model-viewer.min.js';
  const modelViewerIntegrity = 'sha384-T4vc5AP9W2o3EVVQC6Is5mbKqFE2eysxg1XHwaZLquK0SjtY+4cLHoN3j1mK/MmB';
  let activeModel = models[viewer.dataset.modelKind];
  let selectionVersion = 0;
  let sourceRequestVersion = -1;
  let activeModelObjectUrl = null;
  let rawFallbackVersion = -1;
  let isInView = false;
  let isLoadingRuntime = false;
  let hasFoldAnimation = false;
  let isAnimationPlaying = false;
  const staleObjectUrls = new Set();

  if (!activeModel || !modelButtons.length || !toggle) {
    console.error('The iPhone model selector markup is incomplete.');
    return;
  }

  function setToggleState(isPlaying) {
    isAnimationPlaying = isPlaying;
    toggle.setAttribute('aria-pressed', String(isPlaying));
    toggle.textContent = isPlaying
      ? toggle.dataset.pauseLabel
      : toggle.dataset.playLabel;
  }

  function updateModelCopy() {
    if (kicker) kicker.textContent = activeModel.kicker;
    if (headlineFirst) headlineFirst.textContent = activeModel.headlineFirst;
    if (headlineSecond) headlineSecond.textContent = activeModel.headlineSecond;
    if (description) description.textContent = activeModel.description;

    modelButtons.forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.phoneChoice === activeModel.id));
    });
    fallbackViews.forEach((fallback) => {
      fallback.hidden = fallback.dataset.phoneFallback !== activeModel.id;
    });
  }

  function updateViewerAttributes() {
    viewer.dataset.modelKind = activeModel.id;
    viewer.dataset.modelSrc = activeModel.src;
    viewer.setAttribute('alt', activeModel.alt);
    viewer.setAttribute('camera-orbit', activeModel.cameraOrbit);
    viewer.setAttribute('field-of-view', activeModel.fieldOfView);

    if (activeModel.animationName) {
      viewer.setAttribute('data-animation-name', activeModel.animationName);
    } else {
      viewer.removeAttribute('data-animation-name');
    }
  }

  function isCurrentSelection(model, version) {
    return selectionVersion === version &&
      activeModel === model &&
      viewer.dataset.modelSrc === model.src;
  }

  function releaseStaleObjectUrls() {
    staleObjectUrls.forEach((url) => URL.revokeObjectURL(url));
    staleObjectUrls.clear();
  }

  async function loadSelectedModel(model, version) {
    if (!isCurrentSelection(model, version) || sourceRequestVersion === version) return;
    sourceRequestVersion = version;
    rawFallbackVersion = -1;

    let source = model.src;
    if (typeof window.DecompressionStream === 'function' && model.compressedSrc) {
      if (hint) hint.textContent = loc.decompressing(model.label);
      try {
        const response = await fetch(model.compressedSrc);
        if (!response.ok || !response.body) {
          throw new Error(`Compressed model request failed: ${response.status}`);
        }

        const contentEncoding = response.headers.get('content-encoding') || '';
        const decompressed = /\bgzip\b/i.test(contentEncoding)
          ? await response.blob()
          : await new Response(
            response.body.pipeThrough(new window.DecompressionStream('gzip'))
          ).blob();
        if (!isCurrentSelection(model, version)) return;
        source = URL.createObjectURL(new Blob([decompressed], { type: 'model/gltf-binary' }));
      } catch (error) {
        if (!isCurrentSelection(model, version)) return;
        console.warn(`Could not load the compressed ${model.label} model; using the original GLB.`, error);
        if (hint) hint.textContent = loc.fallbackRaw(model.label);
      }
    }

    if (!isCurrentSelection(model, version)) {
      if (source.startsWith('blob:')) URL.revokeObjectURL(source);
      return;
    }

    if (activeModelObjectUrl && activeModelObjectUrl !== source) {
      staleObjectUrls.add(activeModelObjectUrl);
    }
    activeModelObjectUrl = source.startsWith('blob:') ? source : null;
    viewer.dataset.loadedModelKind = model.id;
    viewer.setAttribute('src', source);
  }

  async function applyScreenTexture(model, version) {
    if (!model.screenMaterialName) return true;

    const scene = viewer.model;
    if (!scene) {
      throw new Error('The selected phone model scene is not ready.');
    }

    const screenMaterial = scene.materials.find(
      (material) => material.name === model.screenMaterialName
    );
    if (!screenMaterial?.emissiveTexture) {
      throw new Error('The selected phone model screen material is unavailable.');
    }

    const screenTexture = await viewer.createTexture(model.screenTexture);
    if (!isCurrentSelection(model, version)) return false;
    screenMaterial.emissiveTexture.setTexture(screenTexture);
    return true;
  }

  function setModelReady(model, message = model.readyHint) {
    stage.classList.add('is-model-ready');
    hasFoldAnimation = Boolean(
      model.animationName &&
      Array.from(viewer.availableAnimations || []).includes(model.animationName)
    );

    if (hasFoldAnimation) {
      viewer.animationName = model.animationName;
      viewer.pause();
      viewer.currentTime = 0;
      toggle.hidden = false;
      toggle.disabled = false;
      setToggleState(false);
    } else {
      toggle.hidden = true;
      toggle.disabled = true;
      setToggleState(false);
    }

    if (hint) hint.textContent = message;
  }

  async function handleModelLoad() {
    const model = activeModel;
    const version = selectionVersion;
    if (viewer.dataset.loadedModelKind !== model.id) return;
    if (viewer.getAttribute('src') !== (activeModelObjectUrl || model.src)) return;

    try {
      const textureApplied = await applyScreenTexture(model, version);
      if (!textureApplied || !isCurrentSelection(model, version)) return;
      setModelReady(model);
      releaseStaleObjectUrls();
    } catch (error) {
      if (!isCurrentSelection(model, version)) return;
      console.error(`Could not apply the ${model.label} screen preview.`, error);
      setModelReady(model, model.textureErrorHint || model.loadErrorHint);
      releaseStaleObjectUrls();
    }
  }

  function selectModel(modelId) {
    const nextModel = models[modelId];
    if (!nextModel || nextModel === activeModel) return;

    activeModel = nextModel;
    selectionVersion += 1;
    sourceRequestVersion = -1;
    stage.classList.remove('is-model-ready');
    hasFoldAnimation = false;
    viewer.dataset.loadedModelKind = '';
    setToggleState(false);
    updateModelCopy();
    updateViewerAttributes();

    toggle.hidden = !activeModel.animationName;
    toggle.disabled = true;
    toggle.textContent = activeModel.animationName
      ? toggle.dataset.loadingLabel
      : toggle.dataset.unavailableLabel;
    if (hint) hint.textContent = loc.loading(activeModel.label);

    if (customElements.get('model-viewer') && typeof viewer.pause === 'function') {
      viewer.pause();
    }
    if (isInView) {
      loadModelViewer();
    }
  }

  function loadModelViewer() {
    if (!activeModel.src || !isInView || document.hidden) return;

    if (customElements.get('model-viewer')) {
      loadSelectedModel(activeModel, selectionVersion);
      return;
    }

    if (isLoadingRuntime) return;
    isLoadingRuntime = true;

    const script = document.createElement('script');
    script.type = 'module';
    script.src = modelViewerRuntime;
    script.integrity = modelViewerIntegrity;
    script.crossOrigin = 'anonymous';
    let runtimeLoaded = false;
    const handleRuntimeFail = (event) => {
      if (runtimeLoaded) return;
      runtimeLoaded = true;
      window.clearTimeout(runtimeTimer);
      isLoadingRuntime = false;
      hasFoldAnimation = false;
      toggle.disabled = true;
      toggle.textContent = toggle.dataset.unavailableLabel;
      console.error('Could not load the 3D viewer; keeping the static phone preview.', event);
      if (hint) hint.textContent = loc.unavailable(activeModel.label);
    };
    const runtimeTimer = window.setTimeout(() => {
      if (!customElements.get('model-viewer')) {
        handleRuntimeFail(new Error('model-viewer runtime load timeout'));
      }
    }, 15000);
    script.addEventListener('load', () => {
      runtimeLoaded = true;
      window.clearTimeout(runtimeTimer);
      customElements.whenDefined('model-viewer').then(() => {
        isLoadingRuntime = false;
        if (isInView && !document.hidden) {
          loadSelectedModel(activeModel, selectionVersion);
        }
      });
    }, { once: true });
    script.addEventListener('error', handleRuntimeFail, { once: true });
    document.head.appendChild(script);
  }

  updateModelCopy();
  updateViewerAttributes();
  toggle.hidden = !activeModel.animationName;
  toggle.disabled = true;
  toggle.setAttribute('aria-pressed', 'false');
  toggle.textContent = activeModel.animationName
    ? toggle.dataset.loadingLabel
    : toggle.dataset.unavailableLabel;

  modelButtons.forEach((button) => {
    button.addEventListener('click', () => {
      selectModel(button.dataset.phoneChoice);
    });
  });

  viewer.addEventListener('load', handleModelLoad);
  viewer.addEventListener('progress', (event) => {
    if (stage.classList.contains('is-model-ready')) return;
    const totalProgress = event.detail?.totalProgress;
    if (typeof totalProgress !== 'number' || !Number.isFinite(totalProgress)) return;

    const percent = Math.round(Math.min(1, Math.max(0, totalProgress)) * 100);
    if (hint) hint.textContent = loc.progress(activeModel.label, percent);
  });
  viewer.addEventListener('error', (event) => {
    const model = activeModel;
    const version = selectionVersion;
    if (viewer.dataset.loadedModelKind !== model.id) return;

    if (activeModelObjectUrl &&
        viewer.getAttribute('src') === activeModelObjectUrl &&
        rawFallbackVersion !== version) {
      console.warn(`Could not load the compressed ${model.label} model; retrying the original GLB.`, event);
      staleObjectUrls.add(activeModelObjectUrl);
      activeModelObjectUrl = null;
      rawFallbackVersion = version;
      viewer.setAttribute('src', model.src);
      if (hint) hint.textContent = loc.retryRaw(model.label);
      return;
    }

    stage.classList.remove('is-model-ready');
    hasFoldAnimation = false;
    sourceRequestVersion = -1;
    toggle.disabled = true;
    toggle.textContent = toggle.dataset.unavailableLabel;
    console.error(`Could not load the ${model.label} 3D model.`, event);
    if (hint) hint.textContent = loc.unavailable(model.label);
  });
  viewer.addEventListener('finished', () => {
    if (isAnimationPlaying) setToggleState(false);
  });

  toggle.addEventListener('click', () => {
    if (!hasFoldAnimation) return;

    if (isAnimationPlaying) {
      viewer.pause();
      setToggleState(false);
      return;
    }

    viewer.currentTime = 0;
    viewer.animationName = activeModel.animationName;
    viewer.play({ repetitions: 1, pingpong: true });
    setToggleState(true);
  });

  new IntersectionObserver(([entry]) => {
    isInView = entry.isIntersecting;
    if (isInView) loadModelViewer();
  }, { rootMargin: '150px 0px' }).observe(stage);

  document.addEventListener('visibilitychange', () => {
    if (isInView && !document.hidden) loadModelViewer();
  });
})(window, document);
