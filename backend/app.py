import os
from flask import Flask, Response, jsonify, request
from flask_cors import CORS
from werkzeug.utils import secure_filename

from config import Config
from db import (
    delete_paper,
    get_paper,
    get_papers_by_ids,
    init_db,
    list_papers,
    list_research_gaps,
    save_paper_analysis,
    save_research_gaps,
    update_limitation_verification,
)
from services.ai_analyzer import analyze_paper_text, detect_research_gaps
from services.comparator import build_comparison_matrix
from services.evaluator import compute_evaluation_metrics
from services.exporter import export_csv, export_json, export_markdown
from services.pdf_processor import extract_pdf_pages, format_pages_for_prompt
from services.verifier import verify_paper_limitations, verify_quote_against_pages

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = Config.MAX_UPLOAD_MB * 1024 * 1024

CORS(
    app,
    resources={r"/api/*": {"origins": Config.CORS_ORIGINS if Config.CORS_ORIGINS != ["*"] else "*"}},
    allow_headers=[
        "Content-Type",
        "Authorization",
        "X-OpenAI-Key",
        "X-OpenAI-Model",
        "X-AI-Provider",
        "X-AI-Base-URL",
    ],
)

init_db()


def _extract_ai_overrides() -> tuple[str | None, str | None, str | None, str | None]:
    api_key = request.headers.get("X-OpenAI-Key") or request.form.get("api_key")
    model = request.headers.get("X-OpenAI-Model") or request.form.get("model")
    provider = request.headers.get("X-AI-Provider") or request.form.get("provider")
    base_url = request.headers.get("X-AI-Base-URL") or request.form.get("base_url")
    if request.is_json:
        body = request.get_json(silent=True) or {}
        api_key = api_key or body.get("api_key")
        model = model or body.get("model")
        provider = provider or body.get("provider")
        base_url = base_url or body.get("base_url")
    return api_key, model, provider, base_url


@app.route("/api/health", methods=["GET"])
def health():
    has_server_key = bool(Config.OPENAI_API_KEY and Config.OPENAI_API_KEY != "your_openai_api_key_here")
    return jsonify({
        "status": "ok",
        "service": "PaperTrail API",
        "openai_configured_on_server": has_server_key,
        "default_provider": Config.AI_PROVIDER,
        "default_model": Config.OPENAI_MODEL,
        "fuzzy_exact_threshold": Config.FUZZY_EXACT_THRESHOLD,
        "fuzzy_match_threshold": Config.FUZZY_MATCH_THRESHOLD,
    })


@app.route("/api/papers", methods=["GET"])
def get_all_papers():
    include_pages = request.args.get("include_pages", "false").lower() == "true"
    papers = list_papers(include_pages=include_pages)
    return jsonify({"papers": papers})


@app.route("/api/papers/<paper_id>", methods=["GET"])
def get_single_paper(paper_id: str):
    paper = get_paper(paper_id, include_pages=True)
    if not paper:
        return jsonify({"error": "Paper not found"}), 404
    return jsonify({"paper": paper})


@app.route("/api/papers/<paper_id>", methods=["DELETE"])
def remove_paper(paper_id: str):
    deleted = delete_paper(paper_id)
    if not deleted:
        return jsonify({"error": "Paper not found"}), 404
    return jsonify({"deleted": True, "paper_id": paper_id})


@app.route("/api/analyze", methods=["POST"])
def analyze_papers():
    if "files" not in request.files and "file" not in request.files:
        return jsonify({"error": "No PDF files uploaded. Use form field 'files'."}), 400

    uploaded_files = request.files.getlist("files") or request.files.getlist("file")
    uploaded_files = [f for f in uploaded_files if f and f.filename]
    if not uploaded_files:
        return jsonify({"error": "Empty file list provided."}), 400

    research_focus = request.form.get("research_focus", "")
    api_key, model, provider, base_url = _extract_ai_overrides()

    try:
        exact_thresh = float(request.form.get("exact_threshold", Config.FUZZY_EXACT_THRESHOLD))
        match_thresh = float(request.form.get("match_threshold", Config.FUZZY_MATCH_THRESHOLD))
    except ValueError:
        exact_thresh = Config.FUZZY_EXACT_THRESHOLD
        match_thresh = Config.FUZZY_MATCH_THRESHOLD

    results = []
    errors = []

    for file_storage in uploaded_files:
        filename = secure_filename(file_storage.filename or "paper.pdf")
        if not filename.lower().endswith(".pdf"):
            errors.append({"filename": filename, "error": "Only PDF files are supported."})
            continue

        try:
            pdf_bytes = file_storage.read()
            extracted = extract_pdf_pages(pdf_bytes)
            if extracted["word_count"] < 20:
                errors.append({
                    "filename": filename,
                    "error": "Could not extract readable text from PDF (it may be scanned/image-only).",
                })
                continue

            indexed_text = format_pages_for_prompt(extracted["pages"])
            analysis, model_used = analyze_paper_text(
                indexed_text=indexed_text,
                filename=filename,
                research_focus=research_focus,
                api_key=api_key,
                model=model,
                provider=provider,
                base_url=base_url,
            )
            analysis_dict = analysis.model_dump()

            verified_lims = verify_paper_limitations(
                limitations=analysis_dict.get("explicit_limitations", []),
                pages=extracted["pages"],
                exact_threshold=exact_thresh,
                match_threshold=match_thresh,
            )

            paper_id = save_paper_analysis(
                filename=filename,
                page_count=extracted["page_count"],
                word_count=extracted["word_count"],
                raw_pages=extracted["pages"],
                analysis=analysis_dict,
                verified_limitations=verified_lims,
                model_used=model_used,
            )
            saved_paper = get_paper(paper_id, include_pages=False)
            results.append(saved_paper)
        except ValueError as ve:
            return jsonify({"error": str(ve)}), 400
        except Exception as exc:
            errors.append({"filename": filename, "error": str(exc)})

    status_code = 200 if results else 422
    payload = {"papers": results, "errors": errors}
    if not results and errors:
        payload["error"] = "; ".join(f"{e['filename']}: {e['error']}" for e in errors)
    return jsonify(payload), status_code


