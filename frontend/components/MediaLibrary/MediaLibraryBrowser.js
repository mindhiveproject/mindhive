"use client";

// The user's media library: their MediaAsset rows in a grid, with upload,
// details editing, favorites and delete. Two modes:
// - "pick" (TipTap / Data Journal media modal): images only, Insert action.
// - "manage" (dashboard Media library page): images and documents, Open and
//   Download actions, and filters by where each asset came from
//   (settings.createdWith).

import { useRef, useState, useEffect, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import { useMutation, useQuery } from "@apollo/client";
import useTranslation from "next-translate/useTranslation";
import { saveAs } from "file-saver";

import "ag-grid-community/styles/ag-grid.css";
import "ag-grid-community/styles/ag-theme-quartz.css";
import { AgGridReact } from "ag-grid-react";

import Button from "../DesignSystem/Button";
import Chip from "../DesignSystem/Chip";
import FavoriteButton from "../DesignSystem/FavoriteButton";
import {
  DownloadIcon,
  JpegFileIcon,
  PdfFileIcon,
  PngFileIcon,
} from "../DesignSystem/Icons";
import JustOneSecondNotice from "../DesignSystem/JustOneSecondNotice";
import {
  MEDIA_ASSETS,
  CREATE_MEDIA_ASSET,
  UPDATE_MEDIA_ASSET,
  DELETE_MEDIA_ASSET,
  MEDIA_LIBRARY_PROFILE_ID,
  buildMediaAssetCreateData,
  mediaCreateHasOwnerFromSource,
  resolveMediaAssetUrl,
} from "../Mutations/MediaAsset";
import { isDataToolCanvaAsset } from "../Builder/Project/DataJournal/Export/mediaAssetCanva";
import {
  IMAGE_ACCEPT,
  MEDIA_ACCEPT,
  checkMediaUpload,
  megabytes,
} from "../../lib/mediaFileRules";
import {
  assetFileUrl,
  assetKind,
  createdWithKey,
  createdWithLabel,
  createdWithOf,
  createdWithOptions,
  documentBadge,
  downloadFileName,
  fileTypeOf,
} from "../../lib/mediaLibrary";

const ALL_FILTER = "__all__";

function displayLabel(asset, untitled) {
  if (asset == null) return untitled;
  const title =
    typeof asset.title === "string" ? asset.title.trim() : "";
  if (title) return title;
  const fn =
    typeof asset.fileName === "string" ? asset.fileName.trim() : "";
  if (fn) return fn;
  if (asset.id) {
    const short = String(asset.id).slice(0, 8);
    return `${untitled} (${short}…)`;
  }
  return untitled;
}

/** Saves a copy of the asset's file; opens it in a new tab if that fails. */
async function downloadAsset(asset) {
  const url = assetFileUrl(asset);
  if (!url) return;
  try {
    const response = await fetch(url, { mode: "cors", credentials: "include" });
    if (!response.ok) throw new Error(`Request failed: ${response.status}`);
    saveAs(await response.blob(), downloadFileName(asset));
  } catch (err) {
    console.error("Media download failed, opening the file instead", err);
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

function openAsset(asset) {
  const url = assetFileUrl(asset);
  if (url) window.open(url, "_blank", "noopener,noreferrer");
}

/** Portaled preview so AG Grid scroll/clipping does not crop the hover panel. */
function MediaThumbPreviewPortal({ url, open, anchorRect }) {
  if (!open || !anchorRect || typeof document === "undefined") return null;
  const maxW = 420;
  const maxH = 360;
  const gap = 10;
  let top = anchorRect.bottom + gap;
  let left = anchorRect.left + anchorRect.width / 2 - maxW / 2;
  left = Math.max(12, Math.min(left, window.innerWidth - maxW - 12));
  if (top + maxH > window.innerHeight - 12) {
    top = Math.max(12, anchorRect.top - maxH - gap);
  }

  return createPortal(
    <div
      style={{
        position: "fixed",
        left,
        top,
        zIndex: 20058,
        width: maxW,
        padding: 10,
        background: "#ffffff",
        border: "1px solid #5D5763",
        borderRadius: 16,
        boxShadow: "0 4px 12px rgba(0, 0, 0, 0.1)",
        pointerEvents: "none",
      }}
    >
      <img
        src={url}
        alt=""
        style={{
          maxWidth: "100%",
          maxHeight: 340,
          width: "auto",
          height: "auto",
          objectFit: "contain",
          display: "block",
          margin: "0 auto",
          borderRadius: 8,
        }}
      />
    </div>,
    document.body,
  );
}

const BADGE_STYLE = {
  width: 40,
  height: 40,
  borderRadius: 6,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  font: 'var(--MH-Type-Label-Small)',
  letterSpacing: 0,
};

function MediaLibraryThumbCell(params) {
  const { data } = params;
  const ctx = params.context;
  const [previewOpen, setPreviewOpen] = useState(false);
  const [anchorRect, setAnchorRect] = useState(null);
  const showTimerRef = useRef(null);
  const hideTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (showTimerRef.current) clearTimeout(showTimerRef.current);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, []);

  if (!data) return null;
  const isManage = ctx.mode === "manage";
  const resolvedUrl = resolveMediaAssetUrl(data);

  if (!resolvedUrl) {
    const hasFile = Boolean(assetFileUrl(data));
    const badge = (
      <div
        style={{
          ...BADGE_STYLE,
          background: hasFile ? "#EDF4F5" : "#E6E6E6",
          color: hasFile ? "#336F8A" : "#6A6A6A",
        }}
        title={
          isDataToolCanvaAsset(data)
            ? ctx.t("tiptap.mediaCanvaExportThumb", {}, { default: "Canva PDF export" })
            : undefined
        }
        aria-hidden
      >
        {hasFile ? documentBadge(data) : "—"}
      </div>
    );
    if (!isManage || !hasFile) return badge;
    return (
      <button
        type="button"
        onClick={() => openAsset(data)}
        aria-label={ctx.t("mediaLibrary.open", {}, { default: "Open" })}
        style={{ border: "none", padding: 0, background: "transparent", cursor: "pointer" }}
      >
        {badge}
      </button>
    );
  }

  const clearTimers = () => {
    if (showTimerRef.current) clearTimeout(showTimerRef.current);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    showTimerRef.current = null;
    hideTimerRef.current = null;
  };

  const handleEnter = (e) => {
    clearTimers();
    const el = e.currentTarget;
    showTimerRef.current = setTimeout(() => {
      setAnchorRect(el.getBoundingClientRect());
      setPreviewOpen(true);
    }, 180);
  };

  const handleLeave = () => {
    clearTimers();
    hideTimerRef.current = setTimeout(() => {
      setPreviewOpen(false);
      setAnchorRect(null);
    }, 100);
  };

  return (
    <>
      <MediaThumbPreviewPortal
        url={resolvedUrl}
        open={previewOpen}
        anchorRect={anchorRect}
      />
      <button
        type="button"
        onClick={() => (isManage ? openAsset(data) : ctx.pick(data))}
        aria-label={
          isManage
            ? ctx.t("mediaLibrary.open", {}, { default: "Open" })
            : ctx.t("tiptap.mediaInsertThisAria", "Insert this image")
        }
        onMouseEnter={handleEnter}
        onMouseLeave={handleLeave}
        style={{
          border: "none",
          padding: 0,
          cursor: "pointer",
          borderRadius: 6,
          overflow: "hidden",
          background: "transparent",
          lineHeight: 0,
        }}
      >
        <img
          src={resolvedUrl}
          alt=""
          width={40}
          height={40}
          style={{ objectFit: "cover", display: "block" }}
        />
      </button>
    </>
  );
}

// PNG, JPEG and PDF get their file-type icon; other types show as text.
const FILE_TYPE_ICONS = {
  png: PngFileIcon,
  jpg: JpegFileIcon,
  jpeg: JpegFileIcon,
  pdf: PdfFileIcon,
};

function MediaLibraryFileTypeCell(params) {
  const type = fileTypeOf(params.data);
  if (!type) return null;
  const label = type.toUpperCase();
  const Icon = FILE_TYPE_ICONS[type];
  if (!Icon) return <span>{label}</span>;
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      style={{ display: "inline-flex", color: "var(--MH-Theme-Neutrals-Black, #171717)" }}
    >
      <Icon />
    </span>
  );
}

// AG Grid 31's default header with an outline star (Icons StarIcon) in place
// of a text label; the sort indicator stays.
const FAVORITE_HEADER_TEMPLATE = `<div class="ag-cell-label-container" role="presentation">
  <div ref="eLabel" class="ag-header-cell-label" role="presentation" style="justify-content:center">
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M7.625 6.4L10.425 2.775C10.625 2.50833 10.8625 2.3125 11.1375 2.1875C11.4125 2.0625 11.7 2 12 2C12.3 2 12.5875 2.0625 12.8625 2.1875C13.1375 2.3125 13.375 2.50833 13.575 2.775L16.375 6.4L20.625 7.825C21.0583 7.95833 21.4 8.20417 21.65 8.5625C21.9 8.92083 22.025 9.31667 22.025 9.75C22.025 9.95 21.9958 10.15 21.9375 10.35C21.8792 10.55 21.7833 10.7417 21.65 10.925L18.9 14.825L19 18.925C19.0167 19.5083 18.825 20 18.425 20.4C18.025 20.8 17.5583 21 17.025 21C16.9917 21 16.8083 20.975 16.475 20.925L12 19.675L7.525 20.925C7.44167 20.9583 7.35 20.9792 7.25 20.9875C7.15 20.9958 7.05833 21 6.975 21C6.44167 21 5.975 20.8 5.575 20.4C5.175 20 4.98333 19.5083 5 18.925L5.1 14.8L2.375 10.925C2.24167 10.7417 2.14583 10.55 2.0875 10.35C2.02917 10.15 2 9.95 2 9.75C2 9.33333 2.12083 8.94583 2.3625 8.5875C2.60417 8.22917 2.94167 7.975 3.375 7.825L7.625 6.4ZM8.85 8.125L4 9.725L7.1 14.2L7 18.975L12 17.6L17 19L16.9 14.2L20 9.775L15.15 8.125L12 4L8.85 8.125Z"/></svg>
    <span ref="eText" class="ag-header-cell-text" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)"></span>
    <ag-sort-indicator ref="eSortIndicator"></ag-sort-indicator>
  </div>
</div>`;

function isFavoriteOf(asset, profileId) {
  return Boolean(
    profileId && (asset?.favoriteBy || []).some((f) => f.id === profileId),
  );
}

function MediaLibraryFavoriteCell(params) {
  const { data } = params;
  const ctx = params.context;
  if (!data || !ctx.myProfileId) return null;
  return (
    <FavoriteButton
      tone="primary"
      active={isFavoriteOf(data, ctx.myProfileId)}
      onToggle={() => void ctx.toggleFavorite(data)}
      addLabel={ctx.t("tiptap.mediaFavoriteAria", "Add favorite")}
      removeLabel={ctx.t("tiptap.mediaUnfavoriteAria", "Remove favorite")}
    />
  );
}

function MediaLibraryActionsCell(params) {
  const { data } = params;
  const ctx = params.context;
  if (!data) return null;
  const myProfileId = ctx.myProfileId;
  const isOwner = myProfileId && data.author?.id === myProfileId;
  const isManage = ctx.mode === "manage";
  const isImage = assetKind(data) === "image" && !isDataToolCanvaAsset(data);
  const fileUrl = assetFileUrl(data);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "row",
        flexWrap: "nowrap",
        gap: 6,
        alignItems: "center",
        justifyContent: "flex-end",
        width: "100%",
        minHeight: 36,
        padding: "4px 0",
        boxSizing: "border-box",
        overflowX: "auto",
      }}
    >
      {!isManage && isImage ? (
        <Button
          variant="outline"
          size="small"
          onClick={() => ctx.pick(data)}
          style={{ flexShrink: 0 }}
        >
          {ctx.t("tiptap.mediaInsert", "Insert")}
        </Button>
      ) : null}
      {fileUrl && (isManage || !isImage) ? (
        <Button
          variant="outline"
          size="small"
          leadingIcon={<DownloadIcon />}
          onClick={() => void downloadAsset(data)}
          style={{ flexShrink: 0 }}
        >
          {ctx.t("mediaLibrary.download", {}, { default: "Download" })}
        </Button>
      ) : null}
      <Button
        variant="text"
        size="small"
        disabled={ctx.savingMeta}
        onClick={() => ctx.startEdit(data)}
        style={{ flexShrink: 0 }}
      >
        {ctx.t("tiptap.mediaEdit", "Edit")}
      </Button>
      {isOwner && (
        <Button
          variant="text"
          tone="warning"
          size="small"
          onClick={() => void ctx.handleDelete(data)}
          style={{ flexShrink: 0 }}
        >
          {ctx.t("tiptap.mediaDelete", "Delete")}
        </Button>
      )}
    </div>
  );
}

