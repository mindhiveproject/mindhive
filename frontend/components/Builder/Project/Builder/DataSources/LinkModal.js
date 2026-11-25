"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "@apollo/client";
import useTranslation from "next-translate/useTranslation";

import Modal from "../../../../DesignSystem/Modal";
import Button from "../../../../DesignSystem/Button";
import IconButton from "../../../../DesignSystem/IconButton";
import Chip from "../../../../DesignSystem/Chip";
import Input from "../../../../DesignSystem/Input";
import FavoriteButton from "../../../../DesignSystem/FavoriteButton";
import {
  ArrowDropDownIcon,
  CheckIcon,
  CloseIcon,
  LinkIcon,
  LinkOffIcon,
  SearchIcon,
  SettingsIcon,
} from "../../../../DesignSystem/Icons";

import { DATA_SOURCE_BLOCKS } from "../../../../Queries/DataSourceBlock";
import { MANAGE_FAVORITE_DATA_SOURCE_BLOCKS } from "../../../../Mutations/User";
import { blockOutputs, channelKey, useDescribedBlocks } from "../../../../../lib/yqOutputs";

const HEADER_ROW_STYLE = {
  position: "sticky",
  top: 0,
  zIndex: 1,
  background: "var(--MH-Theme-Neutrals-White, #FFFFFF)",
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 8,
};

const TITLE_STYLE = {
  margin: 0,
  // Figma draws this Semibold; MH-Type-Title-Large is Medium (500).
  fontWeight: 600,
  color: "var(--MH-Theme-Neutrals-Black, #171717)",
};

const BODY_TEXT_STYLE = {
  margin: 0,
  color: "var(--MH-Theme-Neutrals-Black, #171717)",
};

const WARNING_BOX_STYLE = {
  display: "flex",
  padding: "12px 16px",
  borderRadius: 8,
  background: "var(--MH-Theme-Accent-Light, #FDF2D0)",
};

const WARNING_TEXT_STYLE = {
  margin: 0,
  flex: 1,
  color: "var(--MH-Theme-Warning-Dark, #8F1F14)",
};

const SECTION_LABEL_STYLE = {
  margin: 0,
  fontFamily: "Inter, sans-serif",
  fontWeight: 500,
  fontSize: 16,
  lineHeight: "24px",
  color: "var(--MH-Theme-Neutrals-Black, #171717)",
};

const SECTION_STYLE = {
  display: "flex",
  flexDirection: "column",
  gap: 8,
  width: "100%",
};

const ROW_STYLE = (background, border) => ({
  display: "flex",
  flexDirection: "column",
  width: "100%",
  boxSizing: "border-box",
  borderRadius: 12,
  background,
  border,
});

const ROW_HEADER_STYLE = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 8,
  padding: "12px 16px",
};

const ROW_TITLE_STYLE = {
  margin: 0,
  // Figma draws these Semibold; MH-Type-Title-Base is Medium (500).
  fontWeight: 600,
  color: "var(--MH-Theme-Neutrals-Black, #171717)",
};

const ROW_SUBTITLE_STYLE = {
  margin: 0,
  color: "var(--MH-Theme-Neutrals-Dark, #6A6A6A)",
};

const ROW_ACTIONS_STYLE = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  flexShrink: 0,
};

const OUTPUTS_ROW_STYLE = {
  display: "flex",
  flexWrap: "wrap",
  gap: 4,
  padding: "0 16px 12px",
};

const EMPTY_NOTE_STYLE = {
  margin: 0,
  color: "var(--MH-Theme-Neutrals-Dark, #6A6A6A)",
};

const FILTERS_ROW_STYLE = {
  display: "flex",
  flexWrap: "wrap",
  gap: 4,
};

const SEARCH_WRAPPER_STYLE = {
  position: "relative",
  width: "100%",
};

const SEARCH_ICON_STYLE = {
  position: "absolute",
  right: 12,
  top: 8,
  color: "var(--MH-Theme-Neutrals-Dark, #6A6A6A)",
  pointerEvents: "none",
};

// Every terminal channel a block produces, flattened out of its per-stream
// shape into the flat pill list the catalog's "Show Outputs" toggle displays.
function flattenOutputs(block) {
  const channels = [];
  blockOutputs(block).forEach((stream) => {
    (stream?.channels || []).forEach((channel) => {
      channels.push({
        key: channelKey(stream, channel.index),
        label: channel.label,
      });
    });
  });
  return channels;
}

// The modalities a block's outputs span (eeg, video, audio, ...), as stored on
// each output stream by the seed script's `describe()` pass.
function modalitiesOf(block) {
  return new Set(
    blockOutputs(block).map((stream) => stream?.modality).filter(Boolean)
  );
}

