import re
from typing import Any
import pymupdf


def _clean_page_text(text: str) -> str:
    """Normalize PDF line breaks and hyphenations while keeping paragraph structure."""
    # Fix soft-hyphenated line breaks like "limita-\ntions" -> "limitations"
    text = re.sub(r"-\s*\n\s*", "", text)
    # Collapse multiple spaces/tabs
    text = re.sub(r"[ \t]+", " ", text)
    # Collapse excessive newlines
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def extract_pdf_pages(pdf_bytes: bytes) -> dict[str, Any]:
    """
    Extract text page-by-page from a PDF byte buffer using PyMuPDF.
    Returns page_count, word_count, and a list of {page_number, text}.
    """
    doc = pymupdf.open(stream=pdf_bytes, filetype="pdf")
    pages: list[dict[str, Any]] = []
    total_words = 0

    try:
        for idx in range(len(doc)):
            page = doc[idx]
            raw_text = page.get_text("text") or ""
            cleaned = _clean_page_text(raw_text)
            words = len(cleaned.split()) if cleaned else 0
            total_words += words
            pages.append({
                "page_number": idx + 1,
                "text": cleaned,
                "word_count": words,
            })
    finally:
        doc.close()

    return {
        "page_count": len(pages),
        "word_count": total_words,
        "pages": pages,
    }


def format_pages_for_prompt(pages: list[dict[str, Any]], max_chars: int = 110000) -> str:
    """
    Format extracted pages with explicit [PAGE N] markers for LLM grounding.
    Truncates gracefully if a very long document exceeds max_chars.
    """
    chunks: list[str] = []
    current_len = 0
    for p in pages:
        block = f"\n--- [PAGE {p['page_number']}] ---\n{p['text']}\n"
        if current_len + len(block) > max_chars:
            remaining = max_chars - current_len
            if remaining > 200:
                chunks.append(block[:remaining] + "\n...[TRUNCATED DUE TO LENGTH]...")
            break
        chunks.append(block)
        current_len += len(block)
    return "".join(chunks)
