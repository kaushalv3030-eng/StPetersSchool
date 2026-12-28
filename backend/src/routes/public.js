"use strict";

const { sendJson, parsePagination, projectFields } = require("../http");

const PUBLIC_CACHE = "public, max-age=300, stale-while-revalidate=600";

const RESULT_FIELDS = ["academic_year", "class_name", "appeared", "passed", "pass_percentage", "achievements", "achievements_kn"];
const CIRCULAR_FIELDS = ["id", "title", "title_kn", "body", "body_kn", "published_at"];

function handlePublicRoutes(req, res, urlObj, db, config) {
  const pathname = urlObj.pathname;

  if (req.method === "GET" && pathname === "/api/health") {
    sendJson(req, res, config, 200, { status: "ok", service: "st-peters-staff-api" }, { cacheControl: PUBLIC_CACHE });
    return true;
  }

  if (req.method === "GET" && pathname === "/api/public/results") {
    const yearFilter = (urlObj.searchParams.get("year") || "").trim();
    const { page, limit, offset } = parsePagination(urlObj.searchParams);
    const whereClause = yearFilter ? "WHERE published = 1 AND academic_year = ?" : "WHERE published = 1";
    const total = yearFilter
      ? db.prepare("SELECT COUNT(*) AS cnt FROM public_results_summary " + whereClause).get(yearFilter).cnt
      : db.prepare("SELECT COUNT(*) AS cnt FROM public_results_summary " + whereClause).get().cnt;

    const query = "SELECT academic_year, class_name, appeared, passed, pass_percentage, achievements, achievements_kn FROM public_results_summary " +
      whereClause + " ORDER BY academic_year DESC, class_name ASC LIMIT ? OFFSET ?";
    const rows = yearFilter
      ? db.prepare(query).all(yearFilter, limit, offset)
      : db.prepare(query).all(limit, offset);

    sendJson(
      req,
      res,
      config,
      200,
      {
        items: projectFields(rows, urlObj.searchParams.get("fields"), RESULT_FIELDS),
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit))
      },
      { cacheControl: PUBLIC_CACHE }
    );
    return true;
  }

  if (req.method === "GET" && pathname === "/api/public/circulars") {
    const { page, limit, offset } = parsePagination(urlObj.searchParams);
    const total = db.prepare("SELECT COUNT(*) AS cnt FROM circulars WHERE status = 'PUBLISHED'").get().cnt;
    const rows = db.prepare(
      "SELECT id, title, title_kn, body, body_kn, published_at FROM circulars WHERE status = 'PUBLISHED' ORDER BY published_at DESC, id DESC LIMIT ? OFFSET ?"
    ).all(limit, offset);

    sendJson(
      req,
      res,
      config,
      200,
      {
        items: projectFields(rows, urlObj.searchParams.get("fields"), CIRCULAR_FIELDS),
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit))
      },
      { cacheControl: PUBLIC_CACHE }
    );
    return true;
  }

  return false;
}

module.exports = {
  handlePublicRoutes
};
