/**
 * modal.js — one reusable enquiry modal for every CTA on the page.
 *
 * Any <button>/<a> with data-cta="<type>" opens it. Optional attributes:
 *   data-source   where on the page the click came from (sent with the lead)
 *   data-config   preselects a configuration, e.g. "3 BHK + 3T"
 *   data-enquiry  overrides the enquiry type, e.g. "Master plan"
 *
 * Also exposes window.ScrollLock, shared with the lightbox and mobile nav.
 */
(function () {
  'use strict';

  /* ---------------- Shared scroll lock ---------------- */
  var lockCount = 0;
  window.ScrollLock = {
    lock: function () {
      if (lockCount++ === 0) {
        var sbw = window.innerWidth - document.documentElement.clientWidth;
        document.body.style.paddingRight = sbw > 0 ? sbw + 'px' : '';
        document.body.classList.add('is-locked');
      }
    },
    unlock: function () {
      if (lockCount > 0 && --lockCount === 0) {
        document.body.classList.remove('is-locked');
        document.body.style.paddingRight = '';
      }
    },
  };

  /* ---------------- CTA → modal copy ---------------- */
  var CTA_COPY = {
    enquire: {
      title: 'Request Project Details',
      sub: 'Share your details and a property expert will get in touch with complete project information.',
      submit: 'Request Details',
      enquiry: 'General enquiry',
    },
    brochure: {
      title: 'Get Project Brochure',
      sub: 'The official brochure is being finalised. Share your details and we will send it to you as soon as it is released.',
      submit: 'Get the Brochure',
      enquiry: 'Brochure',
    },
    price: {
      title: 'Get Latest Price Details',
      sub: 'Receive the current price list and a detailed cost sheet with all applicable charges.',
      submit: 'Get Price Details',
      enquiry: 'Price details',
    },
    visit: {
      title: 'Book Your Site Visit',
      sub: 'A property expert will call to confirm a time that suits you and share directions.',
      submit: 'Book Site Visit',
      enquiry: 'Site visit',
    },
    floorplan: {
      title: 'Get Floor Plans',
      sub: 'Unit-wise floor plans are shared on request. Pick a configuration and we will send the relevant plans.',
      submit: 'Get Floor Plans',
      enquiry: 'Floor plans',
    },
    callback: {
      title: 'Request a Callback',
      sub: 'Leave your number and a property expert will call you back.',
      submit: 'Request a Callback',
      enquiry: 'Callback',
    },
  };
  var ENQUIRY_TITLES = { 'Master plan': 'Get the Master Plan' };

  var modal, dialog, titleEl, subEl, mountEl, lastFocus, closeTimer;

  function focusables() {
    return Array.prototype.filter.call(
      dialog.querySelectorAll('a[href], button:not([disabled]), input:not([type="hidden"]):not([tabindex="-1"]), select, textarea, [tabindex="0"]'),
      function (el) { return el.offsetParent !== null; }
    );
  }

  function open(trigger, isAuto) {
    markPopupSeen();
    var type = trigger.dataset.cta in CTA_COPY ? trigger.dataset.cta : 'enquire';
    var copy = CTA_COPY[type];
    var enquiry = trigger.dataset.enquiry || copy.enquiry;
    var config = trigger.dataset.config || '';
    var source = trigger.dataset.source || 'unknown';

    titleEl.textContent = ENQUIRY_TITLES[enquiry] || copy.title;
    subEl.textContent = (config ? 'For ' + config + '. ' : '') + copy.sub;

    // Fresh form on every open, so a previous success/error state never lingers.
    window.LeadForms.mount(mountEl, {
      variant: 'full',
      source: source,
      cta: type,
      submitLabel: copy.submit,
      enquiryType: enquiry,
      configuration: config,
    });

    clearTimeout(closeTimer);
    lastFocus = document.activeElement;
    modal.hidden = false;
    // force reflow so the transition runs
    void modal.offsetWidth;
    modal.classList.add('is-open');
    window.ScrollLock.lock();
    document.addEventListener('keydown', onKey);

    var first = mountEl.querySelector('input:not([type="hidden"]):not([tabindex="-1"])');
    // Avoid popping the keyboard over the title on small phones
    // or starting the form (lead_form_start) for a visitor who did not ask for it.
    var target = !isAuto && window.matchMedia('(min-width: 640px)').matches && first ? first : titleEl;
    setTimeout(function () { target.focus({ preventScroll: true }); }, 60);

    if (!isAuto) window.track('cta_click', { cta: type, source: source, configuration: config });
    window.track('modal_open', { cta: type, source: source });
  }

  function close() {
    if (modal.hidden) return;
    modal.classList.remove('is-open');
    document.removeEventListener('keydown', onKey);
    window.ScrollLock.unlock();
    closeTimer = setTimeout(function () { modal.hidden = true; mountEl.innerHTML = ''; }, 400);
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus({ preventScroll: true });
  }

  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key !== 'Tab') return;
    var items = focusables();
    if (!items.length) return;
    var first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  /* ---------------- Timed pop-up ---------------- */
  var POPUP_KEY = 'ps150_popup_seen';
  var popupSeen = false;

  function markPopupSeen() {
    popupSeen = true;
    try { sessionStorage.setItem(POPUP_KEY, '1'); } catch (e) { /* ignore */ }
  }

  function popupNotNeeded() {
    if (popupSeen) return true;
    try { return !!(sessionStorage.getItem(POPUP_KEY) || sessionStorage.getItem('ps150_last_lead')); }
    catch (e) { return false; }
  }

  // Never interrupt an open menu/lightbox, a hidden tab, or someone already filling in a form.
  function visitorIsBusy() {
    if (document.hidden || document.body.classList.contains('is-locked')) return true;
    var active = document.activeElement;
    if (active && active.closest('.lead-form')) return true;
    return Array.prototype.some.call(
      document.querySelectorAll('.lead-form [name="name"], .lead-form [name="phone"], .lead-form [name="email"]'),
      function (el) { return el.value.trim() !== ''; }
    );
  }

  function tryAutoPopup() {
    if (popupNotNeeded()) return;
    if (visitorIsBusy()) { setTimeout(tryAutoPopup, 2000); return; }
    open({ dataset: { cta: 'enquire', source: 'auto-popup' } }, true);
  }

  document.addEventListener('DOMContentLoaded', function () {
    modal = document.getElementById('enquiry-modal');
    if (!modal) return;
    dialog = modal.querySelector('.modal-dialog');
    titleEl = document.getElementById('modal-title');
    titleEl.setAttribute('tabindex', '-1');
    subEl = document.getElementById('modal-sub');
    mountEl = document.getElementById('modal-form-mount');

    // One delegated listener handles every CTA, including ones added later.
    document.addEventListener('click', function (e) {
      var trigger = e.target.closest('button[data-cta], a[data-cta]');
      if (!trigger) return;
      e.preventDefault();
      open(trigger);
    });

    modal.addEventListener('click', function (e) {
      if (e.target.closest('[data-modal-close]')) close();
    });

    var popup = (window.SITE_CONFIG || {}).autoPopup || {};
    if (popup.enabled) setTimeout(tryAutoPopup, popup.delayMs);
  });

  window.EnquiryModal = { open: open, close: close };
})();
