import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";
import {
  detectTextSections,
  extractPdfText,
  extractPdfTextFromBuffer,
  normalizeLayoutText,
  parseExtractArgs,
  parseToUnicodeCmap,
  scoreTextReadability,
  sliceTextBySection,
} from "../scripts/pdf_extract.mjs";
import { inspectPdf, inspectPdfBuffer } from "../scripts/pdf_inspect.mjs";

test("inspectPdfBuffer detects valid, encrypted, and invalid PDF headers", () => {
  const validBuf = Buffer.from(
    "%PDF-1.4\n1 0 obj << /Type /Page >> endobj\n2 0 obj << /Font << /F1 3 0 R >> >> endobj\nBT (Hello) Tj ET\n%%EOF",
    "latin1"
  );
  const report = inspectPdfBuffer(validBuf, "sample.pdf");
  assert.equal(report.isValidPdfHeader, true);
  assert.equal(report.pdfVersion, "1.4");
  assert.equal(report.estimatedPages, 1);
  assert.equal(report.isEncrypted, false);
  assert.equal(report.textLikelihood, "likely_selectable_text");

  const encBuf = Buffer.from("%PDF-1.7\n1 0 obj << /Encrypt 2 0 R >> endobj\n%%EOF", "latin1");
  const encReport = inspectPdfBuffer(encBuf, "locked.pdf");
  assert.equal(encReport.isEncrypted, true);
  assert.equal(encReport.textLikelihood, "encrypted_cannot_inspect");

  const badReport = inspectPdfBuffer(Buffer.from("NOT_A_PDF"), "bad.bin");
  assert.equal(badReport.isValidPdfHeader, false);
});

test("extractPdfTextFromBuffer extracts uncompressed, FlateDecode, hex, and page-sliced PDF streams", () => {
  const s1 = zlib.deflateSync(
    Buffer.from(
      "BT /F1 12 Tf << /MCID 0 >> BDC <50616765203120686578206c69746572616c2074657874206f6e6c792e> Tj EMC ET",
      "latin1"
    )
  );
  const utf16Text = Buffer.concat([Buffer.from([0xfe, 0xff]), Buffer.from("Page 2 UTF16 study text!", "utf16le").swap16()]).toString("hex");
  const s2 = zlib.deflateSync(
    Buffer.from(`BT /F1 12 Tf [${`<${utf16Text}>`}] TJ ET`, "latin1")
  );

  const pdfBuf = Buffer.concat([
    Buffer.from("%PDF-1.5\n1 0 obj << /Type /Page >> endobj\n2 0 obj << /Filter /FlateDecode >>\nstream\n", "latin1"),
    s1,
    Buffer.from("\nendstream\nendobj\n3 0 obj << /Filter /FlateDecode >>\nstream\n", "latin1"),
    s2,
    Buffer.from("\nendstream\nendobj\n%%EOF", "latin1"),
  ]);

  const full = extractPdfTextFromBuffer(pdfBuf, { filePath: "multi.pdf", maxChars: 500 });
  assert.equal(full.extractionStatus, "extracted_ok");
  assert.match(full.text, /Page 1 hex literal text only\./);
  assert.match(full.text, /Page 2 UTF16 study text!/);

  const page2Only = extractPdfTextFromBuffer(pdfBuf, { filePath: "multi.pdf", pages: "2-2" });
  assert.equal(page2Only.extractionStatus, "extracted_ok");
  assert.equal(page2Only.segmentsSelected, 1);
  assert.match(page2Only.text, /Page 2 UTF16 study text!/);
  assert.doesNotMatch(page2Only.text, /Page 1 hex literal/);
});

