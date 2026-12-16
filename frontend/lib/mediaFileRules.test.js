const test = require("node:test");
const assert = require("node:assert/strict");
const {
  MAX_IMAGE_BYTES,
  MAX_DOCUMENT_BYTES,
  MEDIA_ACCEPT,
  IMAGE_ACCEPT,
  checkMediaUpload,
  mediaUploadKind,
} = require("./mediaFileRules");

test("files are sorted into images and documents by type or name", () => {
  assert.equal(mediaUploadKind({ name: "a.png", type: "image/png" }), "image");
  // Windows often sends no MIME type.
  assert.equal(mediaUploadKind({ name: "photo.JPG", type: "" }), "image");
  assert.equal(mediaUploadKind({ name: "r.pdf", type: "application/pdf" }), "document");
  assert.equal(mediaUploadKind({ name: "sheet.xlsx", type: "" }), "document");
  assert.equal(mediaUploadKind({ name: "logo.svg", type: "image/svg+xml" }), null);
  assert.equal(mediaUploadKind({ name: "run.exe", type: "" }), null);
  assert.equal(mediaUploadKind(null), null);
});

test("size limits depend on the kind", () => {
  assert.deepEqual(checkMediaUpload({ name: "a.png", size: MAX_IMAGE_BYTES }), {
    ok: true,
    kind: "image",
  });
  assert.deepEqual(checkMediaUpload({ name: "a.png", size: MAX_IMAGE_BYTES + 1 }), {
    ok: false,
    reason: "size",
    maxBytes: MAX_IMAGE_BYTES,
  });
  assert.equal(checkMediaUpload({ name: "a.pdf", size: MAX_IMAGE_BYTES + 1 }).ok, true);
  assert.equal(
    checkMediaUpload({ name: "a.pdf", size: MAX_DOCUMENT_BYTES + 1 }).reason,
    "size"
  );
});

test("image-only pickers refuse documents", () => {
  assert.deepEqual(checkMediaUpload({ name: "a.pdf", size: 1 }, { imagesOnly: true }), {
    ok: false,
    reason: "type",
  });
});

test("accept lists cover the allowed extensions and leave SVG out", () => {
  assert.ok(MEDIA_ACCEPT.includes(".docx"));
  assert.ok(IMAGE_ACCEPT.includes(".webp"));
  assert.ok(!IMAGE_ACCEPT.includes(".pdf"));
  assert.ok(!MEDIA_ACCEPT.includes("svg"));
});
