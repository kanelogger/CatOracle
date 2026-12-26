export interface ModelConfig {
  id: string;
  name: string;
  /** A preset id from PROVIDER_PRESETS, or "custom". */
  provider: string;
  baseUrl: string;
  model: string;
  /** In memory by default; persisted only when rememberKey is on. */
  apiKey: string;
  rememberKey?: boolean;
}
