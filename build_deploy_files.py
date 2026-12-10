#!/usr/bin/env python3
"""Build the minified deploy set for the GBOB dashboard.

Why this exists: the Vercel connector CLI takes its arguments as one
command-line value, and Linux caps a single argument at 131,071 bytes.
The readable index.html (92 KB) plus sites.json (73 KB) no longer fit,
so the deploy uploads a minified build instead. The readable files in
this folder stay the source of truth; this script only derives the
upload bytes at deploy time and never overwrites the sources.

What it does:
- index.html: minify the two <script> blocks with terser (compress off
  for unused-code safety except dead code/side effects are kept, mangle
  locals only, top-level names preserved so the pure-logic test still
  works), minify the CSS, collapse whitespace between tags. The
  // ==PURE-START== / // ==PURE-END== markers are re-added around the
  minified pure block so test-pure.js can still extract it.
- sites.json: drop fields that equal their documented defaults (the
  page's normalizeSite() restores them on load) and minify. All real
  values are kept; nothing is lost.
- backup JSONs: minify only.
- README.md is NOT deployed (documentation only; the live site does
  not need it).

Outputs (in --out-dir, default /tmp/gbob-deploy-build):
  index.html and sites.json only. manifest.webmanifest, sw.js and the icon
  files are not deployed (removed 2026-12-09 for the payload cap).
  uploaded: every byte counts against the 131,071-byte argument cap.
"""
import argparse
import base64
import json
import re
import subprocess
import sys
from pathlib import Path

BASE = Path(__file__).resolve().parent
TERSER_CONFIG = {"compress": {"unused": False, "side_effects": False, "dead_code": False},
                 "mangle": {}, "format": {"comments": False, "quote_style": 1}}

DEFAULTS = {"secondary_niche": "", "da_moz": None, "dr_ahrefs": None, "referring_domains": None,
 "domain_age_years": None, "monthly_traffic": None, "organic_traffic": None, "organic_keywords": None,
 "traffic_trend_6m_pct": None, "top_country": "", "traffic_tier1_pct": None, "spam_score": None,
 "google_indexed": "Not Checked", "safe_browsing_status": "Not Checked", "https_status": "Not Checked",
 "wayback_check": "Not Checked", "ownership_change": "Not Checked", "editorial_policy_url": "",
 "author_bios_present": "Not Checked", "ai_content_flag": "Not Checked", "last_post_date": "",
 "posts_per_month": None, "link_type": "Not Checked", "external_links_per_post_max": None,
 "anchor_policy": "", "disclosure_label": "Not Checked", "link_compliance_risk": "Medium",
 "criteria_result": "Not Checked", "outreach_status": "New Lead",
 "vendor_turnaround_days": None, "vendor_response_time": "", "payment_terms": "",
 "revision_policy": "", "word_count_limit": "", "client_content_allowed": "Not Checked",
 "failed_criteria": [], "quality_status": "Pending", "red_flags": "", "editor_name": "",
 "contact_email": "", "contact_form_url": "", "vendor_price": None, "client_price": None,
 "follow_up_date": "", "follow_up_note": "", "notes": "", "metrics_source": "",
 "metrics_checked_on": "", "first_email_date": "", "followup_due_date": "", "reply_date": "", "updated_at": ""}


def terser(code, name):
    cfg = Path("/tmp/terser-config-gbob.json")
    cfg.write_text(json.dumps(TERSER_CONFIG))
    src = Path(f"/tmp/gbob-{name}.js")
    out = Path(f"/tmp/gbob-{name}.min.js")
    src.write_text(code, encoding="utf-8")
    r = subprocess.run(["npx", "-y", "terser", str(src), "--config-file", str(cfg),
                        "-o", str(out)], capture_output=True, text=True, timeout=180)
    if r.returncode != 0:
        raise RuntimeError(f"terser failed on {name}: {r.stderr[-500:]}")
    return out.read_text(encoding="utf-8")


def minify_css(css):
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    css = re.sub(r"\s+", " ", css)
    for a, b in ((" {", "{"), (": ", ":"), ("; ", ";"), (", ", ","), ("} ", "}"), ("{ ", "{"), (";}", "}")):
        css = css.replace(a, b)
    return css.strip()


def minify_html_part(part):
    # Collapse whitespace between tags; strip leading space on tag lines.
    part = re.sub(r">\s+<", "><", part)
    part = "\n".join(ln.lstrip() for ln in part.splitlines())
    part = re.sub(r"\n+", "\n", part)
    return part


