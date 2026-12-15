import Link from "next/link";
import useTranslation from "next-translate/useTranslation";

import DropdownSelect from "../../DesignSystem/DropdownSelect";
import {
  CONSENT_LEVELS,
  classAllowsOwn,
  classConsentLevel,
} from "./consentProtocolLevel";

// What a student may do in the picked class, in one plain sentence
const STUDENT_SUMMARIES = {
  off: "Your teacher hasn’t turned on consent protocols for {{class}} yet. Once they do, you’ll find the protocols you can use here.",
  "team-locked":
    "In {{class}} you can use protocols your teaching team shared. They can’t be changed, and they’re ready to attach to your study as soon as you pick one.",
  "team-editable":
    "In {{class}} you can copy protocols your teaching team shared and edit them. Your teacher reviews your copy before you can attach it to a study.",
  "team-public-locked":
    "In {{class}} you can use protocols your teaching team shared, or public ones. They can’t be changed, and they’re ready to attach to your study as soon as you pick one.",
  "team-public-editable":
    "In {{class}} you can copy protocols your teaching team shared, or public ones, and edit them. Your teacher reviews your copy before you can attach it to a study.",
};

export function classSettingsHref(klass) {
  return `/dashboard/myclasses/${klass?.code}?page=settings#settings-consent-protocols`;
}

// "Consent protocols for: [class ▾]", then what the class setting allows
export default function ConsentClassBar({ classes, klass, selectClass, asStaff }) {
  const { t } = useTranslation("dashboard");
  const { t: tClasses } = useTranslation("classes");
  const level = classConsentLevel(klass);
  const className = klass?.title || klass?.code || "";
  const levelLabel = tClasses(`consentProtocols.levels.${level}.label`, {}, {
    default: CONSENT_LEVELS.find((l) => l.value === level)?.label,
  });
  const label = asStaff
    ? t("consentAdmin.classBar.staffLabel", {}, { default: "Class" })
    : t("consentAdmin.classBar.label", {}, {
        default: "Consent protocols for",
      });

  return (
    <div className="consentClassBar">
      <div className="consentClassPicker">
        <span className="consentClassPickerLabel">{label}</span>
        <DropdownSelect
          fitContent
          portal
          searchableSingle={classes.length > 8}
          value={klass?.code || null}
          onChange={selectClass}
          ariaLabel={label}
          placeholder={t("consentAdmin.classBar.choose", {}, {
            default: "Choose a class",
          })}
          searchPlaceholder={t("consentAdmin.classBar.search", {}, {
            default: "Search classes",
          })}
          options={classes.map((c) => ({
            value: c.code,
            label: c.title || c.code,
            labelText: c.title || c.code,
          }))}
        />
      </div>

      {klass &&
        (asStaff ? (
          <p className="consentClassSummary">
            {t("consentAdmin.classBar.staffSummary", { level: levelLabel }, {
              default: "Students’ setting: {{level}}.",
            })}{" "}
            {classAllowsOwn(klass) &&
              `${t("consentAdmin.classBar.staffSummaryOwn", {}, {
                default: "Students may also write one protocol of their own.",
              })} `}
            <Link href={classSettingsHref(klass)}>
              {t("consentAdmin.classBar.changeSetting", {}, {
                default: "Change in class settings",
              })}
            </Link>
          </p>
        ) : (
          <p className="consentClassSummary">
            {t(
              `consentAdmin.classBar.summary.${level}`,
              { class: className },
              { default: STUDENT_SUMMARIES[level] }
            )}
            {classAllowsOwn(klass) &&
              ` ${t("consentAdmin.classBar.summaryOwn", {}, {
                default:
                  "You can also write one protocol of your own for this class.",
              })}`}
          </p>
        ))}
    </div>
  );
}
