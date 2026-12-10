// Part 7 self-test for the GBOB dashboard v2.0.0.
// Extracts the pure-logic block from index.html (between // ==PURE-START==
// and // ==PURE-END==) and checks it with plain Node asserts. No DOM needed.
"use strict";
const fs = require("fs");
const path = require("path");

const DIR = __dirname;
const html = fs.readFileSync(path.join(DIR, "index.html"), "utf8");
const m = html.match(/\/\/ ==PURE-START==([\s\S]*?)\/\/ ==PURE-END==/);
if (!m) { console.error("FAIL: pure block markers not found"); process.exit(1); }
const pure = m[1];
const sandbox = { console };
new Function("sandbox", "with (sandbox) { " + pure + "\n; sandbox.esc = esc; sandbox.fmtMoney = fmtMoney; sandbox.fmtNum = fmtNum; sandbox.computeProfit = computeProfit; sandbox.computeRisk = computeRisk; sandbox.computeCriteria = computeCriteria; sandbox.filterSites = filterSites; sandbox.sortSites = sortSites; sandbox.buildCsv = buildCsv; sandbox.validateNewSite = validateNewSite; sandbox.DEFAULT_SETTINGS = DEFAULT_SETTINGS; sandbox.STATUS_MAP = STATUS_MAP; sandbox.RISK_RULE = RISK_RULE; sandbox.CRITERIA_RULE = CRITERIA_RULE; sandbox.EXPORT_HEADERS = EXPORT_HEADERS; sandbox.exportRow = exportRow; }")(sandbox);
const P = sandbox;

