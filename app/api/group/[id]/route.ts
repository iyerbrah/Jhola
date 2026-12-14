import { handleGetGroup, handleUpdateGroup } from "@/lib/group/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleGetGroup((await params).id);
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleUpdateGroup(req, (await params).id);
}
