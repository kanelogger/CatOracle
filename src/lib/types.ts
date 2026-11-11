import type { OracleReading } from "./reading-schema";
import type { DrawResult } from "./ritual/draw";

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

export interface Reading {
  id: string;
  question: string;
  date?: string;
  draw?: DrawResult;
  /** Parsed 签文. Missing for legacy records and for replies that were not valid JSON. */
  result?: OracleReading;
  /** Raw model output, kept as the fallback 原文签. */
  content: string;
  createdAt: string;
  modelName: string;
  isDemo?: boolean;
  interrupted?: boolean;
}
