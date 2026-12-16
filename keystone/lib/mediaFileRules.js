// Which files the media library accepts and how large they may be.
// Images go to MediaAsset.image (Keystone only stores jpg, png, gif and webp
// there); documents go to MediaAsset.exportDocument. The frontend mirrors these
// lists and limits (frontend/lib/mediaFileRules.js) for pickers and messages;
// this copy is the one MediaAsset.validateInput enforces. Kept free of
// Keystone so it can be tested alone.
//
// SVG is left out on purpose: the image field cannot store it, and as a
// document it could run scripts when opened from the file route.

const MB = 1024 * 1024;

const MAX_IMAGE_BYTES = 15 * MB;
// Stays well under the production nginx client_max_body_size (100m).
const MAX_DOCUMENT_BYTES = 50 * MB;

const IMAGE_EXTENSIONS = ["jpg", "jpeg", "png", "gif", "webp"];

const DOCUMENT_EXTENSIONS = [
  "pdf",
  "doc",
  "docx",
  "odt",
  "rtf",
  "txt",
  "xls",
  "xlsx",
  "csv",
  "ods",
  "ppt",
  "pptx",
  "odp",
  "zip",
];

function extensionOf(name) {
  const match = String(name || "").match(/\.([a-z0-9]{1,10})$/i);
  return match ? match[1].toLowerCase() : "";
}

function formatMegabytes(bytes) {
  return `${Math.round(bytes / MB)} MB`;
}

/**
 * Error message for an image Keystone stored in MediaAsset.image, or null.
 * Keystone already refuses anything that is not jpg, png, gif or webp.
 * @param {{ extension?: string | null, filesize?: number | null }} image
 */
function imageUploadError(image) {
  if (!image) return null;
  const extension = String(image.extension || "").toLowerCase();
  if (extension && !IMAGE_EXTENSIONS.includes(extension)) {
    return `Images must be ${IMAGE_EXTENSIONS.join(", ")}.`;
  }
  if (typeof image.filesize === "number" && image.filesize > MAX_IMAGE_BYTES) {
    return `Images can be at most ${formatMegabytes(MAX_IMAGE_BYTES)}.`;
  }
  return null;
}

/**
 * Error message for a document stored in MediaAsset.exportDocument, or null.
 * The stored filename keeps the uploaded file's extension.
 * @param {{ filename?: string | null, filesize?: number | null }} document
 */
function documentUploadError(document) {
  if (!document || !document.filename) return null;
  const extension = extensionOf(document.filename);
  if (!DOCUMENT_EXTENSIONS.includes(extension)) {
    return `This file type is not supported. Upload ${DOCUMENT_EXTENSIONS.join(", ")}.`;
  }
  if (
    typeof document.filesize === "number" &&
    document.filesize > MAX_DOCUMENT_BYTES
  ) {
    return `Files can be at most ${formatMegabytes(MAX_DOCUMENT_BYTES)}.`;
  }
  return null;
}

module.exports = {
  MAX_IMAGE_BYTES,
  MAX_DOCUMENT_BYTES,
  IMAGE_EXTENSIONS,
  DOCUMENT_EXTENSIONS,
  extensionOf,
  imageUploadError,
  documentUploadError,
};