test("parseToUnicodeCmap and extractPdfTextFromBuffer decode /ToUnicode CID font streams", () => {
  const cmap1 = `
/CIDInit /ProcSet findresource begin
begincmap
1 begincodespacerange
<0000> <FFFF>
endcodespacerange
2 beginbfchar
<0003> <0020>
<0004> <00660069>
endbfchar
2 beginbfrange
<0010> <0014> <0041>
<0020> <0022> [<0078> <0079> <007A>]
endbfrange
endcmap
`;
  const parsed = parseToUnicodeCmap(cmap1);
  assert.ok(parsed);
  assert.equal(parsed.codeHexLen, 4);
  assert.equal(parsed.map.get("0003"), " ");
  assert.equal(parsed.map.get("0004"), "fi");
  assert.equal(parsed.map.get("0012"), "C");
  assert.equal(parsed.map.get("0021"), "y");

  const cmap2 = `
begincmap
1 begincodespacerange
<0000> <FFFF>
endcodespacerange
2 beginbfchar
<0003> <0020>
<0010> <005A>
endbfchar
endcmap
`;

  const cmap1Deflated = zlib.deflateSync(Buffer.from(cmap1, "latin1"));
  const cmap2Deflated = zlib.deflateSync(Buffer.from(cmap2, "latin1"));
  // /F1 decodes <0010..0014 0003 0004 0020 0021 0022 ...> -> "ABCDE fixyz ABCDE"
  // /F2 remaps <0010> -> "Z"
  const pageDeflated = zlib.deflateSync(
    Buffer.from(
      "BT /F1 12 Tf <0010001100120013001400030004002000210022000300100011001200130014> Tj /F2 12 Tf <00030010001000100010001000100010> Tj ET",
      "latin1"
    )
  );

  const pdfBuf = Buffer.concat([
    Buffer.from(
      "%PDF-1.6\n1 0 obj << /Type /Page /Resources << /Font << /F1 2 0 R /F2 4 0 R >> >> >> endobj\n" +
        "2 0 obj << /Type /Font /Subtype /Type0 /ToUnicode 3 0 R >> endobj\n" +
        "4 0 obj << /Type /Font /Subtype /Type0 /ToUnicode 5 0 R >> endobj\n" +
        "3 0 obj << /Filter /FlateDecode >>\nstream\n",
      "latin1"
    ),
    cmap1Deflated,
    Buffer.from("\nendstream\nendobj\n5 0 obj << /Filter /FlateDecode >>\nstream\n", "latin1"),
    cmap2Deflated,
    Buffer.from("\nendstream\nendobj\n6 0 obj << /Filter /FlateDecode >>\nstream\n", "latin1"),
    pageDeflated,
    Buffer.from("\nendstream\nendobj\n%%EOF", "latin1"),
  ]);

  const extracted = extractPdfTextFromBuffer(pdfBuf, { filePath: "tounicode.pdf" });
  assert.equal(extracted.extractionStatus, "extracted_ok");
  assert.equal(extracted.toUnicodeCmapsFound, 2);
  assert.match(extracted.text, /ABCDE fixyz ABCDE ZZZZZZZ/);

  // Ensure TJ kerning spaces (-250), stream/endstream without preceding newline, and
  // /Subtype /Image FlateDecode stream skipping work cleanly without false matches
  const kernStream = zlib.deflateSync(
    Buffer.from(
      "BT /F1 12 Tf [(Acti)10(v)10(e)-250(Retrie)15(v)10(al)-250(Study)]TJ ET",
      "latin1"
    )
  );
  const imageFakeTextStream = zlib.deflateSync(
    Buffer.from("BT (FAKE_IMAGE_TEXT_SHOULD_BE_SKIPPED) Tj ET", "latin1")
  );
  const noNewlinePdf = Buffer.concat([
    Buffer.from("%PDF-1.5\n1 0 obj << /Filter /DCTDecode >>\nstream\nBT \x00\x01\x02 garbage ET\nendstream\n2 0 obj << /Type /XObject /Subtype /Image /Filter /FlateDecode >>\nstream\n", "latin1"),
    imageFakeTextStream,
    Buffer.from("\nendstream\n3 0 obj << /Filter /FlateDecode >>\nstream\n", "latin1"),
    kernStream,
    Buffer.from("endstream\n%%EOF", "latin1"),
  ]);
  const kernRes = extractPdfTextFromBuffer(noNewlinePdf, { filePath: "kern.pdf" });
  assert.equal(kernRes.extractionStatus, "extracted_ok");
  assert.equal(kernRes.segmentsTotal, 1);
  assert.match(kernRes.text, /Active Retrieval Study/);
  assert.doesNotMatch(kernRes.text, /garbage|FAKE_IMAGE_TEXT_SHOULD_BE_SKIPPED/);
});

