"use client";

import React, { useEffect, useState } from "react";
import { GitCompareArrows, Loader2, AlertCircle } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { comparePapers, fetchPapers } from "@/lib/api";
import type { ComparisonResult, PaperProfile } from "@/types/papertrail";

export default function ComparePapersPage() {
  const [papers, setPapers] = useState<PaperProfile[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [comparison, setComparison] = useState<ComparisonResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [comparing, setComparing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function init() {
      try {
        const list = await fetchPapers();
        setPapers(list);
        const ids = list.map((p) => p.id);
        setSelectedIds(ids);
        if (ids.length > 0) {
          const res = await comparePapers(ids);
          setComparison(res);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load papers.");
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

  const handleCompare = async () => {
    if (selectedIds.length === 0) return;
    setComparing(true);
    setError(null);
    try {
      const res = await comparePapers(selectedIds);
      setComparison(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Comparison failed.");
    } finally {
      setComparing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Compare Papers
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Side-by-side Pandas comparison matrix and Matplotlib coverage heatmap across selected papers.
          </p>
        </div>
        <button
          onClick={handleCompare}
          disabled={selectedIds.length === 0 || comparing}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
        >
          {comparing ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <GitCompareArrows className="h-4 w-4" />
          )}
          Compare Selected ({selectedIds.length})
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {/* Paper Selector */}
      <div className="rounded-2xl bg-white p-5 border border-slate-200/70 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
          Select Papers to Compare
        </p>
        {loading ? (
          <p className="text-sm text-slate-500">Loading papers...</p>
        ) : papers.length === 0 ? (
          <p className="text-sm text-slate-500">No analyzed papers available yet.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {papers.map((p) => {
              const checked = selectedIds.includes(p.id);
              return (
                <button
                  key={p.id}
                  onClick={() => toggleId(p.id)}
                  className={`rounded-xl px-3 py-2 text-xs font-medium border transition-all text-left max-w-xs truncate ${
                    checked
                      ? "bg-blue-50 border-blue-300 text-blue-800"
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

      {comparison && (
        <>
          {/* Comparison Matrix */}
          <div className="rounded-2xl bg-white border border-slate-200/70 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100">
              <h2 className="text-base font-semibold text-slate-900">
                Methodology & Limitation Matrix
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 font-semibold min-w-[200px]">Paper</th>
                    <th className="px-4 py-3 font-semibold min-w-[220px]">Research Problem</th>
                    <th className="px-4 py-3 font-semibold min-w-[240px]">Methodology</th>
                    <th className="px-4 py-3 font-semibold min-w-[160px]">Datasets</th>
                    <th className="px-4 py-3 font-semibold min-w-[220px]">Metrics & Results</th>
                    <th className="px-4 py-3 font-semibold min-w-[240px]">Explicit Limitations</th>
                    <th className="px-4 py-3 font-semibold min-w-[240px]">AI-Inferred Weaknesses</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 align-top">
                  {comparison.rows.map((r) => (
                    <tr key={r.paper_id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-4 font-semibold text-slate-900">
                        <div>{r.title}</div>
                        <div className="text-xs font-normal text-slate-500 mt-1">
                          {r.year} • {r.pages} pages
                        </div>
                      </td>
                      <td className="px-4 py-4 text-slate-700 leading-relaxed">
                        {r.research_problem}
                      </td>
                      <td className="px-4 py-4 text-slate-700 leading-relaxed">
                        {r.methodology}
                      </td>
                      <td className="px-4 py-4 text-slate-700">{r.datasets}</td>
                      <td className="px-4 py-4 text-slate-700 leading-relaxed">
                        {r.metrics_and_results}
                      </td>
                      <td className="px-4 py-4 text-slate-700 leading-relaxed">
                        <span className="inline-block mb-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                          {r.verified_limitations_count}/{r.explicit_limitations_count} verified
                        </span>
                        <p className="text-xs">{r.explicit_limitations_summary}</p>
                      </td>
                      <td className="px-4 py-4 text-slate-700 leading-relaxed">
                        <span className="inline-block mb-1 rounded-full bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-700">
                          {r.inferred_weaknesses_count} inferred
                        </span>
                        <p className="text-xs">{r.inferred_weaknesses_summary}</p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Heatmap + Dataset Overlap */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 rounded-2xl bg-white p-6 border border-slate-200/70 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900 mb-1">
                Limitation & Weakness Coverage Heatmap
              </h2>
              <p className="text-xs text-slate-500 mb-4">
                Generated with Pandas & Matplotlib across limitation categories
              </p>
              {comparison.heatmap_png_base64 ? (
                <img
                  src={`data:image/png;base64,${comparison.heatmap_png_base64}`}
                  alt="Limitation Coverage Heatmap"
                  className="w-full rounded-xl border border-slate-100"
                />
              ) : (
                <p className="text-sm text-slate-500">Heatmap unavailable.</p>
              )}
            </div>

            <div className="rounded-2xl bg-white p-6 border border-slate-200/70 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900 mb-1">
                Dataset Usage Across Corpus
              </h2>
              <p className="text-xs text-slate-500 mb-4">
                Frequency of datasets/benchmarks mentioned
              </p>
              {comparison.shared_datasets.length > 0 ? (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={comparison.shared_datasets.slice(0, 8)}
                      layout="vertical"
                      margin={{ top: 5, right: 20, left: 20, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                      <YAxis
                        type="category"
                        dataKey="dataset"
                        width={95}
                        tick={{ fontSize: 11 }}
                      />
                      <Tooltip />
                      <Bar dataKey="paper_count" name="Papers" fill="#2563EB" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-sm text-slate-500">No datasets extracted.</p>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
