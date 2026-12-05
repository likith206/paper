"use client";

import React, { useEffect, useState } from "react";
import { Lightbulb, Loader2, AlertCircle, Compass } from "lucide-react";
import { fetchGaps, fetchPapers, generateGaps } from "@/lib/api";
import { SeverityBadge } from "@/components/Badges";
import type { PaperProfile, ResearchGapAnalysis } from "@/types/papertrail";

export default function ResearchGapsPage() {
  const [papers, setPapers] = useState<PaperProfile[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [researchQuestion, setResearchQuestion] = useState("");
  const [analyses, setAnalyses] = useState<ResearchGapAnalysis[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function init() {
      try {
        const [paperList, gapList] = await Promise.all([fetchPapers(), fetchGaps()]);
        setPapers(paperList);
        setSelectedIds(paperList.map((p) => p.id));
        setAnalyses(gapList);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load data.");
      } finally {
        setLoading(false);
      }
    }
    init();
  }, []);

  const toggleId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedIds.length < 2) return;
    setGenerating(true);
    setError(null);
    try {
      const created = await generateGaps(selectedIds, researchQuestion);
      setAnalyses((prev) => [created, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gap detection failed.");
    } finally {
      setGenerating(false);
    }
  };

  const latest = analyses[0] || null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Cross-Paper Research Gap Detection
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Synthesize verified explicit limitations and AI-inferred weaknesses across 2+ papers to uncover actionable research opportunities.
        </p>
      </div>

      <form
        onSubmit={handleGenerate}
        className="rounded-2xl bg-white p-6 border border-slate-200/70 shadow-sm space-y-4"
      >
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
            Select Papers ({selectedIds.length} selected — minimum 2 required)
          </p>
          {loading ? (
            <p className="text-sm text-slate-500">Loading papers...</p>
          ) : papers.length === 0 ? (
            <p className="text-sm text-slate-500">Analyze at least 2 PDF papers first.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {papers.map((p) => {
                const checked = selectedIds.includes(p.id);
                return (
                  <button
                    type="button"
                    key={p.id}
                    onClick={() => toggleId(p.id)}
                    className={`rounded-xl px-3 py-2 text-xs font-medium border transition-all max-w-xs truncate ${
                      checked
                        ? "bg-violet-50 border-violet-300 text-violet-800"
                        : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {checked ? "✓ " : "+ "}
                    {p.title}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
            Optional Target Research Question
          </label>
          <input
            type="text"
            value={researchQuestion}
            onChange={(e) => setResearchQuestion(e.target.value)}
            placeholder="e.g., What prevents current retrieval-augmented models from generalizing to low-resource clinical domains?"
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-violet-500 focus:outline-none"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={selectedIds.length < 2 || generating}
            className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-violet-700 disabled:opacity-50"
          >
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Synthesizing Gaps...
              </>
            ) : (
              <>
                <Lightbulb className="h-4 w-4" />
                Detect Research Gaps
              </>
            )}
          </button>
        </div>
      </form>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {latest && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 text-white p-6 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-violet-300">
              Executive Synthesis
            </p>
            <p className="mt-2 text-sm leading-relaxed text-slate-100">
              {latest.executive_summary}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {latest.gaps.map((g, idx) => (
              <div
                key={idx}
                className="rounded-2xl bg-white p-5 border border-slate-200/70 shadow-sm space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-md bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                      {g.category}
                    </span>
                    <SeverityBadge severity={g.severity} />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{g.gap_title}</h3>
                  <p className="text-xs text-slate-700 leading-relaxed">{g.description}</p>
                  <div className="rounded-xl bg-slate-50 p-3 border border-slate-200/60">
                    <p className="text-[11px] font-semibold uppercase text-slate-500">
                      Supporting Evidence
                    </p>
                    <p className="text-xs text-slate-700 mt-1">{g.supporting_evidence}</p>
                  </div>
                </div>

                <div className="rounded-xl bg-violet-50/60 p-3 border border-violet-200/60 flex items-start gap-2">
                  <Compass className="h-4 w-4 text-violet-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase text-violet-700">
                      Suggested Future Direction
                    </p>
                    <p className="text-xs text-slate-800 mt-0.5">{g.suggested_direction}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