test("detectTextSections and sliceTextBySection extract targeted paper sections in EN and ID", () => {
  const paper = [
    "## Abstract",
    "Ringkasan penelitian deteksi hoaks berbasis transformer.",
    "",
    "## 2. Metode Penelitian",
    "Dataset terdiri dari 5000 artikel berbahasa Indonesia yang dilabeli oleh tiga anotator.",
    "",
    "## 3. Hasil dan Pembahasan",
    "Model mencapai F1 0.91 mengungguli baseline TF-IDF.",
  ].join("\n");

  const secs = detectTextSections(paper);
  assert.equal(secs.length, 3);
  const methodsSlice = sliceTextBySection(paper, "methods", 1000);
  assert.match(methodsSlice.sectionMatched, /Metode Penelitian/i);
  assert.match(methodsSlice.text, /5000 artikel/);
  assert.doesNotMatch(methodsSlice.text, /F1 0\.91/);

  const streamPdf = Buffer.from(
    "%PDF-1.4\n1 0 obj << /Type /Page >> endobj\nBT /F1 12 Tf " +
      "(Introduction) Tj T* (Motivation text for opening section.) Tj T* " +
      "(Methodology) Tj T* (Sampling across 30 Indonesian journals for quantitative benchmark.) Tj T* " +
      "(Conclusion) Tj T* (Final takeaway notes.) Tj ET\n%%EOF",
    "latin1"
  );
  const extractedSec = extractPdfTextFromBuffer(streamPdf, {
    filePath: "sections.pdf",
    section: "methods",
  });
  assert.equal(extractedSec.extractionStatus, "extracted_ok");
  assert.match(extractedSec.text, /Sampling across 30 Indonesian journals/);
  assert.doesNotMatch(extractedSec.text, /Final takeaway notes/);

  const compoundPaper = [
    "1.1.2 Background and Related Work",
    "Previous work only studied small English benchmarks.",
    "3. Results and Discussion",
    "Macro-F1 reached 0.93 across balanced folds.",
    "5. Kesimpulan dan Saran",
    "Evaluasi lintas domain direkomendasikan.",
  ].join("\n");
  const compoundSecs = detectTextSections(compoundPaper);
  assert.equal(compoundSecs.length, 3);
  const concSlice = sliceTextBySection(compoundPaper, "conclusion", 1000);
  assert.match(concSlice.sectionMatched, /Kesimpulan dan Saran/i);
  assert.match(concSlice.text, /lintas domain/);

  // Reconstruct Word-style split headings sharing the same Tm Y-coordinate (2. + METOD + OLOGI PENELITIAN)
  const tmSplitPdf = Buffer.from(
    "%PDF-1.4\n1 0 obj << /Type /Page >> endobj\n" +
      "BT 1 0 0 1 100 720 Tm (1. Pendahuluan) Tj ET\n" +
      "BT 1 0 0 1 100 700 Tm (Latar belakang singkat penelitian ini.) Tj ET\n" +
      "BT 1 0 0 1 100 660 Tm (2.) Tj ET\n" +
      "BT 1 0 0 1 120 660 Tm (METOD) Tj ET\n" +
      "BT 1 0 0 1 160 660 Tm (OLOGI PENELITIAN) Tj ET\n" +
      "BT 1 0 0 1 100 640 Tm (Algoritma Random Forest dipakai pada 273 pasien klinis.) Tj ET\n%%EOF",
    "latin1"
  );
  const tmMethods = extractPdfTextFromBuffer(tmSplitPdf, { filePath: "tm.pdf", section: "methods" });
  assert.equal(tmMethods.extractionStatus, "extracted_ok");
  assert.match(tmMethods.sectionMatched, /^2\. METODOLOGI PENELITIAN$/);
  assert.match(tmMethods.text, /Random Forest/);
  assert.doesNotMatch(tmMethods.text, /Latar belakang singkat/);

  // maxChars default is 60000 so ~47,000-char papers extract fully without truncation
  assert.equal(parseExtractArgs(["node", "pdf_extract.mjs", "paper.pdf"]).maxChars, 60000);
  const longText = "Kata ".repeat(9400); // 47,000 chars (JoGTC paper length)
  const fullDefault = sliceTextBySection(longText, null);
  assert.equal(fullDefault.truncated, false);
  assert.equal(fullDefault.totalChars, longText.trim().length);
  const explicitCap = sliceTextBySection(longText, null, 1000);
  assert.equal(explicitCap.truncated, true);
  assert.equal(explicitCap.totalChars, longText.trim().length);
});

