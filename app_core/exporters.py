"""Markdown, RFC-4180 CSV, and Printable Executive HTML/PDF exporters."""

from __future__ import annotations

import csv
import html
import io
import re
from typing import Any, Dict

from app_data.samples import UAT_CATEGORIES


def slugify_filename(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", (text or "").lower()).strip("-")
    return slug[:48] or "keenstack-package"


def _safe_csv_cell(value: Any) -> str:
    s = "" if value is None else str(value).replace("\r\n", "\n").replace("\r", "\n")
    if s and s[0] in ("=", "+", "-", "@", "\t"):
        return f"'{s}"
    return s


def format_single_story_markdown(story: Dict[str, Any]) -> str:
    ac_lines = [
        f"  {i + 1}. **Given** {ac['given']}, **When** {ac['when']}, **Then** {ac['then']}."
        for i, ac in enumerate(story.get("acceptanceCriteria", []))
    ]
    return "\n".join(
        [
            f"### {story['id']}: {story['title']}",
            f"- **Epic:** {story['epic']} | **Priority:** {story['priority']} | **Story Points:** {story['points']} | **Module:** {story['servicenowModule']}",
            f"- **User Story:** As a **{story['role']}**, I want to **{story['action']}**, so that **{story['outcome']}**.",
            "- **Acceptance Criteria (Gherkin):**",
            *ac_lines,
        ]
    )


def build_full_package_markdown(pkg: Dict[str, Any]) -> str:
    meta = pkg["metadata"]
    stories = pkg["stories"]
    scope = pkg["scope"]
    compliance = pkg["compliance"]
    uat = pkg["uat"]

    total_pts = sum(int(s.get("points", 0)) for s in stories)
    high_risk = sum(1 for c in compliance if c.get("riskLevel") == "High")
    passed = sum(1 for u in uat if u.get("result") == "Pass")
    failed = sum(1 for u in uat if u.get("result") == "Fail")
    pending = len(uat) - passed - failed
    readiness = round((passed / len(uat)) * 100) if uat else 0

    lines = [
        "# KeenStack Discovery-to-UAT Plan-to-Build Package",
        "",
        f"- **Domain:** {meta['domain']}",
        f"- **ServiceNow Target:** {meta['target']}",
        f"- **Generated:** {meta['generatedAt']}",
        f"- **Engine:** {meta.get('providerLabel', meta['engineUsed'])}",
        f"- **Executive Summary:** {meta['summary']}",
        "",
        "## Executive KPI Snapshot",
        "| Metric | Value |",
        "| --- | --- |",
        f"| Total User Stories | {len(stories)} ({total_pts} Story Points) |",
        f"| OOTB vs. Custom Coverage | {scope['ootbPercentage']}% OOTB / {scope['customPercentage']}% Custom |",
        f"| High-Risk Compliance Flags | {high_risk} of {len(compliance)} rules |",
        f"| UAT Readiness | {readiness}% ({passed} Pass / {failed} Fail / {pending} Pending) |",
        "",
        "---",
        "",
        "## 1. ServiceNow User Stories (SPM Demand Ready)",
        "",
    ]

    for s in stories:
        lines.append(format_single_story_markdown(s))
        lines.append("")

    lines.extend(
        [
            "---",
            "",
            "## 2. OOTB vs. Custom Scope Gap Analysis",
            "",
            f"### Covered by OOTB / Store App ({scope['ootbPercentage']}%)",
        ]
    )
    for item in scope["ootbItems"]:
        lines.append(
            f"- **{item['id']}** — {item['requirement']} _({item['storeApp']}, {item['effort']})_: {item['capability']}. {item['notes']}"
        )

    lines.extend(["", f"### Requires Custom Flow Designer / Integration ({scope['customPercentage']}%)"])
    for gap in scope["customItems"]:
        lines.append(
            f"- **{gap['id']}** [{gap['upgradeDebtRisk']} Upgrade Debt | {gap['estimatedSprints']}] — {gap['requirement']}: {gap['buildApproach']} _Mitigation:_ {gap['mitigation']}"
        )

    lines.extend(
        [
            "",
            "---",
            "",
            "## 3. Compliance & AI Governance Matrix",
            "",
            "| Rule ID | Policy Source & Citation | Risk | Required ServiceNow Control | Status |",
            "| --- | --- | --- | --- | --- |",
        ]
    )
    for rule in compliance:
        clean = lambda v: str(v).replace("|", "\\|").replace("\n", " ")  # noqa: E731
        lines.append(
            f"| {clean(rule['id'])} | {clean(rule['source'])} — {clean(rule['citation'])} | "
            f"{clean(rule['riskLevel'])} | {clean(rule['control'])} ({clean(rule['servicenowMechanism'])}) | {clean(rule['status'])} |"
        )

    lines.extend(["", "---", "", "## 4. Interactive UAT Test Script Pack", ""])
    for t in uat:
        lines.append(f"### {t['id']} — {t['title']} `[{t['result']}]`")
        lines.append(f"- **Category:** {t['category']}")
        lines.append(f"- **Preconditions:** {t['preconditions']}")
        lines.append("- **Steps:**")
        for idx, step in enumerate(t.get("steps", []), start=1):
            lines.append(f"  {idx}. {step}")
        lines.append(f"- **Expected Result:** {t['expectedResult']}")
        lines.append("")

    return "\n".join(lines)


def build_user_stories_csv(pkg: Dict[str, Any]) -> str:
    buf = io.StringIO()
    writer = csv.writer(buf, quoting=csv.QUOTE_MINIMAL, lineterminator="\r\n")
    writer.writerow(
        [
            "Story ID",
            "Epic",
            "Title",
            "User Story",
            "Role",
            "Action",
            "Business Outcome",
            "Priority",
            "Story Points",
            "ServiceNow Module",
            "Acceptance Criteria (Gherkin)",
            "Tags",
        ]
    )
    for s in pkg["stories"]:
        full_story = f"As a {s['role']}, I want to {s['action']}, so that {s['outcome']}."
        ac = "\n".join(
            f"{i + 1}. Given {c['given']}; When {c['when']}; Then {c['then']}."
            for i, c in enumerate(s.get("acceptanceCriteria", []))
        )
        writer.writerow(
            [
                _safe_csv_cell(x)
                for x in (
                    s["id"],
                    s["epic"],
                    s["title"],
                    full_story,
                    s["role"],
                    s["action"],
                    s["outcome"],
                    s["priority"],
                    s["points"],
                    s["servicenowModule"],
                    ac,
                    "; ".join(s.get("tags", [])),
                )
            ]
        )
    return buf.getvalue()


def build_uat_scripts_csv(pkg: Dict[str, Any]) -> str:
    buf = io.StringIO()
    writer = csv.writer(buf, quoting=csv.QUOTE_MINIMAL, lineterminator="\r\n")
    writer.writerow(
        [
            "Test ID",
            "Category",
            "Title",
            "Linked Story ID",
            "Status",
            "Preconditions",
            "Steps",
            "Expected Result",
        ]
    )
    for t in pkg["uat"]:
        steps = "\n".join(f"{i + 1}. {st}" for i, st in enumerate(t.get("steps", [])))
        writer.writerow(
            [
                _safe_csv_cell(x)
                for x in (
                    t["id"],
                    t["category"],
                    t["title"],
                    t.get("linkedStoryId", ""),
                    t["result"],
                    t["preconditions"],
                    steps,
                    t["expectedResult"],
                )
            ]
        )
    return buf.getvalue()


def build_printable_html_report(pkg: Dict[str, Any]) -> str:
    """Self-contained white A4/Letter HTML report ready for Print / Save as PDF."""
    esc = html.escape
    meta = pkg["metadata"]
    stories = pkg["stories"]
    scope = pkg["scope"]
    compliance = pkg["compliance"]
    uat = pkg["uat"]

    total_pts = sum(int(s.get("points", 0)) for s in stories)
    high_risk = sum(1 for c in compliance if c.get("riskLevel") == "High")
    passed = sum(1 for u in uat if u.get("result") == "Pass")
    failed = sum(1 for u in uat if u.get("result") == "Fail")
    readiness = round((passed / len(uat)) * 100) if uat else 0

    stories_html = "".join(
        f"""
        <div class="card avoid-break">
          <div class="row-between">
            <strong>{esc(s['id'])} — {esc(s['title'])}</strong>
            <span class="meta">{esc(s['epic'])} | {esc(s['priority'])} | {int(s['points'])} pts</span>
          </div>
          <p><strong>As a</strong> {esc(s['role'])}, <strong>I want</strong> to {esc(s['action'])}, <strong>so that</strong> {esc(s['outcome'])}.</p>
          <div class="ac">
            {''.join(f'<p><b>GIVEN</b> {esc(ac["given"])} <b>WHEN</b> {esc(ac["when"])} <b>THEN</b> {esc(ac["then"])}</p>' for ac in s.get('acceptanceCriteria', []))}
          </div>
        </div>
        """
        for s in stories
    )

    ootb_html = "".join(
        f"""
        <div class="card avoid-break teal-tint">
          <strong>{esc(o['id'])} — {esc(o['requirement'])} ({esc(o['effort'])})</strong>
          <p>{esc(o['storeApp'])}: {esc(o['capability'])}</p>
          <p class="small">{esc(o['notes'])}</p>
        </div>
        """
        for o in scope["ootbItems"]
    )

    custom_html = "".join(
        f"""
        <div class="card avoid-break amber-tint">
          <strong>{esc(g['id'])} — {esc(g['requirement'])} [Risk: {esc(g['upgradeDebtRisk'])} | {esc(g['estimatedSprints'])}]</strong>
          <p>{esc(g['gapSummary'])}</p>
          <p class="small"><b>Approach:</b> {esc(g['buildApproach'])}</p>
          <p class="small"><b>Mitigation:</b> {esc(g['mitigation'])}</p>
        </div>
        """
        for g in scope["customItems"]
    )

    comp_rows = "".join(
        f"""
        <tr class="avoid-break">
          <td class="mono"><b>{esc(r['id'])}</b></td>
          <td><b>{esc(r['source'])}</b><br/>{esc(r['citation'])}</td>
          <td><b>{esc(r['riskLevel'])}</b></td>
          <td>{esc(r['control'])}<br/><span class="small">Mechanism: {esc(r['servicenowMechanism'])}</span></td>
          <td><b>{esc(r['status'])}</b></td>
        </tr>
        """
        for r in compliance
    )

    uat_sections = []
    for cat in UAT_CATEGORIES:
        items = [u for u in uat if u.get("category") == cat]
        if not items:
            continue
        cards = "".join(
            f"""
            <div class="card avoid-break">
              <div class="row-between">
                <strong>{esc(t['id'])} — {esc(t['title'])}</strong>
                <span class="status-pill">{esc(t['result'])}</span>
              </div>
              <p class="small"><b>Preconditions:</b> {esc(t['preconditions'])}</p>
              <ol class="small">{''.join(f'<li>{esc(st)}</li>' for st in t.get('steps', []))}</ol>
              <p class="small"><b>Expected:</b> {esc(t['expectedResult'])}</p>
            </div>
            """
            for t in items
        )
        uat_sections.append(f"<h3>{esc(cat)}</h3>{cards}")

    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>KeenStack Discovery-to-UAT Executive Report</title>
<style>
  @page {{ size: letter portrait; margin: 14mm 12mm; }}
  * {{ box-sizing: border-box; }}
  body {{ font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0F172A; background: #FFFFFF; margin: 0; padding: 24px; line-height: 1.45; }}
  .wrap {{ max-width: 920px; margin: 0 auto; }}
  .print-btn {{ background: #0F172A; color: #FFF; border: 0; padding: 10px 16px; border-radius: 8px; font-weight: 600; cursor: pointer; margin-bottom: 16px; }}
  .header {{ border-bottom: 2px solid #0F172A; padding-bottom: 14px; display: flex; justify-content: space-between; gap: 16px; flex-wrap: wrap; }}
  .kicker {{ color: #0D9488; font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; margin: 0; }}
  h1 {{ font-size: 22px; margin: 4px 0 6px; }}
  h2 {{ font-size: 15px; border-bottom: 1px solid #CBD5E1; padding-bottom: 4px; margin: 22px 0 10px; }}
  h3 {{ font-size: 12px; color: #334155; margin: 14px 0 6px; }}
  .kpis {{ display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-top: 14px; }}
  .kpi {{ border: 1px solid #CBD5E1; border-radius: 8px; padding: 10px; }}
  .kpi-label {{ font-size: 9px; font-weight: 700; text-transform: uppercase; color: #64748B; }}
  .kpi-val {{ font-size: 17px; font-weight: 700; margin-top: 2px; }}
  .card {{ border: 1px solid #CBD5E1; border-radius: 8px; padding: 10px 12px; margin-bottom: 8px; font-size: 11px; }}
  .teal-tint {{ background: #F0FDFA; border-color: #99F6E4; }}
  .amber-tint {{ background: #FFFBEB; border-color: #FDE68A; }}
  .grid-2 {{ display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }}
  .row-between {{ display: flex; justify-content: space-between; gap: 8px; align-items: baseline; }}
  .meta, .small {{ font-size: 10px; color: #475569; }}
  .ac {{ border-top: 1px solid #E2E8F0; margin-top: 6px; padding-top: 6px; font-size: 10px; }}
  .ac p {{ margin: 2px 0; }}
  .mono {{ font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }}
  .status-pill {{ border: 1px solid #94A3B8; border-radius: 4px; padding: 1px 6px; font-size: 10px; font-weight: 700; }}
  table {{ width: 100%; border-collapse: collapse; font-size: 10px; }}
  th, td {{ border: 1px solid #CBD5E1; padding: 6px 8px; text-align: left; vertical-align: top; }}
  th {{ background: #F1F5F9; }}
  .avoid-break {{ break-inside: avoid; page-break-inside: avoid; }}
  .page-break {{ break-before: page; page-break-before: always; }}
  @media print {{
    body {{ padding: 0; }}
    .no-print {{ display: none !important; }}
  }}
</style>
</head>
<body>
<div class="wrap">
  <button class="print-btn no-print" onclick="window.print()">Print / Save as PDF</button>
  <div class="header">
    <div style="flex:1; min-width:260px;">
      <p class="kicker">KeenStack &bull; ServiceNow Plan-to-Build Deliverable</p>
      <h1>Discovery-to-UAT Accelerator Package</h1>
      <p class="small">{esc(meta['summary'])}</p>
    </div>
    <div class="small" style="text-align:right;">
      <div><b>Domain:</b> {esc(meta['domain'])}</div>
      <div><b>Target:</b> {esc(meta['target'])}</div>
      <div><b>Generated:</b> {esc(meta['generatedAt'])}</div>
      <div><b>Engine:</b> {esc(meta.get('providerLabel', meta['engineUsed']))}</div>
    </div>
  </div>

  <div class="kpis">
    <div class="kpi"><div class="kpi-label">User Stories</div><div class="kpi-val">{len(stories)} <span class="small">({total_pts} pts)</span></div></div>
    <div class="kpi"><div class="kpi-label">OOTB Coverage</div><div class="kpi-val" style="color:#0D9488;">{scope['ootbPercentage']}% <span class="small">/ {scope['customPercentage']}%</span></div></div>
    <div class="kpi"><div class="kpi-label">Compliance Flags</div><div class="kpi-val" style="color:#E11D48;">{high_risk} High Risk</div></div>
    <div class="kpi"><div class="kpi-label">UAT Readiness</div><div class="kpi-val">{readiness}% <span class="small">({passed}P / {failed}F)</span></div></div>
  </div>

  <h2>1. ServiceNow User Stories (SPM Demand Ready)</h2>
  {stories_html}

  <div class="page-break"></div>
  <h2>2. OOTB vs. Custom Scope Gap Analysis ({scope['ootbPercentage']}% OOTB / {scope['customPercentage']}% Custom)</h2>
  <div class="grid-2">
    <div><h3 style="color:#0F766E;">Covered by OOTB / Store App ({len(scope['ootbItems'])})</h3>{ootb_html}</div>
    <div><h3 style="color:#B45309;">Requires Custom Flow Designer / Integration ({len(scope['customItems'])})</h3>{custom_html}</div>
  </div>

  <h2>3. Compliance &amp; AI Governance Matrix</h2>
  <table>
    <thead><tr><th>Rule ID</th><th>Policy Source &amp; Citation</th><th>Risk</th><th>Required ServiceNow Control</th><th>Status</th></tr></thead>
    <tbody>{comp_rows}</tbody>
  </table>

  <div class="page-break"></div>
  <h2>4. Interactive UAT Test Script Pack</h2>
  {''.join(uat_sections)}
</div>
</body>
</html>"""
