"use client";

import { useCallback, useRef, useState } from "react";
import useTranslation from "next-translate/useTranslation";

import Button from "../../../../DesignSystem/Button";
import Popover from "../../../../DesignSystem/Popover";
import { WaveformIcon } from "../../../../DesignSystem/Icons";

import DataSourcesPanel from "./Panel";

/**
 * The entry to the study's external data sources, in the canvas top bar next
 * to "Add a comment". It opens a popover with the linked sources and the
 * devices the study's visuals still need; the popover's "More" button goes on
 * to the full link-a-source modal, and each source's gear to its settings.
 */
export default function DataSourcesTopBarButton({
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
    <div ref={anchorRef}>
      <Button
        id="dataSourcesButton"
        type="button"
        variant="filled"
        tone="primary"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((prev) => !prev)}
        leadingIcon={<WaveformIcon style={{ width: "20px", height: "20px" }} />}
      >
        {t("dataSources.topBarButton", {}, { default: "External datasource" })}
      </Button>
      <Popover
        open={open}
        anchorRef={anchorRef}
        onClose={close}
        side="bottom"
        align="end"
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
    </div>
  );
}
