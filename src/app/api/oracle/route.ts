import { handleOracle } from "@/lib/server/handlers";

export const dynamic = "force-dynamic";

export const runtime = "nodejs";
export const maxDuration = 150;

export function POST(request: Request): Promise<Response> {
  return handleOracle(request);
}
