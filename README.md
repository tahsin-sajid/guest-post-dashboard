# Guest Blogging Outreach Business (GBOB) Dashboard

Version 2.0.0. 20 verified websites that accept guest posts, tracked in one
place: price, profit, contact route, quality checks, link rules and next
actions. Data verified 8 December 2026 from each site's own Write for Us
page. Outreach design follows research from 9 December 2026
(`~/workspace/research_notes/outreach-dashboard-design-2026-12-09/report.md`).

Live at https://guest-post-dashboard-tahsin-sajid-s-projects.vercel.app
(Vercel project `guest-post-dashboard`, deployed with the inline deploy
script `~/workspace/guest-post-dashboard-deploy.py`, target production).
Production is public; SSO protection is on for preview deployments only.

## What is in it

- `index.html` - the page. Single self-contained file, no external CDN,
  no build step, no backend. It fetches `sites.json` at runtime and
  renders the dashboard. Works offline after the first load (service
  worker) and is installable as a PWA (`manifest.webmanifest`, `sw.js`,
  `icon-192.png`, `icon-512.png`).
- `sites.json` - the single source of truth, maintained by Muse. All 20
  sites with criteria groups A to G (Authority, Traffic, Trust & Safety,
  Content & Editorial, Link Rules, Vendor, Client Fit), `link_type`,
  `link_compliance_risk`, `criteria_result`, vendor and client prices,
  follow-up fields, and `metrics_source` / `metrics_checked_on` per
  metric. Muse edits this file and redeploys; every visitor sees the
  same state.
- `sites-backup-2026-12-09.json` - full backup of the data as it was
  before the v2.0.0 update. `sites-backup-2026-12-09-v2.json` - backup
  as it was after the first v2.0.0 update, before the compliance model.
  Both are linked in the dashboard's Backup section.
- Six summary cards, all computed live: Total Websites Found, Approved
  & Contacted, Deals Closed, Estimated Total Profit, Pipeline Profit,
  High-Compliance-Risk Sites.
- Settings panel with editable quality thresholds (defaults: minimum
  DA/DR 30, ideal 45; minimum traffic 1,000, ideal 5,000; maximum spam
  score 5%, ideal 2%; minimum Tier-1 traffic 50%; minimum referring
  domains 100; minimum domain age 2 years; maximum 6-month traffic
  drop 30%; maximum links per post 3; maximum months since last post 3)
  plus link-type policy toggles (accept Sponsored tier, accept No-Follow
  tier) and Reset to defaults. Changing any threshold recalculates
  `criteria_result` for all sites and logs the change.
- Combinable filters (niche, outreach status, quality status, criteria
  result, link type, compliance risk) plus search by name or URL, with
  "X of Y results" and a Clear filters button.
- One table, one row per site, sortable on every column. Columns in
  order: #, Website, Primary Niche, Metrics, Quality Status, Link Type /
  Risk, Contact Info, Vendor Price ($), Client Price ($), Net Profit ($),
  Outreach Status, Follow-up Date, Notes. Under 768px the table becomes
  stacked cards with all fields and actions. Badges always carry a text
  label, never colour alone. Negative profit shows in red.
- Prices, outreach status and notes are editable inline; every change
  is written to the Activity Log (timestamp, website, field, old value,
  new value) and net profit recalculates at once.
- Site detail view on tap: all criteria grouped A to G, each value with
  its source and checked date, plus the criteria result and which checks
  failed.
- "+ Add New Website" form, grouped by criteria groups A to G, with
  validation (name, valid URL, niche, no duplicate URL).
- Export to CSV and Export to Excel (.xlsx), UTF-8 with BOM, for the
  shown (filtered) rows or for all rows. The Excel file is built in the
  browser with no library.
- Backup JSON download and Restore from JSON (with a confirmation step).
- Generate Report button: the report is built on request only. It
  covers outreach, criteria, risk, niche, profits and what needs
  attention.
- Activity Log panel: every change with timestamp, record name, field,
  old value and new value. Seeded with the v2.0.0 migration and the five
  emails already sent (SaaSClue, StackVerdict, zPlatform, WebSourceLab,
  Firms Explorer, 9 December 2026).

## Rules the dashboard follows

- Status mapping from the old outreach statuses: Not contacted to New
  Lead; First email sent, Follow-up due and Follow-up sent to Email
  Sent; Reply received and Price quoted to Negotiating; Accepted and
  Published to Deal Finalized; Rejected, Bounced and Do not contact to
  Rejected.
- Link compliance risk (automatic, from link type and disclosure only):
  High when the link is Temporary, or Do-Follow with no disclosure.
  Medium when the link type is Not Checked, or Do-Follow/Sponsored with
  disclosure Not Checked. Low for No-Follow, or Do-Follow/Sponsored with
  disclosure Yes.
