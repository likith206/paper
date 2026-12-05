"use client";

import React, { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  FileText,
  Trash2,
  Search,
  BookOpen,
  X,
  Database,
  Target,
  FlaskConical,
  BarChart2,
} from "lucide-react";
import { deletePaper, fetchPaperById, fetchPapers } from "@/lib/api";
import {
  SeverityBadge,
  SourceOriginBadge,
  VerificationBadge,
} from "@/components/Badges";
import type { PaperProfile } from "@/types/papertrail";

function ProfilesContent() {
  const searchParams = useSearchParams();
  const initialId = searchParams.get("id");

  const [papers, setPapers] = useState<PaperProfile[]>([]);
  const [selected, setSelected] = useState<PaperProfile | null>(null);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [inspectPage, setInspectPage] = useState<number | null>(null);

  const loadAll = async (selectId?: string | null) => {
    setLoading(true);
    try {
      const list = await fetchPapers();
      setPapers(list);
      const targetId = selectId || (list[0]?.id ?? null);
      if (targetId) {
        const full = await fetchPaperById(targetId);
        setSelected(full);
      } else {
        setSelected(null);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll(initialId);
  }, [initialId]);

  const handleSelect = async (id: string) => {
    const full = await fetchPaperById(id);
    setSelected(full);
  };

  const handleDelete = async (id: string) => {
    await deletePaper(id);
    await loadAll(null);
  };

  const filtered = papers.filter((p) =>
    p.title.toLowerCase().includes(query.toLowerCase()) ||
    p.filename.toLowerCase().includes(query.toLowerCase())
  );

  const inspectedPageObj =
    selected?.raw_pages?.find((rp) => rp.page_number === inspectPage) || null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Paper Profiles
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Inspect structured methodologies, verified author-stated limitations, and AI-inferred weaknesses.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left List */}
        <div className="lg:col-span-4 space-y-3">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter papers..."
              className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="rounded-2xl bg-white border border-slate-200/70 shadow-sm divide-y divide-slate-100 max-h-[70vh] overflow-y-auto">
            {loading && papers.length === 0 ? (
              <p className="p-6 text-sm text-slate-500 text-center">Loading papers...</p>
            ) : filtered.length === 0 ? (
              <p className="p-6 text-sm text-slate-500 text-center">No matching papers.</p>
            ) : (
              filtered.map((p) => {
                const isSelected = selected?.id === p.id;
                return (
                  <div
                    key={p.id}
                    onClick={() => handleSelect(p.id)}
                    className={`p-4 cursor-pointer transition-colors flex items-start justify-between gap-2 ${
                      isSelected ? "bg-blue-50/70" : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 line-clamp-2">
                        {p.title}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        {p.publication_year || "N/A"} • {p.page_count} pages
                      </p>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(p.id);
                      }}
                      title="Delete paper"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 shrink-0"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Detail */}
        <div className="lg:col-span-8">
          {!selected ? (
            <div className="rounded-2xl bg-white p-12 text-center border border-slate-200/70 shadow-sm">
              <FileText className="h-10 w-10 text-slate-300 mx-auto mb-3" />
              <p className="text-sm text-slate-500">
                Select an analyzed paper to inspect its verified profile.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="rounded-2xl bg-white p-6 border border-slate-200/70 shadow-sm space-y-4">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">{selected.title}</h2>
                  <p className="text-xs text-slate-500 mt-1">
                    {selected.authors.length ? selected.authors.join(", ") : "Authors not listed"} •{" "}
                    {selected.publication_year || "Year N/A"} • {selected.page_count} pages •{" "}
                    <span className="font-mono">{selected.filename}</span>
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  <SectionBox
                    icon={<Target className="h-4 w-4 text-blue-600" />}
                    title="Research Problem"
                    content={selected.research_problem}
                  />
                  <SectionBox
                    icon={<FlaskConical className="h-4 w-4 text-violet-600" />}
                    title="Methodology"
                    content={selected.methodology}
                  />
                  <SectionBox
                    icon={<Database className="h-4 w-4 text-emerald-600" />}
                    title="Datasets"
                    content={
                      selected.datasets.length
                        ? selected.datasets.join(", ")
                        : "None specified"
                    }
                  />
                  <SectionBox
                    icon={<BarChart2 className="h-4 w-4 text-amber-600" />}
                    title="Metrics & Results"
                    content={selected.metrics_and_results}
                  />
                </div>
              </div>

              {/* Explicit Author-Stated Limitations */}
              <div className="rounded-2xl bg-white p-6 border border-slate-200/70 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Explicit Limitations ({selected.explicit_limitations.length})
                    </h3>
                    <p className="text-xs text-slate-500">
                      Quotes extracted from the paper and independently verified against PDF pages.
                    </p>
                  </div>
                  <SourceOriginBadge type="author" />
                </div>

                {selected.explicit_limitations.length === 0 ? (
                  <p className="text-sm text-slate-500">No explicit limitations extracted.</p>
                ) : (
                  <div className="space-y-3">
                    {selected.explicit_limitations.map((lim) => (
                      <div
                        key={lim.id}
                        className="rounded-xl border border-slate-200 p-4 space-y-2 bg-slate-50/40"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-slate-900">
                            {lim.summary}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                              {lim.category}
                            </span>
                            <VerificationBadge
                              status={lim.verification_status}
                              score={lim.similarity_score}
                            />
                          </div>
                        </div>

                        <blockquote className="border-l-2 border-blue-400 pl-3 text-xs italic text-slate-700 leading-relaxed">
                          “{lim.exact_quote}”
                        </blockquote>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-500">
                          <span>
                            {lim.verification_notes}
                          </span>
                          {(lim.actual_page || lim.claimed_page) && (
                            <button
                              onClick={() => setInspectPage(lim.actual_page || lim.claimed_page)}
                              className="inline-flex items-center gap-1 text-blue-600 font-semibold hover:underline"
                            >
                              <BookOpen className="h-3.5 w-3.5" />
                              Inspect PDF Page {lim.actual_page || lim.claimed_page}
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* AI-Inferred Weaknesses */}
              <div className="rounded-2xl bg-white p-6 border border-violet-200/60 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      AI-Inferred Weaknesses ({selected.inferred_weaknesses.length})
                    </h3>
                    <p className="text-xs text-slate-500">
                      Analytical observations generated by AI—never presented as author-stated facts.
                    </p>
                  </div>
                  <SourceOriginBadge type="inferred" />
                </div>

                {selected.inferred_weaknesses.length === 0 ? (
                  <p className="text-sm text-slate-500">No AI-inferred weaknesses recorded.</p>
                ) : (
                  <div className="space-y-3">
                    {selected.inferred_weaknesses.map((w) => (
                      <div
                        key={w.id}
                        className="rounded-xl border border-violet-100 bg-violet-50/30 p-4 space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-slate-900">
                            {w.weakness}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="rounded-md bg-white px-2 py-0.5 text-xs font-medium text-slate-600 border border-slate-200">
                              {w.related_section}
                            </span>
                            <SeverityBadge severity={w.severity} />
                          </div>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">{w.reasoning}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* PDF Page Inspector Modal */}
      {inspectPage !== null && inspectedPageObj && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[80vh] flex flex-col shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  PDF Extracted Text — Page {inspectedPageObj.page_number}
                </h4>
                <p className="text-xs text-slate-500">{selected?.filename}</p>
              </div>
              <button
                onClick={() => setInspectPage(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto text-xs font-mono leading-relaxed text-slate-700 whitespace-pre-wrap bg-slate-50">
              {inspectedPageObj.text}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SectionBox({
  icon,
  title,
  content,
}: {
  icon: React.ReactNode;
  title: string;
  content: string;
}) {
  return (
    <div className="rounded-xl bg-slate-50/80 p-4 border border-slate-200/60 space-y-1.5">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-600">
        {icon}
        <span>{title}</span>
      </div>
      <p className="text-sm text-slate-700 leading-relaxed">{content}</p>
    </div>
  );
}

export default function ProfilesPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-500">Loading profiles...</div>}>
      <ProfilesContent />
    </Suspense>
  );
}
