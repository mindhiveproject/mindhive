import { useEffect, useState } from "react";
import { useMutation } from "@apollo/client";
import styled from "styled-components";
import useTranslation from "next-translate/useTranslation";

import { EDIT_CLASS } from "../../../Mutations/Classes";
import { GET_CLASS } from "../../../Queries/Classes";
import Radio from "../../../DesignSystem/Radio";
import ToggleSwitch from "../../../DesignSystem/ToggleSwitch";
import {
  CONSENT_LEVELS,
  classConsentLevel,
  levelRules,
} from "../../Consent/consentProtocolLevel";

const StyledLevels = styled.div`
  display: grid;
  gap: 4px;

  .option {
    display: flex;
    align-items: flex-start;
    gap: 4px;
    cursor: pointer;
  }
  .option.isDisabled {
    cursor: default;
  }
  .optionText {
    display: grid;
    gap: 2px;
    padding-top: 12px;
  }
  .optionHint {
    color: var(--MH-Theme-Neutrals-Dark, #5d5763);
    font-size: 14px;
  }
`;

const StyledOwn = styled.div`
  display: grid;
  gap: 4px;
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid #ece9e6;

  .optionHint {
    color: var(--MH-Theme-Neutrals-Dark, #5d5763);
    font-size: 14px;
  }
`;

const ownSetting = (myclass) =>
  myclass?.settings?.studentsWriteOwnConsent === true;

// Class Settings: what students may copy and attach as consent protocols
// (Class.settings.consentProtocolLevel), and whether they may also write one
// of their own (Class.settings.studentsWriteOwnConsent, editable levels
// only). Read by the study builder and the consent protocols area, enforced
// by the server.
export default function ConsentProtocolSettings({ myclass }) {
  const { t } = useTranslation("classes");
  const [level, setLevel] = useState(() => classConsentLevel(myclass));
  const [own, setOwn] = useState(() => ownSetting(myclass));

  useEffect(() => {
    setLevel(classConsentLevel(myclass));
    setOwn(ownSetting(myclass));
  }, [
    myclass?.settings?.consentProtocolLevel,
    myclass?.settings?.studentsWriteOwnConsent,
  ]);

  const [updateClass, { loading }] = useMutation(EDIT_CLASS, {
    variables: { id: myclass?.id },
    refetchQueries: [{ query: GET_CLASS, variables: { code: myclass?.code } }],
  });

  const save = (changes, undo) => {
    const existingSettings =
      myclass?.settings && typeof myclass.settings === "object"
        ? myclass.settings
        : {};
    updateClass({
      variables: { settings: { ...existingSettings, ...changes } },
    }).catch((err) => {
      undo();
      alert(
        err?.message ||
          t("consentProtocols.updateError", {}, {
            default: "Failed to update the consent protocol setting",
          })
      );
    });
  };

  const choose = (value) => {
    if (loading || value === level) return;
    const previous = level;
    setLevel(value);
    save({ consentProtocolLevel: value }, () => setLevel(previous));
  };

  const toggleOwn = (checked) => {
    if (loading) return;
    const previous = own;
    setOwn(checked);
    save({ studentsWriteOwnConsent: checked }, () => setOwn(previous));
  };

  // students' own protocols go through review: editable levels only
  const ownAvailable = levelRules(level).allowsEdits;

  return (
    <section className="settingsSection" id="settings-consent-protocols">
      <div className="settingsSectionHeader">
        <h3>
          {t("consentProtocols.title", {}, { default: "Consent protocols" })}
        </h3>
        <p>
          {t("consentProtocols.description", {}, {
            default:
              "Which consent protocols students can copy and attach to their studies. Protocols your teaching team links to this class are shared with its students.",
          })}
        </p>
      </div>
      <div className="informationBlock" style={{ gridTemplateColumns: "1fr" }}>
        <div className="block">
          <StyledLevels
            role="radiogroup"
            aria-label={t("consentProtocols.title", {}, {
              default: "Consent protocols",
            })}
          >
            {CONSENT_LEVELS.map((option) => {
              const label = t(`consentProtocols.levels.${option.value}.label`, {}, {
                default: option.label,
              });
              return (
                // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
                <div
                  key={option.value}
                  className={`option${loading ? " isDisabled" : ""}`}
                  onClick={() => choose(option.value)}
                >
                  <Radio
                    checked={level === option.value}
                    onChange={() => choose(option.value)}
                    disabled={loading}
                    ariaLabel={label}
                  />
                  <span className="optionText">
                    <span>{label}</span>
                    <span className="optionHint">
                      {t(
                        `consentProtocols.levels.${option.value}.description`,
                        {},
                        { default: option.description }
                      )}
                    </span>
                  </span>
                </div>
              );
            })}
          </StyledLevels>
          <StyledOwn>
            <ToggleSwitch
              checked={ownAvailable && own}
              disabled={!ownAvailable}
              loading={loading}
              onChange={toggleOwn}
              label={t("consentProtocols.own.label", {}, {
                default: "Students may also write their own protocol",
              })}
            />
            <span className="optionHint">
              {ownAvailable
                ? t("consentProtocols.own.description", {}, {
                    default:
                      "Each student can write one protocol from scratch for this class. Like an edited copy, it needs teacher approval before it can be attached to a study.",
                  })
                : t("consentProtocols.own.unavailable", {}, {
                    default:
                      "Available when students may edit their copies, since a protocol a student writes needs your review.",
                  })}
            </span>
          </StyledOwn>
          <p className="classDescriptionSettingsHint">
            {t("consentProtocols.hint", {}, {
              default:
                "A study in several classes follows the strictest of their settings. Protocols already attached to studies stay attached when you change this.",
            })}
          </p>
        </div>
      </div>
    </section>
  );
}
