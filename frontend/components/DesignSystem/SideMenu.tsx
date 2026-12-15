"use client";

import { createContext, forwardRef, useContext } from "react";
import { motion } from "motion/react";
import styled from "styled-components";
import clsx from "clsx";

import RawIconButton from "./IconButton";
import RawTooltip from "./Tooltip";
import { COLLAPSE_TRANSITION } from "./SplitPane";
import { MenuIcon, MenuOpenIcon } from "./Icons";

// Tooltip and IconButton are still plain JS; TS mis-infers their destructured
// props params from the JSDoc. Assert their real contracts here until they are
// on TS (same workaround as the Tooltip cast in Chip.tsx).
const Tooltip = RawTooltip as unknown as React.FC<{
  content: React.ReactNode;
  children: React.ReactNode;
  side?: "top" | "bottom" | "left" | "right";
  disabled?: boolean;
}>;
const IconButton = RawIconButton as unknown as React.FC<{
  variant?: string;
  icon: React.ReactNode;
  onClick?: () => void;
  ariaLabel?: string;
  title?: string;
  "aria-expanded"?: boolean;
}>;

/** The collapsed rail's width, matching the dashboard menu bar's. */
export const SIDE_MENU_RAIL_WIDTH = 72;

/** Which edge of the screen a {@link SideMenu} sits against. */
export type SideMenuSide = "left" | "right";

const SideMenuContext = createContext<{
  collapsed: boolean;
  side: SideMenuSide;
}>({
  collapsed: false,
  side: "left",
});

/**
 * Whether the enclosing {@link SideMenu} is showing its icon rail — for
 * custom content in a group (not a {@link SideMenuItem}) that has to shrink
 * with it.
 */
export function useSideMenuCollapsed(): boolean {
  return useContext(SideMenuContext).collapsed;
}

// The same white 12px surface as the builders' other panels. The surface is
// what animates; what is inside switches at once and is clipped.
const StyledSideMenu = styled(motion.nav)`
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  border-radius: 12px;
  background: var(--MH-Theme-Neutrals-White, #ffffff);
  border: 1px solid var(--MH-Theme-Neutrals-Light, #e6e6e6);
  overflow: hidden;

  .DesignSystem-SideMenu-Content {
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    flex: 1 1 auto;
    min-height: 0;
  }
  &.DesignSystem-SideMenu--collapsed .DesignSystem-SideMenu-Content {
    align-items: center;
  }

  .DesignSystem-SideMenu-Header {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
    padding: 16px 16px 0;
  }
  &.DesignSystem-SideMenu--collapsed .DesignSystem-SideMenu-Header {
    padding: 16px 0 0;
  }

  /* Against the right edge: the toggle sits on the outer (right) end of the
     header, and its "close" arrow points right, the way the menu folds. */
  &.DesignSystem-SideMenu--right .DesignSystem-SideMenu-Header {
    flex-direction: row-reverse;
  }
  &.DesignSystem-SideMenu--right
    .DesignSystem-SideMenu-Header
    .DesignSystem-IconButton-Icon
    svg {
    transform: scaleX(-1);
  }

  /* A custom header (e.g. tabs) beside the toggle, in place of the title. */
  .DesignSystem-SideMenu-HeaderContent {
    flex: 1 1 auto;
    min-width: 0;
  }

  .DesignSystem-SideMenu-Title {
    margin: 0;
    font: var(--MH-Type-Title-Base);
    color: var(--MH-Theme-Neutrals-Black, #171717);
    white-space: nowrap;
  }

  /* Only scrolls on a short window, and a gutter beside the items would eat
     into a rail that is barely wider than they are: no scrollbar. */
  .DesignSystem-SideMenu-Body {
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 24px;
    flex: 1 1 auto;
    min-height: 0;
    width: 100%;
    overflow-y: auto;
    padding: 24px 16px 16px;
    scrollbar-width: none;
    -ms-overflow-style: none;

    &::-webkit-scrollbar {
      display: none;
    }
  }
  &.DesignSystem-SideMenu--collapsed .DesignSystem-SideMenu-Body {
    align-items: center;
    padding: 24px 0 16px;
  }

  .DesignSystem-SideMenu-Group {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  /* Title/base in Neutrals Dark, inset to line up with the icons below. */
  .DesignSystem-SideMenu-GroupLabel {
    margin: 0;
    padding: 0 12px;
    font: var(--MH-Type-Title-Base);
    color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
  }

  /* On the rail a heading has no room, so it becomes a rule that keeps the
     grouping, as the dashboard's NavbarSection does. */
  .DesignSystem-SideMenu-GroupRule {
    width: 40px;
    height: 1px;
    background: var(--MH-Theme-Neutrals-Light, #e6e6e6);
  }
  .DesignSystem-SideMenu-GroupRule--full {
    width: 100%;
  }

  .DesignSystem-SideMenu-List {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 4px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
`;

