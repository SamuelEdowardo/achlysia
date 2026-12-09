#!/usr/bin/env node
/**
 * Achlysia Scholar — Deterministic Academic Search & DOI Verification CLI.
 * Zero external dependencies (requires Node.js 18+ with native fetch).
 *
 * Usage:
 *   node scripts/scholarly_search.mjs search --query "retrieval augmented generation" --sources openalex,arxiv --limit 5 --year-from 2022
 *   node scripts/scholarly_search.mjs verify --doi "10.1038/s41586-021-03819-2"
 */

const REQUEST_TIMEOUT_MS = 15000;

function getUserAgent() {
  const mailto = process.env.ACHLYSIA_MAILTO ? `; mailto:${process.env.ACHLYSIA_MAILTO}` : "";
  return `AchlysiaScholar/1.0 (https://github.com/achlysia/achlysia${mailto})`;
}

function printHelp() {
  console.log(`Achlysia Scholar CLI (Node.js zero-dependency)

Commands:
  search   Search open scholarly databases (OpenAlex, Crossref, arXiv, Europe PMC)
  verify   Verify a specific DOI against Crossref and OpenAlex

Search Options:
  --query <text>        Search query (required)
  --sources <list>      Comma-separated: openalex,crossref,arxiv,europepmc (default: openalex,arxiv)
  --limit <n>           Results per source, 1-25 (default: 5)
  --year-from <YYYY>    Filter minimum publication year
  --year-to <YYYY>      Filter maximum publication year
  --oa-only             Prefer/filter Open Access works where supported
  --format <fmt>        json | markdown (default: json)

Verify Options:
  --doi <doi>           DOI string or https://doi.org/... URL (required)
  --format <fmt>        json | markdown (default: json)

Environment:
  ACHLYSIA_MAILTO       Optional contact email for OpenAlex/Crossref polite pool
`);
}

function parseArgs(argv) {
  const args = argv.slice(2);
  if (args.length === 0 || args.includes("--help") || args.includes("-h")) {
    return { command: "help" };
  }
  const command = args[0];
  const opts = {
    sources: ["openalex", "arxiv"],
    limit: 5,
    oaOnly: false,
    format: "json",
  };
  for (let i = 1; i < args.length; i++) {
    const flag = args[i];
    const next = args[i + 1];
    switch (flag) {
      case "--query":
        opts.query = next;
        i++;
        break;
      case "--doi":
        opts.doi = next;
        i++;
        break;
      case "--sources":
        opts.sources = (next || "")
          .split(",")
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean);
        i++;
        break;
      case "--limit":
        opts.limit = Math.max(1, Math.min(25, Number.parseInt(next, 10) || 5));
        i++;
        break;
      case "--year-from":
        opts.yearFrom = Number.parseInt(next, 10) || undefined;
        i++;
        break;
      case "--year-to":
        opts.yearTo = Number.parseInt(next, 10) || undefined;
        i++;
        break;
      case "--oa-only":
        opts.oaOnly = true;
        break;
      case "--format":
        opts.format = (next || "json").toLowerCase();
        i++;
        break;
      default:
        throw new Error(`Unknown flag: ${flag}`);
    }
  }
  return { command, opts };
}

function normalizeDoi(raw) {
  if (!raw) return null;
  return raw
    .trim()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, "")
    .replace(/^doi:\s*/i, "");
}

