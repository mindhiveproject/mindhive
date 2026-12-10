import { getOptionKey } from "../../../../lib/classTemplateBoards";

export default function TemplateOptionCards({
  options,
  selectedKey,
  disabledKeys,
  onSelect,
  t,
}) {
  if (!options?.length) return null;

  return (
    <div
      className="templateOptionCards"
      role="listbox"
      aria-label={t("newProject.selectTemplate", {}, {
        default: "Select template",
      })}
    >
      {options.map((option) => {
        const { board, class: myclass, origin } = option;
        const key = getOptionKey(option);
        const isSelected = key === selectedKey;
        const isPublic = origin === "public";
        // Already used: the student has a board from this template in this
        // class, and the class allows only one.
        const isDisabled = !!disabledKeys?.has(key);

        return (
          <button
            key={key}
            type="button"
            role="option"
            aria-selected={isSelected}
            aria-disabled={isDisabled}
            disabled={isDisabled}
            className={[
              "templateOptionCard",
              isSelected && "templateOptionCardSelected",
              isDisabled && "templateOptionCardDisabled",
            ]
              .filter(Boolean)
              .join(" ")}
            onClick={() => onSelect(key)}
          >
            <span className="templateOptionCardTitle">{board.title}</span>
            <span className="templateOptionCardClass">
              {isPublic
                ? t("newProject.templatePublicLabel", {}, {
                    default: "Platform public template",
                  })
                : t(
                    "newProject.templateClassLabel",
                    { className: myclass?.title },
                    { default: "Class: {{className}}" }
                  )}
            </span>
            {isDisabled && (
              <span className="templateOptionCardReason">
                {t("newProject.templateAlreadyUsed", {}, {
                  default:
                    "You already have a board from this template. Your teacher allows one per student.",
                })}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
