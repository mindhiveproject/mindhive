import styled from "styled-components";
import { Icon } from "semantic-ui-react";
import InfoPopover from "../../../DesignSystem/InfoPopover";
import useTranslation from "next-translate/useTranslation";

import ArrayBuilder from "./ArrayBuilder";
import ObjectBuilder from "./ObjectBuilder";

const StyledSettingsBlock = styled.div`
  display: grid;
  align-items: center;
  grid-template-columns: 24px 1fr;
  grid-gap: 16px;
  justify-items: start;
  border-radius: 5px;
`;

const StyledParameterBlock = styled.div`
  display: grid;
  grid-gap: 0.5rem;

  margin-top: 10px;
  .help {
    font-weight: 500;
  }
  .example {
    font-weight: 500;
  }
  .value {
    font-weight: 500;
  }
  .name {
    font: var(--MH-Type-Title-Large);
    letter-spacing: 0;
    color: lightslategrey;
    justify-self: start;
    margin: 2rem 0rem 1rem 0rem;
  }
  .input {
    max-width: 800px;
  }
  textarea {
    height: 120px;
  }
  button {
    background: white;
    color: #aa4747;
    width: fit-content;
    border: 1px solid grey;
  }
  .iconSelector {
    display: grid;
    grid-template-columns: repeat(auto-fill, 50px);
    align-items: center;
    justify-items: center;
  }
`;

export default function SettingBlock({ name, value, handleChange, task }) {
  const { t } = useTranslation("builder");
  const taskType = task?.taskType?.toLowerCase();

  const onChange = (e) => {
    const { name, type } = e.target;
    const value = type === "checkbox" ? e.target.checked : e.target.value;
    const settings = { ...task?.settings };
    settings[name] = value;
    handleChange({ target: { name: "settings", value: settings } });
  };

  if (name === "mobileCompatible") {
    return (
      <StyledSettingsBlock key={name} htmlFor={name}>
        <div className="input" style={{ width: "30px" }}>
          <input
            type="checkbox"
            id={name}
            name={name}
            checked={value}
            onChange={onChange}
          />
        </div>
        <div style={{ display: "grid" }}>
          <label className="name" htmlFor={name}>
            {t("mobileCompatible", { taskType })}
          </label>
        </div>
      </StyledSettingsBlock>
    );
  }
  if (name === "duration") {
    return (
      <StyledParameterBlock key={name} htmlFor={name}>
        <div className="input">
          <label>{t("duration")}</label>
          <InfoPopover
            content={<p> {t("durationHelp", { taskType })} </p>}
            iconSrc="/assets/icons/question_mark.svg"
          />
          <input
            type="text"
            id={name}
            name={name}
            value={value}
            onChange={onChange}
          />
        </div>
      </StyledParameterBlock>
    );
  }
  if (name === "resources") {
    return (
      <StyledParameterBlock key={name} htmlFor={name}>
        <div className="input">
          <label>{t("resources")}</label>
          <ArrayBuilder
            name={name}
            content={value}
            onChange={onChange}
            title={t("resource")}
          />
        </div>
      </StyledParameterBlock>
    );
  }

  if (name === "aggregateVariables") {
    return (
      <StyledParameterBlock key={name} htmlFor={name}>
        <div className="input">
          <label>{t("aggregateVariables")}</label>
          <ObjectBuilder
            name={name}
            content={value}
            onChange={onChange}
            title={t("variable")}
          />
        </div>
      </StyledParameterBlock>
    );
  }
  return (
    <StyledParameterBlock key={name} htmlFor={name}>
      {name === "descriptionBefore" && (
        <>
          <p>{t("descriptionBefore", { taskType })}</p>
          <InfoPopover
            content={<p>{t("descriptionBeforeHelp", { taskType })}</p>}
            iconSrc="/assets/icons/question_mark.svg"
          />
        </>
      )}
      {name === "descriptionAfter" && (
        <>
          <p>{t("descriptionAfter", { taskType })}</p>
          <InfoPopover
            content={<p>{t("descriptionAfterHelp", { taskType })}</p>}
            iconSrc="/assets/icons/question_mark.svg"
          />
        </>
      )}
      {name === "background" && (
        <>
          <p>{t("background")}</p>
          <InfoPopover
            content={t("backgroundHelp")}
            iconSrc="/assets/icons/question_mark.svg"
          />
        </>
      )}
      {name === "scoring" && <p>{t("scoringSurvey")}</p>}
      {name === "format" && (
        <>
          <p>{t("formatSurvey")}</p>
          <InfoPopover
            content={<p>{t("formatSurveyHelp")}</p>}
            iconSrc="/assets/icons/question_mark.svg"
          />
        </>
      )}
      {name === "addInfo" && <p>{t("addInfo")}</p>}
      <div className="input">
        <textarea
          id={name}
          name={name}
          value={value}
          onChange={onChange}
          rows="5"
        />
      </div>
      {name === "descriptionBefore" && (
        <span>{t("descriptionBeforeVisible")}</span>
      )}
      {name === "descriptionAfter" && (
        <span>{t("descriptionAfterVisible")}</span>
      )}
    </StyledParameterBlock>
  );
}