// Short sensor names are acronyms (eeg, ecg, ...); the rest read as words.
function modalityLabel(modality) {
  return modality.length <= 3
    ? modality.toUpperCase()
    : modality.charAt(0).toUpperCase() + modality.slice(1);
}

// Opens or closes a group of filter chips; the chips follow in their own row.
function FilterToggle({ label, count, open, onToggle }) {
  return (
    <Button
      variant="subtle"
      aria-expanded={open}
      onClick={onToggle}
      trailingIcon={
        <ArrowDropDownIcon
          style={{ transform: open ? "rotate(180deg)" : undefined }}
        />
      }
    >
      {count > 0 ? `${label} (${count})` : label}
    </Button>
  );
}

function isFavoritedBy(block, userId) {
  return (block?.favoritedBy || []).some((profile) => profile.id === userId);
}

/**
 * The data-linking flow (Figma nodes 445-2936 and 445-4145): a warning note
 * gates a larger panel listing the sources already linked into the study,
 * plus the full catalog to link more from. Clicking a linked source's
 * settings gear hands off to `onOpenSettings` and closes this modal — editing
 * an instance's settings happens back in the study builder's sidebar, not here.
 *
 * The visual builder links sources through this same modal. Its copy differs
 * and it has no warning gate, which is all `description` and `warning` are for.
 *
 * @param {string} [description] - Replaces the study-flavoured intro line.
 * @param {string|null} [warning] - Replaces the warning note; `null` skips the
 *   warning step and opens straight on the catalog.
 */
