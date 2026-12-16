"use client";

// Media library dialog for editors (TipTap, Data Journal): the user's library
// in pick mode (MediaLibraryBrowser), inserting the chosen or uploaded image.

import { useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import useTranslation from "next-translate/useTranslation";

import Button from "../DesignSystem/Button";
import InfoPopover from "../DesignSystem/InfoPopover";
import MediaLibraryBrowser from "../MediaLibrary/MediaLibraryBrowser";
import { resolveMediaAssetUrl } from "../Mutations/MediaAsset";
import { isDataToolCanvaAsset } from "../Builder/Project/DataJournal/Export/mediaAssetCanva";

// Above Semantic UI modals lifted over the DesignSystem Modal (20055, e.g. the
// card's resource editor) so the library doesn't open behind them; below the
// DesignSystem Popover/Tooltip (20060) so its own info popover stays on top.
const BACKDROP_STYLE = {
  position: "fixed",
  inset: 0,
  zIndex: 20057,
  background: "rgba(23, 23, 23, 0.45)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "24px",
  boxSizing: "border-box",
};

const PANEL_STYLE = {
  width: "100%",
  maxWidth: 960,
  maxHeight: "min(92vh, 900px)",
  display: "flex",
  flexDirection: "column",
  background: "#ffffff",
  borderRadius: 16,
  border: "1px solid #A1A1A1",
  boxShadow: "0 8px 24px rgba(0, 0, 0, 0.12)",
  overflow: "hidden",
};

const HEADER_STYLE = {
  display: "flex",
  alignItems: "flex-start",
  gap: 12,
  padding: "20px 20px 12px",
  borderBottom: "1px solid #E6E6E6",
  flexShrink: 0,
};

const TITLE_ROW_STYLE = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  flex: 1,
  minWidth: 0,
};

const TITLE_STYLE = {
  margin: 0,
  font: 'var(--MH-Type-Title-Large)',
  letterSpacing: 0,
  color: "var(--MH-Theme-Neutrals-Black, #171717)",
};

const BODY_STYLE = {
  padding: "16px 20px",
  overflowX: "hidden",
  overflowY: "auto",
  overscrollBehavior: "contain",
  WebkitOverflowScrolling: "touch",
  flex: 1,
  minHeight: 0,
  display: "flex",
  flexDirection: "column",
};

const FOOTER_STYLE = {
  display: "flex",
  justifyContent: "flex-end",
  gap: 8,
  padding: "12px 20px 20px",
  borderTop: "1px solid #E6E6E6",
  flexShrink: 0,
};


/**
 * @param {string | null} mediaScopeId - Proposal board id for default `createdInBoard` on upload when `mediaLibrarySource` does not set a createdIn* owner (not used to filter the grid; list is by author profile).
 */
export default function MediaLibraryModal({
  open,
  onClose,
  mediaScopeId,
  onInsertMedia,
  mediaLibrarySource = null,
  mediaDisplayedInProposalCardId = null,
  prefillImageFile = null,
  onPrefillConsumed = null,
  usedInVizSectionIds = null,
}) {
  const { t } = useTranslation("builder");

  const insert = useCallback(
    (asset) => {
      const url = resolveMediaAssetUrl(asset);
      if (url && asset?.id && !isDataToolCanvaAsset(asset)) {
        onInsertMedia?.({ id: asset.id, url });
        return true;
      }
      return false;
    },
    [onInsertMedia],
  );

  const handlePick = useCallback(
    (asset) => {
      insert(asset);
      onClose();
    },
    [insert, onClose],
  );

  // A new upload is inserted right away; the dialog stays open as before.
  const handleUploaded = useCallback(
    (asset) => {
      insert(asset);
    },
    [insert],
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || typeof document === "undefined") return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  if (!open) return null;

  const helpText = t(
    "tiptap.mediaLibraryHelp",
    "Upload once and reuse this image anywhere in your content.",
  );

  const modalTree = (
    <div
      style={BACKDROP_STYLE}
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={PANEL_STYLE}
        role="dialog"
        aria-modal="true"
        aria-labelledby="media-library-modal-title"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <header style={HEADER_STYLE}>
          <div style={TITLE_ROW_STYLE}>
            <h2 id="media-library-modal-title" style={TITLE_STYLE}>
              {t("tiptap.mediaLibraryTitle", "Media library")}
            </h2>
            <InfoPopover
              content={helpText}
              ariaLabel={t("tiptap.mediaLibraryTitle", "Media library")}
            />
          </div>
        </header>

        <div style={BODY_STYLE}>
          <MediaLibraryBrowser
            mode="pick"
            active={open}
            onPick={handlePick}
            onUploaded={handleUploaded}
            mediaScopeId={mediaScopeId}
            mediaLibrarySource={mediaLibrarySource}
            mediaDisplayedInProposalCardId={mediaDisplayedInProposalCardId}
            usedInVizSectionIds={usedInVizSectionIds}
            prefillImageFile={prefillImageFile}
            onPrefillConsumed={onPrefillConsumed}
          />
        </div>

        <footer style={FOOTER_STYLE}>
          <Button type="button" variant="outline" onClick={onClose}>
            {t("tiptap.mediaLibraryClose", "Close")}
          </Button>
        </footer>
      </div>
    </div>
  );

  if (typeof document === "undefined") return null;
  return createPortal(modalTree, document.body);
}
