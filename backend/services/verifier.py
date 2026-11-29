import re
from typing import Any, Optional
from rapidfuzz import fuzz

from config import Config


def _normalize_text(text: str) -> str:
    """Normalize text for resilient quote matching across PDF extraction quirks."""
    if not text:
        return ""
    # Normalize smart quotes and dashes
    replacements = {
        "\u201c": '"',
        "\u201d": '"',
        "\u2018": "'",
        "\u2019": "'",
        "\u2013": "-",
        "\u2014": "-",
        "\u00a0": " ",
    }
    for k, v in replacements.items():
        text = text.replace(k, v)
    # Remove hyphenation artifacts and newlines
    text = re.sub(r"-\s*\n\s*", "", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip().lower()


def _extract_best_snippet(page_text: str, quote: str, window_chars: int = 260) -> str:
    """Find the most relevant snippet from page_text around the matched quote."""
    if not page_text:
        return ""
    norm_page = _normalize_text(page_text)
    norm_quote = _normalize_text(quote)

    idx = norm_page.find(norm_quote[: min(40, len(norm_quote))])
    if idx != -1:
        # Map approximate position back to original page_text
        ratio = idx / max(len(norm_page), 1)
        orig_center = int(ratio * len(page_text))
        start = max(0, orig_center - 80)
        end = min(len(page_text), orig_center + len(quote) + window_chars // 2)
        snippet = page_text[start:end].strip()
        if start > 0:
            snippet = "..." + snippet
        if end < len(page_text):
            snippet = snippet + "..."
        return snippet

    # Fallback: sentence-level best match
    sentences = re.split(r"(?<=[.!?])\s+", page_text.replace("\n", " "))
    best_sent = ""
    best_score = -1.0
    for sent in sentences:
        if len(sent.strip()) < 10:
            continue
        score = fuzz.partial_ratio(norm_quote, _normalize_text(sent))
        if score > best_score:
            best_score = score
            best_sent = sent.strip()
    return best_sent[:window_chars] if best_sent else page_text[:window_chars]


def verify_quote_against_pages(
    exact_quote: str,
    claimed_page: int,
    pages: list[dict[str, Any]],
    exact_threshold: Optional[float] = None,
    match_threshold: Optional[float] = None,
) -> dict[str, Any]:
    """
    Independently verify whether `exact_quote` exists in `pages` using RapidFuzz.
    Checks claimed_page first, then scans all pages to handle off-by-one or misattributed pages.
    """
    exact_thresh = exact_threshold if exact_threshold is not None else Config.FUZZY_EXACT_THRESHOLD
    match_thresh = match_threshold if match_threshold is not None else Config.FUZZY_MATCH_THRESHOLD

    norm_quote = _normalize_text(exact_quote)
    if not norm_quote or len(norm_quote) < 8:
        return {
            "verification_status": "unverified",
            "similarity_score": 0.0,
            "actual_page": None,
            "matched_snippet": None,
            "verification_notes": "Quote too short or empty to verify reliably.",
        }

    page_map = {p["page_number"]: p["text"] for p in pages}

    # 1. Exact substring check on claimed page
    if claimed_page in page_map:
        norm_claimed = _normalize_text(page_map[claimed_page])
        if norm_quote in norm_claimed:
            return {
                "verification_status": "verified_exact",
                "similarity_score": 100.0,
                "actual_page": claimed_page,
                "matched_snippet": _extract_best_snippet(page_map[claimed_page], exact_quote),
                "verification_notes": f"Exact verbatim match confirmed on claimed page {claimed_page}.",
            }

    # 2. Scan all pages for exact substring or best RapidFuzz partial_ratio
    best_page: Optional[int] = None
    best_score: float = 0.0
    best_text: str = ""

    # Prioritize claimed_page and adjacent pages in tie-breaking
    ordered_pages = sorted(
        pages,
        key=lambda p: (abs(p["page_number"] - claimed_page), p["page_number"]),
    )

    for p in ordered_pages:
        p_num = p["page_number"]
        p_text = p["text"]
        norm_page = _normalize_text(p_text)
        if not norm_page:
            continue

        if norm_quote in norm_page:
            return {
                "verification_status": "verified_exact",
                "similarity_score": 100.0,
                "actual_page": p_num,
                "matched_snippet": _extract_best_snippet(p_text, exact_quote),
                "verification_notes": (
                    f"Exact match found on page {p_num} (AI cited page {claimed_page})."
                    if p_num != claimed_page
                    else f"Exact match confirmed on page {p_num}."
                ),
            }

        # Use partial_ratio_alignment / partial_ratio for substring similarity
        score = float(fuzz.partial_ratio(norm_quote, norm_page))
        if score > best_score:
            best_score = score
            best_page = p_num
            best_text = p_text

    best_score = round(best_score, 2)

    if best_score >= exact_thresh and best_page is not None:
        status = "verified_exact"
        notes = (
            f"High-confidence verbatim match ({best_score}%) on page {best_page}"
            + (f" (AI cited page {claimed_page})." if best_page != claimed_page else ".")
        )
    elif best_score >= match_thresh and best_page is not None:
        status = "verified_fuzzy"
        notes = (
            f"Fuzzy match ({best_score}%) on page {best_page} (likely minor OCR/formatting differences"
            + (f"; AI cited page {claimed_page})." if best_page != claimed_page else ").")
        )
    else:
        status = "unverified"
        notes = (
            f"Could not verify quote in PDF (best similarity {best_score}% on page {best_page}). "
            "Treat as unverified—do not cite as an author-stated fact."
            if best_page is not None
            else "Could not verify quote in PDF."
        )

    return {
        "verification_status": status,
        "similarity_score": best_score,
        "actual_page": best_page if status != "unverified" else None,
        "matched_snippet": _extract_best_snippet(best_text, exact_quote) if best_text else None,
        "verification_notes": notes,
    }


def verify_paper_limitations(
    limitations: list[dict[str, Any]],
    pages: list[dict[str, Any]],
    exact_threshold: Optional[float] = None,
    match_threshold: Optional[float] = None,
) -> list[dict[str, Any]]:
    """Verify every extracted explicit limitation against the PDF pages."""
    verified: list[dict[str, Any]] = []
    for lim in limitations:
        quote = lim.get("exact_quote", "")
        claimed_page = int(lim.get("page_number", 1))
        check = verify_quote_against_pages(
            exact_quote=quote,
            claimed_page=claimed_page,
            pages=pages,
            exact_threshold=exact_threshold,
            match_threshold=match_threshold,
        )
        verified.append({
            "summary": lim.get("summary", ""),
            "exact_quote": quote,
            "claimed_page": claimed_page,
            "category": lim.get("category", "Other"),
            **check,
        })
    return verified