// The dashboard's sidebar item — 8px corners, Accent Light behind hovered and
// selected items alike, the selected one also turning its glyph Accent Base —
// in Neutrals Black like the rest of the builders' text.
const StyledItem = styled.button`
  box-sizing: border-box;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  width: 100%;
  padding: 12px;
  border: none;
  border-radius: 8px;
  background: none;
  color: var(--MH-Theme-Neutrals-Black, #171717);
  text-align: left;
  cursor: pointer;
  transition: background-color 0.2s;

  .DesignSystem-SideMenu-ItemIcon {
    display: flex;
    flex-shrink: 0;
    width: 24px;
    height: 24px;

    svg {
      width: 24px;
      height: 24px;
      fill: currentColor;
    }
  }

  .DesignSystem-SideMenu-ItemText {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .DesignSystem-SideMenu-ItemLabel {
    font: var(--MH-Type-Title-Base);
  }

  .DesignSystem-SideMenu-ItemDescription {
    font: var(--MH-Type-Body-Base);
    color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
  }

  &.DesignSystem-SideMenu-Item--compact {
    align-items: center;
    padding: 8px 12px;

    .DesignSystem-SideMenu-ItemLabel {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }

  &.DesignSystem-SideMenu-Item--rail {
    width: 40px;
    height: 40px;
    padding: 8px;
  }

  &:hover:not(:disabled),
  &.DesignSystem-SideMenu-Item--selected {
    background: var(--MH-Theme-Accent-Light, #fdf2d0);
  }

  &.DesignSystem-SideMenu-Item--selected .DesignSystem-SideMenu-ItemIcon {
    color: var(--MH-Theme-Accent-Base, #f2be42);
  }

  &:disabled {
    color: var(--MH-Theme-Neutrals-Medium, #a1a1a1);
    cursor: default;
  }

  &:focus-visible {
    outline: 2px solid var(--MH-Theme-Primary-Dark, #336f8a);
    outline-offset: 2px;
  }
`;

/** Props for {@link SideMenu}. */
export interface SideMenuProps {
  /** Heading shown beside the toggle while the menu is open. */
  title: React.ReactNode;
  /**
   * Shown beside the toggle while the menu is open, in place of the title —
   * for a panel whose header is its own navigation (tabs). The title still
   * names the `<nav>` when `ariaLabel` is not given.
   */
  header?: React.ReactNode;
  /** Accessible name of the `<nav>`. @default the title, when it is a string */
  ariaLabel?: string;
  /** Shows the icon rail instead of the full menu. */
  collapsed: boolean;
  /**
   * The screen edge the menu is against: puts the toggle on that (outer) end
   * of the header, points its arrow that way, and opens the rail's tooltips
   * toward the inside. @default "left"
   */
  side?: SideMenuSide;
  /** Called by the menu button in the header. */
  onToggle: () => void;
  /** Accessible name of the toggle while the rail shows. @default "Open menu" */
  openLabel?: string;
  /** Accessible name of the toggle while the menu is open. @default "Close menu" */
  closeLabel?: string;
  /** Open width, in px. @default 360 */
  width?: number;
  /** {@link SideMenuGroup}s, in order. */
  children: React.ReactNode;
  /** Extra class on the root. */
  className?: string;
  /** Per-instance placement (margins, height, position). */
  style?: React.CSSProperties;
}

/**
 * A vertical menu that collapses to an icon rail rather than going away, so
 * every entry stays one click away either way. Holds {@link SideMenuGroup}s of
 * {@link SideMenuItem}s, which can be panels to switch between (`selected`) or
 * plain actions.
 *
 * @example
 * <SideMenu title="Actions" collapsed={!open} onToggle={() => setOpen(o => !o)}>
 *   <SideMenuGroup>
 *     <SideMenuItem icon={<AddIcon />} label="Add" onClick={add} />
 *   </SideMenuGroup>
 * </SideMenu>
 */
