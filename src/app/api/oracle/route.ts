import { localExampleRefusal } from "@/lib/server/local-example";

export const dynamic = "force-dynamic";

/**
 * The old forwarder remains in src/lib/server/handlers.ts for its unit tests.
 * This build does not mount it, does not read a key, and does not call a provider.
 */
export function POST(): Response {
  return localExampleRefusal();
}
