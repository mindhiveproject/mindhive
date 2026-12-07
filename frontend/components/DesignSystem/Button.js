"use client";

import { useState } from "react";

// Shared base: 40px height, 8px vertical padding, 24px horizontal, pill radius, MH-Type/label/base (Inter Medium 14/20)
const BASE_STYLE = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "8px",
  width: "fit-content",
  flexGrow: 0,
  flexShrink: 0,
  height: "40px",
  paddingTop: "8px",
  paddingBottom: "8px",
  paddingLeft: "24px",
  paddingRight: "24px",
  borderRadius: "100px",
  boxSizing: "border-box",
  border: "none",
  cursor: "pointer",
  transition: "background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s",
};

// With leading icon: left padding 16px (Figma spec)
const WITH_LEADING_ICON = {
  paddingLeft: "16px",
};

// With trailing icon: right padding 16px, mirroring WITH_LEADING_ICON.
const WITH_TRAILING_ICON = {
  paddingRight: "16px",
};

// The colour families a button can be painted in. `primary` is the platform
// default; `accent` is the hue the mockups give the Parameters area, so a
// parameter's own actions read as one group set apart from the chrome round it.
// Only filled, outline and text carry a brand colour and vary by tone — subtle
// is a neutral surface and ignores it, and tonal keeps its calypso container
// for every tone but tertiary, which brings its own (see `tonal` below).
const TONES = {
  primary: {
    fill: "var(--MH-Theme-Primary-Dark, #336F8A)",
    // Figma pressed — a mid calypso, softer than Primary Base so the drop from
    // the hover tint doesn't read as harsh without a fill animation.
    fillPressed: "#559BBB",
    edge: "var(--MH-Theme-Primary-Dark, #336F8A)",
    edgePressed: "var(--MH-Theme-Primary-Light, #DEF8FB)",
    // Figma draws the text label at Primary Base (~2:1 on white); the DS keeps
    // the accessible Primary Dark instead.
    label: "var(--MH-Theme-Primary-Dark, #336F8A)",
  },
  accent: {
    fill: "var(--MH-Theme-Additional-Accent-Base, #6F26CE)",
    fillPressed: "var(--MH-Theme-Additional-Accent-Dark, #3F288F)",
    edge: "var(--MH-Theme-Additional-Accent-Base, #6F26CE)",
    edgePressed: "var(--MH-Theme-Additional-Accent-Light, #F5F2FF)",
    label: "var(--MH-Theme-Additional-Accent-Base, #6F26CE)",
    // An Accent Dark tint, like warning's below, so the text variant reads on
    // the purple Accent Light of an information MessageCard.
    textHover: "rgba(63, 40, 143, 0.08)",
    textPressed: "rgba(63, 40, 143, 0.16)",
  },
  // The hue the data sources mockups give link/unlink and catalog actions, so
  // that area reads as one group set apart from the platform's Primary chrome.
  tertiary: {
    fill: "var(--MH-Theme-Tertiary-Base, #55808C)",
    fillPressed: "var(--MH-Theme-Tertiary-Dark, #0D3944)",
    edge: "var(--MH-Theme-Tertiary-Base, #55808C)",
    edgePressed: "var(--MH-Theme-Tertiary-Light, #F6F9F8)",
    label: "var(--MH-Theme-Tertiary-Base, #55808C)",
    // The data source block's secondary action ("Settings", "Edit Block"):
    // Tertiary Medium behind a black label, so it reads on a Light-Green card
    // where the calypso tonal would clash.
    tonal: {
      base: "var(--MH-Theme-Tertiary-Medium, #D3E0E3)",
      label: "var(--MH-Theme-Neutrals-Black, #171717)",
      hover: "#C2D3D7",
      pressed: "var(--MH-Theme-Tertiary-Base, #55808C)",
    },
  },
  // Muted grey, for a secondary action that sits beside a primary one and
  // should read as quieter — e.g. "Disconnect" next to a connected device.
  neutral: {
    fill: "var(--MH-Theme-Neutrals-Medium, #A1A1A1)",
    fillPressed: "var(--MH-Theme-Neutrals-Dark, #6A6A6A)",
    edge: "var(--MH-Theme-Neutrals-Medium, #A1A1A1)",
    edgePressed: "var(--MH-Theme-Neutrals-Lighter, #F3F3F3)",
    label: "var(--MH-Theme-Neutrals-Medium, #A1A1A1)",
  },
  // A destructive action. The text variant's hover and pressed are a Warning
  // Dark tint instead of the shared grey, so it reads on the pink Warning
  // Light of a MessageCard as well as on white.
  warning: {
    fill: "var(--MH-Theme-Warning-Base, #B9261A)",
    fillPressed: "var(--MH-Theme-Warning-Dark, #8F1F14)",
    edge: "var(--MH-Theme-Warning-Base, #B9261A)",
    edgePressed: "var(--MH-Theme-Warning-Light, #EDCECD)",
    label: "var(--MH-Theme-Warning-Dark, #8F1F14)",
    textHover: "rgba(143, 31, 20, 0.08)",
    textPressed: "rgba(143, 31, 20, 0.16)",
  },
};

