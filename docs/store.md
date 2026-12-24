# Seven Gates digital delivery: launch checklist

**The store is disabled by default.** The website can launch as an informational page, but payment and downloads must remain closed until rights, all seven true final 90-minute MP3s and private delivery are verified. No Stripe account setup, funds movement, object upload, or live checkout was performed during this implementation.

## Architecture

- Fixed bundle: seven 90-minute digital MP3 files; one server-configured Stripe Price for USD $72 (7200 cents), quantity one. No client-side price, arbitrary product ID, discount or automatic currency conversion accepted. Stripe Tax is supported as an exclusive addition to the fixed $72 USD subtotal; it is not a client-entered amount. When enabled, the Stripe Price must explicitly use exclusive tax behavior. The Checkout session automatic tax status must be complete even if tax is zero; tax amount, subtotal, total, line item, PaymentIntent and captured charge must reconcile exactly, with zero shipping and discounts. No taxable jurisdiction/registration assumptions are made; verify the tax registrations and product tax code before activation.
- POST `/api/checkout` accepts a random v4 UUID idempotency key. The browser uses the same UUID for retries of the same checkout. Requests must originate from the configured site origin.
- Hosted Stripe Checkout redirects to the private `/checkout/success?session_id={CHECKOUT_SESSION_ID}` page. Session IDs are high-entropy bearer access links, usable for 30 days from Checkout creation; customer should bookmark privately. The application never accepts a user-provided amount, URL, receipt, or object key.
- Required signed Stripe webhook: `POST /api/stripe/webhook`. It handles `checkout.session.completed` and `checkout.session.async_payment_succeeded`. On verified paid session and actual private object metadata, it sets a durable, idempotent entitlement marker on that Checkout Session in Stripe. An unpaid completion or failed async payment grants nothing. The success page does not create an entitlement.
- Every download uses a fresh server-side Stripe read: expected exact product, price, amount, currency, payment mode, metadata/release, complete/paid session, one line item, successful PaymentIntent, captured and non-disputed charge with zero refunds, and verified webhook marker. Private S3-compatible GET links expire after 15 minutes; object versions are bound when supported. No folder listing, direct bucket URL or storage key is emitted to the public product page. Download is initiated via POST to avoid embedding bearer session ID in a separate download path/query. No customer details, private keys or raw errors are logged by application code.
- Success pages/API are dynamic, private, no-store and no-referrer. Exclude these routes and Checkout Session identifiers from analytics and avoid recording query strings in monitoring. A purchaser may keep the private success link for 30 days. If lost/expired, manual customer support must verify identity and transaction before sharing access; automated email recovery is not part of this version.
- Object access is checked via authenticated HEAD for all seven items before opening Checkout. Each must be a distinct `audio/mpeg` object, larger than 20MB, with operator-provided exact release, track, duration and SHA-256 metadata. HEAD verifies metadata and availability, not actual audio contents or anonymity. Verify duration/hash/ACL separately as described below. Signed download redirects permit resuming within link validity; return to order page for a new 15-minute URL. Never allow public object ACLs.

## Environment configuration (server only)

Use an isolated Stripe sandbox for testing. Set sensitive values as Vercel Sensitive Environment Variables or equivalent secrets vault, never `NEXT_PUBLIC_*`, source code, Git or browser storage. Use separate sandbox and production credentials.

| Variable | Expected value |
|---|---|
| `SELLING_ENABLED` | Default unset/false; true only after checklist below |
| `RIGHTS_CLEARED` | Explicit true after review of final approved assets and devotional/recording rights |
| `DELIVERY_PRIVATE_VERIFIED` | Explicit true after authenticated metadata/download tests and anonymous-denied tests on all seven |
| `STRIPE_MODE` | test (default) or live |
| `STRIPE_TAX_ENABLED` | Explicit true for approved automatic exclusive Stripe Tax. Sandbox may omit (defaults false); live must explicitly set true or false. |
| `STRIPE_TAX_REGISTRATIONS_VERIFIED` | Required true for live automatic tax; only set after confirming actual applicable registrations, correct product tax code, tax settings, and seller location in the Stripe account. |
| `LIVE_SALES_APPROVED` | Explicit true only for approved live sales |
| `SITE_URL` | Exact secure site origin, no path/query/fragment. Local http://localhost:3000 accepted in test mode only |
| `STRIPE_RESTRICTED_KEY` | Restricted secret API key for this integration in matching mode |
| `STRIPE_WEBHOOK_SECRET` | Signing secret for webhook endpoint in the same Stripe mode/account |
| `STRIPE_PRICE_ID` | ID of active one-time $72 USD fixed price; explicitly exclusive tax behavior if Stripe Tax enabled |
| `STRIPE_PRODUCT_ID` | ID of product owning that price |
| `SEVEN_GATES_RELEASE_ID` | Immutable reviewed release identifier matching object metadata and Stripe Checkout metadata |
| `S3_REGION`, `S3_BUCKET` | Region and private bucket |
| `S3_ENDPOINT` | Optional HTTPS origin of S3-compatible storage; omit for AWS |
| `S3_FORCE_PATH_STYLE` | Set true if provider requires path-style endpoint |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Server-only, scoped to seven approved private objects; optional `S3_SESSION_TOKEN` |
| `SEVEN_GATES_OBJECTS_JSON` | JSON object mapping exactly seven slugs to seven immutable private MP3 object keys. Do not use actual file URLs. |