async function fetchWithTimeout(url, accept, asJson) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error("Request timeout")), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": getUserAgent(),
        Accept: accept,
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} ${res.statusText}`);
    }
    return asJson ? await res.json() : await res.text();
  } finally {
    clearTimeout(timer);
  }
}

function fetchJson(url) {
  return fetchWithTimeout(url, "application/json", true);
}

function fetchText(url) {
  return fetchWithTimeout(url, "application/atom+xml, application/xml, text/xml", false);
}

function reconstructOpenAlexAbstract(invertedIndex) {
  if (!invertedIndex || typeof invertedIndex !== "object") return null;
  const words = [];
  for (const [word, positions] of Object.entries(invertedIndex)) {
    if (!Array.isArray(positions)) continue;
    for (const pos of positions) {
      if (Number.isInteger(pos) && pos >= 0 && pos < 50000) {
        words[pos] = word;
      }
    }
  }
  const text = words.filter(Boolean).join(" ").trim();
  return text || null;
}

function decodeXmlEntities(text) {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function extractXmlTag(block, tag) {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "i");
  const m = block.match(re);
  return m ? decodeXmlEntities(m[1]) : null;
}

function isPreprintVenueOrType(type, venue, sourceCode) {
  const haystack = `${type || ""} ${venue || ""} ${sourceCode || ""}`.toLowerCase();
  return /\b(preprint|posted-content|ppr|arxiv|biorxiv|medrxiv|preprints\.org|research square|chemrxiv|ssrn)\b/.test(
    haystack
  );
}

async function searchOpenAlex(opts) {
  const params = new URLSearchParams({
    search: opts.query,
    "per-page": String(opts.limit),
  });
  const filters = [];
  if (opts.yearFrom && opts.yearTo) {
    filters.push(`publication_year:${opts.yearFrom}-${opts.yearTo}`);
  } else if (opts.yearFrom) {
    filters.push(`from_publication_date:${opts.yearFrom}-01-01`);
  } else if (opts.yearTo) {
    filters.push(`to_publication_date:${opts.yearTo}-12-31`);
  }
  if (opts.oaOnly) {
    filters.push("is_oa:true");
  }
  if (filters.length > 0) {
    params.set("filter", filters.join(","));
  }
  if (process.env.ACHLYSIA_MAILTO) {
    params.set("mailto", process.env.ACHLYSIA_MAILTO);
  }

  const data = await fetchJson(`https://api.openalex.org/works?${params.toString()}`);
  return (data.results || []).map((w) => {
    const authors = (w.authorships || [])
      .map((a) => a?.author?.display_name)
      .filter(Boolean);
    const doi = normalizeDoi(w.doi);
    const venue = w.primary_location?.source?.display_name || null;
    const isPreprint = isPreprintVenueOrType(w.type, venue, "");
    return {
      source: "openalex",
      title: w.title || null,
      authors,
      year: w.publication_year || null,
      type: w.type || null,
      venue,
      doi,
      url: w.doi || w.id || null,
      oaPdfUrl: w.best_oa_location?.pdf_url || w.open_access?.oa_url || null,
      isOpenAccess: Boolean(w.open_access?.is_oa),
      citedByCount: w.cited_by_count ?? null,
      isRetracted: Boolean(w.is_retracted),
      abstract: reconstructOpenAlexAbstract(w.abstract_inverted_index),
      verificationStatus: isPreprint ? "VERIFIED_PREPRINT" : "VERIFIED_API",
    };
  });
}

async function searchCrossref(opts) {
  const params = new URLSearchParams({
    query: opts.query,
    rows: String(opts.limit),
  });
  const filters = [];
  if (opts.yearFrom) filters.push(`from-pub-date:${opts.yearFrom}`);
  if (opts.yearTo) filters.push(`until-pub-date:${opts.yearTo}`);
  if (filters.length > 0) {
    params.set("filter", filters.join(","));
  }

  const data = await fetchJson(`https://api.crossref.org/works?${params.toString()}`);
  return (data.message?.items || []).map((item) => mapCrossrefItem(item));
}

function mapCrossrefItem(item) {
  const authors = (item.author || [])
    .map((a) => [a.given, a.family].filter(Boolean).join(" ").trim())
    .filter(Boolean);
  const dateParts =
    item.published?.["date-parts"]?.[0] ||
    item["published-print"]?.["date-parts"]?.[0] ||
    item["published-online"]?.["date-parts"]?.[0] ||
    [];
  const updates = item["update-to"] || [];
  const isRetracted = updates.some((u) =>
    String(u.type || "").toLowerCase().includes("retract")
  );
  const rawAbstract = item.abstract
    ? decodeXmlEntities(item.abstract.replace(/<[^>]+>/g, " "))
    : null;
  const venue = Array.isArray(item["container-title"])
    ? item["container-title"][0] || null
    : item["container-title"] || null;
  const isPreprint = isPreprintVenueOrType(item.type, venue, item.institution?.[0]?.name);
  return {
    source: "crossref",
    title: Array.isArray(item.title) ? item.title[0] : item.title || null,
    authors,
    year: dateParts[0] || null,
    type: item.type || null,
    venue,
    doi: normalizeDoi(item.DOI),
    url: item.URL || (item.DOI ? `https://doi.org/${item.DOI}` : null),
    oaPdfUrl: null,
    isOpenAccess: null,
    citedByCount: item["is-referenced-by-count"] ?? null,
    isRetracted,
    abstract: rawAbstract,
    verificationStatus: isPreprint ? "VERIFIED_PREPRINT" : "VERIFIED_API",
  };
}

function formatArxivQuery(rawQuery) {
  const trimmed = rawQuery.trim();
  if (/\b(AND|OR|ANDNOT)\b/.test(trimmed) || /^(ti|au|abs|cat|all):/i.test(trimmed)) {
    return trimmed;
  }
  const terms = trimmed.split(/\s+/).filter(Boolean);
  if (terms.length <= 1) return `all:${trimmed}`;
  return terms.map((t) => `all:${t}`).join(" AND ");
}

