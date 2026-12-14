import { handleWish } from "@/lib/group/api";
// One agent turn for a friend's wish, answered as plain JSON. The turn gives up at 25 s (lib/chat/loop.ts).

export const runtime = "nodejs";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleWish(req, (await params).id);
}
