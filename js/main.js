/**
 * main.js — page behaviour: header, navigation, reveals, counters,
 * FAQ accordion, location tabs, amenity slider, parallax, sticky CTAs and tracking.
 */
(function () {
  'use strict';

  var root = document.documentElement;
  root.classList.add('js');
  var CONFIG = window.SITE_CONFIG || {};
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- Contact links from config ---------------- */
  function bindContacts() {
    var waHref = 'https://wa.me/' + CONFIG.whatsappNumber + '?text=' + encodeURIComponent(CONFIG.whatsappMessage || '');
    document.querySelectorAll('.js-phone-link').forEach(function (a) { a.href = 'tel:' + CONFIG.phoneE164; });
    document.querySelectorAll('.js-phone-text').forEach(function (s) { s.textContent = CONFIG.phoneDisplay; });
    document.querySelectorAll('.js-wa-link').forEach(function (a) { a.href = waHref; });
  }

  /* ---------------- Header + sticky mobile bar ---------------- */
  function initScrollState() {
    var header = document.getElementById('site-header');
    var bar = document.querySelector('.mobile-bar');
    var hero = document.getElementById('home');
    var heroMedia = document.querySelector('.hero-media');
    var parallax = !reduceMotion && window.matchMedia('(min-width: 900px)').matches;
    var ticking = false;

    function update() {
      var y = window.scrollY;
      header.classList.toggle('is-scrolled', y > 40);
      if (bar) bar.classList.toggle('is-visible', y > (hero ? hero.offsetHeight * 0.6 : 400));
      if (parallax && heroMedia && y < window.innerHeight * 1.2) {
        heroMedia.style.transform = 'translate3d(0,' + (y * 0.22).toFixed(1) + 'px,0)';
      }
      ticking = false;
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();
  }

  /* ---------------- Mobile navigation ---------------- */
  function initNav() {
    var toggle = document.querySelector('.nav-toggle');
    var nav = document.getElementById('primary-nav');
    if (!toggle || !nav) return;
    var isOpen = false;

    function set(open) {
      if (open === isOpen) return;
      isOpen = open;
      nav.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      if (open) window.ScrollLock.lock(); else window.ScrollLock.unlock();
    }
    toggle.addEventListener('click', function () { set(!isOpen); });
    nav.addEventListener('click', function (e) { if (e.target.closest('a, button')) set(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && isOpen) { set(false); toggle.focus(); } });
    window.matchMedia('(min-width: 1200px)').addEventListener('change', function (mq) { if (mq.matches) set(false); });
  }

  /* ---------------- Active nav link ---------------- */
  function initActiveLinks() {
    var links = {};
    document.querySelectorAll('.primary-nav a[href^="#"]').forEach(function (a) { links[a.getAttribute('href').slice(1)] = a; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        Object.keys(links).forEach(function (id) { links[id].classList.toggle('is-active', id === en.target.id); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    Object.keys(links).forEach(function (id) { var s = document.getElementById(id); if (s) io.observe(s); });
  }

  /* ---------------- Reveal on scroll ---------------- */
  function initReveal() {
    var els = document.querySelectorAll('.reveal');
    if (reduceMotion || !('IntersectionObserver' in window)) {
      els.forEach(function (el) { el.classList.add('is-in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    els.forEach(function (el) { io.observe(el); });
  }

  /* ---------------- Count-up numbers ---------------- */
  function initCounters() {
    var els = document.querySelectorAll('[data-count]');
    if (reduceMotion || !('IntersectionObserver' in window)) return; // static values already in HTML
    function fmt(el, v) {
      var dec = +(el.dataset.decimals || 0);
      return el.dataset.format === 'en-IN' ? Math.round(v).toLocaleString('en-IN') : v.toFixed(dec);
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        var el = en.target, target = parseFloat(el.dataset.count), t0 = null, dur = 1600;
        (function step(ts) {
          if (!t0) t0 = ts;
          var p = Math.min((ts - t0) / dur, 1);
          var eased = 1 - Math.pow(1 - p, 4);
          el.textContent = fmt(el, target * eased);
          if (p < 1) requestAnimationFrame(step); else el.textContent = fmt(el, target);
        })(performance.now());
      });
    }, { threshold: 0.6 });
    els.forEach(function (el) { io.observe(el); });
  }

  /* ---------------- FAQ accordion ---------------- */
  function setPanel(btn, open) {
    var panel = document.getElementById(btn.getAttribute('aria-controls'));
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    panel.style.cssText = '';
    panel.hidden = !open;
  }

  function initFaqTools() {
    var root = document.getElementById('faq');
    if (!root) return;
    var items = Array.prototype.slice.call(root.querySelectorAll('.acc-item'));
    var chips = Array.prototype.slice.call(root.querySelectorAll('[data-faq-filter]'));
    var toggle = root.querySelector('[data-faq-toggle]');

    function visibleBtns() {
      return items.filter(function (it) { return !it.hidden; }).map(function (it) { return it.querySelector('.acc-btn'); });
    }
    function syncToggle() {
      if (!toggle) return;
      var btns = visibleBtns();
      var allOpen = btns.length && btns.every(function (b) { return b.getAttribute('aria-expanded') === 'true'; });
      toggle.textContent = allOpen ? 'Collapse all' : 'Expand all';
    }

    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        var cat = chip.getAttribute('data-faq-filter');
        chips.forEach(function (c) {
          var on = c === chip;
          c.classList.toggle('is-active', on);
          c.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        items.forEach(function (it) { it.hidden = cat !== 'all' && it.getAttribute('data-cat') !== cat; });
        syncToggle();
        window.track('faq_filter', { category: cat });
      });
    });

    if (toggle) {
      toggle.addEventListener('click', function () {
        var open = toggle.textContent === 'Expand all';
        visibleBtns().forEach(function (b) { setPanel(b, open); });
        syncToggle();
      });
    }
    root.addEventListener('click', function (e) {
      if (e.target.closest('.acc-btn')) setTimeout(syncToggle, 0);
    });

    // Deep link: #faq-3 opens and scrolls to that question
    var m = /^#faq-(\d+)$/.exec(location.hash);
    if (m) {
      var btn = document.getElementById('faq-' + m[1] + '-btn');
      if (btn) { setPanel(btn, true); btn.scrollIntoView({ block: 'center' }); syncToggle(); }
    }
  }

  function initAccordion() {
    document.querySelectorAll('.acc-btn').forEach(function (btn) {
      var panel = document.getElementById(btn.getAttribute('aria-controls'));
      btn.addEventListener('click', function () {
        var open = btn.getAttribute('aria-expanded') === 'true';
        btn.setAttribute('aria-expanded', open ? 'false' : 'true');
        if (open) {
          if (reduceMotion) { panel.hidden = true; return; }
          panel.style.height = panel.scrollHeight + 'px';
          requestAnimationFrame(function () {
            panel.style.transition = 'height .4s cubic-bezier(.22,1,.36,1)';
            panel.style.height = '0px';
          });
          panel.addEventListener('transitionend', function done() {
            panel.hidden = true; panel.style.cssText = ''; panel.removeEventListener('transitionend', done);
          });
        } else {
          panel.hidden = false;
          if (reduceMotion) return;
          var h = panel.scrollHeight;
          panel.style.height = '0px';
          requestAnimationFrame(function () {
            panel.style.transition = 'height .45s cubic-bezier(.22,1,.36,1)';
            panel.style.height = h + 'px';
          });
          panel.addEventListener('transitionend', function done() {
            panel.style.cssText = ''; panel.removeEventListener('transitionend', done);
          });
          window.track('faq_open', { question: btn.textContent.trim() });
        }
      });
    });
  }

  /* ---------------- Location tabs ---------------- */
  function initTabs() {
    var tabs = Array.prototype.slice.call(document.querySelectorAll('.tab-list [role="tab"]'));
    if (!tabs.length) return;

    // Distance bars scaled to the furthest place in each panel
    document.querySelectorAll('.tab-panel').forEach(function (panel) {
      var lis = panel.querySelectorAll('[data-km]');
      var max = Math.max.apply(null, Array.prototype.map.call(lis, function (li) { return +li.dataset.km; }));
      lis.forEach(function (li) { li.style.setProperty('--w', Math.max(6, (li.dataset.km / max) * 100).toFixed(1) + '%'); });
    });
    function draw(panel) { requestAnimationFrame(function () { panel.classList.add('is-drawn'); }); }

    function select(tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        var p = document.getElementById(t.getAttribute('aria-controls'));
        p.hidden = !on;
        if (on) draw(p);
      });
      if (focus) tab.focus();
      tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () { select(tab); window.track('location_tab', { tab: tab.textContent.trim() }); });
      tab.addEventListener('keydown', function (e) {
        var n = null;
        if (e.key === 'ArrowRight') n = tabs[(i + 1) % tabs.length];
        if (e.key === 'ArrowLeft') n = tabs[(i - 1 + tabs.length) % tabs.length];
        if (e.key === 'Home') n = tabs[0];
        if (e.key === 'End') n = tabs[tabs.length - 1];
        if (n) { e.preventDefault(); select(n, true); }
      });
    });

    // Draw the first panel's bars when the section scrolls into view
    var first = document.getElementById(tabs[0].getAttribute('aria-controls'));
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (en) {
        if (en[0].isIntersecting) { draw(first); io.disconnect(); }
      }, { threshold: 0.3 });
      io.observe(first);
    } else draw(first);
  }

  /* ---------------- Amenity slider ---------------- */
  function initSliders() {
    document.querySelectorAll('[data-slider]').forEach(function (s) {
      var track = s.querySelector('[data-slider-track]');
      var prev = s.querySelector('[data-slider-prev]');
      var next = s.querySelector('[data-slider-next]');
      function step() { var slide = track.querySelector('.slide'); return slide ? slide.getBoundingClientRect().width + 16 : track.clientWidth; }
      function update() {
        prev.disabled = track.scrollLeft <= 4;
        next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
      }
      prev.addEventListener('click', function () { track.scrollBy({ left: -step(), behavior: reduceMotion ? 'auto' : 'smooth' }); });
      next.addEventListener('click', function () { track.scrollBy({ left: step(), behavior: reduceMotion ? 'auto' : 'smooth' }); });
      track.addEventListener('scroll', function () { requestAnimationFrame(update); }, { passive: true });
      track.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight') { e.preventDefault(); next.click(); }
        if (e.key === 'ArrowLeft') { e.preventDefault(); prev.click(); }
      });
      window.addEventListener('resize', update);
      update();
    });
  }

  /* ---------------- Click tracking for call / WhatsApp / directions ---------------- */
  function initTracking() {
    document.addEventListener('click', function (e) {
      var el = e.target.closest('[data-track]');
      if (el) window.track(el.dataset.track + '_click', { source: el.dataset.source || '' });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    bindContacts();
    initScrollState();
    initNav();
    initActiveLinks();
    initReveal();
    initCounters();
    initAccordion();
    initFaqTools();
    initTabs();
    initSliders();
    initTracking();
    var y = document.getElementById('year');
    if (y) y.textContent = new Date().getFullYear();
  });
})();
