import Link from "next/link";

import { overviewHref, pipelineSteps } from "../../../../lib/dashboardOverview";

/**
 * One row of the research cycle: a student's own project with "You are
 * here", or counts per step for a project template in a teacher's classes,
 * a scientist's studies, a sponsor's opportunities or the whole platform.
 * Project steps are the project's own milestones. Steps that need someone
 * are marked.
 */
export default function Pipeline({ pipeline, text }) {
  const { title, caption, note: stripNote } = text.describePipeline(pipeline);
  const isProject = pipeline.kind === "myProject";
  const keys = pipelineSteps(pipeline);
  const currentIndex = isProject
    ? keys.findIndex((step) => step.key === pipeline.current)
    : -1;
  const href = overviewHref(pipeline.target);
  // A student's project without milestone cards, or no project yet: the
  // card still names the project and class, without steps.
  const hasSteps = !isProject || pipeline.steps?.length > 0;

  const steps = keys.map(({ key, title: stepTitle, milestone }, index) => {
    const label = milestone ? text.step(key, stepTitle) : text.stage(key);
    if (isProject) {
      let position = "ahead";
      if (index < currentIndex) position = "done";
      if (index === currentIndex) position = "here";
      let note = "";
      if (position === "here") {
        note = pipeline.waitingFor
          ? text.tx("pipeline.waitingForFeedback", {
              milestone: text.milestone(
                pipeline.waitingFor,
                pipeline.waitingTitle
              ),
            })
          : text.tx("pipeline.youAreHere");
      }
      return {
        key,
        label,
        state: position,
        mark: position === "done" ? "✓" : String(index + 1),
        note,
      };
    }
    const { count = 0, attention = 0 } = pipeline.counts?.[key] || {};
    let state = "empty";
    if (count > 0) state = "active";
    if (attention > 0) state = "attention";
    return {
      key,
      label,
      state,
      mark: String(count),
      note:
        attention > 0
          ? text.tx("pipeline.attention", { count: attention })
          : "",
    };
  });

  return (
    <section className="overviewCard overviewPipeline" aria-label={title}>
      <div className="overviewCardHeader">
        <h2 className="overviewHeading">{title}</h2>
        {href ? (
          <Link className="overviewCaption overviewCaptionLink" href={href}>
            {caption}
          </Link>
        ) : (
          <p className="overviewCaption">{caption}</p>
        )}
      </div>
      {hasSteps && (
        <div className="overviewStepsScroller">
          <ol
            className="overviewSteps"
            style={{
              gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))`,
            }}
          >
            {steps.map((step) => (
              <li
                key={step.key}
                className={`overviewStep overviewStep--${step.state}`}
                aria-current={step.state === "here" ? "step" : undefined}
              >
                <span className="overviewStepMark" aria-hidden="true">
                  {step.mark}
                </span>
                <span className="overviewStepLabel">
                  {step.label}
                  {!isProject && (
                    <span className="overviewVisuallyHidden">
                      : {step.mark}
                    </span>
                  )}
                </span>
                {step.note && (
                  <span className="overviewStepNote">{step.note}</span>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}
      {stripNote && (
        <p className="overviewCaption overviewStripNote">{stripNote}</p>
      )}
    </section>
  );
}
