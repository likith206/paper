import json
import re
from typing import Optional, Type, TypeVar
from openai import OpenAI
from pydantic import BaseModel

from config import Config, PROVIDER_BASE_URLS, PROVIDER_DEFAULT_MODELS
from models.schemas import PaperAnalysisSchema, ResearchGapAnalysisSchema

T = TypeVar("T", bound=BaseModel)


PAPER_SYSTEM_PROMPT = """You are PaperTrail, a rigorous academic research analyst and methodology auditor.
Your job is to extract structured information from a research paper's page-indexed text.

CRITICAL EVIDENCE RULES:
1. For `explicit_limitations`: ONLY include limitations, threats to validity, or constraints that the AUTHORS THEMSELVES explicitly state in the text.
2. Each `exact_quote` MUST be copied VERBATIM (character-for-character, without paraphrasing or ellipses) from the provided text, and `page_number` MUST match the `[PAGE N]` marker where that exact sentence appears.
3. NEVER fabricate a quote or present your own inference as an author-stated limitation.
4. For `inferred_weaknesses`: Put all your own critical methodological, statistical, dataset, or evaluation observations here—things the authors did NOT explicitly acknowledge as limitations. These will be clearly labeled as AI-inferred in the UI.
5. Be precise, technical, and concise in summarizing research_problem, methodology, datasets, and metrics_and_results.
"""


def _resolve_provider_config(
    api_key: Optional[str] = None,
    model: Optional[str] = None,
    provider: Optional[str] = None,
    base_url: Optional[str] = None,
) -> tuple[OpenAI, str]:
    chosen_provider = (provider or "").strip().lower() or Config.AI_PROVIDER
    resolved_base_url = (base_url or "").strip() or Config.AI_BASE_URL or PROVIDER_BASE_URLS.get(chosen_provider)

    key = (api_key or "").strip() or Config.OPENAI_API_KEY
    if chosen_provider == "ollama":
        key = key or "ollama"
    elif not key or key == "your_openai_api_key_here":
        raise ValueError(
            f"API key is missing for provider '{chosen_provider}'. "
            "Add your free Gemini/Groq/OpenRouter key in Settings, or use local Ollama."
        )

    default_model = PROVIDER_DEFAULT_MODELS.get(chosen_provider, Config.OPENAI_MODEL)
    chosen_model = (model or "").strip() or default_model

    client_kwargs = {"api_key": key}
    if resolved_base_url:
        client_kwargs["base_url"] = resolved_base_url

    return OpenAI(**client_kwargs), chosen_model


def _strip_json_fences(raw: str) -> str:
    cleaned = raw.strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    return cleaned.strip()


def _structured_completion(
    client: OpenAI,
    model: str,
    system_prompt: str,
    user_prompt: str,
    schema: Type[T],
    temperature: float = 0.1,
) -> T:
    """
    Try OpenAI-style structured .parse() first; if the provider doesn't support
    strict json_schema mode, fall back to JSON-mode + Pydantic validation.
    """
    try:
        completion = client.beta.chat.completions.parse(
            model=model,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            response_format=schema,
            temperature=temperature,
        )
        parsed = completion.choices[0].message.parsed
        if parsed is not None:
            return parsed
    except Exception as parse_err:
        schema_json = json.dumps(schema.model_json_schema(), indent=2)
        fallback_system = (
            f"{system_prompt}\n\n"
            "You MUST respond with ONLY a valid JSON object matching this exact JSON Schema:\n"
            f"{schema_json}"
        )
        try:
            resp = client.chat.completions.create(
                model=model,
                messages=[
                    {"role": "system", "content": fallback_system},
                    {"role": "user", "content": user_prompt},
                ],
                response_format={"type": "json_object"},
                temperature=temperature,
            )
            content = resp.choices[0].message.content or ""
            return schema.model_validate_json(_strip_json_fences(content))
        except Exception:
            try:
                resp = client.chat.completions.create(
                    model=model,
                    messages=[
                        {"role": "system", "content": fallback_system},
                        {"role": "user", "content": user_prompt},
                    ],
                    temperature=temperature,
                )
                content = resp.choices[0].message.content or ""
                return schema.model_validate_json(_strip_json_fences(content))
            except Exception as final_err:
                body = getattr(final_err, "body", None) or getattr(parse_err, "body", None)
                detail = f" (model={model}, details={body})" if body else f" (model={model})"
                raise RuntimeError(f"{parse_err} | Fallback failed: {final_err}{detail}") from final_err

    raise RuntimeError("AI provider returned an empty or unparseable structured response.")


