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

test("extractPdfTextFromBuffer extracts uncompressed and FlateDecode PDF streams", () => {
  const contentStream = Buffer.from(
    "BT /F1 12 Tf 72 720 Td (Retrieval augmented generation achieves 92 percent accuracy.) Tj ET",
    "latin1"
  );
  const compressed = zlib.deflateSync(contentStream);
  const pdfBuf = Buffer.concat([
    Buffer.from("%PDF-1.5\n1 0 obj << /Type /Page >> endobj\n2 0 obj << /Filter /FlateDecode /Length ", "latin1"),
    Buffer.from(`${compressed.length} >>\nstream\n`, "latin1"),
    compressed,
    Buffer.from("\nendstream\nendobj\n%%EOF", "latin1"),
  ]);

  const extracted = extractPdfTextFromBuffer(pdfBuf, { filePath: "compressed.pdf", maxChars: 500 });
  assert.equal(extracted.extractionStatus, "extracted_ok");
  assert.match(extracted.text, /Retrieval augmented generation achieves 92 percent accuracy\./);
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
