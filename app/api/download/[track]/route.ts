import { getStoreConfig, jsonPrivate, PRIVATE_HEADERS, signDownload } from "../../../../lib/store";
import { isTrackSlug, sameOrigin, validSessionId } from "../../../../lib/store-core";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function POST(request: Request, context: { params: Promise<{ track: string }> }) {
  const cfg = getStoreConfig();
  if (!cfg) return jsonPrivate({ error: "Downloads are not available." }, 503);
  if (!sameOrigin(request.headers.get("origin"), cfg.origin)) return jsonPrivate({ error: "Access denied." }, 403);
  const { track } = await context.params;
  if (!isTrackSlug(track)) return jsonPrivate({ error: "Access denied." }, 404);
  if (!request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")) {
    return jsonPrivate({ error: "Access denied." }, 403);
  }
  try {
    const raw = await request.text();
    if (raw.length > 512) return jsonPrivate({ error: "Access denied." }, 403);
    const fields = new URLSearchParams(raw);
    const sessionId = fields.get("session_id");
    if ([...fields.keys()].length !== 1 || !validSessionId(sessionId, cfg.mode)) {
      return jsonPrivate({ error: "Access denied." }, 403);
    }
    const result = await signDownload(cfg, sessionId, track);
    if (!result) return jsonPrivate({ error: "Download access is unavailable. Return to your order page." }, 403);
    // POST/303 avoids putting the checkout bearer ID into a download URL/query string.
    return new Response(null, { status: 303, headers: { ...PRIVATE_HEADERS, Location: result.url } });
  } catch { return jsonPrivate({ error: "Access denied." }, 403); }
}
