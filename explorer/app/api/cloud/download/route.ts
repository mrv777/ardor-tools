import { NextResponse, type NextRequest } from "next/server";
import { ARDOR_NODE_URL } from "@/lib/ardor/config";

/**
 * Streams a tagged-data file from the node's `downloadTaggedData` endpoint so
 * the browser can download it without the node URL ever being exposed. Inputs
 * are validated (numeric chain + 64-hex hash) and the node host is fixed
 * server-side, so this can't be pointed at an arbitrary URL.
 */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const chain = Number(sp.get("chain"));
  const fullHash = sp.get("fullHash") ?? "";

  if (!Number.isInteger(chain) || chain < 1 || chain > 64) {
    return NextResponse.json({ error: "invalid chain" }, { status: 400 });
  }
  if (!/^[0-9a-fA-F]{64}$/.test(fullHash)) {
    return NextResponse.json({ error: "invalid transaction hash" }, { status: 400 });
  }

  const url = new URL(`${ARDOR_NODE_URL}/nxt`);
  url.searchParams.set("requestType", "downloadTaggedData");
  url.searchParams.set("chain", String(chain));
  url.searchParams.set("transactionFullHash", fullHash);
  url.searchParams.set("retrieve", "true");

  let upstream: Response;
  try {
    upstream = await fetch(url, { headers: { Accept: "*/*" } });
  } catch {
    return NextResponse.json({ error: "download unavailable" }, { status: 502 });
  }
  if (!upstream.ok || !upstream.body) {
    return NextResponse.json({ error: "download unavailable" }, { status: 502 });
  }

  const headers = new Headers();
  headers.set("Content-Type", upstream.headers.get("Content-Type") || "application/octet-stream");
  const disposition = upstream.headers.get("Content-Disposition");
  // force a download with a safe default filename if the node didn't set one
  headers.set("Content-Disposition", disposition || `attachment; filename="tagged-data-${fullHash.slice(0, 12)}"`);
  const len = upstream.headers.get("Content-Length");
  if (len) headers.set("Content-Length", len);

  return new NextResponse(upstream.body, { status: 200, headers });
}
