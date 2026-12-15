import { Dropdown } from "semantic-ui-react";

import ReactStars from "react-rating-stars-component"; // https://www.npmjs.com/package/react-rating-stars-component
import TaskSelector from "./TaskSelector";
import useTranslation from "next-translate/useTranslation";
import AiFeedbackPanel from "../../../../TipTap/AiFeedbackPanel";

export default function Question({
  projectId,
  user,
  stage,
  item,
  handleItemChange,
  answer,
  hiddenTaskIds,
}) {
  const { t } = useTranslation("builder");
  const { responseType } = item;
  const isAdmin = user?.permissions?.map((p) => p?.name).includes("ADMIN");
  const questionNumber = item?.name ? `Q${item.name}` : "";

  if (responseType === "selectOne") {
    const options = (item?.responseOptions || []).map((r) => ({
      key: r.value,
      value: r.value,
      content: (
        <div className="dropdownOption">
          {r?.icon ? (
            <img src={`/assets/icons/status/${r.icon}.svg`} alt="" />
          ) : null}
          <div>
            <div className="title">{r?.title}</div>
            {r?.subtitle ? <div className="subtitle">{r.subtitle}</div> : null}
          </div>
        </div>
      ),
      text: (
        <div className="dropdownSelectedOption">
          {r?.icon ? (
            <img src={`/assets/icons/status/${r.icon}.svg`} alt="" />
          ) : null}
          <div>
            <div className="title">{r?.title}</div>
          </div>
        </div>
      ),
    }));

    return (
      <div className="reviewItem">
        <div className="question">{item.question}</div>
        <Dropdown
          placeholder={t("reviewDetail.selectOption")}
          fluid
          selection
          options={options}
          onChange={(event, data) =>
            handleItemChange({
              className: "answer",
              name: item.name,
              value: data?.value,
            })
          }
          value={answer}
          className="custom-dropdown"
        />
      </div>
    );
  }

  if (responseType === "taskSelector") {
    return (
      <div className="reviewItem">
        <TaskSelector
          name={item?.name}
          handleItemChange={handleItemChange}
          answer={answer || []}
          hiddenTaskIds={hiddenTaskIds}
        />
      </div>
    );
  }

  if (responseType === "dualTextarea") {
    const answerObj =
      answer && typeof answer === "object"
        ? { subA: answer.subA ?? "", subB: answer.subB ?? "" }
        : { subA: "", subB: "" };

    const updateSubAnswer = (subKey, value) => {
      handleItemChange({
        className: "answer",
        name: item.name,
        value: { ...answerObj, [subKey]: value },
      });
    };

    return (
      <div className="reviewItem">
        <div className="question">{item.question}</div>
        {item.subQuestionA && (
          <div className="subtitle">{item.subQuestionA}</div>
        )}
        <textarea
          type="text"
          id={`${item.name}-subA`}
          name={`${item.name}-subA`}
          value={answerObj.subA}
          className="answer"
          onChange={({ target }) => updateSubAnswer("subA", target.value)}
        />
        {/* Only ask for a second answer when a sub-prompt actually asks
            something — board-scoped form copies can lose their sub-labels,
            leaving a stray unlabelled box. */}
        {item.subQuestionB && (
          <>
            <div className="subtitle">{item.subQuestionB}</div>
            <textarea
              type="text"
              id={`${item.name}-subB`}
              name={`${item.name}-subB`}
              value={answerObj.subB}
              className="answer"
              onChange={({ target }) => updateSubAnswer("subB", target.value)}
            />
          </>
        )}
      </div>
    );
  }

  return (
    <div className="reviewItem">
      <div>
        <div className="question">{item.question}</div>
        {item.subtitle && <div className="subtitle">{item.subtitle}</div>}
        {item.subQuestionA && (
          <div className="subtitle">{item.subQuestionA}</div>
        )}
        {item.subQuestionB && (
          <div className="subtitle">{item.subQuestionB}</div>
        )}
        <p>{item.text}</p>
      </div>

      {stage === "IN_REVIEW" && (
        <div>
          <ReactStars
            count={5}
            onChange={(value) =>
              handleItemChange({
                className: "rating",
                name: item.name,
                value,
              })
            }
            size={24}
            activeColor="#ffd700"
            isHalf
            value={item?.rating}
          />
        </div>
      )}

      <textarea
        type="text"
        id={item.name}
        name={item.name}
        value={answer}
        className="answer"
        onChange={({ target }) =>
          handleItemChange({
            className: "answer",
            name: item.name,
            value: target.value,
          })
        }
      />

      {isAdmin && projectId && questionNumber && (
        <AiFeedbackPanel
          proposalId={projectId}
          questionNumber={questionNumber}
          questionName={item?.question}
          currentTextContent={answer}
        />
      )}
    </div>
  );
}
