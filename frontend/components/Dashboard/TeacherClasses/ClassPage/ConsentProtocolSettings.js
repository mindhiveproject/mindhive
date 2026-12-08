import { useEffect, useState } from "react";
import { useMutation } from "@apollo/client";
import styled from "styled-components";
import useTranslation from "next-translate/useTranslation";

import { EDIT_CLASS } from "../../../Mutations/Classes";
import { GET_CLASS } from "../../../Queries/Classes";
import Radio from "../../../DesignSystem/Radio";
import {
  CONSENT_LEVELS,
  classConsentLevel,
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

// Class Settings: what students may copy and attach as consent protocols
// (Class.settings.consentProtocolLevel, read by the study builder and
// enforced by the server when a study is saved).
export default function ConsentProtocolSettings({ myclass }) {
  const { t } = useTranslation("classes");
  const [level, setLevel] = useState(() => classConsentLevel(myclass));

  useEffect(() => {
    setLevel(classConsentLevel(myclass));
  }, [myclass?.settings?.consentProtocolLevel]);

  const [updateClass, { loading }] = useMutation(EDIT_CLASS, {
    variables: { id: myclass?.id },
    refetchQueries: [{ query: GET_CLASS, variables: { code: myclass?.code } }],
  });

  const choose = (value) => {
    if (loading || value === level) return;
    const previous = level;
    setLevel(value);
    const existingSettings =
      myclass?.settings && typeof myclass.settings === "object"
        ? myclass.settings
        : {};
    updateClass({
      variables: {
        settings: { ...existingSettings, consentProtocolLevel: value },
      },
    }).catch((err) => {
      setLevel(previous);
      alert(
        err?.message ||
          t("consentProtocols.updateError", {}, {
            default: "Failed to update the consent protocol setting",
          })
      );
    });
  };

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
