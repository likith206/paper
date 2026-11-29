import json
import os
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from typing import Any, Optional

from config import Config


def _ensure_db_dir() -> None:
    db_dir = os.path.dirname(os.path.abspath(Config.DATABASE_PATH))
    os.makedirs(db_dir, exist_ok=True)


@contextmanager
def get_conn():
    _ensure_db_dir()
    conn = sqlite3.connect(Config.DATABASE_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db() -> None:
    with get_conn() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS papers (
                id TEXT PRIMARY KEY,
                filename TEXT NOT NULL,
                title TEXT NOT NULL,
                authors_json TEXT NOT NULL DEFAULT '[]',
                publication_year TEXT,
                page_count INTEGER NOT NULL DEFAULT 0,
                word_count INTEGER NOT NULL DEFAULT 0,
                research_problem TEXT NOT NULL,
                methodology TEXT NOT NULL,
                datasets_json TEXT NOT NULL DEFAULT '[]',
                metrics_and_results TEXT NOT NULL,
                raw_pages_json TEXT NOT NULL DEFAULT '[]',
                model_used TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS explicit_limitations (
                id TEXT PRIMARY KEY,
                paper_id TEXT NOT NULL,
                summary TEXT NOT NULL,
                exact_quote TEXT NOT NULL,
                claimed_page INTEGER NOT NULL,
                category TEXT NOT NULL DEFAULT 'Other',
                verification_status TEXT NOT NULL DEFAULT 'unverified',
                similarity_score REAL NOT NULL DEFAULT 0.0,
                actual_page INTEGER,
                matched_snippet TEXT,
                verification_notes TEXT,
                FOREIGN KEY (paper_id) REFERENCES papers(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS inferred_weaknesses (
                id TEXT PRIMARY KEY,
                paper_id TEXT NOT NULL,
                weakness TEXT NOT NULL,
                reasoning TEXT NOT NULL,
                severity TEXT NOT NULL DEFAULT 'Medium',
                related_section TEXT NOT NULL DEFAULT 'Methodology',
                FOREIGN KEY (paper_id) REFERENCES papers(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS research_gaps (
                id TEXT PRIMARY KEY,
                paper_ids_json TEXT NOT NULL,
                executive_summary TEXT NOT NULL,
                gaps_json TEXT NOT NULL,
                created_at TEXT NOT NULL
            );
            """
        )


def save_paper_analysis(
    filename: str,
    page_count: int,
    word_count: int,
    raw_pages: list[dict[str, Any]],
    analysis: dict[str, Any],
    verified_limitations: list[dict[str, Any]],
    model_used: str,
) -> str:
    paper_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()

    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO papers (
                id, filename, title, authors_json, publication_year,
                page_count, word_count, research_problem, methodology,
                datasets_json, metrics_and_results, raw_pages_json, model_used, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                paper_id,
                filename,
                analysis["title"],
                json.dumps(analysis.get("authors", [])),
                analysis.get("publication_year"),
                page_count,
                word_count,
                analysis["research_problem"],
                analysis["methodology"],
                json.dumps(analysis.get("datasets", [])),
                analysis["metrics_and_results"],
                json.dumps(raw_pages),
                model_used,
                now,
            ),
        )

        for lim in verified_limitations:
            conn.execute(
                """
                INSERT INTO explicit_limitations (
                    id, paper_id, summary, exact_quote, claimed_page, category,
                    verification_status, similarity_score, actual_page,
                    matched_snippet, verification_notes
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    str(uuid.uuid4()),
                    paper_id,
                    lim["summary"],
                    lim["exact_quote"],
                    lim["claimed_page"],
                    lim.get("category", "Other"),
                    lim["verification_status"],
                    lim["similarity_score"],
                    lim.get("actual_page"),
                    lim.get("matched_snippet"),
                    lim.get("verification_notes"),
                ),
            )

        for weak in analysis.get("inferred_weaknesses", []):
            conn.execute(
                """
                INSERT INTO inferred_weaknesses (
                    id, paper_id, weakness, reasoning, severity, related_section
                ) VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    str(uuid.uuid4()),
                    paper_id,
                    weak["weakness"],
                    weak["reasoning"],
                    weak.get("severity", "Medium"),
                    weak.get("related_section", "Methodology"),
                ),
            )

    return paper_id


def _hydrate_paper(row: sqlite3.Row, conn: sqlite3.Connection, include_pages: bool = False) -> dict[str, Any]:
    paper_id = row["id"]
    lims = [
        dict(r)
        for r in conn.execute(
            "SELECT * FROM explicit_limitations WHERE paper_id = ? ORDER BY claimed_page ASC",
            (paper_id,),
        ).fetchall()
    ]
    weaks = [
        dict(r)
        for r in conn.execute(
            "SELECT * FROM inferred_weaknesses WHERE paper_id = ?",
            (paper_id,),
        ).fetchall()
    ]
    result = {
        "id": paper_id,
        "filename": row["filename"],
        "title": row["title"],
        "authors": json.loads(row["authors_json"]),
        "publication_year": row["publication_year"],
        "page_count": row["page_count"],
        "word_count": row["word_count"],
        "research_problem": row["research_problem"],
        "methodology": row["methodology"],
        "datasets": json.loads(row["datasets_json"]),
        "metrics_and_results": row["metrics_and_results"],
        "model_used": row["model_used"],
        "created_at": row["created_at"],
        "explicit_limitations": lims,
        "inferred_weaknesses": weaks,
    }
    if include_pages:
        result["raw_pages"] = json.loads(row["raw_pages_json"])
    return result


def list_papers(include_pages: bool = False) -> list[dict[str, Any]]:
    with get_conn() as conn:
        rows = conn.execute("SELECT * FROM papers ORDER BY created_at DESC").fetchall()
        return [_hydrate_paper(r, conn, include_pages=include_pages) for r in rows]


def get_paper(paper_id: str, include_pages: bool = True) -> Optional[dict[str, Any]]:
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM papers WHERE id = ?", (paper_id,)).fetchone()
        if not row:
            return None
        return _hydrate_paper(row, conn, include_pages=include_pages)


def get_papers_by_ids(paper_ids: list[str], include_pages: bool = False) -> list[dict[str, Any]]:
    if not paper_ids:
        return []
    placeholders = ",".join("?" for _ in paper_ids)
    with get_conn() as conn:
        rows = conn.execute(
            f"SELECT * FROM papers WHERE id IN ({placeholders}) ORDER BY created_at DESC",
            paper_ids,
        ).fetchall()
        return [_hydrate_paper(r, conn, include_pages=include_pages) for r in rows]


def delete_paper(paper_id: str) -> bool:
    with get_conn() as conn:
        cur = conn.execute("DELETE FROM papers WHERE id = ?", (paper_id,))
        return cur.rowcount > 0


def update_limitation_verification(lim_id: str, verification: dict[str, Any]) -> None:
    with get_conn() as conn:
        conn.execute(
            """
            UPDATE explicit_limitations
            SET verification_status = ?,
                similarity_score = ?,
                actual_page = ?,
                matched_snippet = ?,
                verification_notes = ?
            WHERE id = ?
            """,
            (
                verification["verification_status"],
                verification["similarity_score"],
                verification.get("actual_page"),
                verification.get("matched_snippet"),
                verification.get("verification_notes"),
                lim_id,
            ),
        )


def save_research_gaps(paper_ids: list[str], executive_summary: str, gaps: list[dict[str, Any]]) -> dict[str, Any]:
    gap_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO research_gaps (id, paper_ids_json, executive_summary, gaps_json, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (gap_id, json.dumps(paper_ids), executive_summary, json.dumps(gaps), now),
        )
    return {
        "id": gap_id,
        "paper_ids": paper_ids,
        "executive_summary": executive_summary,
        "gaps": gaps,
        "created_at": now,
    }


def list_research_gaps() -> list[dict[str, Any]]:
    with get_conn() as conn:
        rows = conn.execute("SELECT * FROM research_gaps ORDER BY created_at DESC").fetchall()
        return [
            {
                "id": r["id"],
                "paper_ids": json.loads(r["paper_ids_json"]),
                "executive_summary": r["executive_summary"],
                "gaps": json.loads(r["gaps_json"]),
                "created_at": r["created_at"],
            }
            for r in rows
        ]
