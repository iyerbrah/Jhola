import { handleCreateGroup } from "@/lib/group/api";

export const runtime = "nodejs";

export function POST(req: Request) {
  return handleCreateGroup(req);
}
