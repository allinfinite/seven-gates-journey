# Seven Gates Journey

A Next.js storefront for Daniel Levy's Seven Gates digital meditation collection.
Seven 90-minute journeys, sold together for a single $72 USD purchase plus applicable taxes.

## Development

```bash
npm install
npm run dev
npm run typecheck
npm test
npm run build
```

The storefront checks server-side availability before it enables checkout.
Unavailable or failed status checks never permit checkout. Checkout is intended
to redirect to Stripe Checkout after a server-created session.

## Deployment

The production storefront is [sevengateskabbalah.com](https://sevengateskabbalah.com). The Vercel project is connected to this repository; pushes to the `main` branch automatically deploy to production. The current release is a prelaunch site: payment and downloads stay disabled until release and delivery checks pass.


See the backend's store configuration and release documentation for required
environment settings. Set `SITE_URL` to the exact public HTTPS storefront origin for canonical social preview URLs as well as checkout configuration. Do not commit credentials, audio masters, scores, project
files, or payment records. Audio delivery is private; the storefront source and
visual assets can be public. Complete licensing, listening QA, privacy, terms
and refund-policy review before enabling live purchases.

The placeholder policy pages are not final commercial or legal approval.
For site assets see `public/images`: hero, gates atlas and decorative texture.
The layout also has CSS fallbacks if these image files have not yet been placed.
