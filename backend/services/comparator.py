import base64
import io
from typing import Any
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd


def build_comparison_matrix(papers: list[dict[str, Any]]) -> dict[str, Any]:
    """
    Build a structured Pandas comparison matrix and summary statistics
    across the selected papers.
    """
    rows = []
    for p in papers:
        lims = p.get("explicit_limitations", [])
        verified_lims = [l for l in lims if l.get("verification_status") != "unverified"]
        weaks = p.get("inferred_weaknesses", [])

        rows.append({
            "paper_id": p["id"],
            "title": p["title"],
            "year": p.get("publication_year") or "N/A",
            "pages": p.get("page_count", 0),
            "research_problem": p["research_problem"],
            "methodology": p["methodology"],
            "datasets": ", ".join(p.get("datasets", [])) or "Not specified",
            "metrics_and_results": p["metrics_and_results"],
            "explicit_limitations_count": len(lims),
            "verified_limitations_count": len(verified_lims),
            "inferred_weaknesses_count": len(weaks),
            "explicit_limitations_summary": " | ".join(
                f"[{l['verification_status']}] {l['summary']}" for l in lims
            ) or "None extracted",
            "inferred_weaknesses_summary": " | ".join(
                f"[{w['severity']}] {w['weakness']}" for w in weaks
            ) or "None inferred",
        })

    df = pd.DataFrame(rows)

    # Category matrix for heatmap (Limitation categories + Inferred weakness severities)
    categories = [
        "Dataset",
        "Methodology",
        "Evaluation",
        "Generalizability",
        "Compute/Scalability",
        "Reproducibility",
        "Other",
    ]

    heatmap_data = []
    short_titles = []
    for p in papers:
        short_title = p["title"][:28] + ("..." if len(p["title"]) > 28 else "")
        short_titles.append(short_title)
        counts = {cat: 0 for cat in categories}
        for l in p.get("explicit_limitations", []):
            cat = l.get("category", "Other")
            if cat in counts:
                counts[cat] += 1
            else:
                counts["Other"] += 1
        # Also add inferred weaknesses count as an extra column
        counts["AI-Inferred"] = len(p.get("inferred_weaknesses", []))
        heatmap_data.append(counts)

    heatmap_cols = categories + ["AI-Inferred"]
    heatmap_df = pd.DataFrame(heatmap_data, index=short_titles, columns=heatmap_cols).fillna(0)
    heatmap_b64 = _render_heatmap_png(heatmap_df)

    # Dataset overlap summary
    dataset_counts: dict[str, int] = {}
    for p in papers:
        for ds in p.get("datasets", []):
            ds_clean = ds.strip()
            if ds_clean:
                dataset_counts[ds_clean] = dataset_counts.get(ds_clean, 0) + 1

    return {
        "rows": df.to_dict(orient="records"),
        "heatmap_png_base64": heatmap_b64,
        "heatmap_matrix": {
            "papers": short_titles,
            "categories": heatmap_cols,
            "values": heatmap_df.values.tolist(),
        },
        "shared_datasets": [
            {"dataset": k, "paper_count": v}
            for k, v in sorted(dataset_counts.items(), key=lambda x: -x[1])
        ],
    }


def _render_heatmap_png(heatmap_df: pd.DataFrame) -> str:
    """Render a clean academic Matplotlib heatmap and return as base64 PNG."""
    if heatmap_df.empty:
        return ""

    fig_width = max(8.5, len(heatmap_df.columns) * 1.1)
    fig_height = max(3.6, len(heatmap_df.index) * 0.85 + 1.4)
    fig, ax = plt.subplots(figsize=(fig_width, fig_height), dpi=150)

    data = heatmap_df.values.astype(float)
    im = ax.imshow(data, cmap="YlGnBu", aspect="auto")

    ax.set_xticks(range(len(heatmap_df.columns)))
    ax.set_xticklabels(heatmap_df.columns, rotation=28, ha="right", fontsize=9, color="#0F172A")
    ax.set_yticks(range(len(heatmap_df.index)))
    ax.set_yticklabels(heatmap_df.index, fontsize=9, color="#0F172A")

    max_val = data.max() if data.size > 0 else 1
    for i in range(data.shape[0]):
        for j in range(data.shape[1]):
            val = int(data[i, j])
            text_color = "#FFFFFF" if (max_val > 0 and val > max_val * 0.55) else "#0F172A"
            ax.text(j, i, str(val), ha="center", va="center", color=text_color, fontsize=9, fontweight="bold")

    ax.set_title(
        "Limitation & Weakness Coverage Heatmap Across Papers",
        fontsize=11,
        fontweight="bold",
        color="#0F172A",
        pad=12,
    )
    cbar = fig.colorbar(im, ax=ax, fraction=0.025, pad=0.04)
    cbar.ax.tick_params(labelsize=8)
    plt.tight_layout()

    buf = io.BytesIO()
    fig.savefig(buf, format="png", bbox_inches="tight", facecolor="#FFFFFF")
    plt.close(fig)
    buf.seek(0)
    return base64.b64encode(buf.read()).decode("utf-8")