export default function LinkDataSourceModal({
  open,
  user,
  sources,
  selectedSourceId,
  onClose,
  onAddSource,
  onRemoveSource,
  onOpenSettings,
  description,
  warning,
}) {
  const { t } = useTranslation("builder");
  const firstStep = warning === null ? "browse" : "warning";
  const [step, setStep] = useState(firstStep);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(() => new Set());
  const [modalities, setModalities] = useState(() => new Set());
  const [openGroups, setOpenGroups] = useState(() => new Set());
  const [showOutputs, setShowOutputs] = useState(false);
  const [justLinkedId, setJustLinkedId] = useState(null);

  // Every open starts back at the warning note — this is a "know what you're
  // doing" gate, not a one-time dismissal.
  useEffect(() => {
    if (open) {
      setStep(firstStep);
      setSearch("");
      setFilters(new Set());
      setModalities(new Set());
      setOpenGroups(new Set());
      setShowOutputs(false);
      setJustLinkedId(null);
    }
  }, [open]);

  // The new source lands in the linked list above, which is usually scrolled
  // out of view from the catalog row that was clicked, so the row confirms it.
  useEffect(() => {
    if (!justLinkedId) return undefined;
    const timer = setTimeout(() => setJustLinkedId(null), 1500);
    return () => clearTimeout(timer);
  }, [justLinkedId]);

  const linkBlock = (blockId) => {
    onAddSource(blockId);
    setJustLinkedId(blockId);
  };

  const { data } = useQuery(DATA_SOURCE_BLOCKS, { skip: !open });
  const blocks = data?.dataSourceBlocks || [];
  useDescribedBlocks(blocks);

  const [manageFavorite] = useMutation(MANAGE_FAVORITE_DATA_SOURCE_BLOCKS, {
    refetchQueries: [{ query: DATA_SOURCE_BLOCKS }],
    awaitRefetchQueries: true,
  });

  const toggleFavorite = (block) => {
    if (!user?.id) return;
    const active = isFavoritedBy(block, user.id);
    manageFavorite({
      variables: {
        id: user.id,
        dataSourceBlockAction: {
          [active ? "disconnect" : "connect"]: { id: block.id },
        },
      },
    });
  };

  const toggleIn = (setter) => (key) => {
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };
  const toggleFilter = toggleIn(setFilters);
  const toggleModality = toggleIn(setModalities);
  const toggleGroup = toggleIn(setOpenGroups);

  const allModalities = useMemo(
    () => [...new Set(blocks.flatMap((block) => [...modalitiesOf(block)]))].sort(),
    [blocks]
  );

  const filteredBlocks = useMemo(() => {
    const query = search.trim().toLowerCase();
    const byOfficial = filters.has("official");
    const byMine = filters.has("mine");
    return blocks.filter((block) => {
      if (query && !block.title?.toLowerCase().includes(query)) return false;
      if (byOfficial || byMine) {
        const matchesOfficial = byOfficial && block.isOfficial;
        const matchesMine = byMine && block.author?.id === user?.id;
        if (!matchesOfficial && !matchesMine) return false;
      }
      if (modalities.size) {
        const blockModalities = modalitiesOf(block);
        if (![...modalities].some((m) => blockModalities.has(m))) return false;
      }
      return true;
    });
  }, [blocks, search, filters, modalities, user]);

  if (!open) return null;

  const title = t("dataSources.linkModal.title", {}, { default: "Link a Data Source" });
  const settingsLabel = t("dataSources.settingsLabel", {}, { default: "Settings" });
  const unlinkLabel = t("dataSources.unlinkLabel", {}, { default: "Unlink" });
  const linkLabel = t("dataSources.linkLabel", {}, { default: "Link" });
  const linkedLabel = t("dataSources.linkedLabel", {}, { default: "Linked" });
  const closeLabel = t("dataSources.linkModal.close", {}, { default: "Close" });
  const favoriteAddLabel = t("dataSources.favoriteAddLabel", {}, {
    default: "Add to favorites",
  });
  const favoriteRemoveLabel = t("dataSources.favoriteRemoveLabel", {}, {
    default: "Remove from favorites",
  });

  const headerRow = (
    <div style={HEADER_ROW_STYLE}>
      <h2 className="MH-Type-Title-Large" style={TITLE_STYLE}>
        {title}
      </h2>
      <IconButton
        variant="neutral"
        icon={<CloseIcon />}
        ariaLabel={closeLabel}
        title={closeLabel}
        onClick={onClose}
      />
    </div>
  );

  if (step === "warning") {
    return (
      <Modal open={open} onClose={onClose} title={null}>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {headerRow}
          <p className="MH-Type-Body-Base" style={BODY_TEXT_STYLE}>
            {description ?? t("dataSources.linkModal.description", {}, {
              default:
                "Add external data sources to collect physiological data while a study is happening.",
            })}
          </p>
          <div style={WARNING_BOX_STYLE}>
            <p className="MH-Type-Body-Base" style={WARNING_TEXT_STYLE}>
              {warning ?? t("dataSources.linkModal.warning", {}, {
                default:
                  "Proceed only if you know what you're doing or if you need external data sources in your study.",
              })}
            </p>
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <Button variant="filled" tone="tertiary" onClick={() => setStep("browse")}>
              {t("dataSources.linkModal.continue", {}, { default: "Continue" })}
            </Button>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal open={open} onClose={onClose} title={null} size="large">
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {headerRow}
        <p className="MH-Type-Body-Base" style={BODY_TEXT_STYLE}>
          {description ?? t("dataSources.linkModal.description", {}, {
            default:
              "Add external data sources to collect physiological data while a study is happening.",
          })}
        </p>

        <div style={SECTION_STYLE}>
          <p className="MH-Type-Body-Base" style={SECTION_LABEL_STYLE}>
            {t("dataSources.linkModal.linkedHeading", {}, {
              default: "Linked Data Sources",
            })}
          </p>
          {sources.length === 0 ? (
            <p className="MH-Type-Body-Base" style={EMPTY_NOTE_STYLE}>
              {t("dataSources.linkModal.noneLinkedYet", {}, {
                default: "You haven't linked any data sources yet.",
              })}
            </p>
          ) : (
            sources.map((source) => (
              <div
                key={source.id}
                style={ROW_STYLE(
                  source.id === selectedSourceId
                    ? "var(--MH-Theme-Neutrals-Light-Green, #F6F9F8)"
                    : "var(--MH-Theme-Neutrals-White, #FFFFFF)",
                  "1px solid var(--MH-Theme-Neutrals-Lighter, #F3F3F3)"
                )}
              >
                <div style={ROW_HEADER_STYLE}>
                  <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                    <p className="MH-Type-Title-Base" style={ROW_TITLE_STYLE}>
                      {source.label || source.block?.title}
                    </p>
                    <p className="MH-Type-Body-Base" style={ROW_SUBTITLE_STYLE}>
                      {source.block?.requirementLabel || source.block?.title}
                    </p>
                  </div>
                  <div style={ROW_ACTIONS_STYLE}>
                    <FavoriteButton
                      active={isFavoritedBy(source.block, user?.id)}
                      onToggle={() => toggleFavorite(source.block)}
                      addLabel={favoriteAddLabel}
                      removeLabel={favoriteRemoveLabel}
                    />
                    <IconButton
                      variant="neutral"
                      icon={<SettingsIcon />}
                      ariaLabel={settingsLabel}
                      title={settingsLabel}
                      onClick={() => onOpenSettings(source.id)}
                    />
                    <IconButton
                      variant="filled"
                      tone="tertiary"
                      icon={<LinkOffIcon />}
                      ariaLabel={unlinkLabel}
                      title={unlinkLabel}
                      onClick={() => onRemoveSource(source)}
                    />
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <div style={SECTION_STYLE}>
          <p className="MH-Type-Body-Base" style={SECTION_LABEL_STYLE}>
            {t("dataSources.linkModal.catalogHeading", {}, { default: "All Data Sources" })}
          </p>
          <div style={SEARCH_WRAPPER_STYLE}>
            <Input
              value={search}
              onChange={setSearch}
              placeholder={t("dataSources.linkModal.searchPlaceholder", {}, {
                default: "Search for data sources",
              })}
              style={{ paddingRight: 40 }}
              aria-label={t("dataSources.linkModal.searchPlaceholder", {}, {
                default: "Search for data sources",
              })}
            />
            <span style={SEARCH_ICON_STYLE} aria-hidden>
              <SearchIcon />
            </span>
          </div>
          <div style={FILTERS_ROW_STYLE}>
            <FilterToggle
              label={t("dataSources.linkModal.filterAuthorship", {}, {
                default: "Created by",
              })}
              count={filters.size}
              open={openGroups.has("authorship")}
              onToggle={() => toggleGroup("authorship")}
            />
            <FilterToggle
              label={t("dataSources.linkModal.filterModality", {}, {
                default: "Modality",
              })}
              count={modalities.size}
              open={openGroups.has("modality")}
              onToggle={() => toggleGroup("modality")}
            />
            <Chip
              label={t("dataSources.linkModal.filterShowOutputs", {}, {
                default: "Show Outputs",
              })}
              selected={showOutputs}
              onClick={() => setShowOutputs((prev) => !prev)}
              onClose={showOutputs ? () => setShowOutputs(false) : undefined}
            />
          </div>
          {openGroups.has("authorship") && (
            <div style={FILTERS_ROW_STYLE}>
              <Chip
                label={t("dataSources.linkModal.filterOfficial", {}, {
                  default: "Created by MindHive",
                })}
                selected={filters.has("official")}
                onClick={() => toggleFilter("official")}
                onClose={filters.has("official") ? () => toggleFilter("official") : undefined}
              />
              <Chip
                label={t("dataSources.linkModal.filterMine", {}, { default: "Created by you" })}
                selected={filters.has("mine")}
                onClick={() => toggleFilter("mine")}
                onClose={filters.has("mine") ? () => toggleFilter("mine") : undefined}
              />
            </div>
          )}
          {openGroups.has("modality") && (
            <div style={FILTERS_ROW_STYLE}>
              {allModalities.map((modality) => (
                <Chip
                  key={modality}
                  label={modalityLabel(modality)}
                  selected={modalities.has(modality)}
                  onClick={() => toggleModality(modality)}
                  onClose={
                    modalities.has(modality) ? () => toggleModality(modality) : undefined
                  }
                />
              ))}
            </div>
          )}
        </div>

        <div style={SECTION_STYLE}>
          {filteredBlocks.length === 0 ? (
            <p className="MH-Type-Body-Base" style={EMPTY_NOTE_STYLE}>
              {t("dataSources.linkModal.catalogEmpty", {}, {
                default: "No data sources match your search.",
              })}
            </p>
          ) : (
            filteredBlocks.map((block) => (
              <div
                key={block.id}
                style={ROW_STYLE(
                  "var(--MH-Theme-Neutrals-White, #FFFFFF)",
                  "1px solid var(--MH-Theme-Neutrals-Lighter, #F3F3F3)"
                )}
              >
                <div style={ROW_HEADER_STYLE}>
                  <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                    <p className="MH-Type-Title-Base" style={ROW_TITLE_STYLE}>
                      {block.title}
                    </p>
                    <p className="MH-Type-Body-Base" style={ROW_SUBTITLE_STYLE}>
                      {block.requirementLabel || block.description}
                    </p>
                  </div>
                  <div style={ROW_ACTIONS_STYLE}>
                    <FavoriteButton
                      active={isFavoritedBy(block, user?.id)}
                      onToggle={() => toggleFavorite(block)}
                      addLabel={favoriteAddLabel}
                      removeLabel={favoriteRemoveLabel}
                    />
                    <IconButton
                      variant="filled"
                      tone="tertiary"
                      icon={block.id === justLinkedId ? <CheckIcon /> : <LinkIcon />}
                      ariaLabel={block.id === justLinkedId ? linkedLabel : linkLabel}
                      title={block.id === justLinkedId ? linkedLabel : linkLabel}
                      onClick={() => linkBlock(block.id)}
                    />
                  </div>
                </div>
                {showOutputs && flattenOutputs(block).length > 0 && (
                  <div style={OUTPUTS_ROW_STYLE}>
                    {flattenOutputs(block).map((channel) => (
                      <Chip
                        key={channel.key}
                        label={channel.label}
                        variant="static"
                        tone="neutral"
                      />
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </Modal>
  );
}
