import { localExampleRefusal } from "@/lib/server/local-example";

export const dynamic = "force-dynamic";

/** Model listing is not available in this local-example build. */
export function POST(): Response {
  return localExampleRefusal();
}