const LABEL_STYLE = {
  display: "block",
  font: 'var(--MH-Type-Label-Base)',
  letterSpacing: 0,
  color: "var(--MH-Theme-Neutrals-Black, #171717)",
  marginBottom: 6,
};

const INPUT_STYLE = {
  width: "100%",
  minHeight: 40,
  padding: "10px 12px",
  border: "1px solid #A1A1A1",
  borderRadius: 8,
  font: 'var(--MH-Type-Label-Base)',
  letterSpacing: 0,
  boxSizing: "border-box",
  color: "#171717",
};

const TEXTAREA_STYLE = {
  ...INPUT_STYLE,
  minHeight: 88,
  resize: "vertical",
};

const FIELD_GROUP_STYLE = { marginBottom: 14 };

const ERROR_BOX_STYLE = {
  borderRadius: 8,
  padding: "10px 12px",
  marginBottom: 16,
  background: "#FEF3F2",
  border: "1px solid #FECDCA",
  color: "#B42318",
  font: 'var(--MH-Type-Body-Base)',
  letterSpacing: 0,
};

const EDIT_PANEL_STYLE = {
  marginBottom: 16,
  padding: 16,
  border: "1px solid #A1A1A1",
  borderRadius: 8,
  background: "var(--MH-Theme-Neutrals-Lighter, #f3f3f3)",
  flexShrink: 0,
};

