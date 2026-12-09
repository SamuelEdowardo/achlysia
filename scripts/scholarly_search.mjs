#!/usr/bin/env node
/**
 * Achlysia Scholar v2.0.0 — Deterministic Academic Search, DOI Verification,
 * Citation Chaining, and BibTeX/RIS Export CLI & Library.
 * Zero external dependencies (requires Node.js 18+ with native fetch).
 */

import path from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_TIMEOUT_MS = 15000;

export function getUserAgent() {
  const mailto = process.env.ACHLYSIA_MAILTO ? `; mailto:${process.env.ACHLYSIA_MAILTO}` : "";
  return `AchlysiaScholar/2.0.0 (https://github.com/SamuelEdowardo/achlysia${mailto})`;
}

export function printHelp() {
  console.log(`Achlysia Scholar CLI v2.0.0 (Node.js zero-dependency)

Commands:
  search     Search open scholarly APIs (OpenAlex, Crossref, arXiv, Europe PMC, PubMed)
  verify     Verify a specific DOI against Crossref and OpenAlex
  citations  Trace forward (cited-by) and backward (references) citations via OpenAlex

Search Options:
  --query <text>          Search query (required)
  --sources <list>        Comma-separated: openalex,crossref,arxiv,europepmc,pubmed (default: openalex,arxiv)
  --limit <n>             Results per source, 1-25 (default: 5)
  --year-from <YYYY>      Filter minimum publication year
  --year-to <YYYY>        Filter maximum publication year
  --sort <mode>           relevance | citations | recent (default: relevance)
  --oa-only               Filter Open Access works where supported
  --timeout <ms>          Request timeout in ms, 1000-60000 (default: 15000)
  --format <fmt>          json | markdown | bibtex | ris (default: json)

Verify Options:
  --doi <doi>             DOI string or https://doi.org/... URL (required)
  --timeout <ms>          Request timeout in ms (default: 15000)
  --format <fmt>          json | markdown | bibtex | ris (default: json)

Citations Options:
  --doi <doi>             Seed DOI to trace via OpenAlex (required)
  --direction <dir>       both | cited-by | references (default: both)
  --limit <n>             Max works per direction, 1-25 (default: 5)
  --timeout <ms>          Request timeout in ms (default: 15000)
  --format <fmt>          json | markdown | bibtex | ris (default: json)

Environment:
  ACHLYSIA_MAILTO         Optional contact email for OpenAlex/Crossref polite pool
`);
}

export function parseArgs(argv) {
  const args = argv.slice(2);
  if (args.length === 0 || args.includes("--help") || args.includes("-h")) {
    return { command: "help", opts: {} };
  }
  const command = args[0];
  const opts = {
    sources: ["openalex", "arxiv"],
    limit: 5,
    oaOnly: false,
    sort: "relevance",
    direction: "both",
    timeoutMs: DEFAULT_TIMEOUT_MS,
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
      case "--sort": {
        const sortVal = (next || "relevance").toLowerCase();
        if (!["relevance", "citations", "recent"].includes(sortVal)) {
          throw new Error(`Unsupported --sort value: ${next}`);
        }
        opts.sort = sortVal;
        i++;
        break;
      }
      case "--direction": {
        const dirVal = (next || "both").toLowerCase();
        if (!["both", "cited-by", "references"].includes(dirVal)) {
          throw new Error(`Unsupported --direction value: ${next}`);
        }
        opts.direction = dirVal;
        i++;
        break;
      }
      case "--timeout":
        opts.timeoutMs = Math.max(
          1000,
          Math.min(60000, Number.parseInt(next, 10) || DEFAULT_TIMEOUT_MS)
        );
        i++;
        break;
      case "--oa-only":
        opts.oaOnly = true;
        break;
      case "--format": {
        const fmt = (next || "json").toLowerCase();
        if (!["json", "markdown", "bibtex", "ris"].includes(fmt)) {
          throw new Error(`Unsupported --format value: ${next}`);
        }
        opts.format = fmt;
        i++;
        break;
      }
      default:
        throw new Error(`Unknown flag: ${flag}`);
    }
  }
  return { command, opts };
}