def analyze_paper_text(
    indexed_text: str,
    filename: str,
    research_focus: Optional[str] = None,
    api_key: Optional[str] = None,
    model: Optional[str] = None,
    provider: Optional[str] = None,
    base_url: Optional[str] = None,
) -> tuple[PaperAnalysisSchema, str]:
    """
    Analyze a paper using Structured Outputs validated by Pydantic.
    Returns (PaperAnalysisSchema, model_used).
    """
    client, chosen_model = _resolve_provider_config(
        api_key=api_key, model=model, provider=provider, base_url=base_url
    )

    focus_clause = (
        f"\nUser's specific research focus: {research_focus.strip()}\n"
        if research_focus and research_focus.strip()
        else ""
    )

    user_prompt = (
        f"Analyze the following research paper (filename: {filename}).{focus_clause}\n"
        "Extract the structured profile, verbatim author-stated explicit limitations (with exact [PAGE N]), "
        "and separate AI-inferred methodological weaknesses.\n\n"
        f"{indexed_text}"
    )

    parsed = _structured_completion(
        client=client,
        model=chosen_model,
        system_prompt=PAPER_SYSTEM_PROMPT,
        user_prompt=user_prompt,
        schema=PaperAnalysisSchema,
        temperature=0.1,
    )
    return parsed, chosen_model


GAP_SYSTEM_PROMPT = """You are PaperTrail's Cross-Paper Research Gap Synthesizer.
Given structured profiles of multiple research papers (including their verified explicit limitations and AI-inferred weaknesses), identify concrete, high-value research gaps across the corpus.

Rules:
- Ground every gap in specific observations from the provided papers.
- Distinguish between verified author-stated limitations and AI-inferred weaknesses when citing evidence.
- Provide actionable, specific future research directions rather than generic advice.
"""


def detect_research_gaps(
    papers: list[dict],
    research_question: Optional[str] = None,
    api_key: Optional[str] = None,
    model: Optional[str] = None,
    provider: Optional[str] = None,
    base_url: Optional[str] = None,
) -> ResearchGapAnalysisSchema:
    """Detect cross-paper research gaps using Structured Outputs."""
    client, chosen_model = _resolve_provider_config(
        api_key=api_key, model=model, provider=provider, base_url=base_url
    )

    paper_summaries = []
    for idx, p in enumerate(papers, 1):
        verified_lims = [
            f"[{l['verification_status'].upper()} p.{l.get('actual_page') or l['claimed_page']}] {l['summary']} (Quote: \"{l['exact_quote']}\")"
            for l in p.get("explicit_limitations", [])
            if l.get("verification_status") != "unverified"
        ]
        unverified_count = sum(
            1 for l in p.get("explicit_limitations", []) if l.get("verification_status") == "unverified"
        )
        inferred = [
            f"[{w['severity']}] {w['weakness']} — {w['reasoning']}"
            for w in p.get("inferred_weaknesses", [])
        ]
        block = (
            f"### Paper {idx}: {p['title']} ({p.get('publication_year') or 'N/A'})\n"
            f"- Research Problem: {p['research_problem']}\n"
            f"- Methodology: {p['methodology']}\n"
            f"- Datasets: {', '.join(p.get('datasets', [])) or 'None specified'}\n"
            f"- Metrics & Results: {p['metrics_and_results']}\n"
            f"- Verified Explicit Limitations ({len(verified_lims)}, {unverified_count} unverified excluded):\n"
            + ("\n  * ".join([""] + verified_lims) if verified_lims else "  None verified")
            + f"\n- AI-Inferred Weaknesses ({len(inferred)}):\n"
            + ("\n  * ".join([""] + inferred) if inferred else "  None")
        )
        paper_summaries.append(block)

    rq_clause = (
        f"\nTarget Research Question / Focus: {research_question.strip()}\n"
        if research_question and research_question.strip()
        else ""
    )

    user_prompt = (
        f"Synthesize cross-paper research gaps across these {len(papers)} papers.{rq_clause}\n\n"
        + "\n\n".join(paper_summaries)
    )

    return _structured_completion(
        client=client,
        model=chosen_model,
        system_prompt=GAP_SYSTEM_PROMPT,
        user_prompt=user_prompt,
        schema=ResearchGapAnalysisSchema,
        temperature=0.2,
    )
