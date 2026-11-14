import { handleModelTest } from "@/lib/server/handlers";

export const dynamic = "force-dynamic";

export const runtime = "nodejs";
export const maxDuration = 30;

export function POST(request: Request): Promise<Response> {
  return handleModelTest(request);
}