async function searchArxiv(opts) {
  const params = new URLSearchParams({
    search_query: formatArxivQuery(opts.query),
    start: "0",
    max_results: String(opts.limit),
  });
  const xml = await fetchText(`https://export.arxiv.org/api/query?${params.toString()}`);
  const entries = xml.match(/<entry>[\s\S]*?<\/entry>/g) || [];
  const results = [];
  for (const entry of entries) {
    const idUrl = extractXmlTag(entry, "id");
    const title = extractXmlTag(entry, "title");
    const summary = extractXmlTag(entry, "summary");
    const published = extractXmlTag(entry, "published");
    const year = published ? Number.parseInt(published.slice(0, 4), 10) : null;
    if (opts.yearFrom && year && year < opts.yearFrom) continue;
    if (opts.yearTo && year && year > opts.yearTo) continue;

    const authorMatches = [...entry.matchAll(/<author>\s*<name>([\s\S]*?)<\/name>/g)];
    const authors = authorMatches.map((m) => decodeXmlEntities(m[1]));
    const pdfMatch = entry.match(/<link[^>]*title="pdf"[^>]*href="([^"]+)"/i);
    const doi = extractXmlTag(entry, "arxiv:doi");
    results.push({
      source: "arxiv",
      title,
      authors,
      year,
      type: "preprint",
      venue: "arXiv",
      doi: normalizeDoi(doi),
      arxivId: idUrl ? idUrl.split("/abs/")[1] || idUrl : null,
      url: idUrl,
      oaPdfUrl: pdfMatch ? pdfMatch[1] : null,
      isOpenAccess: true,
      citedByCount: null,
      isRetracted: false,
      abstract: summary,
      verificationStatus: "VERIFIED_PREPRINT",
    });
  }
  return results;
}

async function searchEuropePmc(opts) {
  let query = opts.query;
  if (opts.yearFrom || opts.yearTo) {
    const from = opts.yearFrom || 1900;
    const to = opts.yearTo || new Date().getFullYear();
    query = `(${query}) AND (PUB_YEAR:[${from} TO ${to}])`;
  }
  if (opts.oaOnly) {
    query = `(${query}) AND (OPEN_ACCESS:y)`;
  }
  const params = new URLSearchParams({
    query,
    resultType: "core",
    pageSize: String(opts.limit),
    format: "json",
  });
  const data = await fetchJson(
    `https://www.ebi.ac.uk/europepmc/webservices/rest/search?${params.toString()}`
  );
  return (data.resultList?.result || []).map((r) => {
    const pubTypes = Array.isArray(r.pubTypeList?.pubType)
      ? r.pubTypeList.pubType.join(", ")
      : r.pubType || "";
    const venue =
      r.journalTitle ||
      r.journalInfo?.journal?.title ||
      r.bookOrReportDetails?.publisher ||
      (r.source === "PPR" ? "Preprint Repository" : null);
    const isPreprint = isPreprintVenueOrType(pubTypes, venue, r.source);
    const authors = r.authorString
      ? r.authorString.split(",").map((s) => s.trim()).filter(Boolean)
      : [];
    const oaPdfUrl = r.pmcid
      ? `https://europepmc.org/backend/ptpmcrender.fcgi?accid=${r.pmcid}&blobtype=pdf`
      : null;
    return {
      source: "europepmc",
      title: r.title || null,
      authors,
      year: r.pubYear ? Number.parseInt(r.pubYear, 10) : null,
      type: pubTypes || null,
      venue,
      doi: normalizeDoi(r.doi),
      pmid: r.pmid || null,
      pmcid: r.pmcid || null,
      url: r.doi
        ? `https://doi.org/${normalizeDoi(r.doi)}`
        : r.pmcid
          ? `https://europepmc.org/article/PMC/${r.pmcid.replace(/^PMC/i, "")}`
          : null,
      oaPdfUrl,
      isOpenAccess: r.isOpenAccess === "Y",
      citedByCount: r.citedByCount ?? null,
      isRetracted: false,
      abstract: r.abstractText
        ? decodeXmlEntities(r.abstractText.replace(/<[^>]+>/g, " "))
        : null,
      verificationStatus: isPreprint ? "VERIFIED_PREPRINT" : "VERIFIED_API",
    };
  });
}

