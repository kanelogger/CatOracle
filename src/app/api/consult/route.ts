import { handleConsult } from "@/lib/game/consult";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 150;

export function POST(request: Request): Promise<Response> {
  return handleConsult(request);
}
