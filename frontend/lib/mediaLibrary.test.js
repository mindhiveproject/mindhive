const test = require("node:test");
const assert = require("node:assert/strict");
const {
  NO_CREATED_WITH,
  createdWithOf,
  createdWithLabel,
  createdWithKey,
  createdWithOptions,
  assetKind,
  assetFileUrl,
  documentBadge,
  downloadFileName,
  fileTypeOf,
} = require("./mediaLibrary");

const image = { image: { url: "https://x/media-library/abc.png" } };
const pdf = {
  exportDocument: { url: "https://x/exports/report-Ab12.pdf", filename: "report-Ab12.pdf" },
};

test("createdWith values and their labels", () => {
  assert.equal(createdWithOf({ settings: { createdWith: "paste" } }), "paste");
  assert.equal(createdWithOf({ settings: {} }), NO_CREATED_WITH);
  assert.equal(createdWithOf(null), NO_CREATED_WITH);
  assert.equal(createdWithLabel("upload"), "Uploaded");
  assert.equal(createdWithLabel("graph_bar"), "Graph bar");
  assert.equal(createdWithLabel(NO_CREATED_WITH), "Other");
  assert.equal(createdWithKey("data-tool-canva"), "data_tool_canva");
});

test("filter options list what is present, most used first", () => {
  const assets = [
    { settings: { createdWith: "paste" } },
    { settings: { createdWith: "upload" } },
    { settings: { createdWith: "upload" } },
    {},
  ];
  assert.deepEqual(createdWithOptions(assets), [
    { value: "upload", count: 2 },
    { value: NO_CREATED_WITH, count: 1 },
    { value: "paste", count: 1 },
  ]);
});

test("images and documents", () => {
  assert.equal(assetKind(image), "image");
  assert.equal(assetKind({ url: "https://legacy/x.jpg" }), "image");
  assert.equal(assetKind(pdf), "document");
  assert.equal(assetFileUrl(pdf), pdf.exportDocument.url);
  assert.equal(documentBadge(pdf), "PDF");
  assert.equal(documentBadge({}), "FILE");
});

test("download names keep the user's name and the stored extension", () => {
  assert.equal(downloadFileName({ ...image, fileName: "Field photo" }), "Field photo.png");
  assert.equal(downloadFileName({ ...pdf, fileName: "Results.pdf" }), "Results.pdf");
  assert.equal(downloadFileName({ ...pdf, title: "a/b" }), "a-b.pdf");
  assert.equal(downloadFileName({}), "media");
});

test("file type comes from the stored file", () => {
  assert.equal(fileTypeOf(image), "png");
  assert.equal(fileTypeOf(pdf), "pdf");
  assert.equal(fileTypeOf({ url: "https://cdn/x/abc" , fileName: "notes.TXT" }), "txt");
  assert.equal(fileTypeOf({}), "");
});
