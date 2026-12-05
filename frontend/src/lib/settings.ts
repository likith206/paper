export type AIProviderId = "gemini" | "groq" | "openrouter" | "ollama" | "openai";

export interface ProviderPreset {
  id: AIProviderId;
  label: string;
  badge: string;
  defaultModel: string;
  models: string[];
  keyUrl?: string;
  requiresKey: boolean;
  hint: string;
}

export const AI_PROVIDER_PRESETS: Record<AIProviderId, ProviderPreset> = {
  gemini: {
    id: "gemini",
    label: "Google Gemini (Free Tier)",
    badge: "Free • Recommended",
    defaultModel: "gemini-3.8-flash",
    models: ["gemini-3.8-flash", "gemini-3.8-pro", "gemini-2.5-flash"],
    keyUrl: "https://aistudio.google.com/apikey",
    requiresKey: true,
    hint: "Get a free Gemini API key from Google AI Studio (no credit card required).",
  },
  groq: {
    id: "groq",
    label: "Groq Cloud (Free Tier)",
    badge: "Free • Ultra Fast",
    defaultModel: "llama-3.3-70b-versatile",
    models: ["llama-3.3-70b-versatile", "llama-3.1-8b-instant"],
    keyUrl: "https://console.groq.com/keys",
    requiresKey: true,
    hint: "Get a free Groq API key at console.groq.com/keys.",
  },
  openrouter: {
    id: "openrouter",
    label: "OpenRouter (Free Models)",
    badge: "Free Models",
    defaultModel: "openrouter/free",
    models: [
      "openrouter/free",
      "meta-llama/llama-3.3-70b-instruct:free",
      "google/gemma-3-27b-it:free",
      "qwen/qwen3-32b:free",
    ],
    keyUrl: "https://openrouter.ai/keys",
    requiresKey: true,
    hint: "Get a free OpenRouter API key and use `openrouter/free` to auto-route to active free models.",
  },
  ollama: {
    id: "ollama",
    label: "Ollama (Local & Free)",
    badge: "100% Offline Free",
    defaultModel: "llama3.2",
    models: ["llama3.2", "qwen2.5", "mistral"],
    requiresKey: false,
    hint: "Runs locally on your machine at http://localhost:11434/v1 — no API key needed.",
  },
  openai: {
    id: "openai",
    label: "OpenAI (Paid)",
    badge: "Paid",
    defaultModel: "gpt-4o-mini",
    models: ["gpt-4o-mini", "gpt-4o", "gpt-4.1-mini", "gpt-4.1"],
    keyUrl: "https://platform.openai.com/api-keys",
    requiresKey: true,
    hint: "Requires an OpenAI account with billing/credits.",
  },
};

export interface PaperTrailSettings {
  apiUrl: string;
  aiProvider: AIProviderId;
  openaiApiKey: string;
  openaiModel: string;
  exactThreshold: number;
  matchThreshold: number;
}

const STORAGE_KEY = "papertrail_settings_v2";

export const DEFAULT_SETTINGS: PaperTrailSettings = {
  apiUrl: process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000",
  aiProvider: "gemini",
  openaiApiKey: "",
  openaiModel: "gemini-3.8-flash",
  exactThreshold: 95,
  matchThreshold: 78,
};

export function loadSettings(): PaperTrailSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } as PaperTrailSettings;
    if (parsed.aiProvider === "gemini" && parsed.openaiModel === "gemini-2.5-flash") {
      parsed.openaiModel = "gemini-3.8-flash";
    }
    return parsed;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: PaperTrailSettings): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}
