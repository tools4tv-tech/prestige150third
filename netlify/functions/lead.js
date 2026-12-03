/**
 * Serverless lead proxy (Netlify Functions, Node 18+).
 *
 * The browser POSTs enquiries here; this function validates them and forwards
 * them to your CRM. CRM credentials live ONLY in environment variables:
 *
 *   CRM_ENDPOINT   full URL of the CRM's lead-create API   (required)
 *   CRM_API_KEY    secret token, sent as a Bearer header    (optional)
 *   ALLOWED_ORIGIN e.g. https://prestigeprojectnoida.com    (recommended)
 *
 * Then set SITE_CONFIG.lead.endpoint = '/.netlify/functions/lead' in js/config.js.
 * Adapt `toCrmPayload` to the field names your CRM expects.
 */

// Any format, any country: optional leading +, at least 6 digits.
const PHONE_RE = /^\+?\d{6,}$/;
const MAX = { name: 80, email: 120, other: 200 };

function json(status, body, origin) {
  return {
    statusCode: status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': origin || '',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
    body: JSON.stringify(body),
  };
}

function clean(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max || MAX.other);
}

function toCrmPayload(lead) {
  // Map to your CRM's schema here.
  return {
    name: lead.name,
    mobile: lead.phone,
    email: lead.email,
    project: lead.project,
    configuration: lead.configuration,
    enquiry_type: lead.enquiry_type,
    lead_source: 'Website',
    sub_source: lead.source + ' / ' + lead.cta,
    page_url: lead.page_url,
    utm_source: lead.utm_source,
    utm_medium: lead.utm_medium,
    utm_campaign: lead.utm_campaign,
    utm_term: lead.utm_term,
    utm_content: lead.utm_content,
    gclid: lead.gclid,
    fbclid: lead.fbclid,
    submitted_at: lead.submitted_at,
  };
}

exports.handler = async (event) => {
  const allowed = process.env.ALLOWED_ORIGIN || '';
  const origin = event.headers.origin || '';
  const corsOrigin = allowed && origin === allowed ? origin : '';

  if (event.httpMethod === 'OPTIONS') return json(204, {}, corsOrigin);
  if (event.httpMethod !== 'POST') return json(405, { ok: false, error: 'Method not allowed' }, corsOrigin);
  if (allowed && origin && origin !== allowed) return json(403, { ok: false, error: 'Forbidden' });
  if (!process.env.CRM_ENDPOINT) return json(501, { ok: false, error: 'CRM not configured' }, corsOrigin);

  let body;
  try { body = JSON.parse(event.body || '{}'); }
  catch (e) { return json(400, { ok: false, error: 'Invalid JSON' }, corsOrigin); }

  // Honeypot: accept silently so bots learn nothing.
  if (body.company_website) return json(200, { ok: true }, corsOrigin);

  const lead = {
    name: clean(body.name, MAX.name),
    phone: clean(body.phone, 32).replace(/[^\d+]/g, ''),
    email: clean(body.email, MAX.email),
    project: clean(body.project),
    configuration: clean(body.configuration),
    enquiry_type: clean(body.enquiry_type),
    source: clean(body.source),
    cta: clean(body.cta),
    page_url: clean(body.page_url, 500),
    submitted_at: clean(body.submitted_at),
  };
  ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid'].forEach((k) => {
    lead[k] = clean(body[k]);
  });

  if (lead.name.length < 2 || !PHONE_RE.test(lead.phone)) {
    return json(422, { ok: false, error: 'Invalid name or phone' }, corsOrigin);
  }

  try {
    const res = await fetch(process.env.CRM_ENDPOINT, {
      method: 'POST',
      headers: Object.assign(
        { 'Content-Type': 'application/json' },
        process.env.CRM_API_KEY ? { Authorization: 'Bearer ' + process.env.CRM_API_KEY } : {}
      ),
      body: JSON.stringify(toCrmPayload(lead)),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      console.error('CRM error', res.status, await res.text().catch(() => ''));
      return json(502, { ok: false, error: 'CRM rejected the lead' }, corsOrigin);
    }
    return json(200, { ok: true }, corsOrigin);
  } catch (err) {
    console.error('CRM request failed', err);
    return json(502, { ok: false, error: 'CRM unreachable' }, corsOrigin);
  }
};
