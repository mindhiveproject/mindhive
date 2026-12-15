import { Checkbox } from "semantic-ui-react";
import useTranslation from "next-translate/useTranslation";

import Chip from "../../DesignSystem/Chip";
import Button from "../../DesignSystem/Button";
import InfoPopover from "../../DesignSystem/InfoPopover";
import { NavbarItem, SectionNavbar } from "../../DesignSystem/Navbar";

const BODY_STYLE = {
  display: "flex",
  flexDirection: "column",
  gap: 16,
  flex: 1,
  minHeight: 0,
  padding: "0 16px 16px",
  overflowY: "auto",
};

export default function AdvancedOptionsPanel({
  user,
  proposalBuildMode,
  isClassTemplate,
  cloneCount,
  section,
  onSectionChange,
  inputs,
  toggleBoolean,
  toggleSettingsBoolean,
  autoUpdateStudentBoards,
  onAutoUpdateChange,
  applyLoading,
  onSaveAndUpdateStudentBoards,
  // Class-level board settings (copy permission, curriculum, assignment),
  // supplied by the class editor; shown as the first tab when present.
  boardSettings = null,
}) {
  const { t } = useTranslation("builder");
  const { t: tClasses } = useTranslation("classes");
  const isAdmin = user?.permissions?.map((p) => p?.name).includes("ADMIN");

  return (
    <div className="advancedOptionsPanel" style={BODY_STYLE}>
      <SectionNavbar
        variant="underline"
        showRule
        gapless
        aria-label={t("proposal.advancedOptionsSections", {}, {
          default: "Advanced options sections",
        })}
      >
        {boardSettings ? (
          <NavbarItem
            selected={section === "boardSettings"}
            onClick={() => onSectionChange("boardSettings")}
          >
            {tClasses("boardSettings", {}, { default: "Board settings" })}
          </NavbarItem>
        ) : null}
        <NavbarItem
          selected={section === "autoUpdate"}
          onClick={() => onSectionChange("autoUpdate")}
        >
          {t("proposal.templateSectionAutoUpdate", {}, {
            default: "Auto-update",
          })}
        </NavbarItem>
        {proposalBuildMode && (
          <NavbarItem
            selected={section === "studentSettings"}
            onClick={() => onSectionChange("studentSettings")}
          >
            {t("proposal.templateSectionStudentSettings", {}, {
              default: "Student settings",
            })}
          </NavbarItem>
        )}
        {proposalBuildMode && isAdmin && (
          <NavbarItem
            selected={section === "adminSettings"}
            onClick={() => onSectionChange("adminSettings")}
          >
            {t("proposal.templateSectionAdminSettings", {}, {
              default: "Admin settings",
            })}
          </NavbarItem>
        )}
      </SectionNavbar>

      {section === "boardSettings" && boardSettings}

      {section === "autoUpdate" && (
        <>
          {isClassTemplate && (
            <Chip
              leading={
                <img
                  src="/assets/icons/info.svg"
                  alt=""
                  style={{ transform: "rotate(180deg)" }}
                />
              }
              label={t("proposal.classTemplateLabel", {}, {
                default: "This board is a class template",
              })}
              style={{
                font: 'var(--MH-Type-Label-Small)',
                letterSpacing: 0,
                padding: "4px 12px",
              }}
            />
          )}
          <div className="templateBannerSection">
            <div className="templateBannerSectionHeading">
              {t("proposal.whatWillBeUpdated", {}, {
                default: "What will be updated",
              })}
            </div>
            <p className="templateBannerSectionBody">
              {t("proposal.whatWillBeUpdatedBody", {}, {
                default:
                  "Section names and order, card titles and positions, linked assignments/resources/tasks/studies, and card settings (e.g. report and review options).",
              })}
            </p>
          </div>
          <div className="templateBannerSection">
            <div className="templateBannerSectionHeading">
              {t("proposal.whatWillNotChange", {}, {
                default: "What will NOT change",
              })}
            </div>
            <p className="templateBannerSectionBody">
              {t("proposal.whatWillNotChangeBody", {}, {
                default:
                  "Students' own written answers, comments, submissions, and progress status on each card.",
              })}
            </p>
          </div>
          <div className="templateBannerToggleRow">
            <Checkbox
              toggle
              checked={!!autoUpdateStudentBoards}
              onChange={(_, { checked }) => onAutoUpdateChange?.(!!checked)}
              label={t("proposal.templateAutoUpdate", {}, {
                default: "Auto-update student boards",
              })}
            />
            <InfoPopover
              side="top"
              align="end"
              content={t("proposal.templateAutoUpdateHelp", {}, {
                default:
                  "When on, structural changes, template-controlled card settings (except progress status), and optionally content are pushed to student boards after each save. Students' own answers and their progress status on each card are preserved. When off, use the button below to update when ready.",
              })}
              ariaLabel={t("proposal.templateAutoUpdate", {}, {
                default: "Auto-update student boards",
              })}
            />
          </div>
          {!autoUpdateStudentBoards && (
            <div className="templateBannerActions">
              <Button
                variant="filled"
                className="templateBannerPrimaryBtn"
                onClick={onSaveAndUpdateStudentBoards}
                disabled={applyLoading}
              >
                {applyLoading
                  ? t("proposal.updatingStudentBoards", {}, {
                      default: "Updating student boards…",
                    })
                  : t("proposal.saveAndUpdateStudentBoards", {}, {
                      default: "Save & Update student boards",
                    })}
                {cloneCount > 0 ? ` (${cloneCount})` : ""}
              </Button>
            </div>
          )}
        </>
      )}

      {section === "studentSettings" && proposalBuildMode && (
        <div className="templateBannerStudentSettings">
          <h2 className="templateBannerStudentSettingsHeading">
            {t("proposal.templateSectionStudentSettings", {}, {
              default: "Student settings",
            })}
          </h2>
          <p className="templateBannerStudentSettingsHelp">
            {t("proposal.advancedOptionsHelp", {}, {
              default:
                "Checking the boxes below enables students to modify the board. Check in with the MindHive team if you're unsure what this means.",
            })}
          </p>
          <div className="templateBannerStudentSettingsItem">
            <Checkbox
              toggle
              id="allowMovingSections"
              name="allowMovingSections"
              checked={!!inputs?.settings?.allowMovingSections}
              onChange={(_, { name, checked }) =>
                toggleSettingsBoolean({ target: { name, checked } })
              }
              label={t("proposal.allowMovingSections", {}, {
                default: "Allow students to move sections",
              })}
            />
          </div>
          <div className="templateBannerStudentSettingsItem">
            <Checkbox
              toggle
              id="allowMovingCards"
              name="allowMovingCards"
              checked={!!inputs?.settings?.allowMovingCards}
              onChange={(_, { name, checked }) =>
                toggleSettingsBoolean({ target: { name, checked } })
              }
              label={t("proposal.allowMovingCards", {}, {
                default: "Allow students to move cards",
              })}
            />
          </div>
          <div className="templateBannerStudentSettingsItem">
            <Checkbox
              toggle
              id="allowAddingSections"
              name="allowAddingSections"
              checked={!!inputs?.settings?.allowAddingSections}
              onChange={(_, { name, checked }) =>
                toggleSettingsBoolean({ target: { name, checked } })
              }
              label={t("proposal.allowAddingSections", {}, {
                default: "Allow students to add/delete sections",
              })}
            />
          </div>
          <div className="templateBannerStudentSettingsItem">
            <Checkbox
              toggle
              id="allowAddingCards"
              name="allowAddingCards"
              checked={!!inputs?.settings?.allowAddingCards}
              onChange={(_, { name, checked }) =>
                toggleSettingsBoolean({ target: { name, checked } })
              }
              label={t("proposal.allowAddingCards", {}, {
                default: "Allow students to add/delete cards",
              })}
            />
          </div>
        </div>
      )}

      {section === "adminSettings" && isAdmin && (
        <div className="templateBannerAdminSettings">
          <h2 className="templateBannerAdminSettingsHeading">
            {t("proposal.templateSectionAdminSettings", {}, {
              default: "Admin settings",
            })}
          </h2>
          <div className="templateBannerAdminSettingsItem">
            <Checkbox
              toggle
              id="isTemplate"
              name="isTemplate"
              checked={!!inputs.isTemplate}
              onChange={(_, { name }) => toggleBoolean({ target: { name } })}
              label={t("proposal.makeTemplate", {}, {
                default: "Make this project board a public template",
              })}
            />
          </div>
        </div>
      )}
    </div>
  );
}
