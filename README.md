# Prestige Sector 150, Noida — Landing Page

Static landing page (HTML, CSS, vanilla JS), with no framework, no build step and no third-party JS libraries.

## Project structure

```
index.html                 Single page, all 13 sections + modal + lightbox + form template
css/style.css              Design tokens + components (mobile-first)
css/responsive.css         Breakpoints (480 / 640 / 900 / 1200 / 1600) + reduced motion
js/config.js               ★ All editable settings: phone, WhatsApp, lead endpoint
js/forms.js                One reusable lead form, validation, submitLead(), tracking hook
js/modal.js                One reusable enquiry modal for every CTA
js/gallery.js              Gallery filter + shared lightbox (gallery & floor plans)
js/main.js                 Header, nav, reveals, counters, FAQ, tabs, slider
netlify/functions/lead.js  Serverless CRM proxy (keeps API keys off the browser)
netlify.toml               Netlify config + security/cache headers
assets/images/             Responsive WebP (800 / 1600 / 2400 px) + og-image.jpg
assets/icons/              Prestige logo SVG (dark + light variants)
robots.txt, sitemap.xml
```

## Run locally

Any static server works, for example:

```
npx serve .            # or: python -m http.server 8080
```

Then open http://localhost:3000 (or the port shown).

## Configuration (js/config.js)

| Key | Current value | Notes |
|---|---|---|
| `projectName` | Prestige Sector 150 | Used in WhatsApp messages and lead payloads |
| `phoneDisplay` / `phoneE164` | +91 80100 09002 | Updates every call link on load |
| `whatsappNumber` | 918010009002 | Digits only, with country code |
| `lead.endpoint` | `''` (empty) | **Set this once the backend is live** |

While `lead.endpoint` is empty, a submitted form opens WhatsApp with the visitor's details prefilled. It does **not** pretend the lead was saved.

## Connecting the CRM

1. Deploy to Netlify (drag-and-drop the folder, or connect the repo).
2. In Netlify → Site settings → Environment variables, add:
   - `CRM_ENDPOINT`: your CRM's lead-create URL
   - `CRM_API_KEY`: secret token (sent as `Authorization: Bearer …`)
   - `ALLOWED_ORIGIN`: `https://prestigeprojectnoida.com`
3. Edit `toCrmPayload()` in `netlify/functions/lead.js` to match your CRM's field names.
4. Set `lead.endpoint: '/.netlify/functions/lead'` in `js/config.js`.
5. Submit a test enquiry and confirm it appears in the CRM.

Every lead carries `source` (where on the page), `cta` (which button), `configuration`, `enquiry_type`, `page_url` and any UTM/gclid/fbclid parameters.

On another host (Vercel, a PHP or Node server), port the same function. The browser only needs an endpoint that accepts JSON and returns a 2xx response.

## Analytics hooks

`window.track(event, data)` pushes to `dataLayer` (GTM) and calls `gtag`/`fbq` when present. The GTM container (`GTM-TTTBGPSC`) is installed on every page; add the same snippet to any new page. Events:
`cta_click`, `modal_open`, `lead_form_start`, `lead_validation_error`, `lead_submit_attempt`,
`lead_submit_success`, `lead_submit_error`, `lead_whatsapp_handoff`, `lead_duplicate_blocked`,
`call_click`, `whatsapp_click`, `directions_click`, `gallery_filter`, `lightbox_open`, `faq_open`, `location_tab`.

## Image mapping

| Source file | Published as | Used in |
|---|---|---|
| 17.jpg | towers-exterior | Hero, gallery, modal, OG image |
| 9.jpg | aerial-masterview | Overview, gallery |
| 16.jpg | central-pool-courtyard | Overview inset, amenity slider, gallery |
| 3.jpg | clubhouse-pool-sunset | Amenities feature, gallery |
| 4.jpg | clubhouse-entrance | Slider, gallery |
| 8.jpg | gymnasium | Slider, gallery |
| 10.jpg | indoor-sports-hall | Slider, gallery |
| 18.jpg | basketball-court | Slider, gallery |
| 5.jpg | cricket-nets | Slider, gallery |
| 13.jpg | multipurpose-playfield | Slider, gallery |
| 11.jpg | jogging-track | Slider, gallery |
| 20.jpg | yoga-lawn | Slider, gallery |
| 6.jpg | landscaped-water-garden | Slider, gallery, contact background |
| 19.jpg | indoor-pool-spa | Slider, gallery |
| 12.jpg | leisure-pool-sunset | Gallery |
| 1.jpg / 2.jpg | floorplan-layout-a-locked / -b-locked | Floor plans: **pre-blurred** locked previews; click opens the enquiry form |
| 9.jpg | masterplan-locked | Master plan card: pre-blurred locked preview |

Floor plans are locked on purpose. Only blurred files are published, so the sharp plans can't be pulled from the page source. Share the real plans with leads directly (WhatsApp/email), or add them to the site again after an enquiry is captured.
| 14.png | prestige-group-logo.png | Raster logo (spare) |
| 7.jpg | *not used* | Shows a Chicago skyline; would misrepresent the location |
| 15.jpg | *not used* | Golf course; golf is not a listed amenity |

## Still to do before launch

- Project RERA number (add it to the footer and FAQ once it is issued)
- Possession date (not stated in any source)
- Official brochure PDF (brochure CTA currently collects a lead)
- Master plan and unit-wise floor plans
- CRM endpoint and credentials
- `privacy-policy.html` and `terms-and-conditions.html` (linked; they exist on the live site but are not in this folder)
- GTM / GA4 / Meta Pixel IDs
