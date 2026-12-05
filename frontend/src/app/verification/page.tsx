"use client";

import React, { useEffect, useState } from "react";
import { RefreshCw, Search, ShieldCheck, AlertTriangle } from "lucide-react";
import { fetchPapers, recheckVerification } from "@/lib/api";
import { VerificationBadge } from "@/components/Badges";
import type { ExplicitLimitation, PaperProfile, VerificationStatus } from "@/types/papertrail";

interface AuditRow extends ExplicitLimitation {
  paper_title: string;
}

export default function EvidenceVerificationPage() {
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [filter, setFilter] = useState<"all" | VerificationStatus>("all");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [rechecking, setRechecking] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const papers: PaperProfile[] = await fetchPapers();
      const flattened: AuditRow[] = [];
      for (const p of papers) {
        for (const l of p.explicit_limitations) {
          flattened.push({ ...l, paper_title: p.title });
        }
      }
      setRows(flattened);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRecheck = async () => {
    setRechecking(true);
    try {
      await recheckVerification();
      await loadData();
    } finally {
      setRechecking(false);
    }
  };

  const filtered = rows.filter((r) => {
    const matchesStatus = filter === "all" || r.verification_status === filter;
    const q = query.toLowerCase();
    const matchesQuery =
      !q ||
      r.exact_quote.toLowerCase().includes(q) ||
      r.summary.toLowerCase().includes(q) ||
      r.paper_title.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Evidence Verification Audit
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Independent RapidFuzz verification of every explicit limitation quote against its source PDF.
          </p>
        </div>
        <button
          onClick={handleRecheck}
          disabled={rechecking || rows.length === 0}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-slate-800 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${rechecking ? "animate-spin" : ""}`} />
          Re-Verify All Quotes
        </button>
      </div>

      {/* Policy Banner */}
      <div className="rounded-2xl bg-blue-50/70 border border-blue-200/70 p-4 flex items-start gap-3 text-xs text-blue-900">
        <ShieldCheck className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold">Zero-Hallucination Policy</p>
          <p className="mt-0.5 text-blue-800">
            Quotes marked <span className="font-semibold">Unverified</span> failed RapidFuzz threshold checks against the uploaded PDF and are excluded from verified author-stated evidence.
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="flex flex-wrap gap-2">
          {(["all", "verified_exact", "verified_fuzzy", "unverified"] as const).map((status) => (
            <button
              key={status}
              onClick={() => setFilter(status)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold border transition-colors ${
                filter === status
                  ? "bg-blue-600 text-white border-blue-600"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {status === "all"
                ? `All (${rows.length})`
                : status === "verified_exact"
                ? `Exact (${rows.filter((r) => r.verification_status === "verified_exact").length})`
                : status === "verified_fuzzy"
                ? `Fuzzy (${rows.filter((r) => r.verification_status === "verified_fuzzy").length})`
                : `Unverified (${rows.filter((r) => r.verification_status === "unverified").length})`}
            </button>
          ))}
        </div>

        <div className="relative sm:w-72">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-2.5" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search quotes or papers..."
            className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3.5 py-2 text-xs focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Audit List */}
      {loading ? (
        <div className="rounded-2xl bg-white p-10 text-center text-sm text-slate-500 border border-slate-200/70">
          Loading verification records...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl bg-white p-10 text-center text-sm text-slate-500 border border-slate-200/70">
          No limitation quotes match the current filter.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl bg-white p-5 border border-slate-200/70 shadow-sm space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-blue-600">{item.paper_title}</p>
                  <h3 className="text-sm font-bold text-slate-900 mt-0.5">{item.summary}</h3>
                </div>
                <VerificationBadge
                  status={item.verification_status}
                  score={item.similarity_score}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl bg-slate-50 p-3.5 border border-slate-200/60">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    AI-Extracted Quote (Claimed Page {item.claimed_page})
                  </p>
                  <p className="text-xs italic text-slate-800 leading-relaxed">
                    “{item.exact_quote}”
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-3.5 border border-slate-200/60">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    PDF Ground-Truth Snippet{" "}
                    {item.actual_page ? `(Matched Page ${item.actual_page})` : "(No Match)"}
                  </p>
                  {item.matched_snippet ? (
                    <p className="text-xs font-mono text-slate-700 leading-relaxed">
                      {item.matched_snippet}
                    </p>
                  ) : (
                    <p className="text-xs text-rose-600 flex items-center gap-1.5">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      No matching text found in PDF.
                    </p>
                  )}
                </div>
              </div>

              <p className="text-xs text-slate-500">{item.verification_notes}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