The slugs are: `chesed`, `gevurah`, `tiferet`, `netzach`, `hod`, `yesod`, `malchut`. Use immutable versioned object keys under a release prefix. For object metadata provide `release`, `track`, `duration-seconds=5400`, and lowercase hex `sha256` of the verified final MP3. Set content type `audio/mpeg`. Do not overwrite object bytes for a release after verifying or selling. Enable bucket versioning if supported (the presign then binds the verified version); on S3-compatible systems without versioning, use immutable object names and tightly scoped uploader credentials.

Restricted Stripe key required permissions: read Prices and Products, write/read Checkout Sessions (creation and fulfillment metadata), read PaymentIntents and Charges (including expanded latest charge). Verify the exact minimum permissions in a sandbox, not by opening a full-account key. Use distinct delivery-only storage permissions to `s3:GetObject`/HEAD and `s3:GetObjectVersion` when bucket versioning is enabled, scoped to the exact release object keys, without write/delete/list/admin permissions. Store credentials do not need upload rights. Configure platform rate limiting/WAF for checkout/status/download endpoints before launch.

## Required release acceptance

1. Approve the seven actual complete final masters, 90 minutes each; verify names, playback, chapters, actual file hashes, Hebrew and rights/credits clearance, and readiness for public commercial delivery.
2. Upload only those approved masters to private immutable object keys over authorized storage workflow. Verify all metadata and checksums from downloaded/signed test data. Verify anonymous GET for every object returns forbidden; bucket policy, public access block, ACLs, CDN, and cache policy must not allow them to become public. Signed test URL should work and expire. In production test actual 90-minute file download/retry with test-mode payment, not sample or placeholder.
3. In isolated Stripe sandbox create a one-time USD $72 Price and product with exclusive tax behavior if automatic tax enabled. Test both taxable and zero-tax locations using appropriate sandbox registration fixtures. A tax calculation that is not complete, or mismatch between Stripe totals, line and charge must deny entitlement. Confirm the actual live tax registration scope and digital audio product tax code before setting the verification flag; no registration is assumed. Configure hosted Checkout and webhook endpoint with event types `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`. Use sandbox restricted key and signing secret. Keep live sales off. Use authorized private test fixtures for sandbox validation; don't claim commercial clearance solely based on test fixture completion.
4. Verify status unavailable when disabled or any private object missing/wrong. Retrieve price/server readiness, perform official Stripe test-card Checkout in sandbox. Verify repeated request/idempotency, exact $72 USD subtotal plus completed, Stripe-calculated applicable tax and correct product. Confirm success before webhook shows pending, signed webhook sets entitlement, redirect/download serves only valid authorized file. Check each of seven downloads. Verify mismatched product/price, wrong/unpaid session, tampered webhook signature, expired session, refunded/partially refunded/disputed payment, invalid track and cross-origin POST all denied.
5. Confirm required webhook delivery/retries and support process. Ensure Stripe business/contact/receipt and refund policy are accurate. Verify any necessary tax registrations and consumer disclosures. Configure anti-abuse rate limiting, infrastructure logs redaction, CSP and no-store/no-referrer protections. Verify private pages and endpoints aren't indexed; strip session IDs and signed URLs from telemetry.
6. Only after Daniel approves activation with final verified release and rights: use matching live product/price, restricted key, live signing secret, live-mode config. Set explicit launch gates true, including `LIVE_SALES_APPROVED` and, if automatic tax enabled, `STRIPE_TAX_REGISTRATIONS_VERIFIED`. Keep the tax mode fixed with the release while issued purchase links remain valid; changing tax mode would fail existing session metadata validation. Never expose any secrets or direct release object; do not test an actual live charge unless explicitly authorized. Until then stay disabled or in a clearly labeled test environment.

## Verification completed by implementation

`npm test` exercises pure config, price, metadata, quantity, paid-status, webhook marker, expiration, refund/dispute, object metadata and redirect validations with synthetic fixtures only. These are offline unit tests; they do not establish real Stripe account, live funds, webhook reachability, or actual S3 delivery. Those remain required acceptance steps.
