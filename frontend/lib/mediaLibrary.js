// Display helpers for media library assets (MediaAsset rows from
// Mutations/MediaAsset.js): where an asset came from (settings.createdWith),
// whether it is an image or a document, and what to call it when downloaded.

// Default English labels for the createdWith values the app writes. Values not
// listed here are shown humanized ("graph_bar" -> "Graph bar").
const CREATED_WITH_LABELS = {
  upload: "Uploaded",
  paste: "Pasted",
  "data-tool-canva": "Data Journal PDF exports",
  data_journal_paragraph: "Data Journal text",
  hypvis: "Hypothesis figures",
  hypvis_abdesign: "Hypothesis figures (A/B design)",
  hypvis_correlational: "Hypothesis figures (correlational)",
  opportunity_media_list: "Opportunity files",
};

// Assets saved before createdWith existed have none.
const NO_CREATED_WITH = "none";

function createdWithOf(asset) {
  const value = asset?.settings?.createdWith;
  return typeof value === "string" && value.trim()
    ? value.trim()
    : NO_CREATED_WITH;
}

function humanize(value) {
  const words = String(value || "")
    .replace(/[_-]+/g, " ")
    .trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : "";
}

/** Default label for a createdWith value. */
function createdWithLabel(value) {
  if (value === NO_CREATED_WITH) return "Other";
  return CREATED_WITH_LABELS[value] || humanize(value);
}

/** Translation key suffix for a createdWith value (letters, digits, _). */
function createdWithKey(value) {
  return String(value || NO_CREATED_WITH).replace(/[^A-Za-z0-9]/g, "_");
}

/**
 * The createdWith values present in `assets`, most used first.
 * @returns {{ value: string, count: number }[]}
 */
function createdWithOptions(assets) {
  const counts = new Map();
  for (const asset of assets || []) {
    const value = createdWithOf(asset);
    counts.set(value, (counts.get(value) || 0) + 1);
  }
  return [...counts.entries()]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}

function imageUrlOf(asset) {
  return asset?.image?.url || asset?.url || "";
}

function documentUrlOf(asset) {
  return asset?.exportDocument?.url || "";
}

/** "image" when the asset can be shown inline, otherwise "document". */
function assetKind(asset) {
  return imageUrlOf(asset) ? "image" : "document";
}

/** The file to open or download: the document if any, else the image. */
function assetFileUrl(asset) {
  return documentUrlOf(asset) || imageUrlOf(asset);
}

function extensionOf(value) {
  const path = String(value || "").split("?")[0].split("#")[0];
  const match = path.match(/\.([A-Za-z0-9]{1,10})$/);
  return match ? match[1].toLowerCase() : "";
}

/**
 * Lowercase file type from the stored file ("png", "pdf", "docx"), or "".
 * Falls back to the document's stored name, then the user's file name.
 */
function fileTypeOf(asset) {
  return (
    extensionOf(assetFileUrl(asset)) ||
    extensionOf(asset?.exportDocument?.filename) ||
    extensionOf(asset?.fileName)
  );
}

/** Uppercase extension for a document badge ("PDF", "DOCX"), or "FILE". */
function documentBadge(asset) {
  const ext =
    extensionOf(asset?.exportDocument?.filename) ||
    extensionOf(documentUrlOf(asset)) ||
    extensionOf(asset?.fileName);
  return ext ? ext.toUpperCase() : "FILE";
}

/**
 * Name for a downloaded copy: the asset's file name or title, with the stored
 * file's extension added when the name has none.
 */
function downloadFileName(asset) {
  const base =
    (typeof asset?.fileName === "string" && asset.fileName.trim()) ||
    (typeof asset?.title === "string" && asset.title.trim()) ||
    "media";
  const safe = base.replace(/[\\/:*?"<>|]+/g, "-");
  const storedExt = extensionOf(assetFileUrl(asset));
  if (!storedExt || extensionOf(safe) === storedExt) return safe;
  return `${safe}.${storedExt}`;
}

module.exports = {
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
};
