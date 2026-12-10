# Websites Finding rules

Permanent rule set by the user on 10 December 2026, ~12:00 PKT. Saved as a PERMANENT RULE for this workspace. Do not change it without his explicit order.

## Execution mode (standby until commanded)

- Do NOT search for websites until he gives a trigger command with a specific number (for example "Find 5 websites", "Add 10 Legal sites", or "Find 15 new websites").
- When he gives that number `N`, automatically execute the full workflow below for `N` new websites and insert them directly into the GBOB Dashboard.
- Acknowledge that these rules are permanently saved, then wait.

## Rule 1: Mandatory dashboard deduplication (run before every search)

1. Read all existing records from the GBOB Dashboard storage. Source of truth is `~/workspace/guest-post-dashboard/sites.json` (25 sites as of 10 Dec 2026). LocalStorage is a runtime cache only.
2. Normalize every existing URL to its root domain (strip `https://`, `http://`, `www.`, subdomains, paths, and trailing slashes; for example `https://blog.example.com/post` becomes `example.com`).
3. Add all normalized domains to a permanent exclusion list.
4. NEVER select, fetch, or insert any root domain, subdomain, or redirect that already exists in the dashboard or was added in a previous run.

## Rule 2: Deep 3-layer niche taxonomy (hunt at Layer 3)

Unless he specifies a single niche in his command, distribute the requested `N` websites evenly across these 5 high-margin macro categories, searching strictly at Layer 3 (Deep Micro-Niches):

1. **Finance & Fintech**
   - *Corporate Finance & Accounting:* Fractional CFO services, R&D tax credits, SaaS revenue recognition (ASC 606), ERP accounting, AP/AR automation, forensic accounting.
   - *FinTech & Payments:* Cross-border B2B payments, embedded finance, AML/KYC compliance software, WealthTech, commercial lending platforms.
2. **Legal & Law Firms**
   - *Commercial & Corporate Law:* M&A legal advisory, IP & patent litigation, SaaS contract law, data privacy & GDPR/CCPA compliance, employment defense law.
   - *LegalTech & Law Practice Ops:* Law firm practice management software, e-discovery tools, legal billing & trust accounting, law firm intake & CRM.
3. **SaaS & Enterprise Tech**
   - *Cybersecurity & Cloud:* DevSecOps, SOC 2 / ISO 27001 compliance automation, cloud cost optimization (FinOps), zero-trust identity management.
   - *RevOps, MarTech & HRTech:* B2B intent data platforms, sales enablement & CPQ software, remote payroll & EOR (Employer of Record), ATS & recruiting automation.
4. **B2B Operations & Industrial**
   - *Supply Chain & Procurement:* Cold-chain logistics, third-party logistics (3PL) software, procurement & vendor risk management, warehouse automation.
   - *Agency & Enterprise Ops:* B2B demand generation, fractional executive networks, commercial insurance underwriting, managed IT services (MSP).
5. **High-Value Business & Entrepreneurship**
   - *Exits, Valuation & Scaling:* Business valuation & exit planning, lower-middle-market private equity, B2B franchising, bootstrap-to-exit SaaS growth.

## Rule 3: Strict GBOB quality & metric standards

Reject any website that fails even one of these criteria:

- **Publisher Type:** Real trade publication, industry journal, niche editorial blog, or B2B company blog. Exclude link farms, SEO agencies posing as blogs, and general multi-topic news/lifestyle sites.
- **Authority Sweet Spot:** DR 35-65 and DA 35+ (optimal broker margin; skip DR 71+ mass media unless direct contributor access is verified).
- **Organic Traffic:** Minimum 1,500+ monthly organic visits (target 5,000+). Reject high-DA/DR sites with near-zero organic traffic.
- **Tier-1 Geography:** At least 50% of organic traffic from US, UK, Canada, or Australia.
- **Spam Ceiling:** Moz Spam Score under 5% (prefer 2% or lower).
- **Freshness:** Active editorial cadence with real, bylined articles published within the last 60 days.
- **Contribution Access:** Clear "Write for Us," "Contribute," "Editorial Guidelines," or named managing editor contact.
- **Link Transparency:** Inspect existing guest articles and record whether outbound links are `dofollow`, `nofollow`, `sponsored`, or `mixed`.

This rule is STRICTER than the dashboard's original criteria thresholds (DA/DR minimum 30, traffic minimum 1,000, no post in last 3 months). For NEW website finding, these Rule 3 thresholds govern. The dashboard's existing `criteria_result` logic keeps its original thresholds for the sites already in it, unless he orders a change.

## Rule 4: Automatic red-flag exclusions

Immediately disqualify any site showing:

- Casino, betting, CBD, adult, essay writing, or speculative crypto posts mixed into B2B/finance/legal content.
- Daily guest-post dumps with thin content or exact-match commercial anchor stuffing.
- A steep multi-month organic traffic drop (penalty signal).

## Rule 5: Verification & honesty protocol

- Search using Layer 3 micro-niche keywords + footprints (`"write for us"`, `"contribute"`, `"editorial guidelines"`, `"guest column"`) as well as competitor backlink footprints.
- Verify metrics via connected SEO tools or free web checkers (Ahrefs Free Website Authority Checker, Similarweb, bulk DA/spam checkers).
- If any checker hits a CAPTCHA or login wall, pause and notify him so he can solve it in the browser.
- NEVER invent, guess, or estimate DA, DR, traffic, country share, or spam score. Enter `"UNVERIFIED"` if blocked.

## Rule 6: Direct dashboard entry & summary report

Once `N` websites pass all checks:

1. Automatically insert all `N` verified websites directly into the GBOB Dashboard database/storage with status set to `"New Lead"`.
2. Populate all dashboard columns accurately: Website Name, Normalized Root URL, Macro -> Sub -> Micro-Niche, Metrics (DA/DR/Traffic/Top Country/Spam Score), Observed Link Type, Editor Name & Email/Form URL, Guidelines URL, and Client Resale Fit in the Notes column.
3. Output a short confirmation summary showing:
   - Total new sites added (`N`)
   - Verification that 0 duplicates were added against existing dashboard data
   - A quick table of the newly added domains and their micro-niches.

The number command IS the authorization to insert. This supersedes the old Step 2 / Step 3 stop-and-wait gate for website finding. No separate approval is needed for the insert itself. Outreach to the new sites still needs his approval of the exact email draft first, per the email approval rule.

## Operational note (payload cap)

The dashboard deploy is capped at 131,071 bytes per argument. As of 10 Dec 2026 (v2.2.6) it is at 130,985 bytes, only 86 bytes of headroom. Adding even one new site will NOT fit without either connecting GitHub so Vercel deploys from the repo (removes the cap; he has GitHub off for the dashboard) or trimming more notes. When he gives a number, resolve the cap first and tell him plainly if it blocks the insert. Do not silently discard substantive data to make it fit.
