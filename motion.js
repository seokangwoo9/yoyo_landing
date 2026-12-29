// Decorative movement and one-shot interaction feedback share a single motion preference.
const yoyoMotion = (() => {
  'use strict';

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  const find = selector => document.querySelector(selector);
  const ease = 'cubic-bezier(.23, 1, .32, 1)';
  const toggle = find('.motion-toggle');
  const hero = find('.hero');
  const scene = find('.day-scene');
  const band = find('.light-band');
  const spill = find('.spill');
  const phone = find('.hero-phone');
  const dayPhone = find('.day-phone');
  const backCloud = find('.cloud');
  const frontCloud = find('.foreground');
  const indicator = find('.tab-indicator');
  const active = new WeakMap();
  // The local presentation opens in playback mode. The public site follows
  // the system preference until the visitor explicitly presses play.
  const offline = location.protocol === 'file:' || root.hasAttribute('data-autoplay');
  let optedIn = offline;
  let paused = false;
  const enabled = () => (optedIn || !reduced.matches) && !paused;

  // A cold compositor can spend the entire entrance rendering the first frame.
  // Keep the hero at its readable starting pose until that frame reaches the screen.
  if (enabled() && window.PerformanceObserver?.supportedEntryTypes?.includes('paint')
      && !performance.getEntriesByType('paint').length) {
    hero.classList.add('awaiting-paint');
    const present = () => {
      paints.disconnect();
      clearTimeout(fallback);
      hero.classList.remove('awaiting-paint');
    };
    const paints = new PerformanceObserver(present);
    const fallback = setTimeout(present, 3000);
    paints.observe({type: 'paint', buffered: true});
  }

  function animate(element, frames, duration, delay = 0) {
    if (!enabled() || !element?.animate) return;
    active.get(element)?.cancel();
    const effect = element.animate(frames, {duration, delay, easing: ease, fill: 'backwards'});
    active.set(element, effect);
    return effect;
  }

  function arrive(element, delay = 0, y = 10, duration = 260) {
    animate(element, [
      {opacity: .08, transform: `translate3d(0, ${y}px, 0)`},
      {opacity: 1, transform: 'translate3d(0, 0, 0)'}
    ], duration, delay);
  }

  function stagger(items, delay = 0) {
    Array.from(items, (el, n) => arrive(el, delay + n * 54, 22, 445));
  }

  function markTab(tab, instant = false) {
    if (instant) indicator.style.transition = 'none';
    indicator.style.width = `${tab.offsetWidth}px`;
    indicator.style.transform = `translateX(${tab.offsetLeft}px)`;
    if (instant) {
      indicator.getBoundingClientRect();
      indicator.style.transition = '';
    }
  }

  function swapPanel(tab, panel, direction) {
    markTab(tab, !direction);
    if (!direction || !enabled()) return;
    animate(panel, [
      {opacity: .45, transform: `translate3d(${direction * 22}px, 0, 0) scale(.985)`},
      {opacity: 1, transform: 'none'}
    ], 285);
    stagger(panel.querySelectorAll('.message, .story-fan button, .option'));
    arrive(find('.feature-line'));
    arrive(find('.feature-detail'), 48);
    stagger(document.querySelectorAll('.aside-conversation .message'), 60);
  }

  function heart(button) {
    if (!enabled()) return;
    const host = button.parentElement.closest('.photo-stage, .shared-image, .story-view');
    const shape = document.createElement('span');
    shape.className = 'float-heart';
    shape.append(button.querySelector('svg').cloneNode(true));
    host.append(shape);
    const effect = animate(shape, [
      {opacity: 0, transform: 'scale(.72) rotate(-12deg)'},
      {opacity: 1, transform: 'scale(1.14) rotate(6deg)', offset: .38},
      {opacity: 1, transform: 'scale(1)', offset: .65},
      {opacity: 0, transform: 'translateY(-24px) scale(.92)'}
    ], 660);
    effect.onfinish = effect.oncancel = () => shape.remove();
  }

  function castVote(button) {
    if (!enabled()) return;
    animate(button.querySelector('.select-dot'), [
      {transform: 'scale(.82)'}, {transform: 'scale(1.22)', offset: .5}, {transform: 'scale(1)'}
    ], 260);
    arrive(button.querySelector('.count'));
    arrive(find('.aside-conversation .mine'));
  }

  function changeImage(img, source, direction) {
    if (img.getAttribute('src') === source) return;
    if (enabled() && img.naturalWidth && img.clientWidth) {
      const previous = img.cloneNode();
      previous.className = 'leaving-photo';
      previous.alt = '';
      previous.setAttribute('aria-hidden', 'true');
      img.after(previous);
      const exit = animate(previous, [
        {opacity: 1, transform: 'none'},
        {opacity: 0, transform: `translateX(${direction * -12}%)`}
      ], 265);
      exit.onfinish = exit.oncancel = () => previous.remove();
      animate(img, [
        {transform: `translateX(${direction * 8}%) scale(1.06)`},
        {transform: 'none'}
      ], 290);
    }
    img.src = source;
  }

  // Animate a layout change from the previous rectangles, without tweening dimensions.
  function moveElements(elements, change) {
    if (!enabled()) return change();
    const before = elements.map(el => el.getBoundingClientRect());
    change();
    const after = elements.map(el => el.getBoundingClientRect());
    elements.forEach((el, i) => {
      const dx = before[i].left - after[i].left;
      const dy = before[i].top - after[i].top;
      if (dx || dy) animate(el, [
        {transform: `translate3d(${dx}px, ${dy}px, 0)`}, {transform: 'none'}
      ], 285);
    });
  }

  const questions = Array.from(document.querySelectorAll('details'));
  questions.forEach((details, i) => {
    details.querySelector('summary').addEventListener('click', event => {
      if (!enabled()) return;
      event.preventDefault();
      moveElements([...questions.slice(i + 1), find('footer')], () => { details.open = !details.open; });
    });
  });

  // Damp pointer and scroll input in real time, independent of monitor refresh rate.
  let pointerX = 0, pointerY = 0, x = 0, y = 0;
  let fly = 0;
  let raf = 0, last = 0;
  let seeHero = true, seeScene = false;

  function update(now) {
    raf = 0;
    if (!enabled() || document.hidden || (!seeHero && !seeScene)) return;
    const elapsed = Math.min(66, now - last || 16);
    const step = 1 - Math.exp(-elapsed / 105);
    last = now;
    const viewport = innerHeight;
    const stage = seeScene && scene.getBoundingClientRect();
    const travel = seeScene ? Math.min(1, Math.max(0, (viewport - stage.top) / (viewport + stage.height))) : 0;
    const distance = seeHero ? Math.min(1, scrollY / hero.offsetHeight) : 0;

    if (seeHero) {
      x += (pointerX - x) * step;
      y += (pointerY - y) * step;
      band.style.transform = `translate3d(${-x * 16}px, ${distance * 45 - y * 8}px, 0)`;
      spill.style.transform = `translate3d(${x * 48}px, ${y * 18}px, 0)`;
      phone.style.transform = `perspective(1300px) translate3d(${x * 5}px, ${distance * 10 + y * 3}px, 0) rotateY(${x * 4}deg) rotateX(${-y * 2}deg)`;
    }
    if (seeScene) {
      fly += (travel - fly) * step;
      const phase = (fly - .5) * 2;
      const spread = Math.min(96, innerWidth * .124);
      backCloud.style.transform = `translate3d(${phase * spread}px, ${phase * 30}px, 0)`;
      frontCloud.style.transform = `translate3d(${-phase * spread * 1.7}px, ${-phase * 28}px, 0)`;
      dayPhone.style.transform = `translate3d(0, ${Math.max(-7, -phase * 66)}px, 0)`;
    }
    if ((seeHero && Math.abs(pointerX-x) + Math.abs(pointerY-y) > .002) ||
        (seeScene && Math.abs(travel-fly) > .0008)) requestPaint();
  }

  function requestPaint() {
    if (!raf && enabled() && (seeHero || seeScene)) raf = requestAnimationFrame(update);
  }

  const watch = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (target === hero) {
        seeHero = isIntersecting;
        hero.classList.toggle('offstage', !seeHero);
      } else {
        seeScene = isIntersecting;
        if (seeScene) {
          const rect = scene.getBoundingClientRect();
          fly = (innerHeight - rect.top) / (innerHeight + rect.height);
        }
      }
    }
    requestPaint();
  }, {rootMargin: '80px'});
  watch.observe(hero);
  watch.observe(scene);
  hero.addEventListener('pointermove', e => {
    if (!enabled() || e.pointerType !== 'mouse') return;
    pointerX = e.clientX / innerWidth * 2 - 1;
    pointerY = e.pageY / hero.offsetHeight * 2 - 1;
    requestPaint();
  });
  hero.addEventListener('pointerleave', () => {
    pointerX = pointerY = 0;
    requestPaint();
  });
  window.addEventListener('scroll', requestPaint, {passive: true});
  window.addEventListener('resize', requestPaint);
  document.addEventListener('visibilitychange', requestPaint);

  // Never hide off-screen content. Reveals are optional enhancements on entry.
  const reveal = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      reveal.unobserve(target);
      if (!enabled()) continue;
      if (target.matches('.people, .perks, .theme-shelf')) stagger(target.children);
      else if (target.matches('.section-title')) stagger(target.children);
      else if (target.matches('.frame')) {
        arrive(target, 0, 36, 535);
        stagger(target.querySelectorAll('[role=tabpanel]:not([hidden]) .option'), 100);
      } else arrive(target, 0, 30, 495);
    }
  }, {rootMargin: '0px 0px 12px'});
  document.querySelectorAll('.people, .section-title, .frame, .feature-foot, .perks, .post, .theme-shelf').forEach(el => reveal.observe(el));
  new ResizeObserver(() => markTab(find('.feature-tabs [aria-selected="true"]'), true)).observe(find('.feature-tabs'));

  function applyPreference() {
    const stopped = !enabled();
    root.classList.toggle('motion-on', optedIn);
    root.classList.toggle('playing', !stopped);
    root.classList.toggle('still', paused);
    toggle.setAttribute('aria-pressed', String(stopped));
    toggle.dataset.enLabel = stopped ? 'Resume animations' : 'Pause animations';
    toggle.dataset.zhLabel = stopped ? '继续动画' : '暂停动画';
    toggle.setAttribute('aria-label', root.lang.startsWith('zh') ? toggle.dataset.zhLabel : toggle.dataset.enLabel);
    if (enabled()) requestPaint();
    else {
      cancelAnimationFrame(raf);
      raf = 0;
      if (reduced.matches && !optedIn) {
        for (const el of [phone, band, spill, dayPhone, backCloud, frontCloud]) el.style.transform = '';
      }
    }
    root.dispatchEvent(new Event('motionchange'));
  }
  reduced.addEventListener('change', () => {
    optedIn = offline;
    applyPreference();
  });
  toggle.addEventListener('click', () => {
    paused = enabled();
    if (!paused) optedIn = true;
    applyPreference();
  });
  applyPreference();

  return { get matches() { return enabled(); }, arrive, castVote, heart, swapPanel, changeImage, moveElements };
})();