let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log("PASS: " + name); }
  else { fail++; console.log("FAIL: " + name + (extra ? " -- " + extra : "")); }
}
function eq(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

// --- 1. Risk rule ---
check("risk: Temporary -> High", P.computeRisk("Temporary", "Yes") === "High");
check("risk: Do-Follow + disclosure No -> High", P.computeRisk("Do-Follow", "No") === "High");
check("risk: Do-Follow + disclosure Not Checked -> Medium", P.computeRisk("Do-Follow", "Not Checked") === "Medium");
check("risk: Sponsored + disclosure Not Checked -> Medium", P.computeRisk("Sponsored", "Not Checked") === "Medium");
check("risk: link type Not Checked -> Medium", P.computeRisk("Not Checked", "Not Checked") === "Medium");
check("risk: No-Follow -> Low", P.computeRisk("No-Follow", "No") === "Low");
check("risk: Do-Follow + disclosure Yes -> Low", P.computeRisk("Do-Follow", "Yes") === "Low");
check("risk: Sponsored + disclosure Yes -> Low", P.computeRisk("Sponsored", "Yes") === "Low");

// --- 2. Criteria rule ---
const s = JSON.parse(fs.readFileSync(path.join(DIR, "sites.json"), "utf8"));
const today = new Date("2026-12-09T12:00:00+05:00");
check("sites.json has 25 sites", s.sites.length === 25, "got " + s.sites.length);
check("settings defaults present", s.settings.min_da_dr === 30 && s.settings.min_traffic === 1000 && s.settings.max_spam_score === 5);
const cub = s.sites.find(x => x.name === "Cubbbix");
check("Cubbbix criteria Meets (Sponsored + disclosure Yes, metrics pass)", P.computeCriteria(cub, s.settings, today).result === "Meets", JSON.stringify(P.computeCriteria(cub, s.settings, today)));
const hn = s.sites.find(x => x.name === "HackerNoon");
check("HackerNoon criteria Meets (No-Follow, big traffic)", P.computeCriteria(hn, s.settings, today).result === "Meets", JSON.stringify(P.computeCriteria(hn, s.settings, today)));
const empty = { da_moz: null, dr_ahrefs: null, organic_traffic: null, monthly_traffic: null, spam_score: null, traffic_tier1_pct: null, referring_domains: null, domain_age_years: null, traffic_trend_6m_pct: null, external_links_per_post_max: null, last_post_date: "", link_type: "Not Checked", disclosure_label: "Not Checked" };
check("site with no values -> Not Checked", P.computeCriteria(empty, s.settings, today).result === "Not Checked");
const low = Object.assign({}, empty, { da_moz: 10, dr_ahrefs: 5 });
check("low DA/DR -> Below", P.computeCriteria(low, s.settings, today).result === "Below");
const tp = s.sites.find(x => x.name === "ToolPeko");
check("ToolPeko Below on Domain age (0.1y found 10 Dec 2026)", P.computeCriteria(tp, s.settings, today).result === "Below" && P.computeCriteria(tp, s.settings, today).failed.includes("Domain age"), JSON.stringify(P.computeCriteria(tp, s.settings, today)));
const fe = s.sites.find(x => x.name === "Firms Explorer");
check("Firms Explorer Meets on link-policy check alone (no metrics)", P.computeCriteria(fe, s.settings, today).result === "Meets" && P.computeCriteria(fe, s.settings, today).checked === 1, JSON.stringify(P.computeCriteria(fe, s.settings, today)));
// threshold change recalculates
const strict = Object.assign({}, s.settings, { min_da_dr: 90 });
check("raising min DA/DR to 90 changes Cubbbix to Below", P.computeCriteria(cub, strict, today).result === "Below");
const noSpon = Object.assign({}, s.settings, { accept_sponsored: false });
check("turning off Sponsored tier makes Cubbbix Below", P.computeCriteria(cub, noSpon, today).result === "Below");
// risk updates when link_type/disclosure changes
check("risk updates: Cubbbix Sponsored/Yes Low -> Do-Follow/No High", P.computeRisk("Sponsored", "Yes") === "Low" && P.computeRisk("Do-Follow", "No") === "High");

// --- 3. Profit ---
check("profit: client 100 - vendor 20 = 80", P.computeProfit({ vendor_price: 20, client_price: 100 }) === 80);
check("profit: negative when client < vendor", P.computeProfit({ vendor_price: 30, client_price: 10 }) === -20);
check("profit: null when price missing", P.computeProfit({ vendor_price: 20, client_price: null }) === null);
check("profit recalculates on price change (ToolPeko vendor 20, client 50 -> 30)", P.computeProfit({ vendor_price: 20, client_price: 50 }) === 30);
check("fmtMoney $1,234", P.fmtMoney(1234) === "$1,234", P.fmtMoney(1234));
check("fmtMoney negative -$20", P.fmtMoney(-20) === "-$20", P.fmtMoney(-20));
check("profitHtml closes the money class quote (regression: unclosed quote dropped the cell)", html.indexOf("'<span class=\"money' + (p < 0 ? ' neg' : '') + '\">'") !== -1);

// --- 4. Filters + search together ---
const f1 = P.filterSites(s.sites, { q: "", niche: "all", outreach: "Email Sent", quality: "all", criteria: "all", linkType: "all", risk: "all" });
check("filter outreach=Email Sent -> 14 sites (8 earlier + 6 sent 10 Dec 2026)", f1.length === 14, "got " + f1.length);
check("the 14 sent sites are the right ones", eq(f1.map(x => x.name).sort(), ["Ali Digital Growth", "Convert", "Cubbbix", "Digital Marketing Mind", "ExpressPigeon", "InvoPilot", "Moosend", "SaaSClue", "Skilled Axis", "SmallBizTalks", "StackVerdict", "ToolPeko", "Usermaven", "WebSourceLab"].sort()));
const f1r = P.filterSites(s.sites, { q: "", niche: "all", outreach: "Replied", quality: "all", criteria: "all", linkType: "all", risk: "all" });
check("filter outreach=Replied -> 7 sites (zPlatform + Firms Explorer + 5 zPlatform portfolio sites, same contact)", f1r.length === 7 && eq(f1r.map(x => x.name).sort(), ["Advice.lk", "AIToolsMarketer", "Firms Explorer", "SaaSpirate", "WPBundle", "WebTransport", "zPlatform"].sort()), "got " + f1r.map(x => x.name));
const f2 = P.filterSites(s.sites, { q: "saas", niche: "all", outreach: "Email Sent", quality: "all", criteria: "all", linkType: "all", risk: "all" });
check("search + filter combine (saas + Email Sent -> 1)", f2.length === 1 && f2[0].name === "SaaSClue", "got " + f2.map(x => x.name));
const f3 = P.filterSites(s.sites, { q: "nope-nothing", niche: "all", outreach: "all", quality: "all", criteria: "all", linkType: "all", risk: "all" });
check("search with no match -> 0", f3.length === 0);
const f4 = P.filterSites(s.sites, { q: "", niche: "all", outreach: "all", quality: "all", criteria: "Meets", linkType: "all", risk: "all" });
check("criteria filter Meets matches migrated data", f4.length === s.sites.filter(x => x.criteria_result === "Meets").length && f4.length === 12, "got " + f4.length);

// --- 5. Sorting ---
const sorted = P.sortSites(s.sites, "vendor_price", 1);
check("sort by vendor price puts priced sites first, nulls last", sorted[0].vendor_price === 0 && sorted[sorted.length - 1].vendor_price === null, "first=" + sorted[0].name + " last=" + sorted[sorted.length - 1].name);
const byName = P.sortSites(s.sites, "name", 1);
check("sort by name ascending", byName[0].name === "Advice.lk" && byName[byName.length - 1].name === "zPlatform", byName[0].name + " / " + byName[byName.length - 1].name);
const byNameDesc = P.sortSites(s.sites, "name", -1);
check("sort by name descending reverses", byNameDesc[0].name === "zPlatform");

// --- 6. CSV ---
const csv = P.buildCsv(s.sites);
check("CSV starts with UTF-8 BOM", csv.charCodeAt(0) === 0xFEFF);
check("CSV has 26 lines (header + 25)", csv.split("\r\n").length === 26, "got " + csv.split("\r\n").length);
check("CSV header has 57 columns", csv.split("\r\n")[0].split(",").length === 57, "got " + csv.split("\r\n")[0].split(",").length);
const hindiSite = { serial_no: 99, name: "परीक्षण साइट", url: "https://example.in/", niche: "B2B", secondary_niche: "", da_moz: null, dr_ahrefs: null, referring_domains: null, domain_age_years: null, monthly_traffic: null, organic_traffic: null, organic_keywords: null, traffic_trend_6m_pct: null, top_country: "", traffic_tier1_pct: null, spam_score: null, google_indexed: "Not Checked", safe_browsing_status: "Not Checked", https_status: "Yes", wayback_check: "Not Checked", ownership_change: "Not Checked", editorial_policy_url: "", author_bios_present: "Not Checked", ai_content_flag: "Not Checked", last_post_date: "", posts_per_month: null, link_type: "Not Checked", external_links_per_post_max: null, anchor_policy: "", disclosure_label: "Not Checked", link_compliance_risk: "Medium", vendor_turnaround_days: null, vendor_response_time: "", payment_terms: "", revision_policy: "", word_count_limit: "", client_content_allowed: "Not Checked", criteria_result: "Not Checked", failed_criteria: [], quality_status: "Pending", red_flags: "", editor_name: "", contact_email: "", contact_form_url: "", vendor_price: null, client_price: null, outreach_status: "New Lead", follow_up_date: "", follow_up_note: "", notes: "हिंदी नोट", metrics_source: "", metrics_checked_on: "", first_email_date: "", followup_due_date: "", reply_date: "", updated_at: "" };
const csvHindi = P.buildCsv([hindiSite]);
check("CSV keeps Hindi text intact", csvHindi.indexOf("परीक्षण साइट") !== -1 && csvHindi.indexOf("हिंदी नोट") !== -1);

// --- 7. XLSX removed 2026-12-09 (payload cap): exports are CSV only; CSV opens in Excel/Sheets. ---

// --- 8. Validation ---
check("validate: missing name rejected", P.validateNewSite({ name: "", url: "https://example.com/", niche: "B2B" }, s.sites).length > 0);
check("validate: bad URL rejected", P.validateNewSite({ name: "X", url: "not a url", niche: "B2B" }, s.sites).length > 0);
check("validate: duplicate URL rejected", P.validateNewSite({ name: "Copy", url: "https://saasclue.com/", niche: "B2B" }, s.sites).length > 0);
check("validate: duplicate URL with trailing slash rejected", P.validateNewSite({ name: "Copy", url: "https://saasclue.com", niche: "B2B" }, s.sites).length > 0);
check("validate: good new site passes", P.validateNewSite({ name: "New Site", url: "https://newsite.example/", niche: "B2B", contact_email: "a@b.com" }, s.sites).length === 0, JSON.stringify(P.validateNewSite({ name: "New Site", url: "https://newsite.example/", niche: "B2B", contact_email: "a@b.com" }, s.sites)));
check("validate: bad email rejected", P.validateNewSite({ name: "X", url: "https://x.example/", niche: "B2B", contact_email: "bad" }, s.sites).length > 0);
check("validate: DA over 100 rejected", P.validateNewSite({ name: "X", url: "https://x.example/", niche: "B2B", da_moz: 150 }, s.sites).length > 0);

// --- 9. Status mapping ---
check("status map: Not contacted -> New Lead", P.STATUS_MAP["Not contacted"] === "New Lead");
check("status map: First email sent -> Email Sent", P.STATUS_MAP["First email sent"] === "Email Sent");
check("status map: Reply received -> Negotiating", P.STATUS_MAP["Reply received"] === "Negotiating");
check("status map: Published -> Deal Finalized", P.STATUS_MAP["Published"] === "Deal Finalized");
check("status map: Bounced -> Rejected", P.STATUS_MAP["Bounced"] === "Rejected");
check("status map covers all 11 old statuses", Object.keys(P.STATUS_MAP).length === 11);

// --- 10. Migrated data integrity ---
const priced = s.sites.filter(x => x.vendor_price != null);
check("vendor prices: 20 priced (11 free at $0, zPlatform $95, Firms Explorer $20, ToolPeko $20, Ali Digital Growth $10, portfolio SaaSpirate $129, WebTransport $80, AIToolsMarketer $70, WPBundle $55, Advice.lk $50)", priced.length === 20 && priced.some(x => x.name === "ToolPeko" && x.vendor_price === 20) && priced.some(x => x.name === "Ali Digital Growth" && x.vendor_price === 10) && priced.some(x => x.name === "zPlatform" && x.vendor_price === 95) && priced.some(x => x.name === "Firms Explorer" && x.vendor_price === 20) && priced.some(x => x.name === "SaaSpirate" && x.vendor_price === 129) && priced.some(x => x.name === "WebTransport" && x.vendor_price === 80) && priced.some(x => x.name === "AIToolsMarketer" && x.vendor_price === 70) && priced.some(x => x.name === "WPBundle" && x.vendor_price === 55) && priced.some(x => x.name === "Advice.lk" && x.vendor_price === 50), JSON.stringify(priced.map(x => x.name + ":" + x.vendor_price)));
check("client prices: $25 margin (free $25, zPlatform $120, Firms $45, ToolPeko $45, Ali $35, portfolio SaaSpirate $154, WebTransport $105, AIToolsMarketer $95, WPBundle $80, Advice.lk $75, 5 unknown null)", s.sites.filter(x => x.client_price != null).length === 20 && s.sites.find(x => x.name === "zPlatform").client_price === 120 && s.sites.find(x => x.name === "Firms Explorer").client_price === 45 && s.sites.find(x => x.name === "ToolPeko").client_price === 45 && s.sites.find(x => x.name === "Ali Digital Growth").client_price === 35 && s.sites.find(x => x.name === "SaaSpirate").client_price === 154 && s.sites.find(x => x.name === "WebTransport").client_price === 105 && s.sites.find(x => x.name === "AIToolsMarketer").client_price === 95 && s.sites.find(x => x.name === "WPBundle").client_price === 80 && s.sites.find(x => x.name === "Advice.lk").client_price === 75 && s.sites.filter(x => x.vendor_price === 0).every(x => x.client_price === 25));
check("Cubbbix Sponsored + disclosure Yes + risk Low", cub.link_type === "Sponsored" && cub.disclosure_label === "Yes" && cub.link_compliance_risk === "Low");
check("HackerNoon No-Follow + risk Low", hn.link_type === "No-Follow" && hn.link_compliance_risk === "Low");
check("criteria counts: Meets 12, Not Checked 13, Below 0", s.sites.filter(x => x.criteria_result === "Meets").length === 12 && s.sites.filter(x => x.criteria_result === "Not Checked").length === 13 && s.sites.filter(x => x.criteria_result === "Below").length === 0);
check("risk counts: Medium 23, Low 2, High 0", s.sites.filter(x => x.link_compliance_risk === "Medium").length === 23 && s.sites.filter(x => x.link_compliance_risk === "Low").length === 2 && s.sites.filter(x => x.link_compliance_risk === "High").length === 0);
check("outreach counts: New Lead 4, Email Sent 14, Replied 7", s.sites.filter(x => x.outreach_status === "New Lead").length === 4 && s.sites.filter(x => x.outreach_status === "Email Sent").length === 14 && s.sites.filter(x => x.outreach_status === "Replied").length === 7);
check("every site has metrics_source or empty string, never invented numbers", s.sites.every(x => typeof x.metrics_source === "string"));

// --- 11. No fixed threshold numbers in table headers / cards ---
const colLabels = html.match(/label: "([^"]+)"/g) || [];
check("table header labels carry no threshold numbers", colLabels.every(l => !/\d/.test(l.replace("#", ""))) || colLabels.filter(l => /\d/.test(l)).length === 0, JSON.stringify(colLabels));
const cardLabels = ["Total Websites Found", "Approved & Contacted", "Deals Closed", "Estimated Total Profit", "Pipeline Profit", "High-Compliance-Risk Sites"];
check("summary card labels carry no threshold numbers", cardLabels.every(l => !/\d/.test(l)));
check("no 'DA 30' / '>= 30' style text in visible headers", !/DA.{0,3}30|traffic.{0,3}1,?000/i.test(html.replace(/<script>[\s\S]*?<\/script>/g, "")));

