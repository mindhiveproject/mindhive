import moment from "moment";
import Question from "./Question";
import useTranslation from "next-translate/useTranslation";

export default function QuestionsMain({
  projectId,
  user,
  review,
  reviewContent,
  status,
  handleItemChange,
  hiddenTaskIds,
}) {
  const { t } = useTranslation("builder");
  return (
    <div className="panelRight">
      <div className="reviewQuestions">
        <h1 style={{ marginBottom: "24px" }}>
          {status === "SUBMITTED_AS_PROPOSAL" || status === "PEER_REVIEW"
            ? t("reviewTabs.proposalFeedback")
            : t("reviewDetail.studyFeedback")}
        </h1>
        <div className="subtitle">
          {t(
            status === "SUBMITTED_AS_PROPOSAL"
              ? "reviewDetail.helpStudents"
              : "reviewDetail.helpPeers"
          )}
        </div>
        <div className="reviewItems">
          {reviewContent?.map((item, i) => (
            <Question
              key={`${projectId}-${i}`}
              projectId={projectId}
              user={user}
              stage={status}
              item={item}
              handleItemChange={handleItemChange}
              hiddenTaskIds={hiddenTaskIds}
              answer={
                item?.responseType === "dualTextarea"
                  ? item?.answer || { subA: "", subB: "" }
                  : item?.answer || ""
              }
            />
          ))}
        </div>
        {review?.createdAt && (
          <em>
            {t("reviewDetail.submittedOn", {
              date: moment(review?.createdAt).format("MMMM D, YYYY, h:mma"),
            })}
          </em>
        )}
        {review?.updatedAt && (
          <em>
            {t("reviewDetail.updatedOn", {
              date: moment(review?.updatedAt).format("MMMM D, YYYY, h:mma"),
            })}
          </em>
        )}
      </div>
    </div>
  );
}
