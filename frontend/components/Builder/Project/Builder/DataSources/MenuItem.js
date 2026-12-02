"use client";

import { useCallback, useRef, useState } from "react";
import useTranslation from "next-translate/useTranslation";

import Popover from "../../../../DesignSystem/Popover";
import { SideMenuItem } from "../../../../DesignSystem/SideMenu";
import { WaveformIcon } from "../../../../DesignSystem/Icons";

import DataSourcesPanel from "./Panel";

/**
 * The entry to the study's external data sources, in the builder's actions
 * menu. It opens a popover, to the menu's right, with the linked sources and
 * the devices the study's visuals still need; the popover's "More" button goes
 * on to the full link-a-source modal, and each source's gear to its settings.
 */
export default function DataSourcesMenuItem({
  sources,
  suggestions,
  isLinking,
  selectedSourceId,
  onLinkSuggestions,
  onOpenLink,
  onOpenSettings,
}) {
  const { t } = useTranslation("builder");
  const anchorRef = useRef(null);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  return (
    <>
      <SideMenuItem
        ref={anchorRef}
        id="dataSourcesButton"
        icon={<WaveformIcon />}
        label={t("dataSources.topBarButton", {}, {
          default: "External datasource",
        })}
        selected={open}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((prev) => !prev)}
      />
      <Popover
        open={open}
        anchorRef={anchorRef}
        onClose={close}
        side="right"
        align="start"
        width={360}
        ariaLabel={t("dataSources.panelTitle", {}, {
          default: "External data sources",
        })}
      >
        <DataSourcesPanel
          sources={sources}
          suggestions={suggestions}
          isLinking={isLinking}
          selectedSourceId={selectedSourceId}
          onLinkSuggestions={onLinkSuggestions}
          onOpenLink={() => {
            close();
            onOpenLink();
          }}
          onOpenSettings={(id) => {
            close();
            onOpenSettings(id);
          }}
          onClose={close}
        />
      </Popover>
    </>
  );
}
