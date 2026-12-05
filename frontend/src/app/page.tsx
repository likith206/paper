"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  FileText,
  ShieldCheck,
  Sparkles,
  Lightbulb,
  ArrowRight,
  Upload,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { fetchEvaluation, fetchPapers } from "@/lib/api";
import type { EvaluationMetrics, PaperProfile } from "@/types/papertrail";

const PIE_COLORS = ["#10B981", "#F59E0B", "#EF4444"];

export default function DashboardPage() {
  const [metrics, setMetrics] = useState<EvaluationMetrics | null>(null);
  const [papers, setPapers] = useState<PaperProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const [evalData, paperList] = await Promise.all([
          fetchEvaluation(),
          fetchPapers(),
        ]);
        setMetrics(evalData);
        setPapers(paperList);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to connect to backend API.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const summary = metrics?.summary;
  const pieData = summary
    ? [
        { name: "Verified Exact", value: summary.verified_exact },
        { name: "Verified Fuzzy", value: summary.verified_fuzzy },
        { name: "Unverified", value: summary.unverified },
      ].filter((d) => d.value > 0)
    : [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Research Audit Dashboard
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Overview of analyzed papers, verified author-stated limitations, and AI-inferred weaknesses.
          </p>
        </div>
        <Link
          href="/analyze"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 transition-colors"
        >
          <Upload className="h-4 w-4" />
          Analyze Papers
        </Link>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 flex items-start gap-3">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Backend Connection Issue</p>
            <p className="mt-0.5">{error} Make sure the Flask backend is running or check Settings.</p>
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <KpiCard
          title="Papers Analyzed"
          value={loading ? "—" : String(summary?.total_papers ?? 0)}
          subtitle="PDFs in session corpus"
          icon={<FileText className="h-5 w-5 text-blue-600" />}
          accent="bg-blue-50"
        />
        <KpiCard
          title="Explicit Limitations"
          value={loading ? "—" : String(summary?.total_explicit_limitations ?? 0)}
          subtitle={`${summary?.verified_total ?? 0} verified in PDF`}
          icon={<CheckCircle2 className="h-5 w-5 text-emerald-600" />}
          accent="bg-emerald-50"
        />
        <KpiCard
          title="Verification Rate"
          value={loading ? "—" : `${summary?.verification_rate ?? 0}%`}
          subtitle={`Avg match ${summary?.avg_similarity_score ?? 0}%`}
          icon={<ShieldCheck className="h-5 w-5 text-blue-600" />}
          accent="bg-blue-50"
        />
        <KpiCard
          title="AI-Inferred Weaknesses"
          value={loading ? "—" : String(summary?.total_inferred_weaknesses ?? 0)}
          subtitle="Clearly separated from facts"
          icon={<Sparkles className="h-5 w-5 text-violet-600" />}
          accent="bg-violet-50"
        />
        <KpiCard
          title="Research Gaps"
          value={loading ? "—" : String(summary?.total_research_gaps ?? 0)}
          subtitle="Cross-paper synthesis"
          icon={<Lightbulb className="h-5 w-5 text-amber-600" />}
          accent="bg-amber-50"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl bg-white p-6 shadow-sm border border-slate-200/70">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Limitations & Weaknesses by Paper
              </h2>
              <p className="text-xs text-slate-500">
                Comparing verified quotes, unverified claims, and AI-inferred weaknesses
              </p>
            </div>
          </div>
          {metrics && metrics.per_paper.length > 0 ? (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.per_paper} margin={{ top: 10, right: 10, left: -15, bottom: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="short_title" tick={{ fontSize: 11, fill: "#475569" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#475569" }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #E2E8F0",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Bar dataKey="verified_exact" name="Verified Exact" stackId="a" fill="#10B981" />
                  <Bar dataKey="verified_fuzzy" name="Verified Fuzzy" stackId="a" fill="#F59E0B" />
                  <Bar dataKey="unverified" name="Unverified" stackId="a" fill="#EF4444" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="inferred_total" name="AI-Inferred" fill="#7C3AED" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyChartState message="Analyze at least one PDF paper to view per-paper limitation charts." />
          )}
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200/70">
          <h2 className="text-base font-semibold text-slate-900">
            Evidence Verification Split
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            RapidFuzz quote verification outcomes
          </p>
          {pieData.length > 0 ? (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="46%"
                    innerRadius={52}
                    outerRadius={82}
                    paddingAngle={3}
                  >
                    {pieData.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyChartState message="No extracted limitation quotes yet." />
          )}
        </div>
      </div>

      {/* Recent Papers Table */}
      <div className="rounded-2xl bg-white shadow-sm border border-slate-200/70 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h2 className="text-base font-semibold text-slate-900">Recent Analyzed Papers</h2>
          <Link
            href="/profiles"
            className="text-xs font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1"
          >
            View all profiles <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        {papers.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-slate-500">No papers analyzed yet.</p>
            <Link
              href="/analyze"
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700"
            >
              Upload your first PDF <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50/80 text-xs uppercase text-slate-500 border-b border-slate-100">
                <tr>
                  <th className="px-6 py-3 font-semibold">Paper Title</th>
                  <th className="px-4 py-3 font-semibold">Pages</th>
                  <th className="px-4 py-3 font-semibold">Datasets</th>
                  <th className="px-4 py-3 font-semibold">Verified Quotes</th>
                  <th className="px-4 py-3 font-semibold">AI-Inferred</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {papers.slice(0, 6).map((p) => {
                  const verifiedCount = p.explicit_limitations.filter(
                    (l) => l.verification_status !== "unverified"
                  ).length;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="px-6 py-3.5 font-medium text-slate-900 max-w-md truncate">
                        <Link href={`/profiles?id=${p.id}`} className="hover:text-blue-600">
                          {p.title}
                        </Link>
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">{p.page_count}</td>
                      <td className="px-4 py-3.5 text-slate-600 max-w-xs truncate">
                        {p.datasets.length ? p.datasets.join(", ") : "—"}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                          {verifiedCount}/{p.explicit_limitations.length}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center rounded-full bg-violet-50 px-2.5 py-0.5 text-xs font-medium text-violet-700">
                          {p.inferred_weaknesses.length}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function KpiCard({
  title,
  value,
  subtitle,
  icon,
  accent,
}: {
  title: string;
  value: string;
  subtitle: string;
  icon: React.ReactNode;
  accent: string;
}) {
  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200/70 transition-shadow hover:shadow-md">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          {title}
        </span>
        <div className={`rounded-xl p-2 ${accent}`}>{icon}</div>
      </div>
      <p className="mt-3 text-2xl font-bold text-slate-900">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{subtitle}</p>
    </div>
  );
}

function EmptyChartState({ message }: { message: string }) {
  return (
    <div className="h-72 flex items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-6 text-center text-sm text-slate-500">
      {message}
    </div>
  );
}
