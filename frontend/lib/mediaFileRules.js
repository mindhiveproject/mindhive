// Which files the media library accepts and how large they may be, for
// pickers and upload messages. The server enforces the same lists and limits
// (keystone/lib/mediaFileRules.js, run by MediaAsset.validateInput): keep the
// two in step.
//
// Images go to MediaAsset.image, documents to MediaAsset.exportDocument.
// SVG is left out on purpose: the image field cannot store it, and as a
// document it could run scripts when opened from the file route.

const MB = 1024 * 1024;

const MAX_IMAGE_BYTES = 15 * MB;
const MAX_DOCUMENT_BYTES = 50 * MB;

const IMAGE_EXTENSIONS = ["jpg", "jpeg", "png", "gif", "webp"];
const IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"];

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
const DOCUMENT_MIME_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.oasis.opendocument.text",
  "application/rtf",
  "text/rtf",
  "text/plain",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/csv",
  "application/csv",
  "application/vnd.oasis.opendocument.spreadsheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.oasis.opendocument.presentation",
  "application/zip",
  "application/x-zip-compressed",
  "application/x-zip",
];

const dotted = (extensions) => extensions.map((ext) => `.${ext}`);

// `accept` values: MIME types plus extensions (Windows often omits MIME).
const IMAGE_ACCEPT = [...IMAGE_MIME_TYPES, ...dotted(IMAGE_EXTENSIONS)].join(",");
const MEDIA_ACCEPT = [
  IMAGE_ACCEPT,
  ...DOCUMENT_MIME_TYPES,
  ...dotted(DOCUMENT_EXTENSIONS),
].join(",");

function extensionOf(name) {
  const match = String(name || "").match(/\.([a-z0-9]{1,10})$/i);
  return match ? match[1].toLowerCase() : "";
}

/**
 * "image", "document" or null (not accepted), from the file's type or name.
 * @param {{ name?: string, type?: string } | null | undefined} file
 */
function mediaUploadKind(file) {
  if (!file) return null;
  const type = String(file.type || "").toLowerCase();
  const extension = extensionOf(file.name);
  if (IMAGE_MIME_TYPES.includes(type) || IMAGE_EXTENSIONS.includes(extension)) {
    return "image";
  }
  if (
    DOCUMENT_MIME_TYPES.includes(type) ||
    DOCUMENT_EXTENSIONS.includes(extension)
  ) {
    return "document";
  }
  return null;
}

/**
 * Checks a file before upload.
 * @param {{ name?: string, type?: string, size?: number } | null | undefined} file
 * @param {{ imagesOnly?: boolean }} [options] - for pickers that insert images
 * @returns {{ ok: true, kind: "image" | "document" }
 *   | { ok: false, reason: "type" | "size", maxBytes?: number }}
 */
function checkMediaUpload(file, { imagesOnly = false } = {}) {
  const kind = mediaUploadKind(file);
  if (!kind || (imagesOnly && kind !== "image")) {
    return { ok: false, reason: "type" };
  }
  const maxBytes = kind === "image" ? MAX_IMAGE_BYTES : MAX_DOCUMENT_BYTES;
  if (typeof file.size === "number" && file.size > maxBytes) {
    return { ok: false, reason: "size", maxBytes };
  }
  return { ok: true, kind };
}

/** Whole megabytes, for messages such as "at most 15 MB". */
function megabytes(bytes) {
  return Math.round(bytes / MB);
}

module.exports = {
  MAX_IMAGE_BYTES,
  MAX_DOCUMENT_BYTES,
  IMAGE_EXTENSIONS,
  DOCUMENT_EXTENSIONS,
  IMAGE_ACCEPT,
  MEDIA_ACCEPT,
  extensionOf,
  mediaUploadKind,
  checkMediaUpload,
  megabytes,
};