test("extractPdfTextFromBuffer flags unreadable or binary scan PDFs honestly", () => {
  const scanOnly = Buffer.from(
    "%PDF-1.4\n1 0 obj << /Type /Page >> endobj\n%%EOF",
    "latin1"
  );
  const res = extractPdfTextFromBuffer(scanOnly, { filePath: "scan.pdf" });
  assert.equal(res.extractionStatus, "needs_host_pdf_reader_or_ocr");
  assert.equal(res.text, "");

  const score = scoreTextReadability("\x01\x02\x03\x04\x05\x06");
  assert.equal(score.meaningfulChars, 0);
});

test("10-page binary PDF fixture supports default/pureJs section slicing, inline Abstrak heading, layout normalization, and empty missing sections", () => {
  const fixturePath = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "fixtures",
    "sample-10page-paper.pdf"
  );
  const inspected = inspectPdf(fixturePath);
  assert.equal(inspected.estimatedPages, 10);

  const absRes = extractPdfText(fixturePath, { section: "abstract" });
  assert.equal(absRes.extractionStatus, "extracted_ok");
  assert.equal(absRes.sectionMatched, "Abstrak");
  assert.match(absRes.text, /Clinically Isolated Syndrome/);

  const methodsRes = extractPdfText(fixturePath, { section: "methods" });
  assert.equal(methodsRes.extractionStatus, "extracted_ok");
  assert.equal(methodsRes.sectionMatched, "2. METODOLOGI PENELITIAN");
  assert.match(methodsRes.text, /Random Forest Classifier/);
  assert.doesNotMatch(methodsRes.text, /Multiple Sclerosis adalah penyakit autoimun/);

  const methodsPureJs = extractPdfText(fixturePath, { section: "methods", pureJs: true });
  assert.equal(methodsPureJs.extractionStatus, "extracted_ok");
  assert.equal(methodsPureJs.sectionMatched, "2. METODOLOGI PENELITIAN");
  assert.match(methodsPureJs.text, /Random Forest Classifier/);

  for (const reqSec of ["2. METODOLOGI PENELITIAN", "3. HASIL DAN PEMBAHASAN", "4. KESIMPULAN"]) {
    assert.ok(methodsRes.sectionsDetected.includes(reqSec), `Missing section ${reqSec}`);
  }

  const missingRes = extractPdfText(fixturePath, { section: "doesnotexist" });
  assert.equal(missingRes.sectionMatched, null);
  assert.equal(missingRes.totalChars, 0);
  assert.equal(missingRes.text, "");
  assert.match(missingRes.sectionWarning, /was not found/);

  // Simulated pdftotext -layout indented output + \f form-feed must still detect headings after normalizeLayoutText
  const layoutRaw = [
    "                                           Penerapan Machine Learning",
    "   Abstrak\u2212Penelitian ini menguji metode Random Forest.",
    "                                                       1. PENDAHULUAN",
    "   Paragraf pendahuluan.\f                                               2. METODOLOGI PENELITIAN",
    "   Dataset terdiri dari 273 sampel pasien.",
  ].join("\n");
  const normalized = normalizeLayoutText(layoutRaw);
  const layoutSlice = sliceTextBySection(normalized, "methods");
  assert.equal(layoutSlice.sectionMatched, "2. METODOLOGI PENELITIAN");
  assert.match(layoutSlice.text, /273 sampel pasien/);
});