const EDIT_TITLE_STYLE = {
  font: 'var(--MH-Type-Title-Small)',
  letterSpacing: 0,
  color: "var(--MH-Theme-Primary-Dark, #336f8a)",
  marginBottom: 14,
};

const ACTIONS_ROW_STYLE = {
  display: "flex",
  flexWrap: "wrap",
  gap: 8,
  alignItems: "center",
  flexShrink: 0,
};

const FILTERS_STYLE = {
  display: "flex",
  flexWrap: "wrap",
  gap: 8,
  alignItems: "center",
  marginBottom: 16,
};

const EMPTY_TEXT_STYLE = {
  margin: 0,
  font: 'var(--MH-Type-Body-Base)',
  letterSpacing: 0,
  color: "#6A6A6A",
};

const LOADING_WRAP_STYLE = {
  display: "flex",
  justifyContent: "center",
  padding: "24px 0",
  flex: 1,
  alignItems: "center",
};

const GRID_OUTER_STYLE = {
  flex: 1,
  minHeight: 320,
  display: "flex",
  flexDirection: "column",
  width: "100%",
};

/**
 * @param {"pick" | "manage"} mode
 * @param {boolean} [active=true] - false pauses queries and resets the form (closed modal).
 * @param {(asset: object) => void} [onPick] - pick mode: an image was chosen.
 * @param {(asset: object) => void} [onUploaded] - a new asset was created.
 * @param {string | null} [mediaScopeId] - Proposal board id for default `createdInBoard` on upload when `mediaLibrarySource` does not set a createdIn* owner (not used to filter the grid; list is by author profile).
 * @param {object | null} [mediaLibrarySource] - createdIn* owner for uploads (Mutations/MediaAsset.js).
 * @param {number} [gridHeight=420]
 */
