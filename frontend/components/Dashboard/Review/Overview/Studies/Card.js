import useTranslation from "next-translate/useTranslation";
import { getStudyImageUrl } from "../../../../../lib/profileStudyImageUrls";

export default function Card({ study }) {
  const { t } = useTranslation("builder");
  const imageURL = getStudyImageUrl(study);

  // Supervised studies collect once submitted; self-managed ones once
  // labelled so (lib/studyLifecycle.js).
  const collecting =
    study?.dataCollectionStatus === "SUBMITTED" ||
    study?.status === "COLLECTING_DATA";

  let status;
  switch (collecting ? "COLLECTING_DATA" : study?.status) {
    case "SUBMITTED_AS_PROPOSAL":
      status = t("review.proposalTag");
      break;
    case "IN_REVIEW":
      status = t("review.peerReviewTag");
      break;
    case "COLLECTING_DATA":
      status = t("review.collectingDataTag");
      break;
    default:
      status = t("review.undefined");
  }

  const shortenTitle = (title) => {
    if (title.length <= 48) {
      return title;
    }
    const truncated = title.substr(0, 48);
    const lastSpaceIndex = truncated.lastIndexOf(" ");
    return title.substr(0, lastSpaceIndex) + "...";
  };

  // Real participants: people (accounts and guests) who finished at least one
  // block while the study was collecting data and are not on its team. Counted on the server
  // like the teacher dashboard (keystone/lib/classDashboard.js).
  const activeParticipantsCount = study?.participation?.real || 0;
  // Test participants (the study team, or anyone before collection started).
  // The server sends this only to the class's teachers, teaching team and
  // mentors (and admins); students never get it.
  const testParticipantsCount = study?.participation?.test;

  const reviewCount = study?.reviews?.filter((r) => r?.stage === study?.status).length;

  return (
    <div className="card">
      <div className="headline">
        {study?.featured && <div className="p12">{t("review.featuredProject")}</div>}
        {!collecting && (
          <div className="p12">
            {typeof reviewCount === "undefined" || reviewCount < 1
              ? t("review.reviewUnder")
              : t("review.reviewOverOne", { count: reviewCount })}
          </div>
        )}
        {collecting && (
          <div className="p12">
            {study?.participationNotCounted
              ? t("review.participantsNotCounted")
              : activeParticipantsCount === 0
              ? t("review.participantUnder")
              : activeParticipantsCount === 1
              ? t("review.participantOverOne", { count: activeParticipantsCount })
              : t("review.participantOverOnePlural", { count: activeParticipantsCount })}
            {typeof testParticipantsCount === "number" &&
              ` · ${t("review.testParticipants", { count: testParticipantsCount })}`}
          </div>
        )}
      </div>
      <div className="p13">{shortenTitle(study?.title)}</div>
      <div className="imageContainer">
        {imageURL ? (
          <img src={imageURL} alt={study?.title} />
        ) : (
          <div className="noImage">
            <img src="/logo.png" alt={study?.title} />
          </div>
        )}
      </div>
      <div className="lowPanel">
        <div>
          {collecting &&
            study?.dataCollectionOpenForParticipation && (
              <div className="tag peerreview">{status}</div>
            )}
          {collecting &&
            !study?.dataCollectionOpenForParticipation && (
              <div className="tag closed">{t("review.closedForParticipation")}</div>
            )}
        </div>
        <div className="options">
          {collecting &&
            study?.dataCollectionOpenForParticipation && (
              <div className="option">
                <img src="/assets/icons/review/participate.svg" />
                <div>{t("review.participate")}</div>
              </div>
            )}

          {study?.status === "IN_REVIEW" && (
            <div className="option">
              <img src="/assets/icons/review/comment.svg" />
              <div>{t("review.commentBtn")}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
