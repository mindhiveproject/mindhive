const test = require("node:test");
const assert = require("node:assert/strict");
const {
  MAX_IMAGE_BYTES,
  MAX_DOCUMENT_BYTES,
  imageUploadError,
  documentUploadError,
} = require("./mediaFileRules");

test("images within the limit pass, larger ones are refused", () => {
  assert.equal(imageUploadError(null), null);
  assert.equal(imageUploadError({ extension: "png", filesize: 1000 }), null);
  assert.match(
    imageUploadError({ extension: "jpg", filesize: MAX_IMAGE_BYTES + 1 }),
    /at most 15 MB/
  );
});

test("documents pass by extension and size", () => {
  assert.equal(documentUploadError(null), null);
  assert.equal(
    documentUploadError({ filename: "report-abc123.PDF", filesize: 10 }),
    null
  );
  assert.equal(
    documentUploadError({ filename: "data-x.csv", filesize: 10 }),
    null
  );
  assert.match(
    documentUploadError({ filename: "notes-x.pdf", filesize: MAX_DOCUMENT_BYTES + 1 }),
    /at most 50 MB/
  );
});

test("unknown, scriptable and extensionless documents are refused", () => {
  for (const filename of ["setup-x.exe", "page-x.html", "logo-x.svg", "noext-x"]) {
    assert.match(documentUploadError({ filename, filesize: 10 }), /not supported/);
  }
});

test("a cleared field (null filename) is not an error", () => {
  assert.equal(documentUploadError({ filename: null, filesize: null }), null);
});
