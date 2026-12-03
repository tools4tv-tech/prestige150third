/**
 * forms.js — single reusable lead form + submission logic.
 *
 * Every enquiry form on the page (hero, contact section, modal) is cloned from
 * <template id="lead-form-template"> and shares this validation and submit flow.
 *
 * Public API (window.LeadForms):
 *   mount(container, options)  -> renders a form into a container
 *   submitLead(payload)        -> sends a lead to CONFIG.lead.endpoint (UI-agnostic)
 * Also exposes window.track(event, data) for analytics hooks.
 */
(function () {
  'use strict';

  var CONFIG = window.SITE_CONFIG || {};
  var LEAD = CONFIG.lead || {};
  var PAGE_START = Date.now();
  var uid = 0;

  // Field lookup via elements collection (form.name would return the form's own name attribute).
  function F(form, n) { return form.elements.namedItem(n); }

  /* ---------------- Analytics hook ---------------- */
  // Pushes to GTM's dataLayer and calls gtag / fbq if they are present.
  window.dataLayer = window.dataLayer || [];
  window.track = function (event, data) {
    var payload = Object.assign({ event: event }, data || {});
    try {
      window.dataLayer.push(payload);
      if (typeof window.gtag === 'function') window.gtag('event', event, data || {});
      if (typeof window.fbq === 'function' && event === 'lead_submit_success') window.fbq('track', 'Lead');
    } catch (e) { /* never let analytics break the page */ }
    if (CONFIG.analytics && CONFIG.analytics.debug) console.info('[track]', payload);
  };

  /* ---------------- Safe storage ---------------- */
  function store(key, value) {
    try {
      if (value === undefined) return JSON.parse(sessionStorage.getItem(key));
      sessionStorage.setItem(key, JSON.stringify(value));
    } catch (e) { return null; }
  }

  /* ---------------- Attribution (UTM / click IDs) ---------------- */
  var ATTR_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid'];
  var attribution = (function () {
    var saved = store('ps150_attr') || {};
    try {
      var params = new URLSearchParams(window.location.search);
      var found = false;
      ATTR_KEYS.forEach(function (k) {
        var v = params.get(k);
        if (v) { saved[k] = v.slice(0, 200); found = true; }
      });
      if (found) store('ps150_attr', saved);
    } catch (e) { /* ignore */ }
    return saved;
  })();

  /* ---------------- Validation ---------------- */
  var NAME_RE = /^[\p{L}][\p{L} .'-]{1,79}$/u;
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  // Accepts any number in any format (Indian or international, with or without a country code).
  // Spaces, dashes, dots and brackets are stripped; a leading + is kept.
  function normalisePhone(raw) {
    var s = String(raw || '').trim();
    var plus = s.charAt(0) === '+' ? '+' : '';
    return plus + s.replace(/\D/g, '');
  }
  // Only guards against obvious typos (fewer than 6 digits); no country or length restriction.
  function isValidPhone(p) { return p.replace(/\D/g, '').length >= 6; }

  function validate(form) {
    var data = {
      name: F(form, 'name').value.trim().replace(/\s+/g, ' '),
      phone: normalisePhone(F(form, 'phone').value),
      email: F(form, 'email').value.trim(),
      configuration: F(form, 'configuration').value,
      enquiry_type: F(form, 'enquiry_type').value,
    };
    var errors = {};
    if (!data.name) errors.name = 'Please enter your name.';
    else if (!NAME_RE.test(data.name)) errors.name = 'Please enter a valid name (letters only).';
    if (!data.phone) errors.phone = 'Please enter your mobile number.';
    else if (!isValidPhone(data.phone)) errors.phone = 'Please enter a valid mobile number.';
    if (data.email && !EMAIL_RE.test(data.email)) errors.email = 'Please enter a valid email address.';
    return { data: data, errors: errors, ok: Object.keys(errors).length === 0 };
  }

  function setFieldError(form, name, message) {
    var field = form.querySelector('[data-field="' + name + '"]');
    if (!field) return;
    var input = field.querySelector('input, select');
    var err = field.querySelector('.field-error');
    field.classList.toggle('has-error', !!message);
    if (input) input.setAttribute('aria-invalid', message ? 'true' : 'false');
    if (err) err.textContent = message || '';
  }

  /* ---------------- Submission (UI-agnostic) ---------------- */
  /**
   * Sends a lead to the configured endpoint. Resolves with the parsed response,
   * rejects on network error, timeout or non-2xx status.
   * Keep CRM secrets on the server — this only talks to your own endpoint.
   */
  function submitLead(payload) {
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, LEAD.timeoutMs || 15000) : null;
    return fetch(LEAD.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
      signal: controller ? controller.signal : undefined,
      credentials: 'same-origin',
    })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json().catch(function () { return {}; });
      })
      .finally(function () { if (timer) clearTimeout(timer); });
  }

  function buildPayload(form, data) {
    return Object.assign(
      {
        name: data.name,
        phone: data.phone,
        email: data.email || '',
        configuration: data.configuration || '',
        enquiry_type: data.enquiry_type || '',
        source: F(form, 'source').value,
        cta: F(form, 'cta').value,
        project: CONFIG.projectName,
        page_url: window.location.href.split('#')[0],
        referrer: document.referrer || '',
        submitted_at: new Date().toISOString(),
        company_website: F(form, 'company_website').value, // honeypot, re-checked server-side
      },
      attribution
    );
  }

  function whatsappUrl(text) {
    return 'https://wa.me/' + CONFIG.whatsappNumber + '?text=' + encodeURIComponent(text);
  }

  function whatsappLeadText(data) {
    var lines = [
      "Hi, I'm interested in " + CONFIG.projectName + ', Noida.',
      'Name: ' + data.name,
      'Phone: ' + data.phone,
    ];
    if (data.configuration) lines.push('Configuration: ' + data.configuration);
    if (data.enquiry_type) lines.push('Interested in: ' + data.enquiry_type);
    return lines.join('\n');
  }

  /* ---------------- UI states ---------------- */
  function setLoading(form, on) {
    form.classList.toggle('is-loading', on);
    form.setAttribute('aria-busy', on ? 'true' : 'false');
    var btn = form.querySelector('.lf-submit');
    btn.disabled = on;
    form.dataset.busy = on ? '1' : '';
  }

  function showStatus(form, html, isError) {
    var el = form.querySelector('.lf-status');
    el.className = 'lf-status' + (isError ? ' is-error' : '');
    el.innerHTML = html;
  }

  function showSuccess(container, opts) {
    var wrap = document.createElement('div');
    wrap.className = 'lf-success';
    wrap.setAttribute('role', 'status');
    wrap.setAttribute('tabindex', '-1');
    wrap.innerHTML =
      '<span class="lf-success-icon"><svg class="icon"><use href="#i-check"/></svg></span>' +
      '<h3></h3><p></p>';
    wrap.querySelector('h3').textContent = opts.title;
    wrap.querySelector('p').textContent = opts.text;
    if (opts.linkHref) {
      var a = document.createElement('a');
      a.className = 'btn btn-gold btn-sm';
      a.href = opts.linkHref;
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = opts.linkText;
      wrap.appendChild(a);
    }
    container.innerHTML = '';
    container.appendChild(wrap);
    wrap.focus({ preventScroll: true });
  }

  function firstName(name) { return String(name).split(' ')[0]; }

  /* ---------------- Submit handler ---------------- */
  function onSubmit(e) {
    e.preventDefault();
    var form = e.currentTarget;
    var container = form.parentNode;
    if (form.dataset.busy) return; // prevent double submit

    // Spam protection: honeypot + minimum time on page. Bots get a fake success.
    if (F(form, 'company_website').value || Date.now() - PAGE_START < (LEAD.minFillMs || 0)) {
      showSuccess(container, { title: 'Thank you', text: 'We have received your request.' });
      return;
    }

    var result = validate(form);
    ['name', 'phone', 'email'].forEach(function (f) { setFieldError(form, f, result.errors[f]); });
    if (!result.ok) {
      var firstBad = form.querySelector('[aria-invalid="true"]');
      if (firstBad) firstBad.focus();
      window.track('lead_validation_error', { source: F(form, 'source').value, fields: Object.keys(result.errors).join(',') });
      return;
    }

    var data = result.data;
    var payload = buildPayload(form, data);

    // Duplicate guard (same number, same browser session, within window)
    var recent = store('ps150_last_lead');
    var windowMs = (LEAD.duplicateWindowMinutes || 0) * 60000;
    if (recent && recent.phone === data.phone && Date.now() - recent.at < windowMs) {
      showSuccess(container, {
        title: 'We already have your details',
        text: 'Thank you, ' + firstName(data.name) + '. Our team will reach you on ' + data.phone + ' shortly.',
      });
      window.track('lead_duplicate_blocked', { source: payload.source, cta: payload.cta });
      return;
    }

    // No backend configured yet: hand off to WhatsApp so the enquiry is not lost.
    if (!LEAD.endpoint) {
      if (LEAD.fallbackToWhatsApp && CONFIG.whatsappNumber) {
        var url = whatsappUrl(whatsappLeadText(data));
        window.open(url, '_blank', 'noopener');
        showSuccess(container, {
          title: 'One last step',
          text: 'Send the WhatsApp message we have prepared to share your details with our property expert.',
          linkHref: url,
          linkText: 'Open WhatsApp',
        });
        window.track('lead_whatsapp_handoff', { source: payload.source, cta: payload.cta, configuration: payload.configuration });
      } else {
        showStatus(form, 'Online enquiries are temporarily unavailable. Please call <a href="tel:' + CONFIG.phoneE164 + '">' + CONFIG.phoneDisplay + '</a>.', true);
      }
      return;
    }

    setLoading(form, true);
    showStatus(form, '');
    window.track('lead_submit_attempt', { source: payload.source, cta: payload.cta });

    submitLead(payload)
      .then(function () {
        store('ps150_last_lead', { phone: data.phone, at: Date.now() });
        window.track('lead_submit_success', {
          source: payload.source, cta: payload.cta, configuration: payload.configuration, enquiry_type: payload.enquiry_type,
        });

        // Redirect to the dedicated thank-you page. Details travel via sessionStorage, not the URL.
        if (LEAD.thankYouUrl) {
          store('ps150_thankyou', { name: data.name, phone: data.phone, source: payload.source, cta: payload.cta });
          showStatus(form, 'Thank you! Redirecting…');
          // Short delay lets analytics tags (GTM / gtag / pixel) send the success event first.
          setTimeout(function () { window.location.href = LEAD.thankYouUrl; }, 400);
          return;
        }

        showSuccess(container, {
          title: 'Thank you, ' + firstName(data.name),
          text: 'Your request has been received. A property expert will call you on ' + data.phone + ' shortly.',
        });
      })
      .catch(function (err) {
        setLoading(form, false);
        showStatus(
          form,
          'We couldn’t send your details. Please try again, or call us on <a href="tel:' + CONFIG.phoneE164 + '">' + CONFIG.phoneDisplay + '</a>.',
          true
        );
        window.track('lead_submit_error', { source: payload.source, cta: payload.cta, error: String(err && err.message) });
      });
  }

  /* ---------------- Mounting ---------------- */
  function mount(container, opts) {
    var tpl = document.getElementById('lead-form-template');
    if (!tpl || !container) return null;
    opts = opts || {};
    var prefix = 'lf' + (++uid);
    var frag = tpl.content.cloneNode(true);
    var form = frag.querySelector('form');

    form.dataset.variant = opts.variant || 'full';
    form.querySelectorAll('[data-id]').forEach(function (el) { el.id = prefix + '-' + el.dataset.id; });
    form.querySelectorAll('label[data-for]').forEach(function (l) { l.htmlFor = prefix + '-' + l.dataset.for; });
    form.querySelectorAll('.field-error').forEach(function (p, i) { p.id = prefix + '-err-' + i; });
    form.querySelectorAll('.field').forEach(function (f) {
      var input = f.querySelector('input, select');
      var err = f.querySelector('.field-error');
      if (input && err) input.setAttribute('aria-describedby', err.id);
    });

    F(form, 'source').value = opts.source || 'unknown';
    F(form, 'cta').value = opts.cta || 'enquire';
    form.querySelector('.lf-label').textContent = opts.submitLabel || 'Request a Callback';
    var wa = form.querySelector('.lf-wa');
    if (wa) {
      wa.href = whatsappUrl(CONFIG.whatsappMessage || '');
      wa.dataset.source = (opts.source || 'form') + '-alt';
    }
    F(form, 'enquiry_type').value = opts.enquiryType || 'General enquiry';
    F(form, 'configuration').value = opts.configuration || '';

    // Live phone sanitising and on-blur validation
    F(form, 'phone').addEventListener('input', function () {
      var cleaned = this.value.replace(/[^\d+\s().-]/g, '');
      if (cleaned !== this.value) this.value = cleaned;
      if (this.getAttribute('aria-invalid') === 'true' && isValidPhone(normalisePhone(this.value))) setFieldError(form, 'phone', '');
    });
    ['name', 'phone', 'email'].forEach(function (f) {
      F(form, f).addEventListener('blur', function () {
        if (!this.value) return;
        setFieldError(form, f, validate(form).errors[f]);
      });
    });
    var started = false;
    form.addEventListener('focusin', function () {
      if (started) return;
      started = true;
      window.track('lead_form_start', { source: F(form, 'source').value, cta: F(form, 'cta').value });
    });
    form.addEventListener('submit', onSubmit);

    container.innerHTML = '';
    container.appendChild(frag);
    return form;
  }

  window.LeadForms = { mount: mount, submitLead: submitLead, normalisePhone: normalisePhone, validate: validate };

  // Mount the inline forms (hero + contact). The modal mounts its own on open.
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.lead-form-mount:not(#modal-form-mount)').forEach(function (el) {
      mount(el, {
        variant: el.dataset.variant,
        source: el.dataset.source,
        cta: el.dataset.cta,
        submitLabel: el.dataset.submitLabel,
        enquiryType: el.dataset.cta === 'price' ? 'Price details' : el.dataset.cta === 'callback' ? 'Callback' : '',
      });
    });
  });
})();
