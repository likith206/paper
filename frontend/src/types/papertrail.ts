export type VerificationStatus = "verified_exact" | "verified_fuzzy" | "unverified";

export interface ExplicitLimitation {
  id: string;
  paper_id: string;
  summary: string;
  exact_quote: string;
  claimed_page: number;
  category: string;
  verification_status: VerificationStatus;
  similarity_score: number;
  actual_page: number | null;
  matched_snippet: string | null;
  verification_notes: string | null;
}

export interface InferredWeakness {
  id: string;
  paper_id: string;
  weakness: string;
  reasoning: string;
  severity: "Low" | "Medium" | "High";
  related_section: string;
}

export interface RawPage {
  page_number: number;
  text: string;
  word_count: number;
}

export interface PaperProfile {
  id: string;
  filename: string;
  title: string;
  authors: string[];
  publication_year: string | null;
  page_count: number;
  word_count: number;
  research_problem: string;
  methodology: string;
  datasets: string[];
  metrics_and_results: string;
  model_used: string;
  created_at: string;
  explicit_limitations: ExplicitLimitation[];
  inferred_weaknesses: InferredWeakness[];
  raw_pages?: RawPage[];
}

export interface ComparisonRow {
  paper_id: string;
  title: string;
  year: string;
  pages: number;
  research_problem: string;
  methodology: string;
  datasets: string;
  metrics_and_results: string;
  explicit_limitations_count: number;
  verified_limitations_count: number;
  inferred_weaknesses_count: number;
  explicit_limitations_summary: string;
  inferred_weaknesses_summary: string;
}

export interface ComparisonResult {
  rows: ComparisonRow[];
  heatmap_png_base64: string;
  heatmap_matrix: {
    papers: string[];
    categories: string[];
    values: number[][];
  };
  shared_datasets: { dataset: string; paper_count: number }[];
}

export interface ResearchGapItem {
  gap_title: string;
  category: string;
  severity: "Low" | "Medium" | "High";
  description: string;
  affected_paper_titles: string[];
  supporting_evidence: string;
  suggested_direction: string;
}

export interface ResearchGapAnalysis {
  id: string;
  paper_ids: string[];
  executive_summary: string;
  gaps: ResearchGapItem[];
  created_at: string;
}

export interface EvaluationMetrics {
  summary: {
    total_papers: number;
    total_explicit_limitations: number;
    verified_exact: number;
    verified_fuzzy: number;
    verified_total: number;
    unverified: number;
    verification_rate: number;
    unverified_rate: number;
    avg_similarity_score: number;
    total_inferred_weaknesses: number;
    total_research_gaps: number;
  };
  score_distribution: { range: string; count: number }[];
  category_breakdown: { category: string; count: number }[];
  severity_breakdown: { severity: string; count: number }[];
  per_paper: {
    paper_id: string;
    title: string;
    short_title: string;
    explicit_total: number;
    verified_exact: number;
    verified_fuzzy: number;
    unverified: number;
    verification_rate: number;
    avg_similarity: number;
    inferred_total: number;
  }[];
}
