import { ownedAsset, serveFile } from "@/lib/serve";

export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await ownedAsset((await params).id);
  if (!a) return new Response("Not found", { status: 404 });
  if (a.posterKey) return serveFile(req, a.posterKey, "image/jpeg");
  if (a.kind === "image" && !a.mime.includes("svg")) return serveFile(req, a.storageKey, a.mime);
  return new Response("No preview", { status: 404 });
}
