import type { Metadata } from "next";
import { ACCESS_SECONDS, TRACKS, checkoutAccess, getStoreConfig } from "../../../lib/store";
import { validSessionId } from "../../../lib/store-core";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const metadata: Metadata = {
  title: "Your Seven Gates order",
  description: "Private Seven Gates order access.",
  alternates: null,
  openGraph: null,
  twitter: null,
  robots: { index: false, follow: false, noarchive: true },
  referrer: "no-referrer",
};
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function SuccessPage({ searchParams }: Props) {
  const { session_id: sessionId } = await searchParams;
  const cfg = getStoreConfig();
  const state = cfg && validSessionId(sessionId, cfg.mode) ? await checkoutAccess(cfg, sessionId) : "denied";
  return (
    <main className="order-page" style={{ maxWidth: "48rem", padding: "clamp(2rem, 7vw, 6rem) 1.25rem", margin: "0 auto", minHeight: "70vh" }}>
      <p style={{ textTransform: "uppercase", letterSpacing: "0.14em" }}>Seven Gates · Digital order</p>
      {state === "ready" && typeof sessionId === "string" ? <>
        <h1>Your journey is ready.</h1>
        <p>Thank you. Download each of the seven 90-minute MP3s below. Bookmark this private order page to return within {ACCESS_SECONDS / 86400} days. Keep the link private.</p>
        {cfg?.mode === "test" && <p><strong>Test transaction:</strong> no actual payment was collected.</p>}
        <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: "0.75rem" }}>
          {TRACKS.map(({ slug, title }) => (
            <li key={slug}>
              <form action={`/api/download/${slug}`} method="post">
                <input type="hidden" name="session_id" value={sessionId} />
                <button type="submit" style={{ cursor: "pointer", width: "100%", textAlign: "left", padding: "1rem", borderRadius: "0.75rem", border: "1px solid currentColor", background: "transparent", color: "inherit" }}>
                  {title} · Download MP3
                </button>
              </form>
            </li>
          ))}
        </ul>
      </> : state === "pending" ? <>
        <h1>Preparing your downloads.</h1>
        <p>Your payment or delivery confirmation is still processing. Reload this private page after a moment. Access only opens after your payment is verified.</p>
      </> : state === "unavailable" ? <>
        <h1>Delivery is temporarily unavailable.</h1>
        <p>If you have paid, please save this private order page and return later. Do not pay again.</p>
      </> : <>
        <h1>Order access unavailable.</h1>
        <p>This link could not be verified, may have expired, or delivery is not open yet. If you have already purchased, keep your payment receipt and use the contact details in that receipt for help. Do not pay again.</p>
      </>}
      <p><a href="/">Return to Seven Gates</a></p>
    </main>
  );
}