async function verifyDoi(rawDoi) {
  const doi = normalizeDoi(rawDoi);
  if (!doi) throw new Error("Invalid or empty DOI.");

  const checks = { doi, crossref: null, openalex: null, errors: [] };

  await Promise.all([
    fetchJson(`https://api.crossref.org/works/${encodeURIComponent(doi)}`)
      .then((d) => {
        checks.crossref = mapCrossrefItem(d.message);
      })
      .catch((err) => checks.errors.push({ source: "crossref", error: err.message })),
    fetchJson(`https://api.openalex.org/works/https://doi.org/${encodeURIComponent(doi)}`)
      .then((w) => {
        checks.openalex = {
          title: w.title || null,
          year: w.publication_year || null,
          venue: w.primary_location?.source?.display_name || null,
          isOpenAccess: Boolean(w.open_access?.is_oa),
          oaPdfUrl: w.best_oa_location?.pdf_url || w.open_access?.oa_url || null,
          isRetracted: Boolean(w.is_retracted),
          citedByCount: w.cited_by_count ?? null,
        };
      })
      .catch((err) => checks.errors.push({ source: "openalex", error: err.message })),
  ]);

  const verified = Boolean(checks.crossref || checks.openalex);
  const isRetracted = Boolean(checks.crossref?.isRetracted || checks.openalex?.isRetracted);
  return {
    doi,
    verified,
    isRetracted,
    verificationStatus: verified ? "VERIFIED_API" : "UNVERIFIED",
    crossref: checks.crossref,
    openalex: checks.openalex,
    errors: checks.errors,
  };
}

function toMarkdown(payload) {
  if ("doi" in payload && "verified" in payload) {
    const primary = payload.crossref || payload.openalex || {};
    return [
      `### DOI Verification: \`${payload.doi}\``,
      `- **Status:** ${payload.verificationStatus}${payload.isRetracted ? " (RETRACTED WARNING)" : ""}`,
      `- **Title:** ${primary.title || "[N/A]"}`,
      `- **Year:** ${primary.year || "[N/A]"}`,
      `- **Venue:** ${primary.venue || "[N/A]"}`,
      `- **OA PDF:** ${payload.openalex?.oaPdfUrl || "None reported"}`,
    ].join("\n");
  }

  const lines = [
    `### Scholar Search Results for \`${payload.query}\``,
    `- **Sources queried:** ${payload.sourcesQueried.join(", ")}`,
    `- **Total results:** ${payload.results.length}`,
    "",
    "| Title | First Author | Year | Venue | DOI / ID | Verification |",
    "|---|---|---|---|---|---|",
  ];
  for (const r of payload.results) {
    const firstAuthor = r.authors?.[0] ? `${r.authors[0]}${r.authors.length > 1 ? " et al." : ""}` : "N/A";
    const id = r.doi || r.arxivId || r.pmcid || r.pmid || "N/A";
    const title = (r.title || "Untitled").replace(/\|/g, "\\|");
    const venue = (r.venue || r.type || "N/A").replace(/\|/g, "\\|");
    lines.push(
      `| ${title} | ${firstAuthor} | ${r.year || "N/A"} | ${venue} | ${id} | ${r.verificationStatus}${r.isRetracted ? " (RETRACTED)" : ""} |`
    );
  }
  if (payload.errors.length > 0) {
    lines.push("", "**Errors:**");
    for (const e of payload.errors) {
      lines.push(`- \`${e.source}\`: ${e.error}`);
    }
  }
  return lines.join("\n");
}

async function main() {
  const { command, opts } = parseArgs(process.argv);
  if (command === "help") {
    printHelp();
    return;
  }

  if (command === "verify") {
    if (!opts.doi) throw new Error("--doi is required for verify.");
    const result = await verifyDoi(opts.doi);
    if (opts.format === "markdown") {
      console.log(toMarkdown(result));
    } else {
      console.log(JSON.stringify(result, null, 2));
    }
    if (!result.verified) process.exitCode = 2;
    return;
  }

  if (command === "search") {
    if (!opts.query) throw new Error("--query is required for search.");
    const runners = {
      openalex: searchOpenAlex,
      crossref: searchCrossref,
      arxiv: searchArxiv,
      europepmc: searchEuropePmc,
    };

    const results = [];
    const errors = [];
    await Promise.all(
      opts.sources.map(async (src) => {
        const fn = runners[src];
        if (!fn) {
          errors.push({ source: src, error: `Unsupported source "${src}".` });
          return;
        }
        try {
          const items = await fn(opts);
          results.push(...items);
        } catch (err) {
          errors.push({ source: src, error: err?.message || String(err) });
        }
      })
    );

    const payload = {
      query: opts.query,
      sourcesQueried: opts.sources,
      timestamp: new Date().toISOString(),
      results,
      errors,
    };

    if (opts.format === "markdown") {
      console.log(toMarkdown(payload));
    } else {
      console.log(JSON.stringify(payload, null, 2));
    }

    if (results.length === 0 && errors.length === opts.sources.length) {
      process.exitCode = 2;
    }
    return;
  }

  throw new Error(`Unknown command: ${command}`);
}

main().catch((err) => {
  console.error(JSON.stringify({ error: err?.message || String(err) }));
  process.exitCode = 1;
});
