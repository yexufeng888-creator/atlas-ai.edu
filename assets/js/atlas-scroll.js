/**
 * ATLAS Apple Scroll Effects
 * 类似 GDYXeAI 的 apple-scroll.js
 */

(function(window, document) {
  'use strict';

  // 视差滚动效果
  class ParallaxScroll {
    constructor() {
      this.elements = [];
      this.init();
    }

    init() {
      // 查找所有带 data-parallax 属性的元素
      document.querySelectorAll('[data-parallax]').forEach(el => {
        const speed = parseFloat(el.dataset.parallax) || 0.5;
        this.elements.push({ el, speed });
      });

      if (this.elements.length > 0) {
        this.bindEvents();
        this.update();
      }
    }

    bindEvents() {
      let ticking = false;

      window.addEventListener('scroll', () => {
        if (!ticking) {
          window.requestAnimationFrame(() => {
            this.update();
            ticking = false;
          });
          ticking = true;
        }
      });
    }

    update() {
      const scrollY = window.pageYOffset;

      this.elements.forEach(({ el, speed }) => {
        const rect = el.getBoundingClientRect();
        const elementTop = rect.top + scrollY;
        const elementHeight = rect.height;
        const viewportHeight = window.innerHeight;

        // 只在元素在视口附近时计算
        if (scrollY + viewportHeight > elementTop - 200 &&
            scrollY < elementTop + elementHeight + 200) {
          const offset = (scrollY - elementTop) * speed;
          el.style.transform = `translateY(${offset}px)`;
        }
      });
    }
  }

  // 淡入动画
  class FadeInObserver {
    constructor() {
      this.elements = [];
      this.init();
    }

    init() {
      if (!('IntersectionObserver' in window)) return;

      const options = {
        root: null,
        rootMargin: '0px',
        threshold: 0.1
      };

      this.observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            // 一次性动画，观察后即移除
            this.observer.unobserve(entry.target);
          }
        });
      }, options);

      // 观察所有带 data-fade-in 属性的元素
      document.querySelectorAll('[data-fade-in]').forEach(el => {
        el.classList.add('atlas-fade-in');
        this.observer.observe(el);
      });
    }
  }

  // Apply the same calm, section-by-section reveal to all formal page layouts.
  class SectionRevealObserver {
    constructor() {
      if (!('IntersectionObserver' in window)) return;

      this.elements = [...document.querySelectorAll(
        'body > section:not(.hero):not(.site-legal-footer):not(.atlas-no-reveal), main > section:not(.site-legal-footer):not(.atlas-no-reveal), .page-section:not(.atlas-no-reveal)'
      )];
      if (!this.elements.length) return;

      this.elements.forEach((element) => element.classList.add('atlas-section-reveal'));
      const revealInViewport = () => {
        const thresholdY = window.innerHeight * 1.15;
        this.elements.forEach((element) => {
          if (element.classList.contains('is-visible')) return;
          const rect = element.getBoundingClientRect();
          if (rect.top <= thresholdY) {
            element.classList.add('is-visible');
            this.observer?.unobserve(element);
          }
        });
      };

      this.observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          this.observer.unobserve(entry.target);
        });
      }, { rootMargin: '80px 0px 80px 0px', threshold: 0 });

      this.elements.forEach((element) => this.observer.observe(element));
      revealInViewport();
      window.addEventListener('scroll', revealInViewport, { passive: true });
      window.setTimeout(revealInViewport, 450);
    }
  }

  // 平滑锚点滚动
  class SmoothAnchor {
    constructor() {
      this.init();
    }

    init() {
      document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', (e) => {
          const href = anchor.getAttribute('href');
          if (!href || href === '#') return;

          let target = null;
          try {
            target = document.querySelector(href);
          } catch (_) {
            target = null;
          }
          if (target) {
            e.preventDefault();
            target.classList.add('is-visible');
            const parentReveal = target.closest('.atlas-section-reveal');
            if (parentReveal) parentReveal.classList.add('is-visible');

            const offsetTop = Math.max(0, target.getBoundingClientRect().top + window.pageYOffset - 76);

            window.scrollTo({
              top: offsetTop,
              behavior: 'smooth'
            });

            // 更新 URL（兼容 file:// 与 http:// 协议）
            try {
              if (history.pushState) {
                history.pushState(null, null, href);
              }
            } catch (_) {
              window.location.hash = href;
            }
          }
        });
      });
    }
  }

  // 滚动进度条
  class ScrollProgress {
    constructor() {
      this.init();
    }

    init() {
      // 创建进度条元素
      this.bar = document.createElement('div');
      this.bar.className = 'atlas-scroll-progress';
      this.bar.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        height: 3px;
        background: linear-gradient(90deg, #2563eb, #06b6d4);
        z-index: 10000;
        transform-origin: left;
        transform: scaleX(0);
        transition: transform 0.1s ease-out;
      `;
      document.body.appendChild(this.bar);

      this.update();
      window.addEventListener('scroll', () => this.update());
      window.addEventListener('resize', () => this.update());
    }

    update() {
      const winScroll = document.documentElement.scrollTop || document.body.scrollTop;
      const height = document.documentElement.scrollHeight - document.documentElement.clientHeight;
      const scrolled = height > 0 ? (winScroll / height) : 0;
      this.bar.style.transform = `scaleX(${scrolled})`;
    }
  }

  // 数字滚动动画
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

        // 缓动函数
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

  // 自动初始化数字滚动
  function initCountUp() {
    if (!('IntersectionObserver' in window)) return;

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const el = entry.target;
          const target = el.dataset.countup || el.textContent;
          const duration = parseInt(el.dataset.duration) || 2000;

          new CountUp(el, target, duration).animate();
          observer.unobserve(el);
        }
      });
    }, { threshold: 0.5 });

    document.querySelectorAll('[data-countup]').forEach(el => {
      observer.observe(el);
    });
  }

  function initMarketingScroll() {
    const root = document.documentElement;
    const nav = document.querySelector('body > .global-nav');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const compact = window.matchMedia('(max-width: 900px), (pointer: coarse)');
    const supportsTranslate = window.CSS?.supports('translate', '0 1px');
    const layers = [];
    if (supportsTranslate) {
      document.querySelectorAll('.hero-cinema-stage, .phone-model-glow, .stage-orbit').forEach((element) => {
        const hero = element.matches('.hero-cinema-stage');
        element.classList.add('atlas-scroll-layer');
        layers.push({ element, anchor: element.parentElement, hero });
      });
    }

    const pendingReveals = new Set(document.querySelectorAll([
      '.homepage-capability', '.platform-heading', '.platform-card', '.phone-device-copy',
      '.apple-atlas-showcase h2', '.chip-performance__heading', '.atlas-live-sandbox .section-title',
      '.command-intro', '.command-panel', '.story-sticky h2', '.product-stage-copy > h2',
      '.section-header', '.feature-card', '.atlas-g-header', '.atlas-g-bento-card',
      '.atlas-pass-showcase h2', '.scene-card', '.comparison-col', '.faq-item', '.tech-card', '.cta > h2',
      '.product-overview-cta h2', '.team-manifesto', '.principle-card', '.team-thanks',
    ].join(',')));
    const activeReveals = new Map();
    let revealObserver;
    let frame = null;

    function syncFrame() {
      frame = null;
      const scroll = Math.max(0, window.scrollY);
      if (!reducedMotion.matches) {
        const height = window.innerHeight;
        const limit = compact.matches ? 12 : 36;
        // Read the stationary anchors before writing any translated positions.
        const offsets = layers.map(({ anchor, hero }) => {
          const rect = anchor.getBoundingClientRect();
          if (rect.bottom < 0 || rect.top > height) return 0;
          const center = rect.top + rect.height / 2;
          const offset = hero ? scroll * 0.14 : (height / 2 - center) * 0.085;
          return Math.round(Math.max(-limit, Math.min(limit, offset)));
        });
        layers.forEach(({ element }, index) => {
          const value = offsets[index] + 'px';
          if (element.style.getPropertyValue('--atlas-layer-y') !== value) {
            element.style.setProperty('--atlas-layer-y', value);
          }
        });
      }
      nav?.classList.toggle('atlas-nav-scrolled', scroll > 12);
    }

    function schedule() {
      if (frame === null) frame = window.requestAnimationFrame(syncFrame);
    }

    function syncReveals() {
      revealObserver?.disconnect();
      if (reducedMotion.matches) {
        activeReveals.forEach((animation) => animation.cancel());
        return;
      }
      if (!('IntersectionObserver' in window) || !('animate' in Element.prototype)) return;

      revealObserver = new IntersectionObserver((entries, observer) => {
        for (const { isIntersecting, target } of entries) {
          if (!isIntersecting || reducedMotion.matches || !pendingReveals.delete(target)) continue;
          observer.unobserve(target);
          if (target.matches(':focus-within') || target.closest(':target') || target.querySelector(':target')) continue;

          const animation = target.animate([
            { opacity: 0.35, translate: compact.matches ? '0 8px' : '0 16px' },
            { opacity: 1, translate: '0 0' },
          ], { duration: compact.matches ? 340 : 500, easing: 'cubic-bezier(.2,.72,.25,1)' });
          activeReveals.set(target, animation);
          const cancel = () => animation.cancel();
          const cleanup = () => {
            target.removeEventListener('focusin', cancel);
            activeReveals.delete(target);
          };
          target.addEventListener('focusin', cancel, { once: true });
          animation.finished.then(cleanup, cleanup);
        }
      }, { threshold: 0.06 });

      // Visible content, including restored scroll positions, starts fully rendered.
      const height = window.innerHeight;
      pendingReveals.forEach((target) => {
        if (target.getBoundingClientRect().top < height) pendingReveals.delete(target);
        else revealObserver.observe(target);
      });
    }

    root.classList.add('atlas-scroll-marketing');
    syncReveals();
    const listen = (media, listener) => {
      if (media.addEventListener) media.addEventListener('change', listener);
      else media.addListener(listener);
    };
    listen(reducedMotion, () => {
      syncReveals();
      schedule();
    });
    listen(compact, schedule);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    window.addEventListener('pageshow', () => {
      root.classList.add('atlas-scroll-ready');
      schedule();
    });
    schedule();
  }

  // 初始化所有效果
  function init() {
    if (document.body.matches('.atlas-marketing-home, [data-atlas-marketing-scroll]')) {
      initMarketingScroll();
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) initCountUp();
      return;
    }
    new ParallaxScroll();
    new FadeInObserver();
    new SectionRevealObserver();
    new SmoothAnchor();
    new ScrollProgress();
    initCountUp();

    console.log('✅ ATLAS Scroll Effects initialized');
  }

  // DOM 加载完成后初始化
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // 导出 API
  window.ATLAS = window.ATLAS || {};
  window.ATLAS.Scroll = {
    CountUp: CountUp
  };

})(window, document);
