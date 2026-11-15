# Milling Works website launch checklist

Updated 15 November 2026.

## Implemented in this repository

- The production build renders the home, about, crowns and bridges, dental implants, full-service dental lab, FAQs and contact pages as HTML. Each page has its own title, description, canonical URL, Open Graph metadata and X card metadata on the `https://www.millingworks.com` domain.
- The site shares its existing branded PNG at `https://www.millingworks.com/og-image.png`. The declared dimensions match the image.
- The build generates `robots.txt` and a sitemap containing the seven canonical public pages. The custom missing-page document is excluded from the sitemap and marked noindex. Vercel serves it for unknown paths. Former dental lab, services and record auditing paths permanently redirect to the full-service dental lab page.
- The implant and crowns pages give the closing text and contact button space above the footer. The phone layout centers the footer credit and leaves room for the fixed contact buttons.
- The contact form checks required fields and prepares an enquiry for WhatsApp or email. The visitor reviews and sends it from the chosen app. The inline handoff is the only confirmation the site can give.
- The site currently has no analytics tags. The production build supports the optional `GOOGLE_SITE_VERIFICATION` environment variable for the Search Console HTML-tag verification token.

## Production verification

1. Confirm Vercel deployed the new `main` commit to the primary domain. Test a direct visit to every sitemap URL, and confirm a made-up URL shows the branded HTTP 404. Confirm HTTP and the apex domain redirect to `https://www.millingworks.com/`.
2. Verify the site in Google Search Console. Use DNS for a domain property, or set `GOOGLE_SITE_VERIFICATION` in the production build environment and redeploy for a URL-prefix property. Submit `https://www.millingworks.com/sitemap.xml`, inspect the homepage and request indexing. Review the Page indexing report and Google-selected canonicals. Crawl and sitemap checks alone cannot establish search visibility or US rankings.
3. Share the homepage and the implant page in WhatsApp and LinkedIn to check the cached thumbnail and page descriptions.
4. Check the implant CTA and footer on a physical phone. Prepare a sample enquiry through WhatsApp or email and confirm the recipient and message before sending.
5. Confirm the published contact details and service regions with the business. The site describes its existing UK and European service focus. Confirm US coverage with the business before creating US-specific marketing content.

## Operational limits

A delivery confirmation page would require an enquiry endpoint and a successful response from the delivery provider. This site hands enquiries off to the visitor's app. Search Console verification and indexing require access to the domain property.
