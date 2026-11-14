/** Shown when something still reaches the old model routes. No provider is contacted. */
export const LOCAL_EXAMPLE_ERROR = "本版本是本地示例，不连接模型。";

export function localExampleRefusal(): Response {
  return Response.json(
    { error: LOCAL_EXAMPLE_ERROR },
    {
      status: 410,
      headers: { "cache-control": "no-store" },
    },
  );
}
