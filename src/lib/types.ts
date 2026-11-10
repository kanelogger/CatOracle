export type ModelProvider = "deepseek" | "compatible";

export interface ModelConfig {
  id: string;
  name: string;
  provider: ModelProvider;
  baseUrl: string;
  model: string;
  /** Kept in React memory only. Never persist or include in a reading. */
  apiKey: string;
}

export interface Reading {
  id: string;
  question: string;
  date?: string;
  content: string;
  createdAt: string;
  modelName: string;
  isDemo?: boolean;
  interrupted?: boolean;
}
