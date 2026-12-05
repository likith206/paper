"use client";

import { CheckCircle2, AlertTriangle, XCircle, Sparkles, Quote } from "lucide-react";
import type { VerificationStatus } from "@/types/papertrail";

export function VerificationBadge({
  status,
  score,
}: {
  status: VerificationStatus;
  score?: number;
}) {
  if (status === "verified_exact") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
        <CheckCircle2 className="h-3.5 w-3.5" />
        Verified Exact{score !== undefined ? ` (${score}%)` : ""}
      </span>
    );
  }
  if (status === "verified_fuzzy") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-inset ring-amber-600/20">
        <AlertTriangle className="h-3.5 w-3.5" />
        Verified Fuzzy{score !== undefined ? ` (${score}%)` : ""}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700 ring-1 ring-inset ring-rose-600/20">
      <XCircle className="h-3.5 w-3.5" />
      Unverified{score !== undefined ? ` (${score}%)` : ""}
    </span>
  );
}

export function SourceOriginBadge({ type }: { type: "author" | "inferred" }) {
  if (type === "author") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700 ring-1 ring-inset ring-blue-700/15">
        <Quote className="h-3 w-3" />
        Author-Stated
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-violet-50 px-2 py-0.5 text-xs font-medium text-violet-700 ring-1 ring-inset ring-violet-700/15">
      <Sparkles className="h-3 w-3" />
      AI-Inferred (Not Author-Stated)
    </span>
  );
}

export function SeverityBadge({ severity }: { severity: "Low" | "Medium" | "High" }) {
  const styles = {
    High: "bg-rose-50 text-rose-700 ring-rose-600/20",
    Medium: "bg-amber-50 text-amber-700 ring-amber-600/20",
    Low: "bg-slate-100 text-slate-700 ring-slate-500/20",
  };
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${
        styles[severity] || styles.Medium
      }`}
    >
      {severity} Severity
    </span>
  );
}
