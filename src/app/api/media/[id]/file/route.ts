import { ownedAsset } from "@/lib/serve";
import { storage } from "@/lib/storage";

export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await ownedAsset((await params).id);
  if (!a) return new Response("Not found", { status: 404 });
  const download = new URL(req.url).searchParams.has("download");
  // Only media types render inline; documents are always downloaded.
  const inline = /^(image|video|audio)\//.test(a.mime) && !a.mime.includes("svg");
  return storage.serve(req, a.storageKey, inline ? a.mime : "application/octet-stream", a.sizeBytes, download || !inline ? a.name : undefined);
}
