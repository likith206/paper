"use client";

import React, { useState, useRef } from "react";
import Link from "next/link";
import {
  FileUp,
  FileText,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import { analyzePapers } from "@/lib/api";
import { VerificationBadge } from "@/components/Badges";
import type { PaperProfile } from "@/types/papertrail";

export default function AnalyzePapersPage() {
  const [files, setFiles] = useState<File[]>([]);
  const [researchFocus, setResearchFocus] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [results, setResults] = useState<PaperProfile[]>([]);
  const [fileErrors, setFileErrors] = useState<{ filename: string; error: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const addFiles = (incoming: FileList | null) => {
    if (!incoming) return;
    const pdfs = Array.from(incoming).filter((f) =>
      f.name.toLowerCase().endsWith(".pdf")
    );
    setFiles((prev) => {
      const existingNames = new Set(prev.map((p) => p.name));
      return [...prev, ...pdfs.filter((p) => !existingNames.has(p.name))];
    });
  };

  const removeFile = (name: string) => {
    setFiles((prev) => prev.filter((f) => f.name !== name));
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (files.length === 0) return;

    setSubmitting(true);
    setError(null);
    setFileErrors([]);
    setResults([]);

    try {
      const res = await analyzePapers(files, researchFocus);
      setResults(res.papers || []);
      setFileErrors(res.errors || []);
      if (res.papers && res.papers.length > 0) {
        setFiles([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analysis failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Analyze Research Papers
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Upload one or more PDF papers. PaperTrail extracts page-indexed text with PyMuPDF, structures methodology & limitations via OpenAI, and verifies every author quote with RapidFuzz.
        </p>
      </div>

      <form onSubmit={handleAnalyze} className="space-y-5">
        {/* Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            addFiles(e.dataTransfer.files);
          }}
          onClick={() => inputRef.current?.click()}
          className={`cursor-pointer rounded-2xl border-2 border-dashed p-10 text-center transition-all ${
            isDragging
              ? "border-blue-500 bg-blue-50/70"
              : "border-slate-300 bg-white hover:border-blue-400 hover:bg-slate-50/60"
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,application/pdf"
            multiple
            className="hidden"
            onChange={(e) => addFiles(e.target.files)}
          />
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 mb-3">
            <FileUp className="h-6 w-6" />
          </div>
          <p className="text-sm font-semibold text-slate-900">
            Drop PDF research papers here, or click to browse
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Supports multi-paper batch upload (.pdf up to 30 MB)
          </p>
        </div>

        {/* Selected Files */}
        {files.length > 0 && (
          <div className="rounded-2xl bg-white p-4 shadow-sm border border-slate-200/70 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Queued Papers ({files.length})
            </p>
            <div className="divide-y divide-slate-100">
              {files.map((f) => (
                <div key={f.name} className="flex items-center justify-between py-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <FileText className="h-4 w-4 text-blue-600 shrink-0" />
                    <span className="text-sm font-medium text-slate-800 truncate">
                      {f.name}
                    </span>
                    <span className="text-xs text-slate-400 shrink-0">
                      {(f.size / 1024 / 1024).toFixed(2)} MB
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFile(f.name)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Research Focus */}
        <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200/70">
          <label className="block text-sm font-semibold text-slate-900">
            Optional Research Focus / Evaluation Lens
          </label>
          <p className="text-xs text-slate-500 mt-0.5 mb-3">
            Guide the AI on what methodological aspects, datasets, or domain constraints to pay special attention to.
          </p>
          <input
            type="text"
            value={researchFocus}
            onChange={(e) => setResearchFocus(e.target.value)}
            placeholder="e.g., Clinical generalizability, long-context memory overhead, zero-shot evaluation fairness..."
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>

        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>Every explicit limitation quote is verified against the PDF text.</span>
          </div>
          <button
            type="submit"
            disabled={files.length === 0 || submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Extracting & Verifying...
              </>
            ) : (
              <>
                Run Verified Analysis
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </form>

      {/* Errors */}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 flex items-start gap-3">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Analysis Error</p>
            <p className="mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {fileErrors.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 space-y-1">
          <p className="font-semibold">Some files could not be processed:</p>
          {fileErrors.map((fe, idx) => (
            <p key={idx} className="text-xs">
              • <span className="font-medium">{fe.filename}</span>: {fe.error}
            </p>
          ))}
        </div>
      )}

      {/* Results */}
      {results.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-emerald-700 font-semibold text-sm">
            <CheckCircle2 className="h-5 w-5" />
            <span>Successfully analyzed & verified {results.length} paper(s)</span>
          </div>
          {results.map((paper) => (
            <div
              key={paper.id}
              className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200/70 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">{paper.title}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {paper.page_count} pages • {paper.word_count.toLocaleString()} words • Model: {paper.model_used}
                  </p>
                </div>
                <Link
                  href={`/profiles?id=${paper.id}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 shrink-0"
                >
                  Open Full Profile <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Verified Explicit Limitations ({paper.explicit_limitations.length})
                </p>
                {paper.explicit_limitations.map((lim) => (
                  <div
                    key={lim.id}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-800">{lim.summary}</span>
                      <VerificationBadge
                        status={lim.verification_status}
                        score={lim.similarity_score}
                      />
                    </div>
                    <p className="text-xs italic text-slate-600">“{lim.exact_quote}”</p>
                    <p className="text-[11px] text-slate-400">
                      Claimed p.{lim.claimed_page}
                      {lim.actual_page ? ` • Verified on p.${lim.actual_page}` : ""}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
