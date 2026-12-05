"use client";

import React, { useEffect, useState } from "react";
import { Download, FileText, FileSpreadsheet, FileJson, Printer } from "lucide-react";
import { fetchPapers, getExportUrl } from "@/lib/api";
import type { PaperProfile } from "@/types/papertrail";

export default function ExportReportsPage() {
  const [papers, setPapers] = useState<PaperProfile[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    fetchPapers().then((list) => {
      setPapers(list);
      setSelectedIds(list.map((p) => p.id));
    });
  }, []);

  const toggleId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Export Verified Reports
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Download structured comparisons, verified author quotes, AI-inferred weaknesses, and cross-paper research gaps.
        </p>
      </div>

      {/* Paper Filter */}
      <div className="rounded-2xl bg-white p-5 border border-slate-200/70 shadow-sm space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Included Papers ({selectedIds.length} of {papers.length})
        </p>
        {papers.length === 0 ? (
          <p className="text-sm text-slate-500">No analyzed papers available to export.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {papers.map((p) => {
              const checked = selectedIds.includes(p.id);
              return (
                <button
                  key={p.id}
                  onClick={() => toggleId(p.id)}
                  className={`rounded-xl px-3 py-2 text-xs font-medium border transition-all max-w-xs truncate ${
                    checked
                      ? "bg-blue-50 border-blue-300 text-blue-800"
                      : "bg-slate-50 border-slate-200 text-slate-600"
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

      {/* Export Formats */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <ExportCard
          icon={<FileText className="h-6 w-6 text-blue-600" />}
          title="Markdown Research Report (.md)"
          description="Complete academic synthesis with corpus table, verified quotes with page numbers, AI-inferred weaknesses, and research gaps."
          href={getExportUrl("markdown", selectedIds)}
          disabled={selectedIds.length === 0}
        />
        <ExportCard
          icon={<FileSpreadsheet className="h-6 w-6 text-emerald-600" />}
          title="Pandas Comparison Table (.csv)"
          description="Tabular dataset of methodologies, datasets, metrics, verified quote counts, and unverified flags for Excel or Python."
          href={getExportUrl("csv", selectedIds)}
          disabled={selectedIds.length === 0}
        />
        <ExportCard
          icon={<FileJson className="h-6 w-6 text-violet-600" />}
          title="Structured JSON Bundle (.json)"
          description="Full machine-readable export of paper profiles, RapidFuzz verification metadata, and gap syntheses."
          href={getExportUrl("json", selectedIds)}
          disabled={selectedIds.length === 0}
        />
        <div className="rounded-2xl bg-white p-6 border border-slate-200/70 shadow-sm flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="h-11 w-11 rounded-xl bg-slate-100 flex items-center justify-center">
              <Printer className="h-6 w-6 text-slate-700" />
            </div>
            <h3 className="text-base font-bold text-slate-900">Print / Save as PDF</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Use your browser’s print dialog on the Paper Profiles or Compare view to save a formatted PDF.
            </p>
          </div>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
          >
            <Printer className="h-4 w-4" />
            Print Current View
          </button>
        </div>
      </div>
    </div>
  );
}

function ExportCard({
  icon,
  title,
  description,
  href,
  disabled,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  href: string;
  disabled: boolean;
}) {
  return (
    <div className="rounded-2xl bg-white p-6 border border-slate-200/70 shadow-sm flex flex-col justify-between space-y-4">
      <div className="space-y-2">
        <div className="h-11 w-11 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center">
          {icon}
        </div>
        <h3 className="text-base font-bold text-slate-900">{title}</h3>
        <p className="text-xs text-slate-500 leading-relaxed">{description}</p>
      </div>
      <a
        href={disabled ? undefined : href}
        aria-disabled={disabled}
        className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition-colors ${
          disabled
            ? "bg-slate-300 cursor-not-allowed pointer-events-none"
            : "bg-blue-600 hover:bg-blue-700"
        }`}
      >
        <Download className="h-4 w-4" />
        Download
      </a>
    </div>
  );
}