export default function SideMenu({
  title,
  header,
  ariaLabel,
  collapsed,
  side = "left",
  onToggle,
  openLabel = "Open menu",
  closeLabel = "Close menu",
  width = 360,
  children,
  className,
  style,
}: SideMenuProps) {
  const toggleLabel = collapsed ? openLabel : closeLabel;

  return (
    <SideMenuContext.Provider value={{ collapsed, side }}>
      <StyledSideMenu
        className={clsx(
          "DesignSystem-SideMenu",
          collapsed && "DesignSystem-SideMenu--collapsed",
          side === "right" && "DesignSystem-SideMenu--right",
          className
        )}
        style={style}
        initial={false}
        animate={{ width: collapsed ? SIDE_MENU_RAIL_WIDTH : width }}
        transition={COLLAPSE_TRANSITION}
        aria-label={ariaLabel ?? (typeof title === "string" ? title : undefined)}
      >
        {/* Fixed to the open width, so the text holds its wrap while the
            surface grows around it rather than reflowing on every frame. */}
        <div
          className="DesignSystem-SideMenu-Content"
          style={{ width: (collapsed ? SIDE_MENU_RAIL_WIDTH : width) - 2 }}
        >
          <header className="DesignSystem-SideMenu-Header">
            <IconButton
              variant="neutral"
              icon={collapsed ? <MenuIcon /> : <MenuOpenIcon />}
              onClick={onToggle}
              ariaLabel={toggleLabel}
              title={toggleLabel}
              aria-expanded={!collapsed}
            />
            {collapsed ? null : header != null ? (
              <div className="DesignSystem-SideMenu-HeaderContent">{header}</div>
            ) : (
              <h2 className="DesignSystem-SideMenu-Title">{title}</h2>
            )}
          </header>
          <div className="DesignSystem-SideMenu-Body">{children}</div>
        </div>
      </StyledSideMenu>
    </SideMenuContext.Provider>
  );
}

/** Props for {@link SideMenuGroup}. */
export interface SideMenuGroupProps {
  /** Heading over the group; a rule on the rail. Omit for an unlabelled group. */
  label?: React.ReactNode;
  /** An unlabelled group's horizontal rule above it, open or on the rail. @default false */
  divided?: boolean;
  /** {@link SideMenuItem}s. */
  children: React.ReactNode;
}

/** A section of a {@link SideMenu}. */
export function SideMenuGroup({
  label,
  divided = false,
  children,
}: SideMenuGroupProps) {
  const collapsed = useSideMenuCollapsed();
  return (
    <section className="DesignSystem-SideMenu-Group">
      {label == null ? (
        divided ? (
          <span
            className={clsx(
              "DesignSystem-SideMenu-GroupRule",
              !collapsed && "DesignSystem-SideMenu-GroupRule--full"
            )}
            aria-hidden
          />
        ) : null
      ) : collapsed ? (
        <span className="DesignSystem-SideMenu-GroupRule" aria-hidden />
      ) : (
        <h3 className="DesignSystem-SideMenu-GroupLabel">{label}</h3>
      )}
      <ul className="DesignSystem-SideMenu-List">{children}</ul>
    </section>
  );
}

/** Props for {@link SideMenuItem}. */
export interface SideMenuItemProps
  extends Omit<React.ComponentPropsWithoutRef<"button">, "children"> {
  /** 24px glyph; the only thing shown on the rail. */
  icon: React.ReactNode;
  /** Entry name; becomes the tooltip and accessible name on the rail. */
  label: string;
  /** Second line under the label while the menu is open. */
  description?: React.ReactNode;
  /** Marks the panel being shown (`aria-current="page"`). */
  selected?: boolean;
}

/**
 * An entry of a {@link SideMenu}: icon and label (plus an optional
 * description) when open, the icon with a tooltip on the rail. Forwards its
 * ref to the `<button>`, e.g. to anchor a Popover to it.
 */
export const SideMenuItem = forwardRef<HTMLButtonElement, SideMenuItemProps>(
  function SideMenuItem(
    { icon, label, description, selected = false, className, type, ...rest },
    ref
  ) {
    const { collapsed, side } = useContext(SideMenuContext);
    return (
      <li>
        {/* Always wrapped, the tooltip only switched on for the rail, so the
            button is not remounted (and does not lose focus) on a toggle. */}
        <Tooltip
          content={label}
          side={side === "right" ? "left" : "right"}
          disabled={!collapsed}
        >
          <StyledItem
            ref={ref}
            type={type ?? "button"}
            className={clsx(
              "DesignSystem-SideMenu-Item",
              !description && "DesignSystem-SideMenu-Item--compact",
              collapsed && "DesignSystem-SideMenu-Item--rail",
              selected && "DesignSystem-SideMenu-Item--selected",
              className
            )}
            aria-current={selected ? "page" : undefined}
            aria-label={collapsed ? label : undefined}
            {...rest}
          >
            <span className="DesignSystem-SideMenu-ItemIcon" aria-hidden>
              {icon}
            </span>
            {collapsed ? null : (
              <span className="DesignSystem-SideMenu-ItemText">
                <span className="DesignSystem-SideMenu-ItemLabel">{label}</span>
                {description ? (
                  <span className="DesignSystem-SideMenu-ItemDescription">
                    {description}
                  </span>
                ) : null}
              </span>
            )}
          </StyledItem>
        </Tooltip>
      </li>
    );
  }
);