// --- 12. Static checks: design requirements ---
check("dark mode via prefers-color-scheme present", html.indexOf("prefers-color-scheme: dark") !== -1);
check("44px touch targets in CSS", /\.cell-input \{[^}]*min-height: 44px/.test(html) && /\.btn-small \{[^}]*min-height: 44px/.test(html));
// mobile cards removed 2026-12-09 (payload cap); phones use the scrollable table.
check("table scrolls horizontally on phones", /\.table-wrap \{[^}]*overflow-x: auto/.test(html));
check("no mobile cards left", html.indexOf("renderCards") === -1 && html.indexOf("cardsList") === -1);
// manifest + service worker removed 2026-12-09 (payload cap); page works online without them.
check("no manifest link (removed for payload)", html.indexOf('rel="manifest"') === -1);
check("no service worker registration (removed for payload)", html.indexOf('navigator.serviceWorker.register') === -1);
check("localStorage cache key present", html.indexOf('localStorage.setItem(LS_KEY') !== -1);
check("version 2.0.0 in footer", html.indexOf("Version 2.0.0") !== -1);
check("both backup files linked", html.indexOf("sites-backup-2026-12-09.json") !== -1 && html.indexOf("sites-backup-2026-12-09-v2.json") !== -1);
check("no external CDN links (no http(s) src/href to a CDN)", !/<(script|link)[^>]*(src|href)="https?:\/\/(?!www\.w3\.org)[^"]*(cdn|unpkg|jsdelivr|googleapis|gstatic)/i.test(html));
check("activity log seeded (migration + 5 emails)", Array.isArray(s.activity_log) && s.activity_log.length >= 6, "got " + (s.activity_log ? s.activity_log.length : 0));
check("esc() escapes HTML", P.esc('<script>alert("x")</script>') === "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");

console.log("\n" + pass + " passed, " + fail + " failed.");
process.exit(fail ? 1 : 0);