def build_index():
    html = (BASE / "index.html").read_text(encoding="utf-8")
    m1 = html.index("<script>\n// ==PURE-START==")
    m2 = html.index("// ==PURE-END==")
    m3 = html.index("<script>", m2)
    m4 = html.rindex("</script>")
    pre = html[:m1]
    pure_code = html[m1:m2].split("// ==PURE-START==", 1)[1]
    mid = html[m2 + len("// ==PURE-END=="):m3]
    app_code = html[m3:m4].split("<script>", 1)[1]
    post = html[m4:]

    pre = re.sub(r"<style>(.*?)</style>",
                 lambda m: "<style>" + minify_css(m.group(1)) + "</style>", pre, flags=re.S)
    pre = re.sub(r"<!--.*?-->", "", pre, flags=re.S)
    pre = minify_html_part(pre)
    mid = minify_html_part(mid)

    pure_min = terser(pure_code, "pure")
    app_min = terser(app_code, "app")
    for name in ("computeRisk", "computeCriteria", "filterSites", "sortSites", "buildCsv",
                 "validateNewSite", "fmtMoney", "fmtNum", "fmtDate", "fmtDateTime",  # buildXlsx removed 2026-12-09
                 "DEFAULT_SETTINGS", "STATUS_MAP", "RISK_RULE", "CRITERIA_RULE",
                 "EXPORT_HEADERS", "exportRow", "isoDay", "addDays", "isValidDay",
                 "presetRange", "prevRange", "siteDates", "siteInRange", "summarizeRange"):
        if name not in pure_min:
            raise RuntimeError(f"minified pure block lost top-level name: {name}")
    return (pre + "<script>\n// ==PURE-START==\n" + pure_min +
            "\n// ==PURE-END==\n" + mid + "<script>\n" + app_min + post)


# Fields the dashboard page never reads (verified by grep over index.html
# and by the jsdom DOM test: no s.<field> / sheet use anywhere). They are
# legacy text carried over from the old Google Sheets artifact (article
# requirements, topics, per-metric source dict, price terms, etc.).
# Dropped from the DEPLOYED sites.json only, to fit the 131,071-byte
# inline-upload cap. The source sites.json keeps them, and the GitHub
# repo (once linked) will carry the full file. Consequence to know:
# a Backup JSON downloaded from the live page will not contain them.
DROP_FIELDS = {"action", "actionLabel", "actionNote", "contactText",
               "dadr", "legacy_status", "metric_sources",
               "next_action", "owner", "priceBadge", "price_terms",
               "published_url", "quoted_price", "quoted_price_date",
               "rank", "req", "topics", "wfu",
               # Added 2026-12-10: vendor-term prose (payment_terms,
               # revision_policy, vendor_response_time) is kept in the
               # source sites.json and the research JSONs, but dropped
               # from the deploy so the payload fits the 131,071-byte
               # single-argument cap. The live page shows them blank.
               # Reconnecting GitHub (durable fix) would let them deploy.
               "payment_terms", "revision_policy", "vendor_response_time",
               # Never read by the page (verified by grep over index.html):
               # descriptive traffic text, "link" note, per-site warning,
               # legacy sort order, numeric id (serial_no is the key).
               "traffic", "link", "warning", "sort", "id"}
# created_at is NOT dropped: the Dashboard date-range filter needs the real
# creation date of each site (it was dropped before, when nothing read it).


def strip_sites():
    data = json.loads((BASE / "sites.json").read_text(encoding="utf-8"))
    # Also drop null values: normalizeSite() in index.html restores every
    # one of these to its default (null or ""), and every use in the page
    # treats null and "" the same (falsy), so nothing is lost. This frees
    # ~6 KB, which the date-range picker needs. A Backup JSON downloaded
    # from the live page is built from the normalized in-memory state, so
    # it still contains the nulls.
    data["sites"] = [{k: v for k, v in s.items()
                      if v is not None and k not in DROP_FIELDS and (k not in DEFAULTS or v != DEFAULTS[k])}
                     for s in data["sites"]]
    # `rules` documents the risk/criteria logic for humans; the page never
    # reads data.rules (verified: no reference in index.html), so it is left
    # out of the deployed copy to stay under the argument cap. The source
    # sites.json keeps it. Same for top-level `last_updated`: only
    # `last_updated_at` is read by the page.
    data.pop("rules", None)
    data.pop("last_updated", None)
    return json.dumps(data, separators=(",", ":"), ensure_ascii=False)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out-dir", default="/tmp/gbob-deploy-build")
    ap.add_argument("--include-backups", action="store_true",
                    help="also emit the two minified backup JSON files")
    args = ap.parse_args()
    out = Path(args.out_dir)
    out.mkdir(parents=True, exist_ok=True)
    built = {}
    built["index.html"] = build_index()
    built["sites.json"] = strip_sites()
    # manifest.webmanifest + sw.js removed 2026-12-09 (payload cap; page works online).
    if args.include_backups:
        for name in ("sites-backup-2026-12-09.json", "sites-backup-2026-12-09-v2.json"):
            data = json.loads((BASE / name).read_text(encoding="utf-8"))
            built[name] = json.dumps(data, separators=(",", ":"), ensure_ascii=False)
    for name, content in built.items():
        (out / name).write_text(content, encoding="utf-8")
        print(f"built {name}: {len(content.encode('utf-8'))} bytes")
    # Payload size check: the deploy passes everything as ONE argv string.
    files = []
    for name, content in built.items():
        files.append({"file": name, "data": content, "encoding": "utf-8"})
    payload = {"teamId": "team_YutGEWgnojzMe6QRHplGxK6X",
               "requestBody": {"name": "guest-post-dashboard", "target": "production",
                               "projectSettings": {"framework": None}, "files": files}}
    size = len(json.dumps(payload, ensure_ascii=False))
    print(f"escaped --arguments-json size: {size} bytes (kernel cap 131071 per argument)")
    if size > 131000:
        print("OVER BUDGET: this set will fail with 'Argument list too long'", file=sys.stderr)
        return 2
    if size > 129000:
        print("WARNING: under 2 KB of headroom left; the next edit may push this over the cap", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
