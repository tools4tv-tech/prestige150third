/**
 * gallery.js — gallery filtering, "view all", and a shared lightbox
 * used by both the gallery (data-lightbox="gallery") and floor plans (data-lightbox="plans").
 * Supports keyboard (←/→/Esc), swipe, and zoom for detailed floor plans.
 */
(function () {
  'use strict';

  var lb, stage, img, captionEl, counterEl, zoomBtn, ctaBtn, prevBtn, nextBtn;
  var items = [], index = 0, group = '', lastFocus = null;

  function visibleItems(groupName) {
    return Array.prototype.filter.call(
      document.querySelectorAll('[data-lightbox="' + groupName + '"]'),
      function (el) { return el.offsetParent !== null; }
    );
  }

  function render() {
    var el = items[index];
    if (!el) return;
    var src = el.dataset.full;
    var thumb = el.querySelector('img');
    setZoom(false);
    stage.classList.add('is-loading');
    img.onload = function () { stage.classList.remove('is-loading'); };
    img.src = src;
    img.alt = thumb ? thumb.alt : '';
    captionEl.textContent = el.dataset.caption || '';
    counterEl.textContent = String(index + 1).padStart(2, '0') + ' / ' + String(items.length).padStart(2, '0');
    var multiple = items.length > 1;
    prevBtn.hidden = !multiple;
    nextBtn.hidden = !multiple;
    // Preload neighbours for instant navigation
    [index - 1, index + 1].forEach(function (i) {
      var n = items[(i + items.length) % items.length];
      if (n && n !== el) { var p = new Image(); p.src = n.dataset.full; }
    });
  }

  function open(trigger) {
    group = trigger.dataset.lightbox;
    items = visibleItems(group);
    index = Math.max(0, items.indexOf(trigger));
    lastFocus = trigger;
    var isPlans = group === 'plans';
    zoomBtn.hidden = !isPlans;
    ctaBtn.hidden = !isPlans;
    render();
    lb.hidden = false;
    void lb.offsetWidth;
    lb.classList.add('is-open');
    window.ScrollLock.lock();
    document.addEventListener('keydown', onKey);
    document.getElementById('lb-close').focus({ preventScroll: true });
    window.track('lightbox_open', { group: group, item: trigger.dataset.caption || '' });
  }

  function close() {
    if (lb.hidden) return;
    lb.classList.remove('is-open');
    document.removeEventListener('keydown', onKey);
    window.ScrollLock.unlock();
    setTimeout(function () { lb.hidden = true; img.removeAttribute('src'); }, 300);
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  }

  function go(step) {
    if (items.length < 2) return;
    index = (index + step + items.length) % items.length;
    render();
  }

  function setZoom(on) {
    stage.classList.toggle('is-zoomed', on);
    zoomBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    zoomBtn.setAttribute('aria-label', on ? 'Zoom out' : 'Zoom image');
    if (on) {
      // centre the zoomed image
      requestAnimationFrame(function () {
        stage.scrollLeft = (stage.scrollWidth - stage.clientWidth) / 2;
        stage.scrollTop = (stage.scrollHeight - stage.clientHeight) / 2;
      });
    }
  }

  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowRight') go(1);
    else if (e.key === 'ArrowLeft') go(-1);
    else if (e.key === 'Tab') {
      var f = Array.prototype.filter.call(lb.querySelectorAll('button'), function (b) { return !b.hidden; });
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  }

  function initLightbox() {
    lb = document.getElementById('lightbox');
    if (!lb) return;
    stage = document.getElementById('lb-stage');
    img = document.getElementById('lb-img');
    captionEl = document.getElementById('lb-caption');
    counterEl = document.getElementById('lb-counter');
    zoomBtn = document.getElementById('lb-zoom');
    ctaBtn = document.getElementById('lb-cta');
    prevBtn = document.getElementById('lb-prev');
    nextBtn = document.getElementById('lb-next');

    document.addEventListener('click', function (e) {
      var t = e.target.closest('[data-lightbox]');
      if (t) { e.preventDefault(); open(t); }
    });
    document.getElementById('lb-close').addEventListener('click', close);
    prevBtn.addEventListener('click', function () { go(-1); });
    nextBtn.addEventListener('click', function () { go(1); });
    zoomBtn.addEventListener('click', function () { setZoom(!stage.classList.contains('is-zoomed')); });
    // The CTA closes the viewer first; the modal's delegated listener then opens the enquiry form.
    ctaBtn.addEventListener('click', close);

    // Click on the dark backdrop (not the image) closes; click on a floor plan toggles zoom.
    stage.addEventListener('click', function (e) {
      if (e.target === img) { if (group === 'plans') setZoom(!stage.classList.contains('is-zoomed')); }
      else if (!stage.classList.contains('is-zoomed')) close();
    });

    // Swipe navigation (disabled while zoomed so panning works)
    var x0 = null, y0 = null;
    stage.addEventListener('touchstart', function (e) {
      if (stage.classList.contains('is-zoomed')) return;
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
    }, { passive: true });
    stage.addEventListener('touchend', function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
      x0 = y0 = null;
    }, { passive: true });
  }

  function initFilters() {
    var grid = document.getElementById('gallery-grid');
    var moreBtn = document.getElementById('gallery-more');
    if (!grid) return;
    var buttons = document.querySelectorAll('.filter-btn');

    buttons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var f = btn.dataset.filter;
        buttons.forEach(function (b) {
          var on = b === btn;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        grid.querySelectorAll('.g-item').forEach(function (it) {
          it.classList.toggle('is-filtered', f !== 'all' && it.dataset.cat !== f);
        });
        // A filtered category is short enough to show in full
        var showAll = f !== 'all' || moreBtn.getAttribute('aria-expanded') === 'true';
        grid.classList.toggle('show-all', showAll);
        moreBtn.hidden = f !== 'all' || moreBtn.getAttribute('aria-expanded') === 'true';
        window.track('gallery_filter', { filter: f });
      });
    });

    moreBtn.addEventListener('click', function () {
      grid.classList.add('show-all');
      moreBtn.setAttribute('aria-expanded', 'true');
      moreBtn.hidden = true;
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initLightbox();
    initFilters();
  });
})();
