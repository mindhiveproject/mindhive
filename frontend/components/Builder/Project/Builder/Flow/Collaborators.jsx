import { useEffect, useState } from "react";
import { ViewportPortal, useStore } from "@xyflow/react";
import useTranslation from "next-translate/useTranslation";

import Button from "../../../../DesignSystem/Button";
import Chip from "../../../../DesignSystem/Chip";
import Tooltip from "../../../../DesignSystem/Tooltip";
import { ErrorOutlineIcon, InfoIcon } from "../../../../DesignSystem/Icons";
import { useSideMenuCollapsed } from "../../../../DesignSystem/SideMenu";

const STATUS_STACK_STYLE = {
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-start",
  gap: 8,
};

const STATUS_ICON_STYLE = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: 40,
  height: 40,
};

/**
 * A status in the builder's actions menu footer: a static chip while the menu
 * is open, its icon with the message as a tooltip on the rail.
 * `tone="neutral"` is for an expected state (a locked study), not a problem.
 */
function StatusChip({ message, tone, action = null }) {
  const collapsed = useSideMenuCollapsed();
  const neutral = tone === "neutral";
  if (collapsed) {
    return (
      <Tooltip content={message} side="right">
        <span
          role="status"
          aria-label={message}
          style={{
            ...STATUS_ICON_STYLE,
            color: neutral
              ? "var(--MH-Theme-Neutrals-Dark, #6a6a6a)"
              : "var(--MH-Color-Text-Critical)",
          }}
        >
          {neutral ? <InfoIcon /> : <ErrorOutlineIcon />}
        </span>
      </Tooltip>
    );
  }
  return (
    <div role="status" style={STATUS_STACK_STYLE}>
      <Chip
        variant="static"
        tone={neutral ? "neutral" : "danger"}
        label={message}
        labelLines={3}
      />
      {action}
    </div>
  );
}

/**
 * Why live collaboration is off; the caller shows it only then. Without a
 * `message`, the connection dropped.
 */
export function CollaborationStatus({ message, tone }) {
  const { t } = useTranslation("builder");
  return (
    <StatusChip
      tone={tone}
      message={
        message ||
        t("collaboration.offline", {}, {
          default: "Offline: your changes will be shared when you reconnect",
        })
      }
    />
  );
}

const RELOAD_SECONDS = 5;

/**
 * The study was reopened while open here: reload in a few seconds (or now)
 * so this page connects again with live editing for everyone.
 */
export function ReopenedNotice() {
  const { t } = useTranslation("builder");
  const [seconds, setSeconds] = useState(RELOAD_SECONDS);
  useEffect(() => {
    if (seconds <= 0) {
      window.location.reload();
      return undefined;
    }
    const timer = setTimeout(() => setSeconds((left) => left - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);
  return (
    <StatusChip
      tone="neutral"
      message={t("collaboration.reopenedCountdown", { seconds }, {
        default: "Study reopened: live collaboration starts in {{seconds}}s",
      })}
      action={
        <Button
          type="button"
          variant="subtle"
          onClick={() => window.location.reload()}
        >
          {t("collaboration.startNow", {}, { default: "Start now" })}
        </Button>
      }
    />
  );
}

/** Other people's pointers, drawn on the canvas where they point. */
export function RemoteCursors({ others }) {
  // keep pointers and names the same size at any zoom
  const zoom = useStore((state) => state.transform[2]);
  return (
    <ViewportPortal>
      {others
        .filter((person) => person.cursor)
        .map(({ user, cursor }) => (
          <div
            key={user.id}
            style={{
              position: "absolute",
              transform: `translate(${cursor.x}px, ${cursor.y}px) scale(${1 / zoom})`,
              transformOrigin: "0 0",
              pointerEvents: "none",
              zIndex: 1000,
            }}
          >
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
              <path
                d="M1 1 L1 15 L5 11 L8 17 L10.5 16 L7.5 10 L13 10 Z"
                fill={user.color}
                stroke="#ffffff"
                strokeWidth="1.2"
              />
            </svg>
            <div
              style={{
                marginLeft: 14,
                marginTop: -4,
                padding: "2px 6px",
                borderRadius: 4,
                background: user.color,
                color: "#ffffff",
                font: "var(--MH-Type-Label-Small)",
                whiteSpace: "nowrap",
              }}
            >
              {user.name}
            </div>
          </div>
        ))}
    </ViewportPortal>
  );
}
