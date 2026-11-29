from typing import Any


def compute_evaluation_metrics(papers: list[dict[str, Any]], gaps: list[dict[str, Any]]) -> dict[str, Any]:
    """
    Compute pipeline evaluation metrics:
    - Quote verification accuracy & breakdown (exact, fuzzy, unverified)
    - Hallucination / unverified quote rate
    - Similarity score distribution buckets
    - Explicit vs AI-inferred limitation ratio
    - Per-paper verification metrics
    """
    total_papers = len(papers)
    total_explicit = 0
    exact_count = 0
    fuzzy_count = 0
    unverified_count = 0
    total_inferred = 0
    scores: list[float] = []
    category_counts: dict[str, int] = {}
    severity_counts: dict[str, int] = {"Low": 0, "Medium": 0, "High": 0}
    per_paper = []

    for p in papers:
        lims = p.get("explicit_limitations", [])
        weaks = p.get("inferred_weaknesses", [])
        p_exact = sum(1 for l in lims if l["verification_status"] == "verified_exact")
        p_fuzzy = sum(1 for l in lims if l["verification_status"] == "verified_fuzzy")
        p_unverified = sum(1 for l in lims if l["verification_status"] == "unverified")

        total_explicit += len(lims)
        exact_count += p_exact
        fuzzy_count += p_fuzzy
        unverified_count += p_unverified
        total_inferred += len(weaks)

        p_scores = [float(l.get("similarity_score", 0.0)) for l in lims]
        scores.extend(p_scores)

        for l in lims:
            cat = l.get("category", "Other")
            category_counts[cat] = category_counts.get(cat, 0) + 1

        for w in weaks:
            sev = w.get("severity", "Medium")
            severity_counts[sev] = severity_counts.get(sev, 0) + 1

        p_verified = p_exact + p_fuzzy
        p_rate = round((p_verified / len(lims)) * 100, 1) if lims else 100.0
        avg_score = round(sum(p_scores) / len(p_scores), 1) if p_scores else 0.0

        per_paper.append({
            "paper_id": p["id"],
            "title": p["title"],
            "short_title": p["title"][:30] + ("..." if len(p["title"]) > 30 else ""),
            "explicit_total": len(lims),
            "verified_exact": p_exact,
            "verified_fuzzy": p_fuzzy,
            "unverified": p_unverified,
            "verification_rate": p_rate,
            "avg_similarity": avg_score,
            "inferred_total": len(weaks),
        })

    verified_total = exact_count + fuzzy_count
    verification_rate = round((verified_total / total_explicit) * 100, 1) if total_explicit else 0.0
    unverified_rate = round((unverified_count / total_explicit) * 100, 1) if total_explicit else 0.0
    avg_similarity = round(sum(scores) / len(scores), 1) if scores else 0.0

    # Score histogram buckets
    buckets = [
        {"range": "0-59%", "count": sum(1 for s in scores if s < 60)},
        {"range": "60-77%", "count": sum(1 for s in scores if 60 <= s < 78)},
        {"range": "78-94%", "count": sum(1 for s in scores if 78 <= s < 95)},
        {"range": "95-100%", "count": sum(1 for s in scores if s >= 95)},
    ]

    total_gaps = sum(len(g.get("gaps", [])) for g in gaps)

    return {
        "summary": {
            "total_papers": total_papers,
            "total_explicit_limitations": total_explicit,
            "verified_exact": exact_count,
            "verified_fuzzy": fuzzy_count,
            "verified_total": verified_total,
            "unverified": unverified_count,
            "verification_rate": verification_rate,
            "unverified_rate": unverified_rate,
            "avg_similarity_score": avg_similarity,
            "total_inferred_weaknesses": total_inferred,
            "total_research_gaps": total_gaps,
        },
        "score_distribution": buckets,
        "category_breakdown": [
            {"category": k, "count": v}
            for k, v in sorted(category_counts.items(), key=lambda x: -x[1])
        ],
        "severity_breakdown": [
            {"severity": k, "count": v} for k, v in severity_counts.items()
        ],
        "per_paper": per_paper,
    }
