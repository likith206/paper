"""End-to-end verification tests for PaperTrail backend services (no external API call required)."""

import pymupdf
from services.pdf_processor import extract_pdf_pages
from services.verifier import verify_paper_limitations
from services.comparator import build_comparison_matrix
from services.evaluator import compute_evaluation_metrics
from services.exporter import export_csv, export_json, export_markdown


def _make_sample_pdf() -> bytes:
    doc = pymupdf.open()
    p1 = doc.new_page()
    p1.insert_text(
        (72, 72),
        "PaperTrail Sample Study: Evaluating Retrieval Grounding.\n"
        "We evaluate our retriever on Natural Questions and TriviaQA.",
    )
    p2 = doc.new_page()
    p2.insert_text(
        (72, 72),
        "Limitations:\n"
        "Our evaluation is limited to English-language Wikipedia corpora and does not test multilingual transfer.\n"
        "Furthermore, latency increases quadratically when context length exceeds 32k tokens.",
    )
    pdf_bytes = doc.tobytes()
    doc.close()
    return pdf_bytes


def run_tests():
    pdf_bytes = _make_sample_pdf()
    extracted = extract_pdf_pages(pdf_bytes)
    assert extracted["page_count"] == 2
    assert extracted["word_count"] > 20

    lims = [
        {
            "summary": "English-only corpus limitation",
            "exact_quote": "Our evaluation is limited to English-language Wikipedia corpora and does not test multilingual transfer.",
            "page_number": 2,
            "category": "Dataset",
        },
        {
            "summary": "Quadratic latency with minor formatting difference",
            "exact_quote": "Furthermore, latency increases quadratically when context length exceeds 32k tokens",
            "page_number": 1,  # intentionally wrong page to test cross-page recovery
            "category": "Compute/Scalability",
        },
        {
            "summary": "Fabricated limitation",
            "exact_quote": "We tested our model on 500 clinical hospital records from 2025.",
            "page_number": 2,
            "category": "Other",
        },
    ]

    verified = verify_paper_limitations(lims, extracted["pages"])
    assert verified[0]["verification_status"] == "verified_exact", verified[0]
    assert verified[0]["actual_page"] == 2
    assert verified[1]["verification_status"] in ("verified_exact", "verified_fuzzy"), verified[1]
    assert verified[1]["actual_page"] == 2
    assert verified[2]["verification_status"] == "unverified", verified[2]

    mock_paper = {
        "id": "test-1",
        "filename": "sample.pdf",
        "title": "Evaluating Retrieval Grounding",
        "authors": ["A. Researcher"],
        "publication_year": "2026",
        "page_count": extracted["page_count"],
        "word_count": extracted["word_count"],
        "research_problem": "Grounding LLM answers in retrieved evidence.",
        "methodology": "Dense retrieval with cross-encoder reranking.",
        "datasets": ["Natural Questions", "TriviaQA"],
        "metrics_and_results": "EM 64.2%, F1 71.8%",
        "explicit_limitations": verified,
        "inferred_weaknesses": [
            {
                "id": "w-1",
                "weakness": "No statistical significance testing reported",
                "reasoning": "Only point estimates are shown without confidence intervals.",
                "severity": "Medium",
                "related_section": "Evaluation",
            }
        ],
    }

    comp = build_comparison_matrix([mock_paper])
    assert len(comp["rows"]) == 1
    assert len(comp["heatmap_png_base64"]) > 100

    eval_metrics = compute_evaluation_metrics([mock_paper], [])
    assert eval_metrics["summary"]["total_explicit_limitations"] == 3
    assert eval_metrics["summary"]["unverified"] == 1

    md = export_markdown([mock_paper], [])
    csv = export_csv([mock_paper])
    js = export_json([mock_paper], [])
    assert "Evaluating Retrieval Grounding" in md
    assert "Natural Questions" in csv
    assert "test-1" in js

    print("ALL BACKEND PIPELINE TESTS PASSED!")


if __name__ == "__main__":
    run_tests()
