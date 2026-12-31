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
     * AWS API Gateway → Lambda → Privyr
     * Privyr webhook URL remains secure in Lambda environment variables.
     */
    endpoint: 'https://njvghulxh3.execute-api.ap-southeast-2.amazonaws.com/lead',
    timeoutMs: 15000,

    // After a successful submission, send the visitor to this page. Set to '' to show the inline message instead.
    thankYouUrl: 'thank-you.html',

    // Form data goes only to the endpoint above, never to WhatsApp.
    fallbackToWhatsApp: false,

    // Block the same phone number from re-submitting within this window (per browser session).
    duplicateWindowMinutes: 10,

    // Submissions faster than this after the page loads are treated as bots.
    minFillMs: 2500,
  },

  // Enquiry pop-up that opens by itself, once per browser session.
  // Uses the same form, endpoint and thank-you page as every other enquiry button.
  autoPopup: {
    enabled: true,
    delayMs: 5000,
  },

  analytics: {
    // true = log every tracked event to the console (for QA).
    debug: false,
  },
};
