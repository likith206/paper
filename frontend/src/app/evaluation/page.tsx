"use client";

import React, { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { ShieldCheck, AlertTriangle, Gauge } from "lucide-react";
import { fetchEvaluation } from "@/lib/api";
import type { EvaluationMetrics } from "@/types/papertrail";

export default function EvaluationPage() {
  const [metrics, setMetrics] = useState<EvaluationMetrics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchEvaluation()
      .then(setMetrics)
      .finally(() => setLoading(false));
  }, []);

  const s = metrics?.summary;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Pipeline Evaluation
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Quantitative audit of quote extraction faithfulness, RapidFuzz match distributions, and hallucination prevention.
        </p>
      </div>

      {/* Top Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white p-5 border border-slate-200/70 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Quote Verification Rate</span>
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {loading ? "—" : `${s?.verification_rate ?? 0}%`}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {s?.verified_exact ?? 0} exact + {s?.verified_fuzzy ?? 0} fuzzy out of {s?.total_explicit_limitations ?? 0}
          </p>
        </div>

        <div className="rounded-2xl bg-white p-5 border border-slate-200/70 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Unverified / Flagged Rate</span>
            <AlertTriangle className="h-5 w-5 text-rose-500" />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {loading ? "—" : `${s?.unverified_rate ?? 0}%`}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {s?.unverified ?? 0} quotes blocked from author-stated facts
          </p>
        </div>

        <div className="rounded-2xl bg-white p-5 border border-slate-200/70 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Avg RapidFuzz Similarity</span>
            <Gauge className="h-5 w-5 text-blue-600" />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {loading ? "—" : `${s?.avg_similarity_score ?? 0}%`}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Across all extracted explicit limitations
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white p-6 border border-slate-200/70 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">
            Similarity Score Distribution
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Distribution of RapidFuzz match scores across extracted quotes
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics?.score_distribution || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="range" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" name="Quotes" fill="#2563EB" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-6 border border-slate-200/70 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">
            Explicit Limitation Categories
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Breakdown of author-stated limitations by domain category
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics?.category_breakdown || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="category" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" name="Limitations" fill="#7C3AED" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Per Paper Breakdown */}
      <div className="rounded-2xl bg-white border border-slate-200/70 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h2 className="text-base font-semibold text-slate-900">
            Per-Paper Verification Quality
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-100">
              <tr>
                <th className="px-6 py-3 font-semibold">Paper</th>
                <th className="px-4 py-3 font-semibold">Exact</th>
                <th className="px-4 py-3 font-semibold">Fuzzy</th>
                <th className="px-4 py-3 font-semibold">Unverified</th>
                <th className="px-4 py-3 font-semibold">Verification Rate</th>
                <th className="px-4 py-3 font-semibold">Avg Match</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(metrics?.per_paper || []).map((row) => (
                <tr key={row.paper_id} className="hover:bg-slate-50/60">
                  <td className="px-6 py-3.5 font-medium text-slate-900">{row.title}</td>
                  <td className="px-4 py-3.5 text-emerald-700 font-semibold">{row.verified_exact}</td>
                  <td className="px-4 py-3.5 text-amber-700 font-semibold">{row.verified_fuzzy}</td>
                  <td className="px-4 py-3.5 text-rose-600 font-semibold">{row.unverified}</td>
                  <td className="px-4 py-3.5">{row.verification_rate}%</td>
                  <td className="px-4 py-3.5">{row.avg_similarity}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
