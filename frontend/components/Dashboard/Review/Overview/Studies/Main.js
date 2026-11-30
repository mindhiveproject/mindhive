import { useQuery } from "@apollo/client";
import { useState, useEffect, useMemo, useRef } from "react";
import useTranslation from "next-translate/useTranslation";

import Card from "./Card.js";
import DisplayError from "../../../../ErrorMessage";

import {
  STUDIES_COLLECTING_DATA,
  STUDIES_PARTICIPATION_QUERY,
} from "../../../../Queries/Study.js";
import DropdownSelect from "../../../../DesignSystem/DropdownSelect";
import { ArrowDropDownIcon } from "../../../../DesignSystem/Icons";

function containsAny(arr1, arr2) {
  return arr1.some((item) => arr2.includes(item));
}

// Align the dropdown triggers with the search input sitting next to them in
// `.searchTopArea` (StyledReview): same border, radius and padding.
const FILTER_TRIGGER_STYLE = {
  border: "1px solid #cccccc",
  borderRadius: "4px",
  padding: "12px",
};

const DROPDOWN_GLYPH = <ArrowDropDownIcon width={22} height={22} />;

export default function StudiesBoard({
  selectedClassId,
  allUniqueClassIds,
  myClassesIds,
  allUniqueClasses,
}) {
  const { t } = useTranslation("builder");
  const scopedClassId = selectedClassId || null;
  const classIdsForQuery = scopedClassId
    ? [scopedClassId]
    : allUniqueClassIds || [];
  const [keyword, setKeyword] = useState("");
  const [sortBy, setSortBy] = useState("");
  const [filteredClasses, setFilteredClasses] = useState([]);
  const [filterSortMessage, setFilterSortMessage] = useState(
    t("review.showingAllStudies")
  );

  // Move sortOptions inside the function to use t()
  const sortOptions = [
    { label: t("review.oldest"), value: "OLDEST" },
    { label: t("review.newest"), value: "NEWEST" },
    { label: t("review.least_participants"), value: "LEAST_PARTICIPANTS" },
    { label: t("review.most_participants"), value: "MOST_PARTICIPANTS" },
  ];

  // Use a ref to track if this is the initial mount
  const isInitialMount = useRef(true);

  const { data, loading, error } = useQuery(STUDIES_COLLECTING_DATA, {
    variables: {
      classIds: classIdsForQuery,
    },
    skip: !classIdsForQuery.length,
  });

  const studyIds = useMemo(
    () => (data?.studies || []).map((study) => study.id),
    [data?.studies]
  );
  const { data: participationData } = useQuery(STUDIES_PARTICIPATION_QUERY, {
    variables: { studyIds },
    skip: !studyIds.length,
  });
  // { studies: { [id]: totals }, skipped, limit }. The server counts at most
  // `limit` studies; the rest come back without totals and are flagged as
  // not counted instead of showing 0.
  const participation = participationData?.studiesParticipation;
  const skippedCount = participation?.skipped || 0;
  const studies = useMemo(() => {
    const totals = participation?.studies || {};
    return (data?.studies || []).map((study) => ({
      ...study,
      participation: totals[study.id] || null,
      participationNotCounted: !!participation && !totals[study.id],
    }));
  }, [data?.studies, participation]);

  // Initialize state from URL on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const classesParam = params.get("classes");
    const keywordParam = params.get("keyword");
    const sortParam = params.get("sort");

    if (classesParam) setFilteredClasses(classesParam.split(","));
    if (keywordParam) setKeyword(keywordParam);
    if (sortParam) setSortBy(sortParam);

    // After initial mount, set isInitialMount to false
    isInitialMount.current = false;
  }, []);

  // Update filterSortMessage based on filters
  useEffect(() => {
    let message = t("review.showingAllStudies");
    if (filteredClasses.length > 0) {
      const classTitles = filteredClasses
        .map((classId) => allUniqueClasses?.find((c) => c.id === classId)?.title)
        .filter(Boolean)
        .join(", ");
      message = t("review.showingStudiesIn", { classTitles });
    }
    if (sortBy) {
      if (sortBy === "OLDEST") {
        message += t("review.sortedByOldest");
      } else if (sortBy === "NEWEST") {
        message += t("review.sortedByNewest");
      } else if (sortBy === "LEAST_PARTICIPANTS") {
        message += t("review.sortedByLeastParticipants");
      } else if (sortBy === "MOST_PARTICIPANTS") {
        message += t("review.sortedByMostParticipants");
      }
    }
    if (keyword) {
      message += t("review.matchingKeyword", { keyword });
    }
    setFilterSortMessage(message);
  }, [filteredClasses, sortBy, keyword, allUniqueClasses, t]);

  // Update URL when filters change
  useEffect(() => {
    if (isInitialMount.current) return;

    const queryParams = new URLSearchParams(window.location.search);
    if (scopedClassId) {
      queryParams.set("class", scopedClassId);
    }
    if (filteredClasses.length > 0) {
      queryParams.set("classes", filteredClasses.join(","));
    } else {
      queryParams.delete("classes");
    }
    if (keyword) {
      queryParams.set("keyword", keyword);
    } else {
      queryParams.delete("keyword");
    }
    if (sortBy) {
      queryParams.set("sort", sortBy);
    } else {
      queryParams.delete("sort");
    }

    const queryString = queryParams.toString();
    const newUrl = queryString
      ? `${window.location.pathname}?${queryString}`
      : window.location.pathname;
    window.history.pushState(
      { filteredClasses, keyword, sortBy },
      document.title,
      newUrl
    );
  }, [filteredClasses, keyword, sortBy, scopedClassId]);

  // Restore state on popstate (back/forward navigation)
  useEffect(() => {
    const handlePopState = (event) => {
      const params = new URLSearchParams(window.location.search);
      const classesParam = params.get("classes");
      const keywordParam = params.get("keyword");
      const sortParam = params.get("sort");

      setFilteredClasses(classesParam ? classesParam.split(",") : []);
      setKeyword(keywordParam || "");
      setSortBy(sortParam || "");
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  // Filter and sort studies. Derived from the query result itself (not its
  // length), so a refetch with the same number of studies still updates.
  const filteredStudies = useMemo(() => {
    const needle = keyword.toLowerCase();
    const studiesFiltered = studies.filter((study) => {
      const isMatchingKeyword =
        !keyword || (study?.title || "").toLowerCase().includes(needle);
      const isInFilteredClasses =
        !filteredClasses.length ||
        containsAny(
          (study?.classes || []).map((cl) => cl?.id),
          filteredClasses
        );
      return isMatchingKeyword && isInFilteredClasses;
    });

    if (!sortBy) return studiesFiltered;

    const count = (study) => study?.participation?.real || 0;
    return [...studiesFiltered].sort((a, b) => {
      if (sortBy === "OLDEST") {
        if (a.createdAt < b.createdAt) return -1;
        if (a.createdAt > b.createdAt) return 1;
        return 0;
      }
      if (sortBy === "NEWEST") {
        if (a.createdAt > b.createdAt) return -1;
        if (a.createdAt < b.createdAt) return 1;
        return 0;
      }
      if (sortBy === "LEAST_PARTICIPANTS" || sortBy === "MOST_PARTICIPANTS") {
        // Studies without totals go last either way.
        if (a.participationNotCounted !== b.participationNotCounted) {
          return a.participationNotCounted ? 1 : -1;
        }
        return sortBy === "LEAST_PARTICIPANTS"
          ? count(a) - count(b)
          : count(b) - count(a);
      }
      return 0;
    });
  }, [studies, keyword, sortBy, filteredClasses]);

  // Function to navigate to a study page
  const navigateToStudy = ({ slug, dataCollectionOpenForParticipation }) => {
    if (!dataCollectionOpenForParticipation) return; // Do not navigate if study is closed
    const studyUrl = `/dashboard/discover/studies?name=${slug}`;
    window.open(studyUrl, "_blank"); // Open in a new tab
  };

  return (
    <div className="board">
      <div className="searchTopArea">
        <div className="searchArea">
          <input
            placeholder={t("review.search")}
            type="text"
            name="keyword"
            value={keyword}
            onChange={({ target }) => setKeyword(target.value)}
          />
        </div>

        <div id="sortBy">
          <DropdownSelect
            ariaLabel={t("review.sortBy")}
            placeholder={t("review.sortBy")}
            value={sortBy}
            options={sortOptions.map((p) => ({
              value: p.value,
              label: p.label,
            }))}
            triggerStyle={FILTER_TRIGGER_STYLE}
            icon={DROPDOWN_GLYPH}
            onChange={(next) => setSortBy(next)}
          />
        </div>
        <div id="filterByClasses">
          {!scopedClassId && allUniqueClasses?.length ? (
            <DropdownSelect
              multiple
              ariaLabel={t("review.filterByClasses")}
              placeholder={t("review.filterByClasses")}
              value={filteredClasses}
              options={allUniqueClasses.map((c) => ({
                value: c.id,
                label: c.title,
              }))}
              triggerStyle={FILTER_TRIGGER_STYLE}
              icon={DROPDOWN_GLYPH}
              onChange={(next) => setFilteredClasses(next)}
            />
          ) : null}
        </div>
      </div>

      <div className="p16_500">{filterSortMessage}</div>

      {/* A failed query used to look like a class with no studies. */}
      {error ? <DisplayError error={error} /> : null}
      {skippedCount > 0 ? (
        <div className="p14">
          {t("review.participantsNotCountedNotice", {
            count: skippedCount,
            limit: participation?.limit,
          })}
        </div>
      ) : null}
      {loading && !studies.length ? (
        <p>{t("review.loadingStudies", {}, { default: "Loading studies…" })}</p>
      ) : null}

      <div className="cardsArea">
        {filteredStudies.map((study) => (
          <div
            key={study?.id}
            onClick={() =>
              navigateToStudy({
                slug: study?.slug,
                dataCollectionOpenForParticipation:
                  study?.dataCollectionOpenForParticipation,
              })
            }
            style={{
              cursor: study?.dataCollectionOpenForParticipation
                ? "pointer"
                : "default",
            }}
          >
            <Card study={study} />
          </div>
        ))}
      </div>
    </div>
  );
}
