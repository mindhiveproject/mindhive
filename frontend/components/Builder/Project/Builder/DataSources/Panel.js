"use client";

import useTranslation from "next-translate/useTranslation";

import PanelHeader from "../../../../DesignSystem/PanelHeader";
import Button from "../../../../DesignSystem/Button";
import IconButton from "../../../../DesignSystem/IconButton";
import { SettingsIcon } from "../../../../DesignSystem/Icons";

const BODY_STYLE = {
  display: "flex",
  flexDirection: "column",
  gap: 8,
  padding: "0 16px 16px",
  overflowY: "auto",
};

const EMPTY_STYLE = {
  margin: 0,
  color: "var(--MH-Theme-Neutrals-Medium, #A1A1A1)",
};

const ROW_STYLE = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  width: "100%",
  padding: "12px 8px 12px 16px",
  boxSizing: "border-box",
  borderRadius: 12,
  border: "1px solid var(--MH-Theme-Neutrals-Light, #E6E6E6)",
  background: "var(--MH-Theme-Neutrals-White, #FFFFFF)",
};

// Selected means "this source's settings panel is open" — same fill the
// Visual Builder's parameter cards use for their active row, border unchanged.
const ROW_SELECTED_STYLE = {
  background: "var(--MH-Theme-Neutrals-Light-Green, #F6F9F8)",
};

const ROW_TEXT_STYLE = {
  display: "flex",
  flexDirection: "column",
  flex: 1,
  minWidth: 0,
};

const ROW_TITLE_STYLE = {
  margin: 0,
  // Figma draws these Semibold; MH-Type-Title-Base is Medium (500).
  fontWeight: 600,
  color: "var(--MH-Theme-Neutrals-Black, #171717)",
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
};

const ROW_SUBTITLE_STYLE = {
  margin: 0,
  color: "var(--MH-Theme-Neutrals-Dark, #6A6A6A)",
};

const SUGGESTIONS_HEADER_STYLE = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  marginTop: 8,
};

const SUGGESTIONS_TEXT_STYLE = {
  flex: 1,
  margin: 0,
  color: "var(--MH-Theme-Neutrals-Dark, #6A6A6A)",
};

/**
 * The "External data sources" card shown in the popover that the canvas top
 * bar's data sources button opens (Figma node 445-3380): the study's linked
 * sources, each with a settings gear, and a "More" button into the full
 * link-a-source modal. Devices that visual blocks on the canvas need but the
 * study hasn't linked are listed under the linked ones, each linkable in one
 * click.
 */
export default function DataSourcesPanel({
  sources,
  suggestions,
  isLinking,
  selectedSourceId,
  onLinkSuggestions,
  onOpenLink,
  onOpenSettings,
  onClose,
}) {
  const { t } = useTranslation("builder");

  return (
    <>
      <PanelHeader
        title={t("dataSources.panelTitle", {}, { default: "External data sources" })}
        subtitle={t("dataSources.panelSubtitle", {}, {
          default: "This study collects data from external devices",
        })}
        actions={
          <Button variant="filled" tone="tertiary" onClick={onOpenLink}>
            {t("dataSources.more", {}, { default: "More" })}
          </Button>
        }
        onClose={onClose}
      />
      <div style={BODY_STYLE}>
        {sources.length === 0 && suggestions.length === 0 ? (
          <p className="MH-Type-Body-Base" style={EMPTY_STYLE}>
            {t("dataSources.panelEmpty", {}, {
              default: "No data sources linked to this study yet.",
            })}
          </p>
        ) : (
          sources.map((source) => (
            <div
              key={source.id}
              style={
                source.id === selectedSourceId
                  ? { ...ROW_STYLE, ...ROW_SELECTED_STYLE }
                  : ROW_STYLE
              }
            >
              <div style={ROW_TEXT_STYLE}>
                <p className="MH-Type-Title-Base" style={ROW_TITLE_STYLE}>
                  {source.label || source.block?.title}
                </p>
                <p className="MH-Type-Body-Base" style={ROW_SUBTITLE_STYLE}>
                  {source.block?.requirementLabel || source.block?.title}
                </p>
              </div>
              <IconButton
                variant="neutral"
                icon={<SettingsIcon />}
                ariaLabel={t("dataSources.settingsLabel", {}, { default: "Settings" })}
                title={t("dataSources.settingsLabel", {}, { default: "Settings" })}
                onClick={() => onOpenSettings(source.id)}
              />
            </div>
          ))
        )}
        {suggestions.length > 0 && (
          <>
            <div style={SUGGESTIONS_HEADER_STYLE}>
              <p className="MH-Type-Body-Base" style={SUGGESTIONS_TEXT_STYLE}>
                {t("dataSources.needed.heading", {}, {
                  default: "Visuals in this study need these devices",
                })}
              </p>
              {suggestions.length > 1 && (
                <Button
                  variant="tonal"
                  disabled={isLinking}
                  onClick={() => onLinkSuggestions(suggestions)}
                >
                  {t("dataSources.needed.linkAll", {}, { default: "Link all" })}
                </Button>
              )}
            </div>
            {suggestions.map((suggestion) => (
              <div key={suggestion.key} style={ROW_STYLE}>
                <div style={ROW_TEXT_STYLE}>
                  <p className="MH-Type-Title-Base" style={ROW_TITLE_STYLE}>
                    {suggestion.source.label || suggestion.source.block.title}
                  </p>
                  <p className="MH-Type-Body-Base" style={ROW_SUBTITLE_STYLE}>
                    {suggestion.visualTitles.join(", ")}
                  </p>
                </div>
                <Button
                  variant="text"
                  disabled={isLinking}
                  onClick={() => onLinkSuggestions([suggestion])}
                >
                  {t("dataSources.linkLabel", {}, { default: "Link" })}
                </Button>
              </div>
            ))}
          </>
        )}
      </div>
    </>
  );
}