// --- Filled
const FILLED_BASE = {
  ...BASE_STYLE,
  background: "var(--MH-Theme-Primary-Dark, #336f8a)",
  color: "var(--MH-Theme-Neutrals-White, #ffffff)",
};
// Figma hover: resting fill + a 20% Primary Light state layer, plus Elevation Medium.
const FILLED_HOVER = {
  background:
    "linear-gradient(0deg, rgba(222, 248, 251, 0.2), rgba(222, 248, 251, 0.2)), var(--MH-Theme-Primary-Dark, #336f8a)",
  boxShadow: "var(--MH-Theme-Elevation-Medium, 2px 2px 8px rgba(0, 0, 0, 0.1))",
};
const FILLED_DISABLED = {
  background: "var(--MH-Theme-Neutrals-Light, #e6e6e6)",
  color: "var(--MH-Theme-Neutrals-Dark, #6a6a6a)",
  cursor: "default",
  boxShadow: "none",
};

// --- Outline
const OUTLINE_BASE = {
  ...BASE_STYLE,
  background: "transparent",
  color: "var(--MH-Theme-Primary-Dark, #336f8a)",
  border: "1px solid var(--MH-Theme-Primary-Dark, #336f8a)",
};
const OUTLINE_HOVER = { background: "var(--MH-Theme-Neutrals-Lighter, #f3f3f3)" };
const OUTLINE_PRESSED = { background: "var(--MH-Theme-Primary-Light, #def8fb)" };
const OUTLINE_DISABLED = {
  border: "1px solid var(--MH-Theme-Neutrals-Medium, #a1a1a1)",
  color: "var(--MH-Theme-Neutrals-Medium, #a1a1a1)",
  background: "transparent",
  cursor: "default",
};

// --- Tonal (calypso: Primary Light container behind a Primary Dark label — Figma node 1049-3662)
const TONAL_BASE = {
  ...BASE_STYLE,
  background: "var(--MH-Theme-Primary-Light, #def8fb)",
  color: "var(--MH-Theme-Primary-Dark, #336f8a)",
};
// Figma literal — one step deeper than Primary Light, short of Primary Medium.
const TONAL_HOVER = { background: "#C0EAEF" };
const TONAL_PRESSED = { background: "var(--MH-Theme-Primary-Medium, #a3d6db)" };
const TONAL_DISABLED = {
  background: "var(--MH-Theme-Neutrals-Light, #e6e6e6)",
  color: "var(--MH-Theme-Neutrals-Dark, #6a6a6a)",
  cursor: "default",
  boxShadow: "none",
};

// --- Subtle (Primary Lighter behind black text, matching IconButton's subtle
// variant so a label and an icon button can sit side by side in one group)
const SUBTLE_BASE = {
  ...BASE_STYLE,
  background: "var(--MH-Theme-Primary-Lighter, #f4f8f7)",
  color: "var(--MH-Theme-Neutrals-Black, #171717)",
};
const SUBTLE_HOVER = { background: "var(--MH-Theme-Neutrals-Light, #e6e6e6)" };
const SUBTLE_PRESSED = {
  background: "var(--MH-Theme-Neutrals-Lighter, #f3f3f3)",
};
const SUBTLE_DISABLED = {
  background: "var(--MH-Theme-Neutrals-Light, #e6e6e6)",
  color: "var(--MH-Theme-Neutrals-Dark, #6a6a6a)",
  cursor: "default",
};