- Criteria result (automatic, from the Settings thresholds): each check
  runs only when the site has a real value for it; checks with no value
  are skipped, never failed. Meets when every checkable check passes and
  at least one check was checkable. Below when any checkable check fails.
  Not Checked when no check was checkable. A site with no metrics can
  therefore show Meets on the link-policy check alone; the detail view
  shows how many checks ran so this is transparent.
- Vendor price is known for two sites only: ToolPeko $20, Ali Digital
  Growth $10. All others are blank. Client price is blank everywhere
  (not set yet). Net profit is client price minus vendor price and is
  blank until both prices are set.
- Link-type facts come only from the research report: Cubbbix is
  sponsored-only with paid links rel="sponsored", not dofollow;
  HackerNoon in-story links are rel="ugc" nofollow. Everything else
  about link type is Not Checked. No DA, DR, traffic or other metric
  was invented or estimated.

## Who updates it

Muse maintains it. When an email is sent, a follow-up goes out, or a
reply arrives, Muse edits `sites.json` and redeploys. The page keeps a
localStorage copy so it works offline; when Muse deploys a newer
`sites.json` (new `last_updated_at`), the page replaces the saved copy
with the fresh shared data. Changes made on the page itself are saved
on that device only; to make them permanent for everyone, tell Muse.

## Run it locally

```bash
cd guest-post-dashboard
python3 -m http.server 8000
```

Then open http://localhost:8000 in a browser.

## Views (left nav — each shows only its own view)

Dashboard (summary cards + follow-ups strip), All Websites (unified
table: the 13 original columns plus DR, TRAFFIC, Top Traffic Countries,
Language, TAT, General Price, Words, Sponsored Tag, L.I, CBD, Deal Date,
Sample Post — 25 columns, chooser on the Columns button, choice saved
in localStorage), Client Sheet (the 15 client sheet columns only, its
own Columns chooser; TAT and General Price show "To be confirmed",
notes are the cleaned client notes), Follow-ups, Reports, Activity Log,
Backup, Settings. In Client Sheet view the summary cards show no profit
or outreach counts, the report shows no outreach or profit, the detail
dialog shows no vendor price, payment terms, contact, status, follow-up
or original notes (and no source lines naming the vendor contact), the
Activity Log, Backup and Settings sections are hidden, and only the
Client sheet downloads are offered. My view shows everything.

## Deploy (Vercel)

Deploy with `~/workspace/guest-post-dashboard-deploy.py`. It first runs
`guest-post-dashboard/build_deploy_files.py`, which minifies `index.html`
(terser for the scripts, whitespace collapse for CSS and HTML) and strips
default-valued fields from `sites.json` (the page restores them on load,
so no data is lost), then uploads `index.html`, `sites.json`,
`manifest.webmanifest`, `sw.js` and `icon-192.png` in one production
deployment. The readable files in this folder stay the source of truth;
only the minified build is uploaded.

Why minified: the Vercel connector CLI takes its arguments as one
command-line value and Linux caps a single argument at 131,071 bytes.
The readable files no longer fit, so the deploy would fail with
"Argument list too long" without this step. The two dated backup JSONs
and `icon-512.png` are not uploaded for the same reason; the backups stay
in this folder and the dashboard's Backup section says so.

The deployed `sites.json` is also trimmed: 19 legacy fields the page
never reads (`req`, `topics`, `metric_sources`, `price_terms`,
`next_action`, `owner`, `rank`, `dadr`, `wfu`, `contactText`,
`action`/`actionLabel`/`actionNote`, `priceBadge`, `quoted_price`,
`quoted_price_date`, `published_url`, `created_at`, `legacy_status`)
are dropped from the deployed copy only (see DROP_FIELDS in
`build_deploy_files.py`). The source `sites.json` keeps them. A Backup
JSON downloaded from the live page therefore does not contain them;
use the source file or the repo for a full backup.

GitHub (the lasting fix) is BLOCKED as of 9 December 2026: the repo
`guest-post-dashboard` does not exist yet, and creating it through the
connected GitHub App fails with `403 Resource not accessible by
integration` — the App cannot create repositories. Tahsin must create
it himself: github.com/new, name `guest-post-dashboard`, Public, no
README, then let Muse install the GitHub App on it. After that, push
`index.html`, `sites.json`, `manifest.webmanifest`, `sw.js`,
`icon-192.png`, `icon-512.png` and this README to `main` and link the
Vercel project `guest-post-dashboard` to the repo so pushes deploy
automatically — then the inline upload and its size cap are no longer
the deploy route, and the deployed `sites.json` trim above can be
removed.

## Data source

`~/workspace/research_notes/guest-post-websites-20-20261208-1530/report.md`
(verified 8 December 2026). Where the report says "not publicly listed",
the dashboard says exactly that. No number, price, email or link was
invented.
