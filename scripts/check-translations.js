"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");

const DATA_FILES = [
  "data/translations.js",
  "data/contacts.js",
  "data/home.js",
  "data/history.js",
  "data/results.js",
  "data/events.js",
  "data/faculty.js"
];

const errors = [];
const warnings = [];

function addError(msg) {
  errors.push(msg);
}

function addWarning(msg) {
  warnings.push(msg);
}

function isNonEmptyString(val) {
  return typeof val === "string" && val.trim().length > 0;
}

function checkPair(label, item, enKey, knKey) {
  const enVal = item && item[enKey];
  const knVal = item && item[knKey];
  if (isNonEmptyString(enVal) && !isNonEmptyString(knVal)) {
    addError(label + ": missing or empty Kannada field \"" + knKey + "\"");
  }
  if (isNonEmptyString(knVal) && !isNonEmptyString(enVal)) {
    addError(label + ": missing or empty English field \"" + enKey + "\"");
  }
  if (isNonEmptyString(knVal) && /\[Placeholder/i.test(knVal)) {
    addError(label + ": untranslated [Placeholder] tag inside \"" + knKey + "\"");
  }
  if (isNonEmptyString(enVal) && /\[Placeholder/i.test(enVal)) {
    addWarning(label + ": English placeholder remaining in \"" + enKey + "\"");
  }
}

const sandbox = { window: {} };
sandbox.window.window = sandbox.window;
const ctx = vm.createContext(sandbox);

for (const relPath of DATA_FILES) {
  const absPath = path.join(ROOT, relPath);
  if (!fs.existsSync(absPath)) {
    addError("Missing required data file: " + relPath);
    continue;
  }
  vm.runInContext(fs.readFileSync(absPath, "utf8"), ctx, { filename: relPath });
}

const data = sandbox.window.SCHOOL_DATA || {};
const translations = data.translations || {};
const enMap = translations.en || {};
const knMap = translations.kn || {};

const allLangKeys = new Set([...Object.keys(enMap), ...Object.keys(knMap)]);
for (const key of allLangKeys) {
  if (!isNonEmptyString(enMap[key])) {
    addError("translations.en missing or empty key: \"" + key + "\"");
  }
  if (!isNonEmptyString(knMap[key])) {
    addError("translations.kn missing or empty key: \"" + key + "\"");
  }
  if (isNonEmptyString(knMap[key]) && /\[Placeholder/i.test(knMap[key])) {
    addError("translations.kn contains [Placeholder] tag for key: \"" + key + "\"");
  }
  if (isNonEmptyString(enMap[key]) && /\[Placeholder/i.test(enMap[key])) {
    addWarning("translations.en placeholder remaining for key: \"" + key + "\"");
  }
}

const htmlFiles = fs.readdirSync(ROOT).filter((f) => f.endsWith(".html")).sort();
const htmlI18nRegex = /\bdata-i18n(?:-alt|-aria-label)?="([^"]+)"/g;
const pageRegex = /<body[^>]*\bdata-page="([^"]+)"/;

for (const file of htmlFiles) {
  const html = fs.readFileSync(path.join(ROOT, file), "utf8");
  let match;
  while ((match = htmlI18nRegex.exec(html)) !== null) {
    const key = match[1];
    if (!isNonEmptyString(enMap[key]) || !isNonEmptyString(knMap[key])) {
      addError(file + ": data-i18n key \"" + key + "\" missing in translations");
    }
  }
  const pageMatch = html.match(pageRegex);
  if (pageMatch) {
    const docKey = "docTitle." + pageMatch[1];
    if (!isNonEmptyString(enMap[docKey]) || !isNonEmptyString(knMap[docKey])) {
      addError(file + ": missing \"" + docKey + "\" in translations");
    }
  }
}

if (data.contacts) {
  checkPair("contacts", data.contacts, "fullAddress", "fullAddressKn");
  checkPair("contacts", data.contacts, "officeHours", "officeHoursKn");
}

if (data.history) {
  checkPair("history", data.history, "intro", "introKn");
  checkPair("history", data.history, "recordNote", "recordNoteKn");
  (data.history.milestones || []).forEach((m, i) => {
    const tag = "history.milestones[" + i + "]";
    checkPair(tag, m, "year", "yearKn");
    checkPair(tag, m, "title", "titleKn");
    checkPair(tag, m, "description", "descriptionKn");
    checkPair(tag, m, "photoAlt", "photoAltKn");
    if (m.caption || m.captionKn) {
      checkPair(tag, m, "caption", "captionKn");
    }
  });
  (data.history.founders || []).forEach((p, pi) => {
    const pTag = "history.founders[" + pi + "]";
    checkPair(pTag, p, "era", "eraKn");
    checkPair(pTag, p, "name", "nameKn");
    checkPair(pTag, p, "role", "roleKn");
    checkPair(pTag, p, "note", "noteKn");
    if (p.photoAlt || p.photoAltKn) {
      checkPair(pTag, p, "photoAlt", "photoAltKn");
    }
  });
  (data.history.fastFacts || []).forEach((f, fi) => {
    const fTag = "history.fastFacts[" + fi + "]";
    checkPair(fTag, f, "label", "labelKn");
    checkPair(fTag, f, "value", "valueKn");
    checkPair(fTag, f, "note", "noteKn");
  });
  (data.history.infrastructure || []).forEach((inf, ii) => {
    const iTag = "history.infrastructure[" + ii + "]";
    checkPair(iTag, inf, "title", "titleKn");
    checkPair(iTag, inf, "metric", "metricKn");
    checkPair(iTag, inf, "detail", "detailKn");
  });
  if (data.history.enrollment) {
    const e = data.history.enrollment;
    checkPair("history.enrollment", e, "ratioDisplay", "ratioDisplayKn");
    checkPair("history.enrollment", e, "staffBreakdown", "staffBreakdownKn");
    checkPair("history.enrollment", e, "boysSummary", "boysSummaryKn");
    checkPair("history.enrollment", e, "girlsSummary", "girlsSummaryKn");
    checkPair("history.enrollment", e, "ratioFootnote", "ratioFootnoteKn");
  }
}

