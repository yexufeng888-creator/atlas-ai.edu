(function (window, document) {
  'use strict';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const tiltCards = document.querySelectorAll(
    '.section-card, .workspace-card, .task-column, .preference-category, .timeline-item, ' +
    '.dashboard-card, .task-card, .event-card, .info-item, .preference-list li, .suggestion-card'
  );
  const revealItems = document.querySelectorAll(
    '.section-card, .workspace-card, .task-column, .preference-category, .timeline-item, ' +
    '.dashboard-card, .stat-card, .task-card, .event-card, .suggestion-card'
  );

  const existingCanvas = document.getElementById('particles-canvas');
  if (existingCanvas) {
    existingCanvas.setAttribute('aria-hidden', 'true');
    existingCanvas.style.display = 'none';
  }

  function resetTilt(card) {
    card.classList.remove('atlas-tilting');
    card.style.removeProperty('--atlas-tilt-x');
    card.style.removeProperty('--atlas-tilt-y');
  }

  tiltCards.forEach((card) => {
    card.classList.add('atlas-motion-card');

    if (finePointer && !reducedMotion) {
      card.addEventListener('pointermove', (event) => {
        if (event.pointerType !== 'mouse') return;
        const bounds = card.getBoundingClientRect();
        const x = (event.clientX - bounds.left) / bounds.width;
        const y = (event.clientY - bounds.top) / bounds.height;
        const tiltX = (0.5 - y) * 8;
        const tiltY = (x - 0.5) * 8;

        card.style.setProperty('--atlas-tilt-x', `${tiltX.toFixed(2)}deg`);
        card.style.setProperty('--atlas-tilt-y', `${tiltY.toFixed(2)}deg`);
        card.classList.add('atlas-tilting');
      });

      card.addEventListener('pointerleave', () => resetTilt(card));
      card.addEventListener('pointercancel', () => resetTilt(card));
    }

    card.addEventListener('pointerdown', (event) => {
      if (event.pointerType !== 'touch' || reducedMotion) return;
      card.classList.add('atlas-touch-pressed');
    });

    ['pointerup', 'pointercancel', 'pointerleave'].forEach((eventName) => {
      card.addEventListener(eventName, () => {
        card.classList.remove('atlas-touch-pressed');
      });
    });
  });

  if (reducedMotion || !('IntersectionObserver' in window)) {
    revealItems.forEach((item) => item.classList.add('is-visible'));
  } else {
    const revealVisibleItems = () => {
      const limit = window.innerHeight * 1.12;
      revealItems.forEach((item) => {
        if (item.classList.contains('is-visible')) return;
        if (item.getBoundingClientRect().top <= limit) {
          item.classList.add('is-visible');
        }
      });
    };
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { rootMargin: '60px 0px 60px 0px', threshold: 0 });

    revealItems.forEach((item, index) => {
      item.classList.add('atlas-reveal');
      item.style.setProperty('--atlas-reveal-delay', `${(index % 4) * 55}ms`);
      revealObserver.observe(item);
    });
    revealVisibleItems();
    window.addEventListener('scroll', revealVisibleItems, { passive: true });
    window.setTimeout(revealVisibleItems, 350);
  }

  document.querySelectorAll('.btn, .btn-primary, .btn-secondary, .quick-action, .new-chat-btn')
    .forEach((button) => {
      if (button.matches(':disabled, [aria-disabled="true"]')) return;
      button.classList.add('atlas-ripple-host');
      button.addEventListener('pointerdown', (event) => {
        if (event.pointerType !== 'mouse' && event.pointerType !== 'touch') return;
        const bounds = button.getBoundingClientRect();
        const size = Math.max(bounds.width, bounds.height) * 1.5;
        const ripple = document.createElement('span');
        ripple.className = 'atlas-ripple';
        ripple.style.setProperty('--atlas-ripple-size', `${size}px`);
        ripple.style.setProperty('--atlas-ripple-x', `${event.clientX - bounds.left - size / 2}px`);
        ripple.style.setProperty('--atlas-ripple-y', `${event.clientY - bounds.top - size / 2}px`);
        button.appendChild(ripple);
        ripple.addEventListener('animationend', () => ripple.remove(), { once: true });
      });
    });

  if (finePointer && !reducedMotion) {
    const glow = document.createElement('div');
    glow.className = 'atlas-pointer-glow';
    glow.setAttribute('aria-hidden', 'true');
    document.body.prepend(glow);

    let frame = 0;
    document.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse') return;
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        glow.style.left = `${event.clientX}px`;
        glow.style.top = `${event.clientY}px`;
        document.body.classList.add('atlas-pointer-active');
      });
    }, { passive: true });

    document.addEventListener('pointerleave', (event) => {
      if (event.target !== document.documentElement) return;
      document.body.classList.remove('atlas-pointer-active');
    });
  }
})(window, document);
