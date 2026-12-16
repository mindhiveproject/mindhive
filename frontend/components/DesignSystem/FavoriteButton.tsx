"use client";

import { useState } from "react";

import { StarFilledIcon, StarIcon } from "./Icons";

/**
 * Props for {@link FavoriteButton}. Any extra prop (e.g. `data-card-action`) is
 * forwarded to the underlying `<button>`.
 */
export interface FavoriteButtonProps
  extends Omit<
    React.ComponentPropsWithoutRef<"button">,
    "onToggle" | "aria-pressed" | "aria-label"
  > {
  /** Whether the item is favorited. @default false */
  active?: boolean;
  /** Fired on click. The event is already `preventDefault`/`stopPropagation`-ed. */
  onToggle?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  /** Accessible name when inactive, e.g. "Add to favorites". */
  addLabel: string;
  /** Accessible name when active, e.g. "Remove from favorites". */
  removeLabel: string;
  /** Disabled state. @default false */
  disabled?: boolean;
  /** Optional extra class on the root button. */
  className?: string;
  /**
   * Colour of the active star: `accent` (yellow, cards) or `primary` (blue,
   * e.g. the media library grid). @default "accent"
   */
  tone?: "accent" | "primary";
}

/**
 * Star toggle used on cards (Figma Design System node 5082:1655). A 40px
 * circle, text-button style: transparent at rest, with a fill that only
 * appears on hover.
 *
 *  - inactive: transparent + black outline star; hover fills Neutrals/Lighter.
 *  - active:   transparent + filled Accent star; hover fills Accent/Light
 *              (`tone="primary"`: Primary/Dark star, Primary/Light hover).
 *
 * Controlled and data-free: the caller owns `active` and `onToggle`. It also
 * stops the event so the button can sit on top of a clickable card without
 * triggering the card's link.
 */
const BASE_STYLE: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
  width: "40px",
  height: "40px",
  padding: "8px",
  borderRadius: "100px",
  boxSizing: "border-box",
  border: "none",
  cursor: "pointer",
  transition: "background-color 0.2s, color 0.2s",
};

const INACTIVE: React.CSSProperties = {
  background: "transparent",
  color: "var(--MH-Theme-Neutrals-Black, #171717)",
};
const INACTIVE_HOVER: React.CSSProperties = {
  background: "var(--MH-Theme-Neutrals-Lighter, #f3f3f3)",
};

const ACTIVE: React.CSSProperties = {
  background: "transparent",
  color: "var(--MH-Theme-Accent-Base, #f2be42)",
};
const ACTIVE_HOVER: React.CSSProperties = {
  background: "var(--MH-Theme-Accent-Light, #fdf2d0)",
};

const ACTIVE_PRIMARY: React.CSSProperties = {
  background: "transparent",
  color: "var(--MH-Theme-Primary-Dark, #336f8a)",
};
const ACTIVE_PRIMARY_HOVER: React.CSSProperties = {
  background: "var(--MH-Theme-Primary-Light, #def8fb)",
};

const DISABLED: React.CSSProperties = {
  background: "transparent",
  color: "var(--MH-Theme-Neutrals-Medium, #a1a1a1)",
  cursor: "default",
};

const FOCUS_STYLE = `
.DesignSystem-FavoriteButton:focus-visible {
  outline: 2px solid var(--MH-Theme-Primary-Dark, #336f8a);
  outline-offset: 2px;
}
.DesignSystem-FavoriteButton svg {
  display: block;
  width: 24px;
  height: 24px;
}
`;

export default function FavoriteButton({
  active = false,
  onToggle,
  addLabel,
  removeLabel,
  disabled = false,
  className,
  tone = "accent",
  ...rest
}: FavoriteButtonProps) {
  const [hovered, setHovered] = useState(false);

  const activeStyle = tone === "primary" ? ACTIVE_PRIMARY : ACTIVE;
  const activeHover = tone === "primary" ? ACTIVE_PRIMARY_HOVER : ACTIVE_HOVER;
  let style: React.CSSProperties = { ...BASE_STYLE, ...(active ? activeStyle : INACTIVE) };
  if (disabled) {
    style = { ...style, ...DISABLED };
  } else if (hovered) {
    style = { ...style, ...(active ? activeHover : INACTIVE_HOVER) };
  }

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: FOCUS_STYLE }} />
      <button
        type="button"
        className={
          className
            ? "DesignSystem-FavoriteButton " + className
            : "DesignSystem-FavoriteButton"
        }
        style={style}
        disabled={disabled}
        aria-pressed={active}
        aria-label={active ? removeLabel : addLabel}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (!disabled) onToggle?.(e);
        }}
        {...rest}
      >
        <span aria-hidden style={{ display: "flex", width: 24, height: 24 }}>
          {active ? <StarFilledIcon /> : <StarIcon />}
        </span>
      </button>
    </>
  );
}
