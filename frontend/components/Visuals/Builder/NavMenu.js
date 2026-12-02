"use client";

import useTranslation from "next-translate/useTranslation";

import SideMenu, {
  SideMenuGroup,
  SideMenuItem,
} from "../../DesignSystem/SideMenu";

// Wide enough that every description wraps onto two lines rather than three,
// as it does in Figma.
const MENU_WIDTH = 360;

/**
 * The builder's vertical navigation: every work panel, grouped, each with a
 * line on what it is for. Collapses to an icon rail rather than going away, so
 * switching panels stays one click either way. An alternative to the
 * horizontal Navbar. Drawn by the design system's SideMenu.
 *
 * @param {{ id: string, label: string, items: { id: string, label: string, labelKey?: string, description: string, descriptionKey?: string, icon: React.ReactNode }[] }[]} groups
 *   Sections in order. A group's `id` is its heading's translation key; an
 *   item's is its label's (unless `labelKey` says otherwise), and
 *   `<id>Description` its description's (unless `descriptionKey` does).
 * @param {string} selected - The id of the panel being shown.
 * @param {boolean} collapsed - Shows the icon rail instead of the full menu.
 * @param {function} onSelect - Called with an item's id.
 * @param {function} onToggle - Called by the menu button in the header.
 * @param {React.CSSProperties} [style] - Override for the root.
 */
export default function NavMenu({
  groups,
  selected,
  collapsed,
  onSelect,
  onToggle,
  style = {},
}) {
  const { t } = useTranslation("visuals");

  return (
    <SideMenu
      className="Visuals-NavMenu"
      title={t("visualMenu", "Visual Menu")}
      collapsed={collapsed}
      onToggle={onToggle}
      openLabel={t("openMenu", "Open menu")}
      closeLabel={t("closeMenu", "Close menu")}
      width={MENU_WIDTH}
      style={{ height: "100%", ...style }}
    >
      {groups.map((group) => (
        <SideMenuGroup key={group.id} label={t(group.id, group.label)}>
          {group.items.map((item) => (
            <SideMenuItem
              key={item.id}
              icon={item.icon}
              label={t(item.labelKey || item.id, item.label)}
              description={t(
                item.descriptionKey || `${item.id}Description`,
                item.description
              )}
              selected={selected === item.id}
              onClick={() => onSelect(item.id)}
            />
          ))}
        </SideMenuGroup>
      ))}
    </SideMenu>
  );
}
