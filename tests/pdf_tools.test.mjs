import assert from "node:assert/strict";
import test from "node:test";
import zlib from "node:zlib";
import { extractPdfTextFromBuffer, scoreTextReadability } from "../scripts/pdf_extract.mjs";
import { inspectPdfBuffer } from "../scripts/pdf_inspect.mjs";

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