export function normalizeDoi(raw) {
  if (!raw) return null;
  return raw
    .trim()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, "")
    .replace(/^doi:\s*/i, "");
}

async function fetchWithTimeout(url, accept, asJson, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error("Request timeout")), timeoutMs);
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

function fetchJson(url, timeoutMs) {
  return fetchWithTimeout(url, "application/json", true, timeoutMs);
}

function fetchText(url, timeoutMs) {
  return fetchWithTimeout(url, "application/atom+xml, application/xml, text/xml", false, timeoutMs);
}

export function reconstructOpenAlexAbstract(invertedIndex) {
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

export function decodeXmlEntities(text) {
  return String(text || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function extractXmlTag(block, tag) {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "i");
  const m = block.match(re);
  return m ? decodeXmlEntities(m[1].replace(/<[^>]+>/g, " ")) : null;
}

export function extractAllXmlTags(block, tag) {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "gi");
  return [...block.matchAll(re)].map((m) =>
    decodeXmlEntities(m[1].replace(/<[^>]+>/g, " "))
  );
}

export function isPreprintVenueOrType(type, venue, sourceCode) {
  const haystack = `${type || ""} ${venue || ""} ${sourceCode || ""}`.toLowerCase();
  return /\b(preprint|posted-content|ppr|arxiv|biorxiv|medrxiv|preprints\.org|research square|chemrxiv|ssrn)\b/.test(
    haystack
  );
}

export function formatArxivQuery(rawQuery) {
  const trimmed = rawQuery.trim();
  if (/\b(AND|OR|ANDNOT)\b/.test(trimmed) || /^(ti|au|abs|cat|all):/i.test(trimmed)) {
    return trimmed;
  }
  const terms = trimmed.split(/\s+/).filter(Boolean);
  if (terms.length <= 1) return `all:${trimmed}`;
  return terms.map((t) => `all:${t}`).join(" AND ");
}

export function mapOpenAlexWork(w) {
  const authors = (w.authorships || [])
    .map((a) => a?.author?.display_name)
    .filter(Boolean);
  const doi = normalizeDoi(w.doi);
  const venue = w.primary_location?.source?.display_name || null;
  const isPreprint = isPreprintVenueOrType(w.type, venue, "");
  return {
    source: "openalex",
    openalexId: w.id ? w.id.replace(/^https?:\/\/openalex\.org\//i, "") : null,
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
  if (opts.sort === "citations") {
    params.set("sort", "cited_by_count:desc");
  } else if (opts.sort === "recent") {
    params.set("sort", "publication_date:desc");
  }
  if (process.env.ACHLYSIA_MAILTO) {
    params.set("mailto", process.env.ACHLYSIA_MAILTO);
  }

  const data = await fetchJson(`https://api.openalex.org/works?${params.toString()}`, opts.timeoutMs);
  return (data.results || []).map((w) => mapOpenAlexWork(w));
}

export function mapCrossrefItem(item) {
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
  if (opts.sort === "citations") {
    params.set("sort", "is-referenced-by-count");
    params.set("order", "desc");
  } else if (opts.sort === "recent") {
    params.set("sort", "published");
    params.set("order", "desc");
  }

  const data = await fetchJson(`https://api.crossref.org/works?${params.toString()}`, opts.timeoutMs);
  return (data.message?.items || []).map((item) => mapCrossrefItem(item));
}

export function parseArxivEntries(xml, opts = {}) {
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

async function searchArxiv(opts) {
  const params = new URLSearchParams({
    search_query: formatArxivQuery(opts.query),
    start: "0",
    max_results: String(opts.limit),
  });
  if (opts.sort === "recent") {
    params.set("sortBy", "submittedDate");
    params.set("sortOrder", "descending");
  }
  const xml = await fetchText(`https://export.arxiv.org/api/query?${params.toString()}`, opts.timeoutMs);
  return parseArxivEntries(xml, opts);
}

export function mapEuropePmcResult(r) {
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

  const runMode = async (resultType) => {
    const params = new URLSearchParams({
      query,
      resultType,
      pageSize: String(opts.limit),
      format: "json",
    });
    if (opts.sort === "citations") {
      params.set("sort", "CITED desc");
    } else if (opts.sort === "recent") {
      params.set("sort", "P_PDATE_D desc");
    }
    const data = await fetchJson(
      `https://www.ebi.ac.uk/europepmc/webservices/rest/search?${params.toString()}`,
      opts.timeoutMs
    );
    return (data.resultList?.result || []).map((r) => mapEuropePmcResult(r));
  };

  try {
    return await runMode("core");
  } catch {
    return await runMode("lite");
  }
}

export function parsePubMedArticlesXml(xml) {
  const articles = xml.match(/<PubmedArticle>[\s\S]*?<\/PubmedArticle>/g) || [];
  return articles.map((article) => {
    const pmid = extractXmlTag(article, "PMID");
    const title = extractXmlTag(article, "ArticleTitle");
    const venue = extractXmlTag(article, "Title") || extractXmlTag(article, "ISOAbbreviation");
    const yearRaw =
      extractXmlTag(article.match(/<PubDate>[\s\S]*?<\/PubDate>/i)?.[0] || "", "Year") ||
      extractXmlTag(article.match(/<PubDate>[\s\S]*?<\/PubDate>/i)?.[0] || "", "MedlineDate");
    const yearMatch = yearRaw ? yearRaw.match(/\b(19|20)\d{2}\b/) : null;
    const year = yearMatch ? Number.parseInt(yearMatch[0], 10) : null;

    const authorBlocks = article.match(/<Author\b[^>]*>[\s\S]*?<\/Author>/g) || [];
    const authors = authorBlocks
      .map((ab) => {
        const fore = extractXmlTag(ab, "ForeName");
        const last = extractXmlTag(ab, "LastName");
        const coll = extractXmlTag(ab, "CollectiveName");
        return coll || [fore, last].filter(Boolean).join(" ").trim();
      })
      .filter(Boolean);

    const doiMatch = article.match(/<ArticleId IdType="doi">([^<]+)<\/ArticleId>/i);
    const pmcMatch = article.match(/<ArticleId IdType="pmc">([^<]+)<\/ArticleId>/i);
    const pubTypes = extractAllXmlTags(article, "PublicationType");
    const abstractParts = extractAllXmlTags(article, "AbstractText");
    const doi = doiMatch ? normalizeDoi(doiMatch[1]) : null;
    const pmcid = pmcMatch ? decodeXmlEntities(pmcMatch[1]) : null;
    const isPreprint = isPreprintVenueOrType(pubTypes.join(", "), venue, "");
    const isRetracted = pubTypes.some((pt) => /retract/i.test(pt));

    return {
      source: "pubmed",
      title,
      authors,
      year,
      type: pubTypes.join(", ") || "journal-article",
      venue,
      doi,
      pmid,
      pmcid,
      url: doi
        ? `https://doi.org/${doi}`
        : pmid
          ? `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`
          : null,
      oaPdfUrl: pmcid
        ? `https://pmc.ncbi.nlm.nih.gov/articles/${pmcid}/pdf/`
        : null,
      isOpenAccess: Boolean(pmcid),
      citedByCount: null,
      isRetracted,
      abstract: abstractParts.length > 0 ? abstractParts.join(" ") : null,
      verificationStatus: isPreprint ? "VERIFIED_PREPRINT" : "VERIFIED_API",
    };
  });
}

async function searchPubMed(opts) {
  const esearchParams = new URLSearchParams({
    db: "pubmed",
    term: opts.query,
    retmax: String(opts.limit),
    retmode: "json",
  });
  if (opts.yearFrom || opts.yearTo) {
    esearchParams.set("datetype", "pdat");
    esearchParams.set("mindate", String(opts.yearFrom || 1900));
    esearchParams.set("maxdate", String(opts.yearTo || new Date().getFullYear()));
  }
  if (opts.sort === "recent") {
    esearchParams.set("sort", "pub+date");
  }
  const searchData = await fetchJson(
    `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?${esearchParams.toString()}`,
    opts.timeoutMs
  );
  const idList = searchData.esearchresult?.idlist || [];
  if (idList.length === 0) return [];

  const efetchParams = new URLSearchParams({
    db: "pubmed",
    id: idList.join(","),
    retmode: "xml",
  });
  const xml = await fetchText(
    `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?${efetchParams.toString()}`,
    opts.timeoutMs
  );
  return parsePubMedArticlesXml(xml);
}

export async function verifyDoi(rawDoi, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const doi = normalizeDoi(rawDoi);
  if (!doi) throw new Error("Invalid or empty DOI.");

  const checks = { doi, crossref: null, openalex: null, errors: [] };

  await Promise.all([
    fetchJson(`https://api.crossref.org/works/${encodeURIComponent(doi)}`, timeoutMs)
      .then((d) => {
        checks.crossref = mapCrossrefItem(d.message);
      })
      .catch((err) => checks.errors.push({ source: "crossref", error: err.message })),
    fetchJson(
      `https://api.openalex.org/works/https://doi.org/${encodeURIComponent(doi)}`,
      timeoutMs
    )
      .then((w) => {
        checks.openalex = mapOpenAlexWork(w);
      })
      .catch((err) => checks.errors.push({ source: "openalex", error: err.message })),
  ]);

  const verified = Boolean(checks.crossref || checks.openalex);
  const isRetracted = Boolean(checks.crossref?.isRetracted || checks.openalex?.isRetracted);
  const isPreprint = Boolean(
    checks.crossref?.verificationStatus === "VERIFIED_PREPRINT" ||
      checks.openalex?.verificationStatus === "VERIFIED_PREPRINT"
  );
  const verificationStatus = !verified
    ? "UNVERIFIED"
    : isPreprint
      ? "VERIFIED_PREPRINT"
      : "VERIFIED_API";

  return {
    doi,
    verified,
    isRetracted,
    verificationStatus,
    crossref: checks.crossref,
    openalex: checks.openalex,
    errors: checks.errors,
  };
}

export async function traceCitations(rawOpts) {
  const opts = {
    direction: "both",
    limit: 5,
    timeoutMs: DEFAULT_TIMEOUT_MS,
    ...rawOpts,
  };
  opts.limit = Math.max(1, Math.min(25, Number(opts.limit) || 5));
  opts.timeoutMs = Math.max(1000, Math.min(60000, Number(opts.timeoutMs) || DEFAULT_TIMEOUT_MS));
  const doi = normalizeDoi(opts.doi);
  if (!doi) throw new Error("Invalid or empty DOI.");

  const mailtoParam = process.env.ACHLYSIA_MAILTO
    ? `?mailto=${encodeURIComponent(process.env.ACHLYSIA_MAILTO)}`
    : "";
  const seed = await fetchJson(
    `https://api.openalex.org/works/https://doi.org/${encodeURIComponent(doi)}${mailtoParam}`,
    opts.timeoutMs
  );

  const seedSummary = mapOpenAlexWork(seed);
  const citedBy = [];
  const references = [];
  const errors = [];
  const jobs = [];

  if ((opts.direction === "both" || opts.direction === "cited-by") && seed.cited_by_api_url) {
    const u = new URL(seed.cited_by_api_url);
    u.searchParams.set("per-page", String(opts.limit));
    u.searchParams.set("sort", "cited_by_count:desc");
    if (process.env.ACHLYSIA_MAILTO) u.searchParams.set("mailto", process.env.ACHLYSIA_MAILTO);
    jobs.push(
      fetchJson(u.toString(), opts.timeoutMs)
        .then((d) => citedBy.push(...(d.results || []).map(mapOpenAlexWork)))
        .catch((err) => errors.push({ direction: "cited-by", error: err.message }))
    );
  }

  if (
    (opts.direction === "both" || opts.direction === "references") &&
    Array.isArray(seed.referenced_works) &&
    seed.referenced_works.length > 0
  ) {
    const ids = seed.referenced_works
      .slice(0, opts.limit)
      .map((id) => id.replace(/^https?:\/\/openalex\.org\//i, ""));
    const params = new URLSearchParams({
      filter: `openalex:${ids.join("|")}`,
      "per-page": String(opts.limit),
    });
    if (process.env.ACHLYSIA_MAILTO) params.set("mailto", process.env.ACHLYSIA_MAILTO);
    jobs.push(
      fetchJson(`https://api.openalex.org/works?${params.toString()}`, opts.timeoutMs)
        .then((d) => references.push(...(d.results || []).map(mapOpenAlexWork)))
        .catch((err) => errors.push({ direction: "references", error: err.message }))
    );
  }

  await Promise.all(jobs);
  return {
    doi,
    seed: seedSummary,
    direction: opts.direction,
    citedBy,
    references,
    errors,
  };
}

function escapeBibtex(str) {
  return String(str || "").replace(/[{}]/g, "");
}

function makeCiteKey(item, idx) {
  const firstAuthor = item.authors?.[0] || "unknown";
  const tokens = firstAuthor.trim().split(/\s+/).filter(Boolean);
  const lastToken = tokens[tokens.length - 1] || "unknown";
  const surnameToken =
    tokens.length >= 2 && /^[a-z]{1,2}\.?$/i.test(lastToken) ? tokens[0] : lastToken;
  const authorKey = surnameToken.toLowerCase().replace(/[^a-z0-9]/g, "") || "ref";
  const year = item.year || "nd";
  const titleWord =
    (item.title || "")
      .toLowerCase()
      .split(/\s+/)
      .find((w) => w.length > 3 && /^[a-z0-9]+$/i.test(w)) || `item${idx + 1}`;
  return `${authorKey}${year}${titleWord}`;
}

export function toBibtex(items) {
  return items
    .map((item, idx) => {
      const isPreprint = item.verificationStatus === "VERIFIED_PREPRINT";
      const isConf = /proceeding|conference/i.test(item.type || "");
      const entryType = isPreprint ? "misc" : isConf ? "inproceedings" : "article";
      const key = makeCiteKey(item, idx);
      const fields = [];
      if (item.title) fields.push(`  title = {${escapeBibtex(item.title)}}`);
      if (item.authors?.length) fields.push(`  author = {${escapeBibtex(item.authors.join(" and "))}}`);
      if (item.year) fields.push(`  year = {${item.year}}`);
      if (item.venue) {
        const venueField = entryType === "inproceedings" ? "booktitle" : entryType === "article" ? "journal" : "howpublished";
        fields.push(`  ${venueField} = {${escapeBibtex(item.venue)}}`);
      }
      if (item.doi) fields.push(`  doi = {${item.doi}}`);
      if (item.arxivId) fields.push(`  eprint = {${item.arxivId}}`);
      if (item.url) fields.push(`  url = {${item.url}}`);
      fields.push(`  note = {Verification: ${item.verificationStatus}}`);
      return `@${entryType}{${key},\n${fields.join(",\n")}\n}`;
    })
    .join("\n\n");
}

export function toRis(items) {
  return items
    .map((item) => {
      const isConf = /proceeding|conference/i.test(item.type || "");
      const ty = item.verificationStatus === "VERIFIED_PREPRINT" ? "ELEC" : isConf ? "CONF" : "JOUR";
      const lines = [`TY  - ${ty}`];
      if (item.title) lines.push(`TI  - ${item.title}`);
      for (const a of item.authors || []) lines.push(`AU  - ${a}`);
      if (item.year) lines.push(`PY  - ${item.year}`);
      if (item.venue) lines.push(`JO  - ${item.venue}`);
      if (item.doi) lines.push(`DO  - ${item.doi}`);
      if (item.url) lines.push(`UR  - ${item.url}`);
      lines.push(`N1  - Verification: ${item.verificationStatus}`);
      lines.push("ER  - ");
      return lines.join("\n");
    })
    .join("\n\n");
}

function collectExportItems(payload) {
  if (Array.isArray(payload.results)) return payload.results;
  if ("seed" in payload) return [payload.seed, ...(payload.citedBy || []), ...(payload.references || [])];
  if ("doi" in payload && "verified" in payload) {
    const merged = payload.openalex || payload.crossref;
    return merged ? [{ ...merged, verificationStatus: payload.verificationStatus }] : [];
  }
  return [];
}

function formatTableRows(items) {
  const lines = [
    "| Title | First Author | Year | Venue | DOI / ID | Verification |",
    "|---|---|---|---|---|---|",
  ];
  for (const r of items) {
    const firstAuthor = r.authors?.[0]
      ? `${r.authors[0]}${r.authors.length > 1 ? " et al." : ""}`
      : "N/A";
    const id = r.doi || r.arxivId || r.pmcid || r.pmid || "N/A";
    const title = (r.title || "Untitled").replace(/\|/g, "\\|");
    const venue = (r.venue || r.type || "N/A").replace(/\|/g, "\\|");
    lines.push(
      `| ${title} | ${firstAuthor} | ${r.year || "N/A"} | ${venue} | ${id} | ${r.verificationStatus}${r.isRetracted ? " (RETRACTED)" : ""} |`
    );
  }
  return lines;
}

export function toMarkdown(payload) {
  if ("seed" in payload) {
    const lines = [
      `### Citation Chain for \`${payload.doi}\``,
      `- **Seed Title:** ${payload.seed.title || "[N/A]"} (${payload.seed.year || "N/A"})`,
      `- **Cited-By Returned:** ${payload.citedBy.length} | **References Returned:** ${payload.references.length}`,
    ];
    if (payload.citedBy.length > 0) {
      lines.push("", "#### Cited By (Newer Works)", ...formatTableRows(payload.citedBy));
    }
    if (payload.references.length > 0) {
      lines.push("", "#### References (Foundational Works)", ...formatTableRows(payload.references));
    }
    return lines.join("\n");
  }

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
    ...formatTableRows(payload.results),
  ];
  if (payload.errors.length > 0) {
    lines.push("", "**Errors:**");
    for (const e of payload.errors) {
      lines.push(`- \`${e.source}\`: ${e.error}`);
    }
  }
  return lines.join("\n");
}

export function formatPayload(payload, format = "json") {
  if (format === "markdown") return toMarkdown(payload);
  if (format === "bibtex") return toBibtex(collectExportItems(payload));
  if (format === "ris") return toRis(collectExportItems(payload));
  return JSON.stringify(payload, null, 2);
}

export async function searchPapers(rawOpts) {
  const opts = {
    sources: ["openalex", "arxiv"],
    limit: 5,
    oaOnly: false,
    sort: "relevance",
    timeoutMs: DEFAULT_TIMEOUT_MS,
    ...rawOpts,
  };
  if (!opts.query) throw new Error("--query is required for search.");
  opts.limit = Math.max(1, Math.min(25, Number(opts.limit) || 5));
  opts.timeoutMs = Math.max(1000, Math.min(60000, Number(opts.timeoutMs) || DEFAULT_TIMEOUT_MS));

  const runners = {
    openalex: searchOpenAlex,
    crossref: searchCrossref,
    arxiv: searchArxiv,
    europepmc: searchEuropePmc,
    pubmed: searchPubMed,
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

  return {
    query: opts.query,
    sourcesQueried: opts.sources,
    timestamp: new Date().toISOString(),
    results,
    errors,
  };
}

export async function main(argv = process.argv) {
  const { command, opts } = parseArgs(argv);
  if (command === "help") {
    printHelp();
    return;
  }

  if (command === "verify") {
    if (!opts.doi) throw new Error("--doi is required for verify.");
    const result = await verifyDoi(opts.doi, opts.timeoutMs);
    console.log(formatPayload(result, opts.format));
    if (!result.verified) process.exitCode = 2;
    return;
  }

  if (command === "citations") {
    if (!opts.doi) throw new Error("--doi is required for citations.");
    const result = await traceCitations(opts);
    console.log(formatPayload(result, opts.format));
    return;
  }

  if (command === "search") {
    const payload = await searchPapers(opts);
    console.log(formatPayload(payload, opts.format));
    if (payload.results.length === 0 && payload.errors.length === payload.sourcesQueried.length) {
      process.exitCode = 2;
    }
    return;
  }

  throw new Error(`Unknown command: ${command}`);
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  main().catch((err) => {
    console.error(JSON.stringify({ error: err?.message || String(err) }));
    process.exitCode = 1;
  });
}
