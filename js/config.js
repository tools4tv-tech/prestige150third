/**
 * SITE CONFIGURATION — the only file you normally need to edit.
 * All contact details, lead endpoint and tracking switches live here.
 */
window.SITE_CONFIG = {
  projectName: 'Prestige Sector 150',

  // Contact (channel partner). Used for click-to-call, WhatsApp and error messages.
  phoneDisplay: '+91 80100 09002',
  phoneE164: '+918010009002',
  whatsappNumber: '918010009002', // country code + number, digits only
  whatsappMessage:
    "Hi, I'm interested in Prestige Sector 150, Noida. Please share project details and pricing.",

  lead: {
    /**
     * POST endpoint for enquiries. Leave '' until a backend is live.
     * NEVER put CRM API keys here — point this at your own serverless
     * proxy (see netlify/functions/lead.js), e.g. '/.netlify/functions/lead'.
     */
    endpoint: '',
    timeoutMs: 15000,
    // With no endpoint, the visitor is handed to WhatsApp with their details prefilled,
    // so no enquiry is silently lost.
    fallbackToWhatsApp: true,
    // Block the same phone number from re-submitting within this window (per browser session).
    duplicateWindowMinutes: 10,
    // Submissions faster than this after the page loads are treated as bots.
    minFillMs: 2500,
  },

  analytics: {
    // true = log every tracked event to the console (for QA).
    debug: false,
  },
};
