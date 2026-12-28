/**
 * ATLAS Flagship Unified Scroll, Sticky Navigation, Parallax, 3D Tilt & Reveal Engine
 * Covers marketing homepages, inner public pages, legal hubs, auth, and workspace pages.
 */
(function (window, document) {
  'use strict';

  const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';
  const COMPACT_QUERY = '(max-width: 900px), (pointer: coarse)';
  const FINE_POINTER_QUERY = '(hover: hover) and (pointer: fine)';

  function listenToMedia(media, listener) {
    if (!media) return;
    if (media.addEventListener) media.addEventListener('change', listener);
    else if (media.addListener) media.addListener(listener);
  }

  function getScrollTop() {
    return Math.max(0, window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0);
  }

  function getNavHeight() {
    const nav = document.querySelector('body > .global-nav');
    if (nav) {
      const h = nav.getBoundingClientRect().height;
      if (h > 0) return h;
    }
    const raw = getComputedStyle(document.documentElement).getPropertyValue('--atlas-nav-total-height').trim();
    const parsed = parseFloat(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 52;
  }

  /* ------------------------------------------------------------------------
   * 1. Multi-Layer Hardware-Accelerated Damped Parallax + Sticky Nav Sync
   * ------------------------------------------------------------------------ */
  function createScrollController(onScrollSafetyCheck) {
    const root = document.documentElement;
    const nav = document.querySelector('body > .global-nav');
    const resourceTabs = document.querySelector('body.resource-page .resource-tabs');
    const techNavLink = nav ? nav.querySelector('.atlas-nav-link[href*="#chip-performance"]') : null;
    const techSection = document.getElementById('chip-performance');

    const reducedMotion = window.matchMedia(REDUCED_QUERY);
    const compact = window.matchMedia(COMPACT_QUERY);
    const supportsTranslate = typeof window.CSS === 'object' && window.CSS && typeof window.CSS.supports === 'function'
      ? window.CSS.supports('translate', '0 1px')
      : true;

    const layers = [];
    const seen = new Set();

    function addLayer(element, options) {
      if (!(element instanceof HTMLElement) || seen.has(element)) return;
      seen.add(element);
      const anchor = options.anchor || element.parentElement || element;
      element.classList.add('atlas-scroll-layer');
      layers.push({
        element,
        anchor,
        mode: options.mode || 'center',
        speed: options.speed,
        limit: options.limit,
        compactLimit: options.compactLimit,
        cur: 0,
        target: 0,
        written: ''
      });
    }

    function registerDynamicLayers() {
      if (!supportsTranslate) return;

      document.querySelectorAll('[data-parallax]').forEach((el) => {
        const rawSpeed = parseFloat(el.dataset.parallax);
        const speed = Number.isFinite(rawSpeed) ? Math.max(-0.4, Math.min(0.4, rawSpeed)) : 0.14;
        addLayer(el, {
          anchor: el.parentElement || el,
          mode: 'center',
          speed,
          limit: 64,
          compactLimit: 18
        });
      });

      // Homepage Hero 3-plane parallax (0px offset at rest at scrollY = 0)
      document.querySelectorAll('.hero-cinema-stage').forEach((el) => {
        addLayer(el, { anchor: el.parentElement, mode: 'hero', speed: 0.26, limit: 84, compactLimit: 24 });
      });
      document.querySelectorAll('.hero-content > .atlas-core').forEach((el) => {
        addLayer(el, { anchor: el.closest('.hero') || el.parentElement, mode: 'hero', speed: -0.12, limit: 48, compactLimit: 14 });
      });
      document.querySelectorAll('.hero-content > .hero-copy').forEach((el) => {
        addLayer(el, { anchor: el.closest('.hero') || el.parentElement, mode: 'hero', speed: 0.06, limit: 24, compactLimit: 8 });
      });

      // Homepage differential device previews & stage orbits
      document.querySelectorAll('.atlas-v3-preview .hero-device-laptop').forEach((el) => {
        addLayer(el, { anchor: el.closest('.hero-visual') || el.parentElement, mode: 'center', speed: 0.10, limit: 40, compactLimit: 12 });
      });
      document.querySelectorAll('.atlas-v3-preview .hero-device-phone').forEach((el) => {
        addLayer(el, { anchor: el.closest('.hero-visual') || el.parentElement, mode: 'center', speed: -0.19, limit: 72, compactLimit: 20 });
      });
      document.querySelectorAll('.phone-model-column').forEach((el) => {
        addLayer(el, { anchor: el.closest('section') || el.parentElement, mode: 'center', speed: -0.14, limit: 50, compactLimit: 14 });
      });
      document.querySelectorAll('.phone-device-copy').forEach((el) => {
        addLayer(el, { anchor: el.closest('section') || el.parentElement, mode: 'center', speed: 0.06, limit: 22, compactLimit: 6 });
      });
      document.querySelectorAll('.phone-model-glow').forEach((el) => {
        addLayer(el, { anchor: el.parentElement, mode: 'center', speed: 0.16, limit: 54, compactLimit: 16 });
      });
      document.querySelectorAll('.stage-orbit').forEach((el) => {
        addLayer(el, { anchor: el.parentElement, mode: 'center', speed: 0.18, limit: 60, compactLimit: 16 });
      });
      document.querySelectorAll('.stage-badge-focus').forEach((el) => {
        addLayer(el, { anchor: el.closest('.product-stage') || el.parentElement, mode: 'center', speed: -0.15, limit: 48, compactLimit: 12 });
      });
      document.querySelectorAll('.stage-badge-memory').forEach((el) => {
        addLayer(el, { anchor: el.closest('.product-stage') || el.parentElement, mode: 'center', speed: 0.13, limit: 42, compactLimit: 12 });
      });
      document.querySelectorAll('.apple-atlas-showcase__visual-frame').forEach((el) => {
        addLayer(el, { anchor: el.closest('.apple-atlas-showcase') || el.parentElement, mode: 'center', speed: -0.10, limit: 38, compactLimit: 10 });
      });
      document.querySelectorAll('.atlas-pass-card').forEach((el) => {
        addLayer(el, { anchor: el.closest('.atlas-pass-showcase') || el.parentElement, mode: 'center', speed: -0.13, limit: 46, compactLimit: 12 });
      });
      document.querySelectorAll('.cta .atlas-core--closing').forEach((el) => {
        addLayer(el, { anchor: el.closest('.cta') || el.parentElement, mode: 'center', speed: -0.11, limit: 38, compactLimit: 12 });
      });

      // Alternating card stereo depth parallax across multi-column showcases
      document.querySelectorAll('.atlas-g-bento-card:nth-child(even), .scene-card:nth-child(even), .feature-card:nth-child(even), .tech-card:nth-child(even), .atlas-tier-card:nth-child(even)').forEach((el) => {
        addLayer(el, { anchor: el.parentElement || el, mode: 'center', speed: -0.055, limit: 20, compactLimit: 0 });
      });

      // Inner public pages hero & preview parallax
      document.querySelectorAll('.product-overview-preview').forEach((el) => {
        addLayer(el, { anchor: el.parentElement, mode: 'center', speed: -0.11, limit: 42, compactLimit: 12 });
      });
      document.querySelectorAll('.resource-hero > :is(h1, p, .resource-eyebrow), .legal-hero-inner, .page-hero > div').forEach((el) => {
        addLayer(el, {
          anchor: el.closest('.resource-hero, .legal-hero, .page-hero') || el.parentElement,
          mode: 'hero',
          speed: 0.12,
          limit: 34,
          compactLimit: 10
        });
      });
    }

    registerDynamicLayers();

    let frame = null;

    function syncFrame() {
      frame = null;
      const scrollY = getScrollTop();
      const viewportH = window.innerHeight || 800;
      const maxScroll = Math.max(document.documentElement.scrollHeight - viewportH, 0);
      const progress = maxScroll > 0 ? Math.min(1, Math.max(0, scrollY / maxScroll)) : 0;

      // 1) Update Sticky Global Nav & Reading Progress
      if (nav) {
        nav.classList.toggle('atlas-nav-scrolled', scrollY > 18);
        nav.style.setProperty('--atlas-nav-progress', progress.toFixed(4));
      }

      // 2) Update Sticky Resource Tabs Pin State
      if (resourceTabs) {
        const isDesktopTabs = window.innerWidth > 768 && viewportH >= 640;
        if (isDesktopTabs) {
          const pinThreshold = getNavHeight() + 14;
          const pinned = resourceTabs.getBoundingClientRect().top <= pinThreshold && scrollY > 80;
          resourceTabs.classList.toggle('is-pinned', pinned);
        } else {
          resourceTabs.classList.remove('is-pinned');
        }
      }

      // 3) Sync homepage Tech anchor nav state when scrolled into #chip-performance
      if (techNavLink && techSection && document.body.classList.contains('atlas-marketing-home')) {
        const rect = techSection.getBoundingClientRect();
        const active = !techSection.closest('details:not([open])') && rect.top <= viewportH * 0.45 && rect.bottom >= viewportH * 0.25;
        techNavLink.classList.toggle('is-current', active);
        if (active) techNavLink.setAttribute('aria-current', 'location');
        else techNavLink.removeAttribute('aria-current');
      }

      // 4) Run scroll-reveal safety check for fast scrolls
      if (typeof onScrollSafetyCheck === 'function') {
        onScrollSafetyCheck(viewportH);
      }

      // 5) Compute target parallax offsets & smoothly damp toward them
      if (!layers.length) return;
      if (reducedMotion.matches) {
        layers.forEach((layer) => {
          layer.cur = 0;
          layer.target = 0;
          if (layer.written !== '0px') {
            layer.written = '0px';
            layer.element.style.setProperty('--atlas-layer-y', '0px');
          }
        });
        return;
      }

      const isCompact = compact.matches;
      let needsAnotherFrame = false;

      // Batch DOM reads first
      for (let i = 0; i < layers.length; i += 1) {
        const layer = layers[i];
        const maxShift = isCompact ? layer.compactLimit : layer.limit;
        if (maxShift === 0) {
          layer.target = 0;
          continue;
        }
        if (layer.mode === 'hero') {
          if (scrollY <= 0) {
            layer.target = 0;
          } else {
            const offset = scrollY * layer.speed;
            layer.target = Math.max(-maxShift, Math.min(maxShift, offset));
          }
        } else {
          const rect = layer.anchor.getBoundingClientRect();
          if (rect.bottom < -180 || rect.top > viewportH + 180) {
            continue;
          }
          const center = rect.top + rect.height / 2;
          const offset = (viewportH / 2 - center) * layer.speed;
          layer.target = Math.max(-maxShift, Math.min(maxShift, offset));
        }
      }

      // Batch DOM writes with smooth velocity damping
      for (let i = 0; i < layers.length; i += 1) {
        const layer = layers[i];
        const diff = layer.target - layer.cur;
        if (Math.abs(diff) > 0.35) {
          layer.cur += diff * 0.28;
          needsAnotherFrame = true;
        } else {
          layer.cur = layer.target;
        }
        const px = `${layer.cur.toFixed(1)}px`;
        if (layer.written !== px) {
          layer.written = px;
          layer.element.style.setProperty('--atlas-layer-y', px);
        }
      }

      if (needsAnotherFrame) {
        frame = window.requestAnimationFrame(syncFrame);
      }
    }

    function schedule() {
      if (frame === null) frame = window.requestAnimationFrame(syncFrame);
    }

    root.classList.add('atlas-scroll-ready');
    listenToMedia(reducedMotion, schedule);
    listenToMedia(compact, schedule);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });

    const enableSmooth = () => {
      root.classList.add('atlas-scroll-smooth');
      schedule();
    };
    window.addEventListener('pageshow', enableSmooth);
    if (document.readyState === 'complete') {
      window.requestAnimationFrame(enableSmooth);
    }

    schedule();
    return { schedule, registerDynamicLayers, reducedMotion, compact };
  }

  /* ------------------------------------------------------------------------
   * 2. Choreographed Scroll Reveal Across All Pages (Safe + Late-DOM Aware)
   * ------------------------------------------------------------------------ */
  function initScrollReveals(reducedMotion, onMutations) {
    const selectors = [
      // Homepage v3 sections
      '.atlas-v3-manifesto__inner > div',
      '.atlas-v3-system__header',
      '.atlas-v3-system__steps li',
      '.atlas-v3-preview__copy',
      '.atlas-v3-preview .hero-visual',
      // Homepage core & product storytelling sections
      '.homepage-capability',
      '.product-film-header',
      '.product-film-stage',
      '.platform-heading',
      '.platform-card',
      '.phone-device-copy',
      '.phone-model-column',
      '.apple-atlas-showcase h2',
      '.apple-atlas-showcase__steps li',
      '.chip-performance__heading',
      '.chip-performance__chapter',
      '.atlas-live-sandbox .section-title',
      '.atlas-sandbox-shell',
      '.command-intro',
      '.command-panel',
      '.story-sticky h2',
      '.story-step',
      '.product-stage-copy > h2',
      '.stage-feature',
      '.section-header',
      '.feature-card',
      '.atlas-g-header',
      '.atlas-g-stage',
      '.atlas-g-model-card',
      '.atlas-g-model-detail',
      '.atlas-g-channel-card',
      '.atlas-g-bento-card',
      '.atlas-pass-showcase h2',
      '.atlas-pass-copy',
      '.atlas-pass-card',
      '.scene-card',
      '.workflow-demo .section-header',
      '.workflow-shell',
      '.comparison-col',
      '.faq-item',
      '.tech-card',
      '.cta > h2',
      '.cta > p',
      '.cta .hero-cta',
      // Inner public pages (product, pricing, team, resources, legal, contact)
      '.product-overview-hero > *',
      '.product-overview-preview',
      '.product-overview-cta h2',
      '.atlas-tier-card',
      '.pricing-card',
      '.team-manifesto',
      '.principle-card',
      '.team-direction',
      '.team-thanks',
      '.resource-section > h2',
      '.resource-card',
      '.resource-release',
      '.resource-callout',
      '.legal-toolbar-wrap',
      '.legal-callout',
      '.legal-surface-card section',
      '.contact-grid > div',
      '.contact-card',
      // Workspace pages
      '.page-header',
      '.section-card',
      '.workspace-card',
      '.task-column',
      // Explicit opt-in hooks
      '[data-fade-in]'
    ];
    const combinedSelector = selectors.join(',');

    const observed = new WeakSet();
    const pending = new Set();
    let observer = null;

    function showElement(el, delayMs = 0) {
      pending.delete(el);
      observer?.unobserve(el);
      if (delayMs > 0) {
        el.style.setProperty('--atlas-reveal-delay', `${delayMs}ms`);
      } else {
        el.style.removeProperty('--atlas-reveal-delay');
      }
      el.dataset.atlasReveal = 'shown';
      el.classList.add('is-visible');
    }

    function armOrShowElement(el, thresholdY, batchDelayMs = 0) {
      if (!(el instanceof HTMLElement) || el.closest('.atlas-no-reveal')) return;
      if (el.dataset.atlasReveal === 'shown') return;

      if (
        reducedMotion.matches ||
        !('IntersectionObserver' in window) ||
        el.matches(':focus-within') ||
        el.closest(':target') ||
        el.querySelector(':target')
      ) {
        showElement(el, 0);
        return;
      }

      const rect = el.getBoundingClientRect();
      if (rect.top < thresholdY) {
        showElement(el, batchDelayMs);
        return;
      }

      el.dataset.atlasReveal = 'pending';
      pending.add(el);
      if (!observed.has(el)) {
        observed.add(el);
        observer?.observe(el);
      }
    }

    function setupObserver() {
      observer?.disconnect();
      if (reducedMotion.matches || !('IntersectionObserver' in window)) {
        document.querySelectorAll(combinedSelector).forEach((el) => showElement(el, 0));
        pending.clear();
        return;
      }

      observer = new IntersectionObserver((entries) => {
        const entering = [];
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const target = entry.target;
          if (!(target instanceof HTMLElement)) continue;
          if (!pending.has(target) && target.dataset.atlasReveal !== 'pending') continue;
          entering.push(target);
        }
        if (!entering.length) return;
        entering.forEach((target, idx) => {
          showElement(target, Math.min(idx * 65, 320));
        });
      }, { threshold: 0.06, rootMargin: '0px 0px -28px 0px' });

      const thresholdY = (window.innerHeight || 800) * 0.94;
      let initialBatchIdx = 0;
      document.querySelectorAll(combinedSelector).forEach((el) => {
        if (!(el instanceof HTMLElement)) return;
        const rect = el.getBoundingClientRect();
        const isInitialVisible = rect.top >= 0 && rect.top < thresholdY && getScrollTop() < 40;
        const delay = isInitialVisible ? Math.min((initialBatchIdx++) * 55, 240) : 0;
        armOrShowElement(el, thresholdY, delay);
      });
    }

    function flushSafetyReveal(viewportH) {
      if (!pending.size) return;
      const limitY = viewportH * 0.96;
      let idx = 0;
      pending.forEach((el) => {
        if (!el.isConnected) {
          pending.delete(el);
          return;
        }
        const rect = el.getBoundingClientRect();
        if (rect.top < limitY) {
          showElement(el, Math.min((idx++) * 45, 180));
        }
      });
    }

    setupObserver();
    listenToMedia(reducedMotion, setupObserver);

    // Watch late-rendered dynamic sections ([data-model-cards], [data-tier-grid], etc.)
    if ('MutationObserver' in window) {
      let mutTimer = 0;
      const mutObs = new MutationObserver(() => {
        if (mutTimer) return;
        mutTimer = window.requestAnimationFrame(() => {
          mutTimer = 0;
          const thresholdY = (window.innerHeight || 800) * 0.94;
          document.querySelectorAll(combinedSelector).forEach((el) => {
            if (el instanceof HTMLElement && !el.dataset.atlasReveal) {
              armOrShowElement(el, thresholdY, 0);
            }
          });
          if (typeof onMutations === 'function') onMutations();
        });
      });
      mutObs.observe(document.body, { childList: true, subtree: true });
    }

    return {
      flushSafetyReveal,
      revealTarget(node) {
        if (!(node instanceof HTMLElement)) return;
        showElement(node, 0);
        node.querySelectorAll(`${combinedSelector}, .atlas-fade-in, .atlas-section-reveal`).forEach((child) => {
          if (child instanceof HTMLElement) showElement(child, 0);
        });
      }
    };
  }

  /* ------------------------------------------------------------------------
   * 3. Antigravity Ring-Particles Interactive Touch Field (Hero #top & #cta)
   *    Inspired by Google Antigravity's weightless orbital field: particles drift
   *    at rest, align tangentially into an energized 3D ring around cursor or
   *    touch glide, compress during 3D Touch hold, and emit radial waves on tap.
   * ------------------------------------------------------------------------ */
  function initAntigravityParticleFields(reducedMotion, compactMedia) {
    if (!document.body.classList.contains('atlas-marketing-home')) return { count: 0 };
    const hosts = Array.from(
      document.querySelectorAll('body.atlas-marketing-home section.hero.has-cinema-stage, body.atlas-marketing-home section.cta')
    );
    if (!hosts.length) return { count: 0 };

    const slowDevice = Boolean(navigator.connection && navigator.connection.saveData) ||
      (navigator.deviceMemory && navigator.deviceMemory <= 2);
    const instances = [];

    hosts.forEach((host, hostIndex) => {
      if (!(host instanceof HTMLElement) || host.querySelector('.atlas-antigravity-field')) return;
      const isHero = host.classList.contains('hero');
      const canvas = document.createElement('canvas');
      canvas.className = 'atlas-antigravity-field';
      canvas.setAttribute('aria-hidden', 'true');
      host.prepend(canvas);

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      let width = 0;
      let height = 0;
      let dpr = 1;
      let rafId = 0;
      let visible = isHero;
      let lastNow = 0;
      let phase = hostIndex * 2.1;

      const particles = [];
      const waves = [];
      const pointer = {
        targetX: 0,
        targetY: 0,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        presence: 0,
        targetPresence: 0,
        pressing: false,
        force: 0,
        targetForce: 0,
        pressStartAt: 0,
        deepFired: false
      };

      const COLORS = [
        [242, 244, 247], // Porcelain silver
        [184, 202, 255], // Silver-blue crown
        [130, 165, 255], // Atmospheric blue
        [82, 127, 255]   // Cobalt signal
      ];

      function buildParticles() {
        particles.length = 0;
        const isCompact = compactMedia.matches;
        const area = Math.max(1, width * height);
        const baseCount = isHero
          ? (isCompact ? 76 : Math.min(220, Math.max(120, Math.round(area / 6200))))
          : (isCompact ? 54 : Math.min(145, Math.max(84, Math.round(area / 5600))));

        // Jittered stratified lattice prevents random clumping while remaining organic
        const aspect = width / Math.max(1, height);
        const cols = Math.max(6, Math.round(Math.sqrt(baseCount * aspect)));
        const rows = Math.max(5, Math.round(baseCount / cols));
        const cellW = width / cols;
        const cellH = height / rows;

        for (let r = 0; r < rows; r += 1) {
          for (let c = 0; c < cols; c += 1) {
            const jx = (c + 0.18 + Math.random() * 0.64) * cellW;
            const jy = (r + 0.18 + Math.random() * 0.64) * cellH;
            const depth = 0.48 + Math.random() * 0.92;
            const colSpec = COLORS[Math.floor(Math.random() * COLORS.length)];
            // Attenuate rest opacity subtly behind Hero left-column copy so typography stays razor-sharp
            const inHeroCopyZone = isHero && !isCompact && jx < width * 0.48;
            const restGain = inHeroCopyZone ? 0.42 : 1.0;

            particles.push({
              bx: jx,
              by: jy,
              x: jx,
              y: jy,
              vx: 0,
              vy: 0,
              z: depth,
              len: 3.4 + depth * 4.4,
              thick: 0.9 + depth * 0.72,
              angle: Math.random() * Math.PI * 2,
              seed: Math.random() * Math.PI * 2,
              driftSpeed: 0.45 + Math.random() * 0.55,
              baseAlpha: (0.14 + Math.random() * 0.24) * restGain,
              rgb: colSpec
            });
          }
        }
      }

      function resizeCanvas() {
        const rect = host.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const nextW = rect.width;
        const nextH = rect.height;
        const nextDpr = Math.min(window.devicePixelRatio || 1, compactMedia.matches ? 1.5 : 2);
        if (Math.abs(nextW - width) < 1 && Math.abs(nextH - height) < 1 && nextDpr === dpr) return;
        width = nextW;
        height = nextH;
        dpr = nextDpr;
        canvas.width = Math.max(1, Math.round(width * dpr));
        canvas.height = Math.max(1, Math.round(height * dpr));
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (!pointer.targetPresence) {
          pointer.x = width * 0.68;
          pointer.y = height * 0.48;
          pointer.targetX = pointer.x;
          pointer.targetY = pointer.y;
        }
        buildParticles();
        renderStaticOrStep(0.016);
      }

      function emitWave(cx, cy, strength) {
        if (reducedMotion.matches || slowDevice) return;
        waves.push({
          x: cx,
          y: cy,
          radius: 18,
          maxRadius: Math.min(width, height) * 0.52,
          alpha: 0.42 * strength,
          strength
        });
        if (waves.length > 4) waves.shift();
      }

      function renderStaticOrStep(dt) {
        if (!width || !height) return;
        ctx.clearRect(0, 0, width, height);

        const rm = reducedMotion.matches || slowDevice;
        if (!rm) phase += dt;

        // Smooth pointer spring tracker & progressive 3D Touch hold depth
        const prevX = pointer.x;
        const prevY = pointer.y;
        const lerp = rm ? 1 : Math.min(1, dt * 11.5);
        pointer.x += (pointer.targetX - pointer.x) * lerp;
        pointer.y += (pointer.targetY - pointer.y) * lerp;
        pointer.vx = (pointer.x - prevX) / Math.max(dt, 0.008);
        pointer.vy = (pointer.y - prevY) / Math.max(dt, 0.008);
        pointer.presence += (pointer.targetPresence - pointer.presence) * Math.min(1, dt * 6.5);

        if (pointer.pressing && !pointer.deepFired && performance.now() - pointer.pressStartAt > 210) {
          pointer.deepFired = true;
          pointer.targetForce = 1;
          emitWave(pointer.x, pointer.y, 1.15);
        }
        pointer.force += (pointer.targetForce - pointer.force) * Math.min(1, dt * 12);

        // Advance active radial 3D Touch waves
        for (let w = waves.length - 1; w >= 0; w -= 1) {
          const wave = waves[w];
          wave.radius += dt * 420;
          wave.alpha *= Math.pow(0.06, dt);
          if (wave.radius > wave.maxRadius || wave.alpha < 0.01) {
            waves.splice(w, 1);
          } else {
            ctx.beginPath();
            ctx.arc(wave.x, wave.y, wave.radius, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(184, 202, 255, ${(wave.alpha * 0.55).toFixed(3)})`;
            ctx.lineWidth = 1.15;
            ctx.stroke();
          }
        }

        // Antigravity Magnetic Ring parameters
        const pActive = pointer.presence;
        const ringCrest = 94 - pointer.force * 32;
        const outerR = 235 + pointer.force * 40;
        const hollowR = 32 - pointer.force * 12;

        if (pActive > 0.02 && !rm) {
          const ringAlpha = (0.11 + pointer.force * 0.22) * pActive;
          const haloGrad = ctx.createRadialGradient(
            pointer.x, pointer.y, Math.max(4, hollowR * 0.4),
            pointer.x, pointer.y, ringCrest * 1.45
          );
          haloGrad.addColorStop(0, 'rgba(82, 127, 255, 0)');
          haloGrad.addColorStop(0.55, `rgba(82, 127, 255, ${(ringAlpha * 0.55).toFixed(3)})`);
          haloGrad.addColorStop(0.78, `rgba(184, 202, 255, ${(ringAlpha * 0.72).toFixed(3)})`);
          haloGrad.addColorStop(1, 'rgba(8, 10, 14, 0)');
          ctx.fillStyle = haloGrad;
          ctx.beginPath();
          ctx.arc(pointer.x, pointer.y, ringCrest * 1.45, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.lineCap = 'round';

        for (let i = 0; i < particles.length; i += 1) {
          const pt = particles[i];
          // Weightless zero-gravity home drift
          const orbitT = phase * pt.driftSpeed + pt.seed;
          const restX = pt.bx + Math.cos(orbitT) * 9 * pt.z;
          const restY = pt.by + Math.sin(orbitT * 0.85) * 7 * pt.z;

          let targetX = restX;
          let targetY = restY;
          let targetAngle = orbitT * 0.35 + pt.seed;
          let crestBoost = 0;

          if (pActive > 0.01 && !rm) {
            const dx = restX - pointer.x;
            const dy = restY - pointer.y;
            const dist = Math.hypot(dx, dy) || 0.001;

            if (dist < outerR) {
              const normDist = dist / outerR;
              const falloff = 1 - normDist;
              const smoothFalloff = falloff * falloff * (3 - 2 * falloff);
              const ux = dx / dist;
              const uy = dy / dist;

              // Morph inner/nearby particles toward the magnetic orbital ring crest
              const desiredRadius = dist < ringCrest
                ? Math.max(hollowR, ringCrest - (ringCrest - dist) * 0.18)
                : dist - (dist - ringCrest) * (0.28 + pointer.force * 0.25) * smoothFalloff;

              const displaceWeight = pActive * smoothFalloff * (0.68 + pointer.force * 0.32);
              const ringX = pointer.x + ux * desiredRadius;
              const ringY = pointer.y + uy * desiredRadius;
              targetX = restX + (ringX - restX) * displaceWeight;
              targetY = restY + (ringY - restY) * displaceWeight;

              // Tangential swirl velocity + capsule orientation along the magnetic ring
              const swirl = (12 + pointer.force * 18) * smoothFalloff * pActive;
              targetX += -uy * swirl;
              targetY += ux * swirl;

              const tangentAngle = Math.atan2(dy, dx) + Math.PI * 0.5;
              targetAngle = targetAngle + (tangentAngle - targetAngle) * smoothFalloff * pActive;

              const crestBand = Math.exp(-Math.pow((dist - ringCrest) / 48, 2));
              crestBoost = crestBand * pActive * (0.65 + pointer.force * 0.55);
            }
          }

          // Outward pulse wave perturbation
          for (let w = 0; w < waves.length; w += 1) {
            const wave = waves[w];
            const wdx = targetX - wave.x;
            const wdy = targetY - wave.y;
            const wDist = Math.hypot(wdx, wdy) || 1;
            const band = Math.exp(-Math.pow((wDist - wave.radius) / 34, 2));
            if (band > 0.05) {
              const push = band * wave.alpha * 34 * pt.z;
              targetX += (wdx / wDist) * push;
              targetY += (wdy / wDist) * push;
              crestBoost = Math.max(crestBoost, band * wave.alpha * 1.4);
            }
          }

          // Spring integrate particle position
          const springK = rm ? 1 : Math.min(1, dt * 8.2);
          pt.x += (targetX - pt.x) * springK;
          pt.y += (targetY - pt.y) * springK;
          pt.angle += (targetAngle - pt.angle) * Math.min(1, dt * 10);

          const len = pt.len * (1 + crestBoost * 0.72);
          const half = len * 0.5;
          const ca = Math.cos(pt.angle);
          const sa = Math.sin(pt.angle);
          const alpha = Math.min(0.88, pt.baseAlpha + crestBoost * 0.52);

          // Blend slightly toward luminous silver-blue when caught in Antigravity ring
          const [r0, g0, b0] = pt.rgb;
          const r = Math.round(r0 + (226 - r0) * crestBoost * 0.5);
          const g = Math.round(g0 + (236 - g0) * crestBoost * 0.5);
          const b = Math.min(255, Math.round(b0 + (255 - b0) * crestBoost * 0.45));

          ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
          ctx.lineWidth = pt.thick * (1 + crestBoost * 0.35);
          ctx.beginPath();
          ctx.moveTo(pt.x - ca * half, pt.y - sa * half);
          ctx.lineTo(pt.x + ca * half, pt.y + sa * half);
          ctx.stroke();
        }
      }

      function tick(now) {
        rafId = 0;
        if (!visible || document.hidden || reducedMotion.matches || slowDevice) return;
        const dt = lastNow ? Math.min(0.032, Math.max(0.008, (now - lastNow) / 1000)) : 0.016;
        lastNow = now;
        renderStaticOrStep(dt);
        rafId = window.requestAnimationFrame(tick);
      }

      function start() {
        if (rafId || !visible || document.hidden || reducedMotion.matches || slowDevice) return;
        lastNow = 0;
        rafId = window.requestAnimationFrame(tick);
      }

      function stop() {
        if (rafId) window.cancelAnimationFrame(rafId);
        rafId = 0;
        lastNow = 0;
      }

      function setPointerFromClient(clientX, clientY) {
        const rect = host.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        pointer.targetX = Math.max(0, Math.min(rect.width, clientX - rect.left));
        pointer.targetY = Math.max(0, Math.min(rect.height, clientY - rect.top));
        pointer.targetPresence = 1;
      }

      host.addEventListener('pointermove', (e) => {
        setPointerFromClient(e.clientX, e.clientY);
      }, { passive: true });

      host.addEventListener('pointerdown', (e) => {
        setPointerFromClient(e.clientX, e.clientY);
        pointer.pressing = true;
        pointer.deepFired = false;
        pointer.pressStartAt = performance.now();
        pointer.targetForce = typeof e.webkitForce === 'number'
          ? Math.max(0.45, Math.min(1, (e.webkitForce - 1) * 0.6 + 0.45))
          : 0.65;
        emitWave(pointer.targetX, pointer.targetY, 0.85);
      }, { passive: true });

      const onPressRelease = () => {
        if (!pointer.pressing) return;
        pointer.pressing = false;
        if (!pointer.deepFired) {
          emitWave(pointer.x, pointer.y, 0.72);
        }
        pointer.targetForce = 0;
      };

      host.addEventListener('pointerup', onPressRelease, { passive: true });
      host.addEventListener('pointercancel', onPressRelease, { passive: true });
      host.addEventListener('pointerleave', () => {
        onPressRelease();
        pointer.targetPresence = 0;
      }, { passive: true });

      host.addEventListener('touchmove', (e) => {
        if (e.touches && e.touches[0]) {
          setPointerFromClient(e.touches[0].clientX, e.touches[0].clientY);
        }
      }, { passive: true });

      if ('ResizeObserver' in window) {
        new ResizeObserver(resizeCanvas).observe(host);
      }
      if ('IntersectionObserver' in window) {
        new IntersectionObserver((entries) => {
          visible = Boolean(entries[0] && entries[0].isIntersecting);
          if (visible) start();
          else stop();
        }, { rootMargin: '120px' }).observe(host);
      }

      document.addEventListener('visibilitychange', () => {
        if (document.hidden) stop();
        else start();
      });
      listenToMedia(reducedMotion, () => {
        if (reducedMotion.matches) {
          stop();
          renderStaticOrStep(0.016);
        } else {
          start();
        }
      });

      resizeCanvas();
      start();

      instances.push({ host, canvas, particles, emitWave, pointer });
    });

    return {
      count: instances.length,
      instances
    };
  }

  /* ------------------------------------------------------------------------
   * 4. Physics Spring 3D Touch Engine (Mouse, Force Touch, Pen & Touchscreen)
   *    - True spring-damper 3D perspective tilt + Z-depth press-in + rebound
   *    - Progressive Force / Hold Peek + internal multi-layer Z parallax
   *    - Unifies --spot-x / --spot-y in px (matching atlas-dynamic-os.css)
   * ------------------------------------------------------------------------ */
  function initMouse3DTilt(reducedMotion) {
    const TOUCH_CARD_SELECTOR = [
      '.atlas-g-model-card',
      '.atlas-g-bento-card',
      '.atlas-g-channel-card',
      '.atlas-g-model-detail',
      '.feature-card',
      '.scene-card',
      '.tech-card',
      '.platform-card',
      '.homepage-capability',
      '.atlas-v3-system__steps li',
      '.atlas-sandbox-card',
      '.command-card',
      '.story-step',
      '.stage-feature',
      '.workflow-panel',
      '.comparison-col',
      '.faq-item',
      '.atlas-tier-card',
      '.pricing-card',
      '.principle-card',
      '.resource-card',
      '.product-overview-preview',
      '.hero-device-laptop',
      '.hero-device-phone',
      '.apple-atlas-showcase__visual-frame',
      '.chip-performance__visual-stack'
    ].join(',');

    const TOUCH_BTN_SELECTOR = [
      '.hero-cta .btn',
      '.cta .btn',
      '.atlas-nav-cta',
      '.atlas-g-pill-tab',
      '.atlas-m3d-card',
      '.phone-model-option',
      '.phone-model-selector__button',
      '.workflow-step',
      '.atlas-sandbox-preset',
      '.atlas-sandbox-commit-btn'
    ].join(',');

    const SPRING_K = 240;
    const SPRING_D = 22;

    const states = new WeakMap();
    const activeElements = new Set();
    let rafId = 0;
    let lastTime = 0;
    let activeHoverEl = null;
    let activePressEl = null;
    let pressStartY = 0;
    let pressCancelledByScroll = false;

    function isInteractiveControl(target) {
      return target instanceof Element && Boolean(
        target.closest('input, textarea, select, [data-atlas-core], model-viewer, canvas')
      );
    }

    function ensureState(el) {
      let st = states.get(el);
      if (!st) {
        st = {
          rx: 0, ry: 0, vrx: 0, vry: 0,
          tz: 0, vtz: 0,
          scale: 1, vscale: 0,
          force: 0, vforce: 0,
          targetRx: 0, targetRy: 0,
          targetTz: 0, targetScale: 1,
          targetForce: 0,
          hovered: false,
          pressing: false,
          pressAt: 0,
          deep: false,
          pulseAlpha: 0,
          pulseRadius: 0
        };
        states.set(el, st);
      }
      return st;
    }

    function wake(el) {
      if (!(el instanceof HTMLElement) || reducedMotion.matches) return;
      activeElements.add(el);
      if (!rafId) {
        lastTime = 0;
        rafId = window.requestAnimationFrame(stepSprings);
      }
    }

    function applyRestStyles(el) {
      el.classList.remove('is-tilting', 'is-3d-pressing', 'is-3d-deep');
      el.style.removeProperty('--atlas-rx');
      el.style.removeProperty('--atlas-ry');
      el.style.removeProperty('--atlas-tz');
      el.style.removeProperty('--atlas-scale');
      el.style.removeProperty('--atlas-shift-x');
      el.style.removeProperty('--atlas-shift-y');
      el.style.removeProperty('--atlas-touch-force');
      el.style.removeProperty('--atlas-touch-pulse');
      el.style.removeProperty('--atlas-touch-pulse-r');
      el.style.removeProperty('--atlas-sheen-o');
    }

    function tagCards() {
      const enabled = !reducedMotion.matches;
      document.querySelectorAll(TOUCH_CARD_SELECTOR).forEach((el) => {
        if (!(el instanceof HTMLElement)) return;
        if (el.closest('.atlas-reflective-pass') || el.hasAttribute('data-atlas-core')) return;
        if (enabled) {
          el.classList.add('atlas-tilt-3d', 'atlas-3d-touch', 'atlas-motion-card');
        } else {
          el.classList.remove('atlas-tilt-3d', 'atlas-3d-touch');
          applyRestStyles(el);
        }
      });

      document.querySelectorAll(TOUCH_BTN_SELECTOR).forEach((el) => {
        if (!(el instanceof HTMLElement)) return;
        if (enabled) {
          el.classList.add('atlas-3d-touch-btn');
        } else {
          el.classList.remove('atlas-3d-touch-btn', 'is-3d-pressing');
          el.style.removeProperty('--atlas-btn-tx');
          el.style.removeProperty('--atlas-btn-ty');
          el.style.removeProperty('--atlas-btn-scale');
        }
      });
    }

    function updateTargetsFromPoint(el, clientX, clientY) {
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const st = ensureState(el);
      const localX = clientX - rect.left;
      const localY = clientY - rect.top;
      const nx = Math.max(-0.5, Math.min(0.5, localX / rect.width - 0.5));
      const ny = Math.max(-0.5, Math.min(0.5, localY / rect.height - 0.5));

      const isLarge = rect.width > 420 || rect.height > 320;
      const maxDeg = isLarge ? 3.1 : 6.0;
      const pressBias = st.pressing ? 1.24 : 1.0;

      st.targetRx = -ny * 2 * maxDeg * pressBias;
      st.targetRy = nx * 2 * maxDeg * pressBias;
      st.targetTz = st.pressing ? (-7 - st.targetForce * 4) : (isLarge ? 4 : 9);
      st.targetScale = st.pressing ? (0.985 - st.targetForce * 0.01) : 1.006;

      el.classList.add('is-tilting');
      el.style.setProperty('--spot-x', `${localX.toFixed(1)}px`);
      el.style.setProperty('--spot-y', `${localY.toFixed(1)}px`);
      el.style.setProperty('--atlas-sheen-o', st.pressing ? '1' : '0.92');
      wake(el);
    }

    function updateButtonFromPoint(btn, clientX, clientY, pressing) {
      const rect = btn.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = Math.max(-0.5, Math.min(0.5, (clientX - rect.left) / rect.width - 0.5));
      const ny = Math.max(-0.5, Math.min(0.5, (clientY - rect.top) / rect.height - 0.5));
      const pull = pressing ? 2.0 : 5.5;
      btn.style.setProperty('--atlas-btn-tx', `${(nx * pull).toFixed(2)}px`);
      btn.style.setProperty('--atlas-btn-ty', `${(ny * pull).toFixed(2)}px`);
      btn.style.setProperty('--atlas-btn-scale', pressing ? '0.966' : '1.015');
      btn.classList.toggle('is-3d-pressing', pressing);
    }

    function resetButton(btn) {
      if (!(btn instanceof HTMLElement)) return;
      btn.classList.remove('is-3d-pressing');
      btn.style.setProperty('--atlas-btn-tx', '0px');
      btn.style.setProperty('--atlas-btn-ty', '0px');
      btn.style.setProperty('--atlas-btn-scale', '1');
    }

    function releaseCard(el, clearHover) {
      if (!el) return;
      const st = ensureState(el);
      if (st.pressing) {
        // Spring overshoot pulse on finger/button lift
        st.vtz += 90;
        st.vscale += 0.22;
        st.pulseAlpha = Math.max(st.pulseAlpha, 0.85);
      }
      st.pressing = false;
      st.deep = false;
      st.targetForce = 0;
      if (clearHover) {
        st.hovered = false;
        st.targetRx = 0;
        st.targetRy = 0;
        st.targetTz = 0;
        st.targetScale = 1;
        el.style.setProperty('--atlas-sheen-o', '0');
      } else {
        const isLarge = el.getBoundingClientRect().width > 420;
        st.targetTz = isLarge ? 4 : 9;
        st.targetScale = 1.006;
      }
      el.classList.remove('is-3d-pressing', 'is-3d-deep');
      wake(el);
    }

    function stepSprings(now) {
      rafId = 0;
      if (reducedMotion.matches) {
        activeElements.clear();
        return;
      }

      const dt = lastTime ? Math.min(0.032, Math.max(0.004, (now - lastTime) / 1000)) : 0.016;
      lastTime = now;

      activeElements.forEach((el) => {
        if (!el.isConnected) {
          activeElements.delete(el);
          return;
        }
        const st = states.get(el);
        if (!st) {
          activeElements.delete(el);
          return;
        }

        // Progressive Force-Touch hold ramp (triggers Peak depth at >= 210ms)
        if (st.pressing && !st.deep && now - st.pressAt >= 210) {
          st.deep = true;
          st.targetForce = Math.max(st.targetForce, 0.95);
          st.targetTz = -11;
          st.targetScale = 0.976;
          st.pulseAlpha = 1;
          st.pulseRadius = 10;
          el.classList.add('is-3d-deep');
        }

        // Solve coupled spring oscillators
        const arx = -SPRING_K * (st.rx - st.targetRx) - SPRING_D * st.vrx;
        const ary = -SPRING_K * (st.ry - st.targetRy) - SPRING_D * st.vry;
        const atz = -(SPRING_K * 1.15) * (st.tz - st.targetTz) - SPRING_D * st.vtz;
        const asc = -(SPRING_K * 1.35) * (st.scale - st.targetScale) - (SPRING_D * 0.95) * st.vscale;
        const af = -180 * (st.force - st.targetForce) - 20 * st.vforce;

        st.vrx += arx * dt;
        st.vry += ary * dt;
        st.vtz += atz * dt;
        st.vscale += asc * dt;
        st.vforce += af * dt;

        st.rx += st.vrx * dt;
        st.ry += st.vry * dt;
        st.tz += st.vtz * dt;
        st.scale += st.vscale * dt;
        st.force = Math.max(0, Math.min(1.2, st.force + st.vforce * dt));

        // Expand & fade optical 3D Touch halo ring
        if (st.pulseAlpha > 0.01) {
          st.pulseRadius = Math.min(165, st.pulseRadius + dt * 360);
          st.pulseAlpha *= Math.pow(0.05, dt);
        } else {
          st.pulseAlpha = 0;
          st.pulseRadius = 0;
        }

        el.style.setProperty('--atlas-rx', `${st.rx.toFixed(3)}deg`);
        el.style.setProperty('--atlas-ry', `${st.ry.toFixed(3)}deg`);
        el.style.setProperty('--atlas-tz', `${st.tz.toFixed(2)}px`);
        el.style.setProperty('--atlas-scale', `${st.scale.toFixed(4)}`);
        el.style.setProperty('--atlas-shift-x', `${(st.ry * 0.85).toFixed(2)}px`);
        el.style.setProperty('--atlas-shift-y', `${(-st.rx * 0.85).toFixed(2)}px`);
        el.style.setProperty('--atlas-touch-force', st.force.toFixed(3));
        el.style.setProperty('--atlas-touch-pulse', st.pulseAlpha.toFixed(3));
        el.style.setProperty('--atlas-touch-pulse-r', `${st.pulseRadius.toFixed(1)}px`);

        const settled = !st.hovered && !st.pressing && st.pulseAlpha <= 0.01 &&
          Math.abs(st.rx) < 0.02 && Math.abs(st.ry) < 0.02 &&
          Math.abs(st.vrx) < 0.04 && Math.abs(st.vry) < 0.04 &&
          Math.abs(st.tz) < 0.04 && Math.abs(st.scale - 1) < 0.0005 &&
          st.force < 0.01;

        if (settled) {
          applyRestStyles(el);
          st.rx = 0; st.ry = 0; st.vrx = 0; st.vry = 0;
          st.tz = 0; st.vtz = 0; st.scale = 1; st.vscale = 0;
          st.force = 0; st.vforce = 0; st.pulseAlpha = 0; st.pulseRadius = 0;
          activeElements.delete(el);
        }
      });

      if (activeElements.size > 0) {
        rafId = window.requestAnimationFrame(stepSprings);
      }
    }

    document.addEventListener('pointermove', (e) => {
      if (reducedMotion.matches) return;

      if (activePressEl && e.pointerType === 'touch' && !pressCancelledByScroll) {
        if (Math.abs(e.clientY - pressStartY) > 12) {
          pressCancelledByScroll = true;
          releaseCard(activePressEl, true);
          activePressEl = null;
        }
      }

      if (isInteractiveControl(e.target)) return;

      const btn = e.target instanceof Element ? e.target.closest('.atlas-3d-touch-btn') : null;
      if (btn instanceof HTMLElement) {
        updateButtonFromPoint(btn, e.clientX, e.clientY, e.buttons > 0);
      }

      const target = e.target instanceof Element ? e.target.closest('.atlas-3d-touch') : null;
      if (activeHoverEl && activeHoverEl !== target) {
        releaseCard(activeHoverEl, true);
      }
      if (!(target instanceof HTMLElement)) {
        activeHoverEl = null;
        return;
      }

      activeHoverEl = target;
      const st = ensureState(target);
      st.hovered = e.pointerType !== 'touch' || st.pressing;
      if (st.hovered) {
        updateTargetsFromPoint(target, e.clientX, e.clientY);
      }
    }, { passive: true });

    document.addEventListener('pointerdown', (e) => {
      if (reducedMotion.matches || isInteractiveControl(e.target)) return;

      const btn = e.target instanceof Element ? e.target.closest('.atlas-3d-touch-btn') : null;
      if (btn instanceof HTMLElement) {
        updateButtonFromPoint(btn, e.clientX, e.clientY, true);
      }

      const target = e.target instanceof Element ? e.target.closest('.atlas-3d-touch') : null;
      if (!(target instanceof HTMLElement)) return;

      const st = ensureState(target);
      st.hovered = true;
      st.pressing = true;
      st.deep = false;
      st.pressAt = performance.now();
      st.targetForce = typeof e.webkitForce === 'number'
        ? Math.max(0.35, Math.min(1, (e.webkitForce - 1) * 0.55 + 0.35))
        : 0.45;
      st.pulseAlpha = 0.92;
      st.pulseRadius = 12;

      pressStartY = e.clientY;
      pressCancelledByScroll = false;
      activePressEl = target;
      activeHoverEl = target;

      target.classList.add('is-3d-pressing');
      updateTargetsFromPoint(target, e.clientX, e.clientY);
    }, { passive: true });

    // Hardware Apple Trackpad / iOS Force Touch progressive pressure telemetry
    document.addEventListener('webkitmouseforcechanged', (e) => {
      if (!activePressEl || reducedMotion.matches) return;
      const st = states.get(activePressEl);
      if (!st || !st.pressing) return;
      const norm = Math.max(0, Math.min(1, ((e.webkitForce || 1) - 1) / 1.4));
      st.targetForce = Math.max(st.targetForce, norm);
      st.targetTz = -7 - norm * 6;
      st.targetScale = 0.985 - norm * 0.014;
      if (norm > 0.65 && !st.deep) {
        st.deep = true;
        st.pulseAlpha = 1;
        st.pulseRadius = 10;
        activePressEl.classList.add('is-3d-deep');
      }
      wake(activePressEl);
    }, { passive: true });

    const onPointerEnd = (e) => {
      const btn = e.target instanceof Element ? e.target.closest('.atlas-3d-touch-btn') : null;
      if (btn instanceof HTMLElement) resetButton(btn);
      document.querySelectorAll('.atlas-3d-touch-btn.is-3d-pressing').forEach(resetButton);

      if (!activePressEl) return;
      const isTouch = e.pointerType === 'touch' || e.type === 'pointercancel';
      releaseCard(activePressEl, isTouch);
      if (isTouch && activeHoverEl === activePressEl) {
        activeHoverEl = null;
      }
      activePressEl = null;
    };

    document.addEventListener('pointerup', onPointerEnd, { passive: true });
    document.addEventListener('pointercancel', onPointerEnd, { passive: true });

    document.addEventListener('pointerout', (e) => {
      if (e.target instanceof Element && e.target.classList.contains('atlas-3d-touch-btn')) {
        if (!(e.relatedTarget instanceof Node) || !e.target.contains(e.relatedTarget)) {
          resetButton(e.target);
        }
      }
      if (!activeHoverEl) return;
      if (e.relatedTarget instanceof Node && activeHoverEl.contains(e.relatedTarget)) return;
      if (e.target === activeHoverEl || (e.target instanceof Node && activeHoverEl.contains(e.target))) {
        releaseCard(activeHoverEl, true);
        if (activePressEl === activeHoverEl) activePressEl = null;
        activeHoverEl = null;
      }
    }, { passive: true });

    tagCards();
    listenToMedia(reducedMotion, tagCards);

    return {
      tagCards,
      getActiveCount: () => activeElements.size,
      getCardCount: () => document.querySelectorAll('.atlas-3d-touch').length
    };
  }

  /* ------------------------------------------------------------------------
   * 4. Smooth Anchor Navigation (Fixed-Nav Offset & Target Reveal)
   * ------------------------------------------------------------------------ */
  function initSmoothAnchors(reducedMotion, revealApi) {
    // Open the right chapter before measuring a destination, including on history navigation.
    function openChapter(target) {
      // Preserve older product links even when a topic is nested inside an archive.
      for (let parent = target; parent; parent = parent.parentElement) {
        if (parent.matches('details.atlas-chapter') && !parent.open) parent.open = true;
      }
    }

    function revealHash() {
      if (!window.location.hash) return;
      let target;
      try {
        target = document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
      } catch (_) { return; }
      if (!target) return;
      openChapter(target);
      revealApi.revealTarget(target);
    }

    document.addEventListener('click', (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (!(event.target instanceof Element)) return;
      const anchor = event.target.closest('a[href]');
      if (!(anchor instanceof HTMLAnchorElement)) return;
      // A language switch can change the query on this same file. Let it navigate.
      if (anchor.closest('.product-nav, #regionDropdown')) return;

      const rawHref = anchor.getAttribute('href') || '';
      if (!rawHref || rawHref === '#') return;

      let url;
      try {
        url = new URL(anchor.href, window.location.href);
      } catch (_) {
        return;
      }
      if (!url.hash || url.hash === '#') return;
      if (url.origin !== window.location.origin || url.pathname !== window.location.pathname) return;

      let target = null;
      try {
        target = document.getElementById(decodeURIComponent(url.hash.slice(1)));
      } catch (_) {
        target = null;
      }
      if (!target) return;

      event.preventDefault();
      openChapter(target);
      revealApi.revealTarget(target);
      if (anchor.matches('.hz-up') && target.id === 'top') {
        document.querySelector('#hz-nav .atlas-brand')?.focus({ preventScroll: true });
      } else if (target.matches('[tabindex="-1"]')) {
        target.focus({ preventScroll: true });
      }
      const parentReveal = target.closest('section, article');
      if (parentReveal) revealApi.revealTarget(parentReveal);

      const offsetTop = Math.max(0, target.getBoundingClientRect().top + getScrollTop() - getNavHeight() - (target.matches("#live-sandbox, #overview") ? 0 : 16));
      window.scrollTo({
        top: offsetTop,
        behavior: reducedMotion.matches ? 'instant' : 'smooth'
      });

      try {
        if (window.location.hash !== url.hash && window.history && window.history.pushState) {
          window.history.pushState(null, '', url.hash);
        }
      } catch (_) {
        window.location.hash = url.hash;
      }
    });

    revealHash();
    window.addEventListener('hashchange', revealHash);
  }

  /* ------------------------------------------------------------------------
   * 5. CountUp Numbers
   * ------------------------------------------------------------------------ */
  class CountUp {
    constructor(element, target, duration = 2000) {
      this.element = element;
      this.target = parseFloat(target);
      this.duration = duration;
      this.start = 0;
      this.decimals = (target.toString().split('.')[1] || '').length;
    }

    animate() {
      const startTime = performance.now();
      const step = (currentTime) => {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / this.duration, 1);
        const easeOut = 1 - Math.pow(1 - progress, 3);
        const current = this.start + (this.target - this.start) * easeOut;
        this.element.textContent = current.toFixed(this.decimals);
        if (progress < 1) {
          requestAnimationFrame(step);
        } else {
          this.element.textContent = this.target.toFixed(this.decimals);
        }
      };
      requestAnimationFrame(step);
    }
  }

  function initCountUp(reducedMotion) {
    if (reducedMotion.matches || !('IntersectionObserver' in window)) return;
    const targets = document.querySelectorAll('[data-countup]');
    if (!targets.length) return;

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        const target = el.dataset.countup || el.textContent;
        const duration = parseInt(el.dataset.duration, 10) || 2000;
        new CountUp(el, target, duration).animate();
        observer.unobserve(el);
      });
    }, { threshold: 0.5 });

    targets.forEach((el) => observer.observe(el));
  }

  function init() {
    let revealApi = null;
    let tiltApi = null;
    const controller = createScrollController((viewportH) => {
      revealApi?.flushSafetyReveal(viewportH);
    });
    const antigravityApi = initAntigravityParticleFields(controller.reducedMotion, controller.compact);
    tiltApi = initMouse3DTilt(controller.reducedMotion);
    revealApi = initScrollReveals(controller.reducedMotion, () => {
      tiltApi?.tagCards();
      controller.registerDynamicLayers();
      controller.schedule();
    });
    initSmoothAnchors(controller.reducedMotion, revealApi);
    initCountUp(controller.reducedMotion);

    window.ATLAS = window.ATLAS || {};
    window.ATLAS.Scroll = { CountUp };
    window.ATLAS.Touch3D = {
      getCardCount: () => tiltApi.getCardCount(),
      getActiveCount: () => tiltApi.getActiveCount(),
      getFieldCount: () => antigravityApi.count
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})(window, document);
