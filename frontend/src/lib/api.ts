import { loadSettings } from "./settings";
import type {
  ComparisonResult,
  EvaluationMetrics,
  PaperProfile,
  ResearchGapAnalysis,
} from "@/types/papertrail";

function getBaseUrl(): string {
  return loadSettings().apiUrl.replace(/\/+$/, "");
}

function getAiHeaders(): Record<string, string> {
  const s = loadSettings();
  const headers: Record<string, string> = {};
  if (s.aiProvider) headers["X-AI-Provider"] = s.aiProvider;
  if (s.openaiApiKey) headers["X-OpenAI-Key"] = s.openaiApiKey;
  if (s.openaiModel) headers["X-OpenAI-Model"] = s.openaiModel;
  return headers;
}

async function handleJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const fallbackErrors = Array.isArray(data.errors)
      ? data.errors
          .map((e: { filename?: string; error?: string }) =>
            e.filename ? `${e.filename}: ${e.error}` : e.error
          )
          .filter(Boolean)
          .join("; ")
      : "";
    throw new Error(data.error || fallbackErrors || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function checkHealth() {
  const res = await fetch(`${getBaseUrl()}/api/health`, { cache: "no-store" });
  return handleJson<{
    status: string;
    service: string;
    openai_configured_on_server: boolean;
    default_model: string;
    fuzzy_exact_threshold: number;
    fuzzy_match_threshold: number;
  }>(res);
}

export async function fetchPapers(): Promise<PaperProfile[]> {
  const res = await fetch(`${getBaseUrl()}/api/papers`, { cache: "no-store" });
  const data = await handleJson<{ papers: PaperProfile[] }>(res);
  return data.papers;
}

export async function fetchPaperById(id: string): Promise<PaperProfile> {
  const res = await fetch(`${getBaseUrl()}/api/papers/${id}`, { cache: "no-store" });
  const data = await handleJson<{ paper: PaperProfile }>(res);
  return data.paper;
}

export async function deletePaper(id: string): Promise<void> {
  const res = await fetch(`${getBaseUrl()}/api/papers/${id}`, { method: "DELETE" });
  await handleJson<{ deleted: boolean }>(res);
}

export async function analyzePapers(
  files: File[],
  researchFocus: string
): Promise<{ papers: PaperProfile[]; errors: { filename: string; error: string }[] }> {
  const s = loadSettings();
  const form = new FormData();
  files.forEach((f) => form.append("files", f));
  if (researchFocus.trim()) form.append("research_focus", researchFocus.trim());
  form.append("exact_threshold", String(s.exactThreshold));
  form.append("match_threshold", String(s.matchThreshold));

  const res = await fetch(`${getBaseUrl()}/api/analyze`, {
    method: "POST",
    headers: getAiHeaders(),
    body: form,
  }).catch((err) => {
    throw new Error(
      `Could not reach backend at ${getBaseUrl()} (${err instanceof Error ? err.message : "Failed to fetch"}). Check Settings -> Backend API URL and ensure python app.py is running.`
    );
  });
  return handleJson<{ papers: PaperProfile[]; errors: { filename: string; error: string }[] }>(res);
}

export async function recheckVerification(paperId?: string): Promise<{ rechecked_limitations: number }> {
  const s = loadSettings();
  const res = await fetch(`${getBaseUrl()}/api/verify/recheck`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      paper_id: paperId || null,
      exact_threshold: s.exactThreshold,
      match_threshold: s.matchThreshold,
    }),
  });
  return handleJson<{ rechecked_limitations: number }>(res);
}

export async function comparePapers(paperIds?: string[]): Promise<ComparisonResult> {
  const res = await fetch(`${getBaseUrl()}/api/compare`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ paper_ids: paperIds && paperIds.length ? paperIds : null }),
  });
  return handleJson<ComparisonResult>(res);
}

export async function fetchGaps(): Promise<ResearchGapAnalysis[]> {
  const res = await fetch(`${getBaseUrl()}/api/gaps`, { cache: "no-store" });
  const data = await handleJson<{ gap_analyses: ResearchGapAnalysis[] }>(res);
  return data.gap_analyses;
}

export async function generateGaps(
  paperIds: string[],
  researchQuestion: string
): Promise<ResearchGapAnalysis> {
  const res = await fetch(`${getBaseUrl()}/api/gaps`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...getAiHeaders() },
    body: JSON.stringify({
      paper_ids: paperIds,
      research_question: researchQuestion,
    }),
  });
  const data = await handleJson<{ gap_analysis: ResearchGapAnalysis }>(res);
  return data.gap_analysis;
}

export async function fetchEvaluation(): Promise<EvaluationMetrics> {
  const res = await fetch(`${getBaseUrl()}/api/evaluation`, { cache: "no-store" });
  return handleJson<EvaluationMetrics>(res);
}

export function getExportUrl(format: "markdown" | "csv" | "json", paperIds?: string[]): string {
  const base = `${getBaseUrl()}/api/export/${format}`;
  if (paperIds && paperIds.length > 0) {
    return `${base}?paper_ids=${encodeURIComponent(paperIds.join(","))}`;
  }
  return base;
}