if (data.results) {
  checkPair("results", data.results, "privacyNotice", "privacyNoticeKn");
  if (data.results.overallKpis) {
    checkPair("results.overallKpis", data.results.overallKpis, "cumulativePassed", "cumulativePassedKn");
    checkPair("results.overallKpis", data.results.overallKpis, "averagePassRate", "averagePassRateKn");
    checkPair("results.overallKpis", data.results.overallKpis, "highestYearLabel", "highestYearLabelKn");
  }
  if (data.results.meritDistribution) {
    checkPair("results.meritDistribution", data.results.meritDistribution, "totalPassedFourYears", "totalPassedFourYearsKn");
    (data.results.meritDistribution.tiers || []).forEach((t, ti) => {
      const tTag = "results.meritDistribution.tiers[" + ti + "]";
      checkPair(tTag, t, "label", "labelKn");
      checkPair(tTag, t, "shortLabel", "shortLabelKn");
      checkPair(tTag, t, "count", "countKn");
    });
  }
  (data.results.holisticHighlights || []).forEach((h, hi) => {
    const hTag = "results.holisticHighlights[" + hi + "]";
    checkPair(hTag, h, "title", "titleKn");
    checkPair(hTag, h, "description", "descriptionKn");
  });
  (data.results.years || []).forEach((y, yi) => {
    const yTag = "results.years[" + yi + "]";
    checkPair(yTag, y, "label", "labelKn");
    if (y.currentBadge || y.currentBadgeKn) {
      checkPair(yTag, y, "currentBadge", "currentBadgeKn");
    }
    checkPair(yTag, y, "statusLabel", "statusLabelKn");
    if (y.yoyDelta || y.yoyDeltaKn) {
      checkPair(yTag, y, "yoyDelta", "yoyDeltaKn");
    }
    (y.rows || []).forEach((r, ri) => {
      const rTag = yTag + ".rows[" + ri + "]";
      checkPair(rTag, r, "className", "classNameKn");
      checkPair(rTag, r, "subjectStrengths", "subjectStrengthsKn");
      checkPair(rTag, r, "meritSummary", "meritSummaryKn");
    });
  });
}

const catLabels = data.eventCategoryLabels || {};
(data.eventCategories || []).forEach((cat) => {
  const entry = catLabels[cat];
  if (!entry || !isNonEmptyString(entry.en) || !isNonEmptyString(entry.kn)) {
    addError("eventCategoryLabels missing en/kn for category \"" + cat + "\"");
  }
});

(data.events || []).forEach((ev, ei) => {
  const eTag = "events[" + ei + "](" + ev.id + ")";
  checkPair(eTag, ev, "category", "categoryKn");
  checkPair(eTag, ev, "dateDisplay", "dateDisplayKn");
  checkPair(eTag, ev, "title", "titleKn");
  checkPair(eTag, ev, "description", "descriptionKn");
  checkPair(eTag, ev, "coverAlt", "coverAltKn");
  (ev.photos || []).forEach((ph, pi) => {
    const pTag = eTag + ".photos[" + pi + "]";
    checkPair(pTag, ph, "alt", "altKn");
    checkPair(pTag, ph, "caption", "captionKn");
  });
});

(data.faculty || []).forEach((f, fi) => {
  const fTag = "faculty[" + fi + "](" + f.id + ")";
  checkPair(fTag, f, "name", "nameKn");
  checkPair(fTag, f, "designation", "designationKn");
  checkPair(fTag, f, "photoAlt", "photoAltKn");
  checkPair(fTag, f, "experience", "experienceKn");
  checkPair(fTag, f, "subjectsTaught", "subjectsTaughtKn");
  (f.qualifications || []).forEach((q, qi) => {
    const qTag = fTag + ".qualifications[" + qi + "]";
    checkPair(qTag, q, "degree", "degreeKn");
    checkPair(qTag, q, "institution", "institutionKn");
    checkPair(qTag, q, "year", "yearKn");
    checkPair(qTag, q, "specialisation", "specialisationKn");
  });
});

if (data.home && data.home.featuredVideo) {
  const hv = data.home.featuredVideo;
  checkPair("home.featuredVideo", hv, "heading", "headingKn");
  checkPair("home.featuredVideo", hv, "subtitle", "subtitleKn");
  checkPair("home.featuredVideo", hv, "overlayEyebrow", "overlayEyebrowKn");
  checkPair("home.featuredVideo", hv, "overlayTitle", "overlayTitleKn");
  checkPair("home.featuredVideo", hv, "playAria", "playAriaKn");
  checkPair("home.featuredVideo", hv, "caption", "captionKn");
  checkPair("home.featuredVideo", hv, "missingNote", "missingNoteKn");
  checkPair("home.featuredVideo", hv, "posterAlt", "posterAltKn");
}

console.log(
  "Checked",
  htmlFiles.length,
  "HTML files,",
  Object.keys(enMap).length,
  "en/kn translation keys, and",
  DATA_FILES.length,
  "data modules."
);

if (warnings.length > 0) {
  console.log("\nPlaceholder warnings (" + warnings.length + "):");
  warnings.forEach((w) => console.log("  WARN:", w));
}

if (errors.length > 0) {
  console.error("\nTranslation validation FAILED with " + errors.length + " error(s):");
  errors.forEach((e) => console.error("  ERR:", e));
  process.exit(1);
}

console.log("\nPASS: All bilingual keys and data records are complete.");
