import assert from "node:assert/strict";
import test from "node:test";
import {
  decodeXmlEntities,
  formatArxivQuery,
  isPreprintVenueOrType,
  mapCrossrefItem,
  mapEuropePmcResult,
  mapOpenAlexWork,
  normalizeDoi,
  parseArgs,
  parseArxivEntries,
  parsePubMedArticlesXml,
  reconstructOpenAlexAbstract,
  toBibtex,
  toMarkdown,
  toRis,
} from "../scripts/scholarly_search.mjs";

test("normalizeDoi cleans URLs and prefixes", () => {
  assert.equal(normalizeDoi("https://doi.org/10.1038/s41586-021-03819-2"), "10.1038/s41586-021-03819-2");
  assert.equal(normalizeDoi("http://dx.doi.org/10.1145/12345"), "10.1145/12345");
  assert.equal(normalizeDoi("DOI: 10.5555/test"), "10.5555/test");
  assert.equal(normalizeDoi(""), null);
});

test("reconstructOpenAlexAbstract rebuilds ordered words and ignores out-of-range indices", () => {
  const abs = reconstructOpenAlexAbstract({
    Retrieval: [0],
    augmented: [1],
    generation: [2],
    improves: [3],
    grounding: [4],
    malicious: [99999999, -5],
  });
  assert.equal(abs, "Retrieval augmented generation improves grounding");
  assert.equal(reconstructOpenAlexAbstract(null), null);
});

test("formatArxivQuery handles multi-word and explicit boolean queries", () => {
  assert.equal(formatArxivQuery("rag evaluation"), "all:rag AND all:evaluation");
  assert.equal(formatArxivQuery("ti:attention AND all:transformer"), "ti:attention AND all:transformer");
  assert.equal(formatArxivQuery("transformers"), "all:transformers");
});

test("isPreprintVenueOrType flags preprints reliably", () => {
  assert.equal(isPreprintVenueOrType("journal-article", "Nature", ""), false);
  assert.equal(isPreprintVenueOrType("Preprint", "Preprints.org", "PPR"), true);
  assert.equal(isPreprintVenueOrType("posted-content", "bioRxiv", ""), true);
});

test("parseArgs parses citations, sort, timeout, and bibtex/ris formats", () => {
  const res = parseArgs([
    "node",
    "scholarly_search.mjs",
    "citations",
    "--doi",
    "10.1038/s41586-021-03819-2",
    "--direction",
    "cited-by",
    "--sort",
    "citations",
    "--timeout",
    "20000",
    "--format",
    "bibtex",
  ]);
  assert.equal(res.command, "citations");
  assert.equal(res.opts.doi, "10.1038/s41586-021-03819-2");
  assert.equal(res.opts.direction, "cited-by");
  assert.equal(res.opts.sort, "citations");
  assert.equal(res.opts.timeoutMs, 20000);
  assert.equal(res.opts.format, "bibtex");

  assert.throws(() => parseArgs(["node", "x", "search", "--format", "xml"]), /Unsupported --format/);
});

