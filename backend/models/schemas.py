from typing import Literal, Optional
from pydantic import BaseModel, Field


class ExplicitLimitationExtraction(BaseModel):
    """An explicit limitation stated by the authors in the paper."""
    summary: str = Field(..., description="Concise summary of the limitation stated by the authors.")
    exact_quote: str = Field(
        ...,
        description="Exact verbatim sentence or clause copied word-for-word from the paper text."
    )
    page_number: int = Field(..., ge=1, description="1-based page number where the quote appears.")
    category: Literal[
        "Dataset",
        "Methodology",
        "Evaluation",
        "Generalizability",
        "Compute/Scalability",
        "Reproducibility",
        "Other",
    ] = Field(default="Other", description="Category of the limitation.")


class InferredWeaknessExtraction(BaseModel):
    """A potential methodological or experimental weakness inferred by AI (not explicitly claimed by authors)."""
    weakness: str = Field(..., description="Clear description of the AI-inferred weakness or blind spot.")
    reasoning: str = Field(..., description="Why this is a methodological or empirical concern.")
    severity: Literal["Low", "Medium", "High"] = Field(default="Medium")
    related_section: str = Field(
        default="Methodology",
        description="Section of the paper this weakness pertains to (e.g., Methodology, Datasets, Evaluation)."
    )


class PaperAnalysisSchema(BaseModel):
    """Structured extraction schema validated by Pydantic for OpenAI Structured Outputs."""
    title: str = Field(..., description="Title of the research paper.")
    authors: list[str] = Field(default_factory=list, description="List of authors if identifiable.")
    publication_year: Optional[str] = Field(default=None, description="Year of publication if found.")
    research_problem: str = Field(..., description="Core research problem and motivation addressed.")
    methodology: str = Field(..., description="Detailed summary of proposed methodology, architecture, or approach.")
    datasets: list[str] = Field(default_factory=list, description="Datasets, benchmarks, or corpora used.")
    metrics_and_results: str = Field(
        ...,
        description="Key evaluation metrics, baselines, and quantitative/qualitative results."
    )
    explicit_limitations: list[ExplicitLimitationExtraction] = Field(
        default_factory=list,
        description="ONLY limitations explicitly acknowledged by the authors, with exact verbatim quotes and page numbers."
    )
    inferred_weaknesses: list[InferredWeaknessExtraction] = Field(
        default_factory=list,
        description="AI-inferred methodological or experimental weaknesses NOT explicitly stated as limitations by the authors."
    )


class ResearchGapItem(BaseModel):
    gap_title: str = Field(..., description="Short, descriptive title of the research gap.")
    category: Literal[
        "Methodological",
        "Dataset & Benchmark",
        "Evaluation & Metrics",
        "Scalability & Efficiency",
        "Generalizability & Robustness",
        "Reproducibility",
    ]
    severity: Literal["Low", "Medium", "High"]
    description: str = Field(..., description="Detailed explanation of the gap across the compared papers.")
    affected_paper_titles: list[str] = Field(default_factory=list)
    supporting_evidence: str = Field(
        ...,
        description="Specific observations from the papers' methodologies, datasets, or verified limitations."
    )
    suggested_direction: str = Field(..., description="Actionable future research direction to address this gap.")


class ResearchGapAnalysisSchema(BaseModel):
    """Structured output for cross-paper research gap detection."""
    executive_summary: str = Field(..., description="High-level synthesis of the research landscape across the papers.")
    gaps: list[ResearchGapItem] = Field(default_factory=list)