@app.route("/api/verify/recheck", methods=["POST"])
def recheck_verification():
    body = request.get_json(silent=True) or {}
    paper_id = body.get("paper_id")
    exact_thresh = float(body.get("exact_threshold", Config.FUZZY_EXACT_THRESHOLD))
    match_thresh = float(body.get("match_threshold", Config.FUZZY_MATCH_THRESHOLD))

    papers = [get_paper(paper_id, include_pages=True)] if paper_id else list_papers(include_pages=True)
    papers = [p for p in papers if p is not None]

    updated_count = 0
    for p in papers:
        pages = p.get("raw_pages", [])
        for lim in p.get("explicit_limitations", []):
            res = verify_quote_against_pages(
                exact_quote=lim["exact_quote"],
                claimed_page=lim["claimed_page"],
                pages=pages,
                exact_threshold=exact_thresh,
                match_threshold=match_thresh,
            )
            update_limitation_verification(lim["id"], res)
            updated_count += 1

    return jsonify({"rechecked_limitations": updated_count})


@app.route("/api/compare", methods=["POST"])
def compare_papers():
    body = request.get_json(silent=True) or {}
    paper_ids = body.get("paper_ids")
    papers = get_papers_by_ids(paper_ids) if paper_ids else list_papers()

    if len(papers) < 1:
        return jsonify({"error": "Upload and analyze at least 1 paper to compare."}), 400

    matrix = build_comparison_matrix(papers)
    return jsonify(matrix)


@app.route("/api/gaps", methods=["GET"])
def get_gaps():
    return jsonify({"gap_analyses": list_research_gaps()})


@app.route("/api/gaps", methods=["POST"])
def generate_gaps():
    body = request.get_json(silent=True) or {}
    paper_ids = body.get("paper_ids")
    research_question = body.get("research_question", "")
    api_key, model, provider, base_url = _extract_ai_overrides()

    papers = get_papers_by_ids(paper_ids) if paper_ids else list_papers()
    if len(papers) < 2:
        return jsonify({"error": "Select at least 2 analyzed papers to detect cross-paper research gaps."}), 400

    try:
        gap_schema = detect_research_gaps(
            papers=papers,
            research_question=research_question,
            api_key=api_key,
            model=model,
            provider=provider,
            base_url=base_url,
        )
        saved = save_research_gaps(
            paper_ids=[p["id"] for p in papers],
            executive_summary=gap_schema.executive_summary,
            gaps=[g.model_dump() for g in gap_schema.gaps],
        )
        return jsonify({"gap_analysis": saved})
    except ValueError as ve:
        return jsonify({"error": str(ve)}), 400
    except Exception as exc:
        return jsonify({"error": str(exc)}), 500


@app.route("/api/evaluation", methods=["GET"])
def get_evaluation():
    papers = list_papers(include_pages=False)
    gaps = list_research_gaps()
    metrics = compute_evaluation_metrics(papers, gaps)
    return jsonify(metrics)


@app.route("/api/export/<fmt>", methods=["GET"])
def export_report(fmt: str):
    paper_ids_param = request.args.get("paper_ids", "")
    paper_ids = [pid.strip() for pid in paper_ids_param.split(",") if pid.strip()]
    papers = get_papers_by_ids(paper_ids) if paper_ids else list_papers(include_pages=False)
    gaps = list_research_gaps()

    fmt_lower = fmt.lower()
    if fmt_lower == "markdown" or fmt_lower == "md":
        content = export_markdown(papers, gaps)
        return Response(
            content,
            mimetype="text/markdown; charset=utf-8",
            headers={"Content-Disposition": "attachment; filename=papertrail_report.md"},
        )
    if fmt_lower == "csv":
        content = export_csv(papers)
        return Response(
            content,
            mimetype="text/csv; charset=utf-8",
            headers={"Content-Disposition": "attachment; filename=papertrail_comparison.csv"},
        )
    if fmt_lower == "json":
        content = export_json(papers, gaps)
        return Response(
            content,
            mimetype="application/json; charset=utf-8",
            headers={"Content-Disposition": "attachment; filename=papertrail_report.json"},
        )
    return jsonify({"error": f"Unsupported export format: {fmt}"}), 400


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=Config.PORT, debug=True)