// --- Text
// Figma draws the label at Primary Base (#69BBC4); that lands ~2:1 on white, so
// the DS keeps the accessible Primary Dark instead. Backgrounds match Figma.
const TEXT_BASE = {
  ...BASE_STYLE,
  background: "transparent",
  color: "var(--MH-Theme-Primary-Dark, #336f8a)",
};
const TEXT_HOVER = { background: "var(--MH-Theme-Neutrals-Lighter, #f3f3f3)" };
const TEXT_PRESSED = { background: "var(--MH-Theme-Neutrals-Light, #e6e6e6)" };
const TEXT_DISABLED = {
  color: "var(--MH-Theme-Neutrals-Medium, #a1a1a1)",
  background: "transparent",
  cursor: "default",
};

function getVariantStyles(variant, tone) {
  const palette = TONES[tone] || TONES.primary;
  switch (variant) {
    case "outline":
      return {
        base: {
          ...BASE_STYLE,
          background: "transparent",
          color: palette.edge,
          border: `1px solid ${palette.edge}`,
        },
        hover: OUTLINE_HOVER,
        pressed: { background: palette.edgePressed },
        disabled: OUTLINE_DISABLED,
      };
    case "tonal":
      if (palette.tonal) {
        return {
          base: { ...BASE_STYLE, background: palette.tonal.base, color: palette.tonal.label },
          hover: { background: palette.tonal.hover },
          pressed: { background: palette.tonal.pressed },
          disabled: TONAL_DISABLED,
        };
      }
      return { base: TONAL_BASE, hover: TONAL_HOVER, pressed: TONAL_PRESSED, disabled: TONAL_DISABLED };
    case "subtle":
      return { base: SUBTLE_BASE, hover: SUBTLE_HOVER, pressed: SUBTLE_PRESSED, disabled: SUBTLE_DISABLED };
    case "text":
      return {
        base: { ...BASE_STYLE, background: "transparent", color: palette.label },
        hover: palette.textHover ? { background: palette.textHover } : TEXT_HOVER,
        pressed: palette.textPressed ? { background: palette.textPressed } : TEXT_PRESSED,
        disabled: TEXT_DISABLED,
      };
    case "filled":
    default:
      return {
        base: {
          ...BASE_STYLE,
          background: palette.fill,
          color: "var(--MH-Theme-Neutrals-White, #FFFFFF)",
        },
        hover: FILLED_HOVER,
        pressed: { background: palette.fillPressed },
        disabled: FILLED_DISABLED,
      };
  }
}

// Sizes. Medium is the base above (40px); small and large override its box,
// type and icon. Padding with an icon is narrower on the icon side, as in medium.
const SIZES = {
  small: {
    box: { height: "32px", paddingTop: "4px", paddingBottom: "4px", paddingLeft: "16px", paddingRight: "16px", gap: "6px" },
    leading: { paddingLeft: "12px" },
    trailing: { paddingRight: "12px" },
    typeClass: "MH-Type-Label-Small",
    icon: 18,
  },
  medium: {
    box: {},
    leading: WITH_LEADING_ICON,
    trailing: WITH_TRAILING_ICON,
    typeClass: "MH-Type-Label-Base",
    icon: 24,
  },
  large: {
    box: { height: "48px", paddingTop: "12px", paddingBottom: "12px", paddingLeft: "32px", paddingRight: "32px", gap: "10px" },
    leading: { paddingLeft: "24px" },
    trailing: { paddingRight: "24px" },
    typeClass: "MH-Type-Label-Large",
    icon: 24,
  },
};

const FOCUS_VISIBLE_STYLE = `
.DesignSystem-Button:focus-visible {
  outline: 2px solid var(--MH-Theme-Primary-Dark, #336f8a);
  outline-offset: 2px;
}
.DesignSystem-Button-LeadingIcon svg,
.DesignSystem-Button-TrailingIcon svg {
  fill: currentColor;
}
.DesignSystem-Button--small .DesignSystem-Button-LeadingIcon > svg,
.DesignSystem-Button--small .DesignSystem-Button-LeadingIcon > img,
.DesignSystem-Button--small .DesignSystem-Button-TrailingIcon > svg,
.DesignSystem-Button--small .DesignSystem-Button-TrailingIcon > img {
  width: 100%;
  height: 100%;
}
`;

const ICON_WRAPPER_STYLE = {
  flexShrink: 0,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  width: 24,
  height: 24,
  color: "currentColor",
};

