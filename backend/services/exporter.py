import io
import json
from datetime import datetime, timezone
from typing import Any
import pandas as pd


def export_markdown(papers: list[dict[str, Any]], gaps: list[dict[str, Any]]) -> str:
    now = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    lines = [
        "# PaperTrail — Verified Research Paper Methodology & Limitation Report",
        f"_Generated on {now}_",
        "",
        f"## 1. Corpus Overview ({len(papers)} Papers)",
        "",
        "| Paper Title | Year | Pages | Datasets | Verified Limitations | Unverified | AI-Inferred Weaknesses |",
        "|---|---|---:|---|---:|---:|---:|",
    ]

    for p in papers:
        lims = p.get("explicit_limitations", [])
        ver = sum(1 for l in lims if l["verification_status"] != "unverified")
        unv = sum(1 for l in lims if l["verification_status"] == "unverified")
        inf = len(p.get("inferred_weaknesses", []))
        ds = ", ".join(p.get("datasets", [])) or "N/A"
        lines.append(
            f"| {p['title']} | {p.get('publication_year') or 'N/A'} | {p.get('page_count', 0)} | {ds} | {ver} | {unv} | {inf} |"
        )

    lines.append("")
    lines.append("## 2. Detailed Paper Profiles & Evidence Verification")
    lines.append("")

    for idx, p in enumerate(papers, 1):
        lines.extend([
            f"### {idx}. {p['title']}",
            f"- **Filename:** `{p['filename']}`",
            f"- **Authors:** {', '.join(p.get('authors', [])) or 'N/A'}",
            f"- **Research Problem:** {p['research_problem']}",
            f"- **Methodology:** {p['methodology']}",
            f"- **Datasets:** {', '.join(p.get('datasets', [])) or 'None specified'}",
            f"- **Metrics & Results:** {p['metrics_and_results']}",
            "",
            "#### Explicit Author-Stated Limitations (Evidence-Verified)",
        ])

        lims = p.get("explicit_limitations", [])
        if not lims:
            lines.append("- None extracted.")
        else:
            for l in lims:
                badge = l["verification_status"].upper()
                page_info = l.get("actual_page") or l["claimed_page"]
                lines.append(
                    f"- **[{badge} | {l['similarity_score']}% | p.{page_info} | {l['category']}]** {l['summary']}"
                )
                lines.append(f"  > \"{l['exact_quote']}\"")

        lines.append("")
        lines.append("#### AI-Inferred Weaknesses (Not Author-Stated)")
        weaks = p.get("inferred_weaknesses", [])
        if not weaks:
            lines.append("- None inferred.")
        else:
            for w in weaks:
                lines.append(
                    f"- **[{w['severity']} | {w['related_section']}]** {w['weakness']} — _{w['reasoning']}_"
                )
        lines.append("")

    if gaps:
        lines.append("## 3. Cross-Paper Research Gaps")
        lines.append("")
        latest = gaps[0]
        lines.append(f"**Executive Summary:** {latest['executive_summary']}")
        lines.append("")
        for g in latest.get("gaps", []):
            lines.extend([
                f"### {g['gap_title']} ({g['category']} — {g['severity']} Severity)",
                f"- **Description:** {g['description']}",
                f"- **Supporting Evidence:** {g['supporting_evidence']}",
                f"- **Suggested Direction:** {g['suggested_direction']}",
                "",
            ])

    return "\n".join(lines)


def export_csv(papers: list[dict[str, Any]]) -> str:
    rows = []
    for p in papers:
        lims = p.get("explicit_limitations", [])
        ver = [l for l in lims if l["verification_status"] != "unverified"]
        unv = [l for l in lims if l["verification_status"] == "unverified"]
        weaks = p.get("inferred_weaknesses", [])
        rows.append({
            "id": p["id"],
            "title": p["title"],
            "authors": "; ".join(p.get("authors", [])),
            "year": p.get("publication_year") or "",
            "pages": p.get("page_count", 0),
            "research_problem": p["research_problem"],
            "methodology": p["methodology"],
            "datasets": "; ".join(p.get("datasets", [])),
            "metrics_and_results": p["metrics_and_results"],
            "verified_limitations_count": len(ver),
            "unverified_limitations_count": len(unv),
            "inferred_weaknesses_count": len(weaks),
            "verified_quotes": " | ".join(
                f"(p.{l.get('actual_page') or l['claimed_page']}, {l['similarity_score']}%) {l['exact_quote']}"
                for l in ver
            ),
            "inferred_weaknesses": " | ".join(
                f"[{w['severity']}] {w['weakness']}" for w in weaks
            ),
        })
    df = pd.DataFrame(rows)
    buf = io.StringIO()
    df.to_csv(buf, index=False)
    return buf.getvalue()


def export_json(papers: list[dict[str, Any]], gaps: list[dict[str, Any]]) -> str:
    payload = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "papers": papers,
        "research_gaps": gaps,
    }
    return json.dumps(payload, indent=2)