test("mappers and XML parsers produce expected verified structures", () => {
  const oa = mapOpenAlexWork({
    id: "https://openalex.org/W123",
    title: "Test Paper",
    publication_year: 2024,
    type: "article",
    doi: "https://doi.org/10.1000/xyz",
    authorships: [{ author: { display_name: "Ada Lovelace" } }],
    primary_location: { source: { display_name: "Journal of Testing" } },
    open_access: { is_oa: true, oa_url: "https://example.org/oa" },
    best_oa_location: { pdf_url: "https://example.org/paper.pdf" },
    is_retracted: false,
    abstract_inverted_index: { Hello: [0], world: [1] },
  });
  assert.equal(oa.verificationStatus, "VERIFIED_API");
  assert.equal(oa.doi, "10.1000/xyz");
  assert.equal(oa.oaPdfUrl, "https://example.org/paper.pdf");

  const cr = mapCrossrefItem({
    DOI: "10.1000/cr",
    title: ["Crossref Study"],
    type: "proceedings-article",
    "container-title": ["EMNLP 2024"],
    published: { "date-parts": [[2024]] },
    author: [{ given: "Alan", family: "Turing" }],
    "update-to": [{ type: "retraction" }],
  });
  assert.equal(cr.isRetracted, true);
  assert.equal(cr.authors[0], "Alan Turing");

  const epmc = mapEuropePmcResult({
    title: "Preprint Check",
    journalInfo: { journal: { title: "Preprints.org" } },
    pubYear: "2025",
    source: "PPR",
    doi: "10.20944/preprints2025.v1",
  });
  assert.equal(epmc.verificationStatus, "VERIFIED_PREPRINT");
  assert.equal(epmc.venue, "Preprints.org");

  const arxiv = parseArxivEntries(
    `<feed><entry>
      <id>http://arxiv.org/abs/2401.00001v1</id>
      <published>2024-01-05T00:00:00Z</published>
      <title>Sample arXiv Paper</title>
      <summary>Abstract text &amp; details.</summary>
      <author><name>Grace Hopper</name></author>
      <link title="pdf" href="http://arxiv.org/pdf/2401.00001v1"/>
    </entry></feed>`,
    { yearFrom: 2023 }
  );
  assert.equal(arxiv.length, 1);
  assert.equal(arxiv[0].verificationStatus, "VERIFIED_PREPRINT");
  assert.equal(arxiv[0].arxivId, "2401.00001v1");

  const pubmed = parsePubMedArticlesXml(
    `<PubmedArticleSet><PubmedArticle>
      <MedlineCitation>
        <PMID>12345678</PMID>
        <Article>
          <Journal><Title>BMJ Open</Title><JournalIssue><PubDate><Year>2023</Year></PubDate></JournalIssue></Journal>
          <ArticleTitle>Clinical RAG Evaluation.</ArticleTitle>
          <Abstract><AbstractText>Sample clinical study.</AbstractText></Abstract>
          <AuthorList><Author><LastName>Smith</LastName><ForeName>Jane</ForeName></Author></AuthorList>
          <PublicationTypeList><PublicationType>Journal Article</PublicationType></PublicationTypeList>
        </Article>
      </MedlineCitation>
      <PubmedData><ArticleIdList>
        <ArticleId IdType="doi">10.1136/bmjopen-2023-0001</ArticleId>
        <ArticleId IdType="pmc">PMC999999</ArticleId>
      </ArticleIdList></PubmedData>
    </PubmedArticle></PubmedArticleSet>`
  );
  assert.equal(pubmed.length, 1);
  assert.equal(pubmed[0].pmid, "12345678");
  assert.equal(pubmed[0].doi, "10.1136/bmjopen-2023-0001");
  assert.equal(pubmed[0].authors[0], "Jane Smith");
  assert.equal(pubmed[0].verificationStatus, "VERIFIED_API");
});

test("toBibtex, toRis, and toMarkdown format verified records accurately", () => {
  const items = [
    {
      title: "Verified Methods in AI",
      authors: ["Ada Lovelace", "Alan Turing"],
      year: 2024,
      type: "article",
      venue: "Nature",
      doi: "10.1038/test",
      url: "https://doi.org/10.1038/test",
      verificationStatus: "VERIFIED_API",
      isRetracted: false,
    },
  ];
  const bib = toBibtex([
    ...items,
    {
      title: "Computational RAG Analysis",
      authors: ["Majumdar A."],
      year: 2026,
      type: "preprint",
      venue: "Preprints.org",
      doi: "10.20944/preprints.test",
      verificationStatus: "VERIFIED_PREPRINT",
    },
  ]);
  assert.match(bib, /^@article\{lovelace2024verified,/);
  assert.match(bib, /doi = \{10\.1038\/test\}/);
  assert.match(bib, /@misc\{majumdar2026computational,/);

  const ris = toRis(items);
  assert.match(ris, /^TY  - JOUR/m);
  assert.match(ris, /^DO  - 10\.1038\/test/m);

  const md = toMarkdown({
    query: "ai",
    sourcesQueried: ["openalex"],
    results: items,
    errors: [],
  });
  assert.match(md, /Verified Methods in AI/);
  assert.equal(decodeXmlEntities("<![CDATA[A &amp; B]]>"), "A & B");
});
