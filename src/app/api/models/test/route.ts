import { handleModelTest } from "@/lib/server/handlers";

export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  return handleModelTest(request);
}
