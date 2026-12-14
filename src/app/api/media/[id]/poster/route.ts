import { ownedAsset } from "@/lib/serve";
import { storage } from "@/lib/storage";

export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await ownedAsset((await params).id);
  if (!a) return new Response("Not found", { status: 404 });
  if (a.posterKey) return storage.serve(req, a.posterKey, "image/jpeg", 0);
  if (a.kind === "image" && !a.mime.includes("svg")) return storage.serve(req, a.storageKey, a.mime, a.sizeBytes);
  return new Response("No preview", { status: 404 });
}