export default function MediaLibraryBrowser({
  mode = "pick",
  active = true,
  onPick,
  onUploaded,
  mediaScopeId = null,
  mediaLibrarySource = null,
  mediaDisplayedInProposalCardId = null,
  usedInVizSectionIds = null,
  prefillImageFile = null,
  onPrefillConsumed = null,
  gridHeight = 420,
}) {
  const { t } = useTranslation("builder");
  const isManage = mode === "manage";
  const fileInputRef = useRef(null);
  const [uploadError, setUploadError] = useState(null);
  const [editingId, setEditingId] = useState(null);
  /** New file chosen locally; persisted only after Save. */
  const [pendingUploadFile, setPendingUploadFile] = useState(null);
  const [pendingUploadKind, setPendingUploadKind] = useState(null);
  const [pendingPreviewUrl, setPendingPreviewUrl] = useState(null);
  const [editFileName, setEditFileName] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editMetaError, setEditMetaError] = useState(null);
  const [savingMeta, setSavingMeta] = useState(false);
  const [createdWithFilter, setCreatedWithFilter] = useState(ALL_FILTER);

  const { data: profileData } = useQuery(MEDIA_LIBRARY_PROFILE_ID, {
    skip: !active,
    fetchPolicy: "cache-first",
  });
  const myProfileId = profileData?.authenticatedItem?.id ?? null;

  const { data, loading, error, refetch } = useQuery(MEDIA_ASSETS, {
    variables: { profileId: myProfileId },
    skip: !active || !myProfileId,
    fetchPolicy: "network-only",
  });

  const canCreateUpload = Boolean(
    myProfileId &&
      (mediaScopeId || mediaCreateHasOwnerFromSource(mediaLibrarySource)),
  );

  const [createMediaAsset] = useMutation(CREATE_MEDIA_ASSET, {
    onCompleted: () => refetch(),
  });
  const [updateMediaAsset] = useMutation(UPDATE_MEDIA_ASSET, {
    onCompleted: () => refetch(),
  });
  const [deleteMediaAsset] = useMutation(DELETE_MEDIA_ASSET, {
    onCompleted: () => refetch(),
  });

  const assets = useMemo(() => {
    const raw = data?.mediaAssets;
    if (!Array.isArray(raw)) return [];
    return raw.filter((row) => row && row.id);
  }, [data?.mediaAssets]);

  const filterOptions = useMemo(
    () => (isManage ? createdWithOptions(assets) : []),
    [assets, isManage],
  );

  // A filter whose last asset was deleted falls back to All.
  const activeFilter = filterOptions.some((o) => o.value === createdWithFilter)
    ? createdWithFilter
    : ALL_FILTER;

  const rows = useMemo(
    () =>
      activeFilter === ALL_FILTER
        ? assets
        : assets.filter((asset) => createdWithOf(asset) === activeFilter),
    [assets, activeFilter],
  );

  const sourceLabel = useCallback(
    (value) =>
      t(`mediaLibrary.createdWith.${createdWithKey(value)}`, {}, {
        default: createdWithLabel(value),
      }),
    [t],
  );

  const untitled = isManage
    ? t("mediaLibrary.untitled", {}, { default: "Untitled" })
    : t("tiptap.mediaUntitled", "Image");

  const pick = useCallback(
    (asset) => {
      if (isDataToolCanvaAsset(asset)) return;
      onPick?.(asset);
    },
    [onPick],
  );

  const clearPending = useCallback(() => {
    setPendingPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setPendingUploadFile(null);
    setPendingUploadKind(null);
  }, []);

  const startEdit = useCallback(
    (asset) => {
      clearPending();
      setEditingId(asset.id);
      setEditFileName(asset.fileName || "");
      setEditTitle(asset.title || "");
      setEditDescription(asset.description || "");
      setEditMetaError(null);
    },
    [clearPending],
  );

  const cancelEdit = useCallback(() => {
    clearPending();
    setEditingId(null);
    setEditMetaError(null);
  }, [clearPending]);

  const toggleFavorite = useCallback(
    async (asset) => {
      if (!myProfileId || !asset?.id) return;
      const ids = (asset.favoriteBy || []).map((f) => f.id);
      const isFav = ids.includes(myProfileId);
      try {
        await updateMediaAsset({
          variables: {
            id: asset.id,
            data: {
              favoriteBy: isFav
                ? { disconnect: [{ id: myProfileId }] }
                : { connect: [{ id: myProfileId }] },
            },
          },
        });
      } catch (err) {
        console.error(err);
      }
    },
    [myProfileId, updateMediaAsset],
  );

  const handleDelete = useCallback(
    async (asset) => {
      if (!asset?.id) return;
      if (
        !window.confirm(
          t(
            "tiptap.mediaDeleteConfirm",
            "Delete this media from your library? Images already placed in content may show as broken.",
          ),
        )
      ) {
        return;
      }
      try {
        await deleteMediaAsset({ variables: { id: asset.id } });
        setEditingId((cur) => (cur === asset.id ? null : cur));
      } catch (err) {
        console.error(err);
        window.alert(
          t("tiptap.mediaDeleteFailed", "Could not delete this media."),
        );
      }
    },
    [deleteMediaAsset, t],
  );

  const saveEdit = useCallback(async () => {
    const fn = editFileName.trim();
    const tt = editTitle.trim();
    const desc = editDescription.trim();
    // Only title + fileName are required; description may be omitted (stored as null).
    if (!fn || !tt) {
      setEditMetaError(
        t(
          "tiptap.mediaEditFieldsRequired",
          "Title and file name cannot be empty.",
        ),
      );
      return;
    }
    if (!pendingUploadFile && !editingId) return;

    setEditMetaError(null);
    setSavingMeta(true);

    if (pendingUploadFile) {
      try {
        const createPayload = buildMediaAssetCreateData({
          scopeId: mediaScopeId,
          fileName: fn,
          title: tt,
          mediaLibrarySource,
          mediaDisplayedInProposalCardId,
          usedInVizSectionIds,
        });
        createPayload.description = desc || null;
        if (pendingUploadKind === "document") {
          createPayload.exportDocument = { upload: pendingUploadFile };
        } else {
          createPayload.image = { upload: pendingUploadFile };
        }
        const { data: createData } = await createMediaAsset({
          variables: { data: createPayload },
        });
        const created = createData?.createMediaAsset;
        if (created?.id) {
          onUploaded?.(created);
          clearPending();
          setEditingId(null);
          setEditFileName("");
          setEditTitle("");
          setEditDescription("");
        } else {
          window.alert(
            t(
              "tiptap.mediaUploadFailed",
              "Upload failed. Check your connection and try again.",
            ),
          );
        }
      } catch (err) {
        console.error(err);
        window.alert(
          t(
            "tiptap.mediaUploadFailed",
            "Upload failed. Check your connection and try again.",
          ),
        );
      } finally {
        setSavingMeta(false);
      }
      return;
    }

    try {
      await updateMediaAsset({
        variables: {
          id: editingId,
          data: {
            fileName: fn,
            title: tt,
            description: desc || null,
          },
        },
      });
      setEditingId(null);
    } catch (err) {
      console.error(err);
      window.alert(
        t(
          "tiptap.mediaSaveMetaFailed",
          "Could not save changes. Try again.",
        ),
      );
    } finally {
      setSavingMeta(false);
    }
  }, [
    pendingUploadFile,
    pendingUploadKind,
    editingId,
    editFileName,
    editTitle,
    editDescription,
    createMediaAsset,
    mediaScopeId,
    mediaLibrarySource,
    mediaDisplayedInProposalCardId,
    usedInVizSectionIds,
    updateMediaAsset,
    onUploaded,
    clearPending,
    t,
  ]);

  useEffect(() => {
    if (!active) {
      setEditingId(null);
      setEditFileName("");
      setEditTitle("");
      setEditDescription("");
      setEditMetaError(null);
      setUploadError(null);
      clearPending();
    }
  }, [active, clearPending]);

  const chooseUploadFile = useCallback(
    (file) => {
      if (!file || !myProfileId) return;
      if (!mediaScopeId && !mediaCreateHasOwnerFromSource(mediaLibrarySource)) {
        setUploadError(
          t(
            "tiptap.mediaNoCreateContext",
            "Cannot upload: missing board or library context.",
          ),
        );
        return;
      }
      const check = checkMediaUpload(file, { imagesOnly: !isManage });
      if (!check.ok) {
        if (isManage) {
          setUploadError(
            check.reason === "size"
              ? t(
                  "mediaLibrary.tooLarge",
                  { max: megabytes(check.maxBytes) },
                  { default: "This file is too large. The limit is {{max}} MB." },
                )
              : t("mediaLibrary.unsupportedType", {}, {
                  default:
                    "Unsupported file type. Upload an image (JPG, PNG, GIF, WebP) or a document (PDF, Word, Excel, PowerPoint, CSV, text, ZIP).",
                }),
          );
        } else {
          setUploadError(
            check.reason === "size"
              ? t(
                  "tiptap.mediaImageTooLarge",
                  { max: megabytes(check.maxBytes) },
                  { default: "This image is too large. The limit is {{max}} MB." },
                )
              : t("tiptap.mediaNotImage", {}, {
                  default: "Please choose a JPG, PNG, GIF or WebP image.",
                }),
          );
        }
        return;
      }
      setUploadError(null);
      // Documents keep their extension in the name; images drop it, as before.
      const baseName =
        check.kind === "document"
          ? file.name
          : file.name.replace(/\.[^.]+$/, "") || "";
      setPendingPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return check.kind === "image" ? URL.createObjectURL(file) : null;
      });
      setPendingUploadFile(file);
      setPendingUploadKind(check.kind);
      setEditingId(null);
      setEditFileName(baseName);
      setEditTitle(baseName.replace(/\.[^.]+$/, "") || baseName);
      setEditDescription("");
      setEditMetaError(null);
    },
    [myProfileId, mediaScopeId, mediaLibrarySource, isManage, t],
  );

  const chooseUploadFileRef = useRef(chooseUploadFile);
  chooseUploadFileRef.current = chooseUploadFile;

  useEffect(() => {
    if (!active || !prefillImageFile || !myProfileId) return undefined;
    if (!mediaScopeId && !mediaCreateHasOwnerFromSource(mediaLibrarySource)) {
      return undefined;
    }
    let cancelled = false;
    (async () => {
      await chooseUploadFileRef.current(prefillImageFile);
      if (!cancelled) onPrefillConsumed?.();
    })();
    return () => {
      cancelled = true;
    };
  }, [
    active,
    prefillImageFile,
    myProfileId,
    mediaScopeId,
    mediaLibrarySource,
    onPrefillConsumed,
  ]);

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    chooseUploadFile(file);
  };

  const gridContext = useMemo(
    () => ({
      mode,
      pick,
      startEdit,
      toggleFavorite,
      handleDelete,
      myProfileId,
      editingId,
      savingMeta,
      t,
    }),
    [
      mode,
      pick,
      startEdit,
      toggleFavorite,
      handleDelete,
      myProfileId,
      editingId,
      savingMeta,
      t,
    ],
  );

  const columnDefs = useMemo(() => {
    const columns = [
      {
        colId: "favorite",
        // Read by screen readers (visually hidden in the template).
        headerName: t("mediaLibrary.colFavoriteName", {}, { default: "Favorite" }),
        headerTooltip: t("mediaLibrary.colFavorite", {}, {
          default: "Favorite (click to sort)",
        }),
        headerComponentParams: { template: FAVORITE_HEADER_TEMPLATE },
        width: 72,
        maxWidth: 84,
        suppressMovable: true,
        // Favorites first on the first click.
        sortingOrder: ["desc", "asc", null],
        valueGetter: (p) => isFavoriteOf(p.data, p.context?.myProfileId),
        cellRenderer: MediaLibraryFavoriteCell,
        cellStyle: { display: "flex", alignItems: "center", paddingLeft: 8 },
      },
      {
        colId: "preview",
        headerName: t("tiptap.mediaGridColPreview", "Preview"),
        headerTooltip: t(
          "tiptap.mediaPreviewTooltipAria",
          "Hover to see a larger preview",
        ),
        sortable: false,
        filter: false,
        suppressMovable: true,
        width: 84,
        maxWidth: 96,
        cellRenderer: MediaLibraryThumbCell,
        cellStyle: {
          display: "flex",
          alignItems: "center",
          paddingLeft: 8,
          paddingRight: 4,
        },
      },
      {
        colId: "name",
        headerName: t("tiptap.mediaGridColName", "Name"),
        flex: 1.2,
        minWidth: 130,
        valueGetter: (p) => displayLabel(p.data, untitled),
        tooltipValueGetter: (p) => displayLabel(p.data, untitled),
      },
      {
        colId: "fileType",
        headerName: t("mediaLibrary.colFileType", {}, { default: "File type" }),
        width: 110,
        valueGetter: (p) => fileTypeOf(p.data).toUpperCase(),
        cellRenderer: MediaLibraryFileTypeCell,
        cellStyle: { display: "flex", alignItems: "center" },
      },
      {
        colId: "description",
        headerName: t("tiptap.mediaGridColDescription", "Description"),
        flex: 1.6,
        minWidth: 160,
        valueGetter: (p) => p.data?.description?.trim() || "",
        tooltipValueGetter: (p) => p.data?.description?.trim() || "",
      },
    ];
    if (isManage) {
      columns.push(
        {
          colId: "source",
          headerName: t("mediaLibrary.colSource", {}, { default: "Source" }),
          flex: 1,
          minWidth: 130,
          valueGetter: (p) => sourceLabel(createdWithOf(p.data)),
        },
        {
          colId: "createdAt",
          headerName: t("mediaLibrary.colAdded", {}, { default: "Added" }),
          width: 130,
          sort: "desc",
          valueGetter: (p) => p.data?.createdAt || "",
          valueFormatter: (p) =>
            p.value ? new Date(p.value).toLocaleDateString() : "",
        },
      );
    }
    columns.push({
      colId: "actions",
      headerName: t("tiptap.mediaGridColActions", "Actions"),
      sortable: false,
      filter: false,
      suppressMovable: true,
      width: 300,
      minWidth: 280,
      pinned: "right",
      cellRenderer: MediaLibraryActionsCell,
      cellStyle: {
        display: "flex",
        alignItems: "center",
        justifyContent: "flex-end",
        paddingRight: 8,
      },
    });
    return columns;
  }, [t, untitled, isManage, sourceLabel]);

  const defaultColDef = useMemo(
    () => ({
      sortable: true,
      filter: false,
      resizable: true,
      suppressHeaderMenuButton: true,
    }),
    [],
  );

  const emptyText = isManage
    ? t("mediaLibrary.empty", {}, {
        default: "Nothing here yet. Upload an image or a document to start.",
      })
    : t("tiptap.mediaLibraryEmpty", "No images yet. Upload one to start.");

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept={isManage ? MEDIA_ACCEPT : IMAGE_ACCEPT}
        style={{ display: "none" }}
        onChange={handleFile}
      />
      <Button
        type="button"
        variant="filled"
        disabled={!canCreateUpload || savingMeta}
        onClick={() => fileInputRef.current?.click()}
        style={{ marginBottom: 16, alignSelf: "flex-start" }}
      >
        {isManage
          ? t("mediaLibrary.upload", {}, { default: "Upload a file" })
          : t("tiptap.mediaUploadNew", "Upload new image")}
      </Button>

      {uploadError && <div style={ERROR_BOX_STYLE}>{uploadError}</div>}

      {error && (
        <div style={ERROR_BOX_STYLE} role="alert">
          {t(
            "tiptap.mediaLibraryQueryError",
            "Could not load your media library.",
          )}{" "}
          <span>{error.message}</span>
        </div>
      )}

      {(editingId || pendingUploadFile) && (
        <div style={EDIT_PANEL_STYLE}>
          <div style={EDIT_TITLE_STYLE}>
            {t("tiptap.mediaEditMeta", "Edit details")}
          </div>
          {pendingPreviewUrl && pendingUploadFile && (
            <div style={{ marginBottom: 14 }}>
              <img
                src={pendingPreviewUrl}
                alt=""
                style={{
                  maxWidth: "100%",
                  maxHeight: 200,
                  objectFit: "contain",
                  borderRadius: 8,
                  display: "block",
                }}
              />
            </div>
          )}
          {editMetaError && (
            <div style={{ ...ERROR_BOX_STYLE, marginBottom: 14 }}>
              {editMetaError}
            </div>
          )}
          <div style={FIELD_GROUP_STYLE}>
            <label htmlFor={`media-lib-title-${mode}`} style={LABEL_STYLE}>
              {t("tiptap.mediaFieldTitle", "Title")}
            </label>
            <input
              id={`media-lib-title-${mode}`}
              type="text"
              required
              aria-required="true"
              value={editTitle}
              onChange={(e) => {
                setEditTitle(e.target.value);
                setEditMetaError(null);
              }}
              style={INPUT_STYLE}
            />
          </div>
          <div style={FIELD_GROUP_STYLE}>
            <label htmlFor={`media-lib-filename-${mode}`} style={LABEL_STYLE}>
              {t("tiptap.mediaFieldFileName", "File name")}
            </label>
            <input
              id={`media-lib-filename-${mode}`}
              type="text"
              required
              aria-required="true"
              value={editFileName}
              onChange={(e) => {
                setEditFileName(e.target.value);
                setEditMetaError(null);
              }}
              style={INPUT_STYLE}
            />
          </div>
          <div style={FIELD_GROUP_STYLE}>
            <label htmlFor={`media-lib-desc-${mode}`} style={LABEL_STYLE}>
              {t("tiptap.mediaFieldDescription", "Description")}
              <span
                style={{
                  fontWeight: 400,
                  color: "#6A6A6A",
                }}
              >
                {" "}
                (
                {t(
                  "tiptap.mediaFieldDescriptionOptional",
                  "Optional",
                )}
                )
              </span>
            </label>
            <textarea
              id={`media-lib-desc-${mode}`}
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
              style={TEXTAREA_STYLE}
              rows={3}
              aria-required={false}
              placeholder={t(
                "tiptap.mediaDescriptionPlaceholder",
                "Add notes if you like.",
              )}
            />
          </div>
          <div style={{ ...ACTIONS_ROW_STYLE, marginTop: 4 }}>
            <Button
              type="button"
              variant="filled"
              disabled={
                savingMeta ||
                !editTitle.trim() ||
                !editFileName.trim()
              }
              onClick={() => void saveEdit()}
            >
              {t("tiptap.mediaSaveMeta", "Save")}
            </Button>
            <Button type="button" variant="outline" onClick={cancelEdit}>
              {t("tiptap.mediaCancelEdit", "Cancel")}
            </Button>
          </div>
        </div>
      )}

      {isManage && filterOptions.length > 1 && (
        <div
          style={FILTERS_STYLE}
          role="group"
          aria-label={t("mediaLibrary.filterAria", {}, {
            default: "Filter by source",
          })}
        >
          <Chip
            label={t("mediaLibrary.filterAll", { count: assets.length }, {
              default: "All ({{count}})",
            })}
            selected={activeFilter === ALL_FILTER}
            onClick={() => setCreatedWithFilter(ALL_FILTER)}
          />
          {filterOptions.map((option) => (
            <Chip
              key={option.value}
              label={`${sourceLabel(option.value)} (${option.count})`}
              selected={activeFilter === option.value}
              onClick={() => setCreatedWithFilter(option.value)}
            />
          ))}
        </div>
      )}

      {loading ? (
        <div style={LOADING_WRAP_STYLE}>
          <JustOneSecondNotice
            variant="codeRunning"
            message={{
              h1: t("tiptap.mediaLibraryLoadingTitle", "Loading your library"),
              p: t("tiptap.mediaLibraryLoadingBody", "Fetching saved images."),
            }}
            style={{ margin: 0 }}
          />
        </div>
      ) : error ? null : assets.length === 0 ? (
        <p style={{ ...EMPTY_TEXT_STYLE, flex: 1 }}>{emptyText}</p>
      ) : (
        <div style={GRID_OUTER_STYLE} className="media-library-grid-host">
          <div
            className="ag-theme-quartz"
            style={{ width: "100%", height: gridHeight, minHeight: 320 }}
          >
            <AgGridReact
              rowData={rows}
              columnDefs={columnDefs}
              defaultColDef={defaultColDef}
              context={gridContext}
              getRowId={(p) => String(p.data?.id ?? "")}
              rowHeight={56}
              headerHeight={44}
              domLayout="normal"
              enableCellTextSelection
            />
          </div>
        </div>
      )}
    </>
  );
}
