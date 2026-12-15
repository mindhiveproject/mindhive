import { useState, useEffect } from "react";
import styled from "styled-components";
import useTranslation from "next-translate/useTranslation";

import { DOCUMENTED_TYPES } from "../../../../lib/studyGraph/constants";

const StyledSurveyBuilderItemLine = styled.div`
  padding-top: 16px;
  padding-bottom: 16px;
  padding-left: 16px;
  display: grid;
  grid-template-columns: 9fr 1fr;
  grid-column-gap: 10px;
  .controlButtons {
    display: grid;
  }
  .deleteDiv {
    display: grid;
    align-self: start;
    justify-self: end;
  }
  .moveButtons {
    display: grid;
    align-self: end;
    justify-self: end;
    button {
      background-color: orange;
      :hover {
        background-color: #d9b616;
        transform: scale(1.1);
        transition: transform 0.5s;
      }
    }
  }
  button {
    cursor: pointer;
    width: 4.3rem;
    text-align: center;
    border-radius: 2.25rem;
    background-color: #ff2d2d;
    color: white;
    font-size: 2rem;
    :hover {
      background-color: #ea0707;
      transform: scale(1.1);
      transition: transform 0.5s;
    }
  }
  textarea {
    height: 120px;
  }
  .typeField {
    display: grid;
    grid-gap: 4px;
    margin-top: 10px;
  }
  .optionRow {
    display: grid;
    grid-template-columns: 9fr 1fr;
    grid-column-gap: 10px;
  }
  .addOptionButton {
    cursor: pointer;
    width: 10rem;
    text-align: center;
    border-radius: 3rem;
    background-color: #a78803;
    color: white;
    font: var(--MH-Type-Label-Base);
    letter-spacing: 0;
    :hover {
      background-color: #e5bc0c;
      transform: scale(1.1);
      transition: transform 0.5s;
    }
  }
`;

export default function ObjectBuilder({ name, content, onChange, title }) {
  const [items, setItems] = useState([]);

  useEffect(() => {
    if (content) {
      try {
        const parsed = JSON.parse(content);
        // a list of plain names is an older format: edit them as entries
        setItems(
          Array.isArray(parsed)
            ? parsed.map((item) =>
                typeof item === "string" ? { varName: item, varDesc: "" } : item
              )
            : []
        );
      } catch (err) {
        console.error("Invalid JSON in ObjectBuilder:", err);
        setItems([]);
      }
    }
  }, [content]);

  const packTheObject = (value) => ({
    target: {
      name,
      type: "array",
      value: JSON.stringify(value),
    },
  });

  const updateProps = (items) => {
    onChange(packTheObject(items));
  };

  // an empty value removes the field (a variable without a type)
  const handleChange = (index, field, value) => {
    const updatedItems = items.map((item, i) => {
      if (i !== index) return item;
      const next = { ...item, [field]: value };
      if (field === "varType" && !value) delete next.varType;
      return next;
    });
    setItems(updatedItems);
    updateProps(updatedItems);
  };

  const addItem = (e) => {
    e.preventDefault();
    const updatedItems = [...items, { varName: "", varDesc: "" }];
    setItems(updatedItems);
    updateProps(updatedItems);
  };

  const deleteItem = (e, index) => {
    e.preventDefault();
    const updatedItems = items.filter((_, i) => i !== index);
    setItems(updatedItems);
    updateProps(updatedItems);
  };

  return (
    <div>
      {items.length > 0 &&
        items.map((item, index) => (
          <Item
            key={index}
            id={index}
            item={item}
            title={title}
            handleChange={handleChange}
            deleteItem={deleteItem}
          />
        ))}
      <button className="addButton" onClick={addItem}>
        + Add
      </button>
    </div>
  );
}

/**
 * One documented variable: its name, description and, optionally, the type
 * of its values, which conditional branching rules on it compare as.
 */
const Item = ({ id, item, title, handleChange, deleteItem }) => {
  const { t } = useTranslation("builder");
  return (
    <StyledSurveyBuilderItemLine>
      <div className="input">
        <div>{title}</div>
        <input
          type="text"
          placeholder=""
          style={{ marginBottom: "10px" }}
          value={item.varName || ""}
          onChange={(e) => handleChange(id, "varName", e.target.value)}
          className="element"
        />
        <input
          type="text"
          placeholder=""
          value={item.varDesc || ""}
          onChange={(e) => handleChange(id, "varDesc", e.target.value)}
          className="element"
        />
        <label className="typeField">
          <span>{t("variableType.label", {}, { default: "Type of value" })}</span>
          <select
            value={DOCUMENTED_TYPES.includes(item.varType) ? item.varType : ""}
            onChange={(e) => handleChange(id, "varType", e.target.value)}
          >
            <option value="">
              {t("variableType.unset", {}, { default: "Not set" })}
            </option>
            {DOCUMENTED_TYPES.map((type) => (
              <option key={type} value={type}>
                {t(`variableType.${type}`, {}, {
                  default: { number: "Number", text: "Text", yesno: "Yes/no" }[type],
                })}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="controlButtons">
        <div className="deleteDiv">
          <button onClick={(e) => deleteItem(e, id)}>&times;</button>
        </div>
      </div>
    </StyledSurveyBuilderItemLine>
  );
};