/**
 * Design System Button. Optional leading icon (24px). States: enabled, hover,
 * pressed, disabled. Matches Figma Design System (node 1049-3662).
 *
 * Variants: filled, outline, tonal, text, and subtle — a quiet light chip that
 * pairs with IconButton's subtle variant.
 *
 * @param {"filled"|"outline"|"tonal"|"text"|"subtle"} [variant="filled"] - Visual style.
 * @param {"small"|"medium"|"large"} [size="medium"] - 32px (Label Small, 18px
 *   icon), 40px (Label Base, 24px icon) or 48px (Label Large, 24px icon) tall.
 * @param {"primary"|"accent"|"tertiary"|"neutral"|"warning"} [tone="primary"] - Colour family. `accent` paints
 *   the filled, outline and text variants in Additional Accent (its text variant
 *   hovers with an Accent tint so it also reads on an information MessageCard), `tertiary` in
 *   Tertiary (the data sources area's link/unlink actions), `neutral` in grey
 *   (a quieter secondary action, e.g. "Disconnect"), `warning` in Warning
 *   (a destructive action; its text variant hovers with a Warning tint so it
 *   also reads on a warning MessageCard). Subtle ignores this
 *   prop; tonal ignores it except for `tertiary`, which swaps the calypso
 *   container for Tertiary Medium behind a black label.
 * @param {React.ReactNode} children - Button label (required).
 * @param {React.ReactNode} [leadingIcon] - Optional 24px icon left of label.
 * @param {React.ReactNode} [trailingIcon] - Optional 24px icon right of label (e.g. a dropdown caret).
 * @param {boolean} [disabled=false] - Disabled state.
 * @param {"button"|"submit"|"reset"} [type="button"] - Native button type.
 * @param {(e: React.MouseEvent<HTMLButtonElement>) => void} [onClick] - Click handler.
 * @param {string} [className] - Optional root class.
 * @param {React.CSSProperties} [style] - Optional style override.
 * @param {object} [rest] - Remaining props (e.g. aria-*, id) forwarded to <button>.
 *
 * @example
 * <Button variant="text">Cancel</Button>
 * @example
 * <Button variant="filled" leadingIcon={<CheckIcon />}>Save</Button>
 * @example
 * <Button variant="outline" disabled>Submit</Button>
 */
export default function Button({
  variant = "filled",
  tone = "primary",
  size = "medium",
  children,
  leadingIcon = null,
  trailingIcon = null,
  disabled = false,
  type = "button",
  onClick,
  className,
  style = {},
  ...rest
}) {
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);

  const styles = getVariantStyles(variant, tone);
  const sizing = SIZES[size] || SIZES.medium;
  let buttonStyle = { ...styles.base, ...sizing.box };
  const iconWrapperStyle = {
    ...ICON_WRAPPER_STYLE,
    width: sizing.icon,
    height: sizing.icon,
  };

  if (disabled) {
    buttonStyle = { ...buttonStyle, ...styles.disabled };
  } else {
    if (pressed) {
      buttonStyle = { ...buttonStyle, ...styles.pressed };
    } else if (hovered) {
      buttonStyle = { ...buttonStyle, ...styles.hover };
    }
  }

  if (leadingIcon != null) {
    buttonStyle = { ...buttonStyle, ...sizing.leading };
  }

  if (trailingIcon != null) {
    buttonStyle = { ...buttonStyle, ...sizing.trailing };
  }

  buttonStyle = { ...buttonStyle, ...style };

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: FOCUS_VISIBLE_STYLE }} />
      <button
        type={type}
        className={
          className
            ? `DesignSystem-Button DesignSystem-Button--${size} ${sizing.typeClass} ${className}`
            : `DesignSystem-Button DesignSystem-Button--${size} ${sizing.typeClass}`
        }
        style={buttonStyle}
        onClick={onClick}
        disabled={disabled}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => {
          setHovered(false);
          setPressed(false);
        }}
        onMouseDown={() => setPressed(true)}
        onMouseUp={() => setPressed(false)}
        {...rest}
      >
        {leadingIcon != null && (
          <span className="DesignSystem-Button-LeadingIcon" style={iconWrapperStyle} aria-hidden>
            {leadingIcon}
          </span>
        )}
        {children}
        {trailingIcon != null && (
          <span className="DesignSystem-Button-TrailingIcon" style={iconWrapperStyle} aria-hidden>
            {trailingIcon}
          </span>
        )}
      </button>
    </>
  );
}
