
/**
 * forms.js — Lead form + AWS API Gateway submission.
 * WordPress → API Gateway → AWS Lambda → Sell.Do
 *
 * No Privyr integration.
 * No automatic WhatsApp fallback.
 */

(function () {
  'use strict';

  var CONFIG = window.SITE_CONFIG || {};
  var LEAD = CONFIG.lead || {};
  var PAGE_START = Date.now();
  var uid = 0;

  function F(form, name) {
    return form.elements.namedItem(name);
  }

  /* Analytics */

  window.dataLayer = window.dataLayer || [];

  window.track = function (event, data) {
    var payload = Object.assign({ event: event }, data || {});

    try {
      window.dataLayer.push(payload);

      if (typeof window.gtag === 'function') {
        window.gtag('event', event, data || {});
      }

      if (
        typeof window.fbq === 'function' &&
        event === 'lead_submit_success'
      ) {
        window.fbq('track', 'Lead');
      }
    } catch (e) {}

    if (CONFIG.analytics && CONFIG.analytics.debug) {
      console.info('[track]', payload);
    }
  };

  /* Safe storage */

  function store(key, value) {
    try {
      if (value === undefined) {
        return JSON.parse(sessionStorage.getItem(key));
      }

      sessionStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      return null;
    }
  }

  /* UTM attribution */

  var ATTR_KEYS = [
    'utm_source',
    'utm_medium',
    'utm_campaign',
    'utm_term',
    'utm_content',
    'gclid',
    'fbclid'
  ];

  var attribution = (function () {
    var saved = store('ps150_attr') || {};

    try {
      var params = new URLSearchParams(window.location.search);

      ATTR_KEYS.forEach(function (key) {
        var value = params.get(key);

        if (value) {
          saved[key] = value.slice(0, 200);
        }
      });

      store('ps150_attr', saved);
    } catch (e) {}

    return saved;
  })();

  /* Validation */

  var NAME_RE = /^[\p{L}][\p{L} .'-]{1,79}$/u;
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function normalisePhone(raw) {
    var value = String(raw || '').trim();
    var plus = value.charAt(0) === '+' ? '+' : '';

    return plus + value.replace(/\D/g, '');
  }

  function isValidPhone(phone) {
    return phone.replace(/\D/g, '').length >= 6;
  }

  function validate(form) {
    var data = {
      name: F(form, 'name').value.trim().replace(/\s+/g, ' '),
      phone: normalisePhone(F(form, 'phone').value),
      email: F(form, 'email').value.trim(),
      configuration: F(form, 'configuration').value,
      enquiry_type: F(form, 'enquiry_type').value
    };

    var errors = {};

    if (!data.name) {
      errors.name = 'Please enter your name.';
    } else if (!NAME_RE.test(data.name)) {
      errors.name = 'Please enter a valid name.';
    }

    if (!data.phone) {
      errors.phone = 'Please enter your mobile number.';
    } else if (!isValidPhone(data.phone)) {
      errors.phone = 'Please enter a valid mobile number.';
    }

    if (data.email && !EMAIL_RE.test(data.email)) {
      errors.email = 'Please enter a valid email address.';
    }

    return {
      data: data,
      errors: errors,
      ok: Object.keys(errors).length === 0
    };
  }

  function setFieldError(form, name, message) {
    var field = form.querySelector('[data-field="' + name + '"]');

    if (!field) return;

    var input = field.querySelector('input, select');
    var error = field.querySelector('.field-error');

    field.classList.toggle('has-error', !!message);

    if (input) {
      input.setAttribute('aria-invalid', message ? 'true' : 'false');
    }

    if (error) {
      error.textContent = message || '';
    }
  }

  /* AWS API Gateway submission */

  function submitLead(payload) {

    if (!LEAD.endpoint) {
      return Promise.reject(
        new Error('AWS API endpoint is not configured')
      );
    }

    var controller =
      typeof AbortController !== 'undefined'
        ? new AbortController()
        : null;

    var timer = controller
      ? setTimeout(function () {
          controller.abort();
        }, LEAD.timeoutMs || 20000)
      : null;

    return fetch(LEAD.endpoint, {
      method: 'POST',

      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },

      body: JSON.stringify(payload),

      signal: controller ? controller.signal : undefined,

      credentials: 'omit'
    })
      .then(function (res) {

        return res.text().then(function (text) {

          var result = {};

          try {
            result = text ? JSON.parse(text) : {};
          } catch (e) {
            throw new Error('Invalid response from AWS API');
          }

          if (!res.ok) {
            throw new Error(
              result.message || 'HTTP ' + res.status
            );
          }

          if (result.success !== true) {
            throw new Error(
              result.message || 'Lead submission failed'
            );
          }

          return result;
        });
      })
      .catch(function (error) {

        if (error.name === 'AbortError') {
          throw new Error('Request timed out. Please try again.');
        }

        throw error;
      })
      .finally(function () {
        if (timer) clearTimeout(timer);
      });
  }

  /* Build lead payload */

  function buildPayload(form, data) {

    return Object.assign({

      name: data.name,

      phone: data.phone,

      email: data.email || '',

      configuration: data.configuration || '',

      enquiry_type: data.enquiry_type || '',

      source: F(form, 'source').value,

      cta: F(form, 'cta').value,

      project: CONFIG.projectName || 'Prestige Sector 150',

      page_url: window.location.href.split('#')[0],

      referrer: document.referrer || '',

      submitted_at: new Date().toISOString(),

      company_website: F(form, 'company_website').value

    }, attribution);
  }

  /* UI helpers */

  function setLoading(form, on) {

    form.classList.toggle('is-loading', on);

    form.setAttribute('aria-busy', on ? 'true' : 'false');

    var btn = form.querySelector('.lf-submit');

    if (btn) btn.disabled = on;

    form.dataset.busy = on ? '1' : '';
  }

  function showStatus(form, message, isError) {

    var el = form.querySelector('.lf-status');

    if (!el) return;

    el.className = 'lf-status' + (isError ? ' is-error' : '');

    // Use textContent to avoid inserting untrusted HTML.
    el.textContent = message || '';
  }

  function firstName(name) {
    return String(name).split(' ')[0];
  }

  function showSuccess(container, opts) {

    var wrap = document.createElement('div');

    wrap.className = 'lf-success';

    wrap.setAttribute('role', 'status');

    wrap.setAttribute('tabindex', '-1');

    var heading = document.createElement('h3');

    heading.textContent = opts.title;

    var paragraph = document.createElement('p');

    paragraph.textContent = opts.text;

    wrap.appendChild(heading);

    wrap.appendChild(paragraph);

    container.innerHTML = '';

    container.appendChild(wrap);

    wrap.focus({ preventScroll: true });
  }

  /* Submit handler */

  function onSubmit(e) {

    e.preventDefault();

    var form = e.currentTarget;

    var container = form.parentNode;

    if (form.dataset.busy) return;

    // Spam protection
    if (
      F(form, 'company_website').value ||
      Date.now() - PAGE_START < (LEAD.minFillMs || 0)
    ) {

      showSuccess(container, {
        title: 'Thank you',
        text: 'We have received your request.'
      });

      return;
    }

    // Validate
    var result = validate(form);

    ['name', 'phone', 'email'].forEach(function (field) {
      setFieldError(form, field, result.errors[field]);
    });

    if (!result.ok) {

      var firstBad = form.querySelector('[aria-invalid="true"]');

      if (firstBad) firstBad.focus();

      window.track('lead_validation_error', {
        source: F(form, 'source').value,
        fields: Object.keys(result.errors).join(',')
      });

      return;
    }

    var data = result.data;

    var payload = buildPayload(form, data);

    // Duplicate submission protection
    var recent = store('ps150_last_lead');

    var windowMs =
      (LEAD.duplicateWindowMinutes || 0) * 60000;

    if (
      recent &&
      recent.phone === data.phone &&
      Date.now() - recent.at < windowMs
    ) {

      showSuccess(container, {
        title: 'We already have your details',
        text: 'Thank you, ' + firstName(data.name) +
          '. Our team will reach you shortly.'
      });

      window.track('lead_duplicate_blocked', {
        source: payload.source,
        cta: payload.cta
      });

      return;
    }

    // Do not submit anywhere if AWS endpoint is missing.
    if (!LEAD.endpoint) {

      showStatus(
        form,
        'Online enquiries are temporarily unavailable. Please try again later.',
        true
      );

      return;
    }

    setLoading(form, true);

    showStatus(form, '');

    window.track('lead_submit_attempt', {
      source: payload.source,
      cta: payload.cta
    });

    // Send ONLY to AWS API Gateway.
    submitLead(payload)

      .then(function () {

        store('ps150_last_lead', {
          phone: data.phone,
          at: Date.now()
        });

        window.track('lead_submit_success', {

          source: payload.source,

          cta: payload.cta,

          configuration: payload.configuration,

          enquiry_type: payload.enquiry_type

        });

        // Redirect only after AWS confirms success.
        if (LEAD.thankYouUrl) {

          store('ps150_thankyou', {

            name: data.name,

            phone: data.phone,

            source: payload.source,

            cta: payload.cta

          });

          showStatus(form, 'Thank you! Redirecting...');

          setTimeout(function () {

            window.location.href = LEAD.thankYouUrl;

          }, 400);

          return;
        }

        showSuccess(container, {

          title: 'Thank you, ' + firstName(data.name),

          text: 'Your request has been received. Our property expert will contact you shortly.'

        });

      })

      .catch(function (error) {

        setLoading(form, false);

        showStatus(
          form,
          'We could not send your details. Please try again or call our team.',
          true
        );

        window.track('lead_submit_error', {

          source: payload.source,

          cta: payload.cta,

          error: String(error && error.message)

        });

        console.error(
          '[LeadForms] AWS submission failed:',
          error.message
        );

      });
  }

  /* Mount forms */

  function mount(container, opts) {

    var tpl = document.getElementById('lead-form-template');

    if (!tpl || !container) return null;

    opts = opts || {};

    var prefix = 'lf' + (++uid);

    var frag = tpl.content.cloneNode(true);

    var form = frag.querySelector('form');

    form.dataset.variant = opts.variant || 'full';

    form.querySelectorAll('[data-id]').forEach(function (el) {

      el.id = prefix + '-' + el.dataset.id;

    });

    form.querySelectorAll('label[data-for]').forEach(function (label) {

      label.htmlFor = prefix + '-' + label.dataset.for;

    });

    form.querySelectorAll('.field-error').forEach(function (error, i) {

      error.id = prefix + '-err-' + i;

    });

    form.querySelectorAll('.field').forEach(function (field) {

      var input = field.querySelector('input, select');

      var error = field.querySelector('.field-error');

      if (input && error) {

        input.setAttribute('aria-describedby', error.id);

      }

    });

    F(form, 'source').value = opts.source || 'unknown';

    F(form, 'cta').value = opts.cta || 'enquire';

    form.querySelector('.lf-label').textContent =
      opts.submitLabel || 'Request a Callback';

    var wa = form.querySelector('.lf-wa');

    if (wa && CONFIG.whatsappNumber) {

      wa.href =
        'https://wa.me/' + CONFIG.whatsappNumber +
        '?text=' + encodeURIComponent(CONFIG.whatsappMessage || '');

      wa.dataset.source = (opts.source || 'form') + '-alt';

    }

    F(form, 'enquiry_type').value =
      opts.enquiryType || 'General enquiry';

    F(form, 'configuration').value =
      opts.configuration || '';

    // Phone input sanitising
    F(form, 'phone').addEventListener('input', function () {

      var cleaned = this.value.replace(/[^\d+\s().-]/g, '');

      if (cleaned !== this.value) {
        this.value = cleaned;
      }

      if (
        this.getAttribute('aria-invalid') === 'true' &&
        isValidPhone(normalisePhone(this.value))
      ) {

        setFieldError(form, 'phone', '');

      }

    });

    // Field validation
    ['name', 'phone', 'email'].forEach(function (field) {

      F(form, field).addEventListener('blur', function () {

        if (!this.value) return;

        setFieldError(form, field, validate(form).errors[field]);

      });

    });

    var started = false;

    form.addEventListener('focusin', function () {

      if (started) return;

      started = true;

      window.track('lead_form_start', {

        source: F(form, 'source').value,

        cta: F(form, 'cta').value

      });

    });

    form.addEventListener('submit', onSubmit);

    container.innerHTML = '';

    container.appendChild(frag);

    return form;
  }

  /* Public API */

  window.LeadForms = {

    mount: mount,

    submitLead: submitLead,

    normalisePhone: normalisePhone,

    validate: validate

  };

  /* Auto-mount inline forms */

  document.addEventListener('DOMContentLoaded', function () {

    document.querySelectorAll(
      '.lead-form-mount:not(#modal-form-mount)'
    ).forEach(function (el) {

      mount(el, {

        variant: el.dataset.variant,

        source: el.dataset.source,

        cta: el.dataset.cta,

        submitLabel: el.dataset.submitLabel,

        enquiryType:
          el.dataset.cta === 'price'
            ? 'Price details'
            : el.dataset.cta === 'callback'
              ? 'Callback'
              : ''

      });

    });

  });

})();
