import styled from "styled-components";

// The dashboard Home overview. Colours and type come from the MH-Theme and
// MH-Type tokens; inline-start/end properties keep it right for ar-ae.
const StyledOverview = styled.section`
  display: grid;
  gap: 20px;
  margin: 8px 0 32px;
  color: var(--MH-Theme-Neutrals-Black, #171717);

  a {
    color: var(--MH-Theme-Primary-Dark, #336f8a);
  }
  a:hover {
    color: var(--MH-Theme-Tertiary-Dark, #0d3944);
  }

  .overviewRoles {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }
  .overviewRolesLabel {
    font: var(--MH-Type-Label-Base);
    color: var(--MH-Theme-Neutrals-Grey-2, #5f6871);
    margin-inline-end: 4px;
  }

  .overviewStatus {
    margin: 0;
    font: var(--MH-Type-Body-Base);
    color: var(--MH-Theme-Neutrals-Grey-2, #5f6871);
  }

  .overviewCard {
    background: var(--MH-Theme-Neutrals-White, #ffffff);
    border: 1px solid var(--MH-Theme-Neutrals-Light, #e6e6e6);
    border-radius: 16px;
    padding: 20px 24px;
    min-width: 0;
  }

  .overviewCardHeader {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 4px 16px;
  }

  .overviewHeading {
    margin: 0;
    font: var(--MH-Type-Title-Base);
    font-weight: 600;
    color: var(--MH-Theme-Tertiary-Dark, #0d3944);
  }

  .overviewSubheading {
    margin: 20px 0 4px;
    font: var(--MH-Type-Label-Small);
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--MH-Theme-Neutrals-Grey-2, #5f6871);
  }

  .overviewCaption {
    margin: 0;
    font: var(--MH-Type-Body-Small);
    color: var(--MH-Theme-Neutrals-Grey-2, #5f6871);
  }
  a.overviewCaptionLink {
    color: var(--MH-Theme-Primary-Dark, #336f8a);
  }

  .overviewMeta {
    display: block;
    font: var(--MH-Type-Body-Small);
    color: var(--MH-Theme-Neutrals-Grey-2, #5f6871);
  }

  .overviewVisuallyHidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }

  /* Next step */
  .overviewNextStep {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 16px 32px;
    padding: 24px 28px;
    border-radius: 16px;
    background: var(--MH-Theme-Tertiary-Dark, #0d3944);
    color: var(--MH-Theme-Neutrals-White, #ffffff);
  }
  .overviewNextStepText {
    flex: 1 1 360px;
    min-width: 0;
  }
  .overviewKicker {
    font: var(--MH-Type-Label-Small);
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--MH-Theme-Accent-Medium, #f9d978);
  }
  .overviewNextStepTitle {
    margin: 6px 0;
    font: var(--MH-Type-Title-Large);
    font-weight: 600;
  }
  .overviewNextStepMeta {
    margin: 0;
    font: var(--MH-Type-Body-Base);
    color: var(--MH-Theme-Tertiary-Medium, #d3e0e3);
  }
  .overviewNextStepReason {
    margin: 8px 0 0;
    font: var(--MH-Type-Body-Small);
    color: var(--MH-Theme-Primary-Medium, #a3d6db);
  }
  a.overviewNextStepAction {
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    padding: 0 24px;
    border-radius: 22px;
    background: var(--MH-Theme-Accent-Base, #f2be42);
    color: var(--MH-Theme-Neutrals-Black, #171717);
    font: var(--MH-Type-Label-Large);
    text-decoration: none;
  }
  a.overviewNextStepAction:hover {
    background: var(--MH-Theme-Accent-Medium, #f9d978);
    color: var(--MH-Theme-Neutrals-Black, #171717);
  }

  /* A question for a student: which class, which main project */
  .overviewChoiceOptions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-block-start: 16px;
  }
  .overviewChoiceOption {
    min-height: 44px;
    padding: 0 20px;
    border: none;
    border-radius: 22px;
    background: var(--MH-Theme-Accent-Base, #f2be42);
    color: var(--MH-Theme-Neutrals-Black, #171717);
    font: var(--MH-Type-Label-Large);
    cursor: pointer;
  }
  .overviewChoiceOption:hover:not(:disabled) {
    background: var(--MH-Theme-Accent-Medium, #f9d978);
  }
  .overviewChoiceOption:disabled,
  .overviewChoiceCancel:disabled {
    cursor: default;
    opacity: 0.6;
  }
  .overviewChoiceCancel {
    min-height: 44px;
    padding: 0 16px;
    border: 1px solid currentColor;
    border-radius: 22px;
    background: transparent;
    color: inherit;
    font: var(--MH-Type-Label-Large);
    cursor: pointer;
  }
  .overviewChoiceProblem {
    margin: 12px 0 0;
    padding: 8px 12px;
    border-radius: 8px;
    background: var(--MH-Theme-Neutrals-White, #ffffff);
    color: var(--MH-Theme-Error-Dark, #9b1c1c);
  }

  .overviewStudentClass {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 12px;
    margin: 0;
    font: var(--MH-Type-Body-Base);
    color: var(--MH-Theme-Neutrals-Grey-2, #5f6871);
  }
  .overviewLinkButton {
    padding: 0;
    border: none;
    background: none;
    color: var(--MH-Theme-Primary-Dark, #336f8a);
    font: var(--MH-Type-Label-Base);
    text-decoration: underline;
    cursor: pointer;
  }
  .overviewStripNote {
    margin: 12px 0 0;
  }

  .overviewAllClear {
    background: var(--MH-Theme-Primary-Lighter, #f4f8f7);
    border-color: transparent;
  }
  .overviewAllClear .overviewMeta {
    margin: 4px 0 0;
  }

  /* Pipeline */
  .overviewStepsScroller {
    overflow-x: auto;
    margin-top: 16px;
  }
  .overviewSteps {
    position: relative;
    display: grid;
    gap: 8px;
    min-width: 640px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .overviewSteps::before {
    content: "";
    position: absolute;
    top: 19px;
    inset-inline: 6%;
    height: 2px;
    background: var(--MH-Theme-Tertiary-Medium, #d3e0e3);
  }
  .overviewStep {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    text-align: center;
  }
  .overviewStepMark {
    display: flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    width: 40px;
    height: 40px;
    border-radius: 20px;
    border: 2px solid var(--MH-Theme-Tertiary-Medium, #d3e0e3);
    background: var(--MH-Theme-Neutrals-White, #ffffff);
    color: var(--MH-Theme-Neutrals-Grey-2, #5f6871);
    font: var(--MH-Type-Label-Base);
    font-weight: 700;
  }
  .overviewStepLabel {
    font: var(--MH-Type-Label-Small);
    color: var(--MH-Theme-Neutrals-Black, #171717);
  }
  .overviewStepNote {
    font: var(--MH-Type-Body-Small);
    color: var(--MH-Theme-Neutrals-Grey-2, #5f6871);
  }
  .overviewStep--done .overviewStepMark {
    border-color: var(--MH-Theme-Primary-Green, #357a70);
    background: var(--MH-Theme-Primary-Green, #357a70);
    color: var(--MH-Theme-Neutrals-White, #ffffff);
  }
  .overviewStep--here .overviewStepMark {
    border-color: var(--MH-Theme-Accent-Base, #f2be42);
    background: var(--MH-Theme-Accent-Base, #f2be42);
    color: var(--MH-Theme-Neutrals-Black, #171717);
  }
  .overviewStep--here .overviewStepNote {
    color: var(--MH-Theme-Neutrals-Black, #171717);
    font-weight: 600;
  }
  .overviewStep--active .overviewStepMark {
    border-color: var(--MH-Theme-Primary-Base, #69bbc4);
    background: var(--MH-Theme-Primary-Light, #def8fb);
    color: var(--MH-Theme-Tertiary-Dark, #0d3944);
  }
  .overviewStep--attention .overviewStepMark {
    border-color: var(--MH-Theme-Warning-Dark, #8f1f14);
    background: var(--MH-Theme-Danger-Light, #fdecea);
    color: var(--MH-Theme-Warning-Dark, #8f1f14);
  }
  .overviewStep--attention .overviewStepNote {
    color: var(--MH-Theme-Warning-Dark, #8f1f14);
  }

  /* Needs, waiting and activity */
  .overviewColumns {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 20px;
  }
  .overviewNeeds {
    flex: 2 1 440px;
  }
  .overviewActivity {
    flex: 1 1 280px;
  }
  .overviewCount {
    min-width: 24px;
    height: 24px;
    padding: 0 8px;
    box-sizing: border-box;
    border-radius: 12px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: var(--MH-Theme-Accent-Base, #f2be42);
    color: var(--MH-Theme-Neutrals-Black, #171717);
    font: var(--MH-Type-Label-Small);
    font-weight: 700;
  }
  .overviewList {
    margin: 8px 0 0;
    padding: 0;
    list-style: none;
  }
  .overviewList > li {
    border-top: 1px solid var(--MH-Theme-Neutrals-Lighter, #f3f3f3);
  }
  .overviewNeed {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 16px;
    padding: 14px 0;
  }
  .overviewNeedText {
    flex: 1 1 240px;
    min-width: 0;
  }
  .overviewNeedTitle {
    display: block;
    font: var(--MH-Type-Label-Large);
    margin-bottom: 2px;
  }
  .overviewReason {
    display: block;
    margin-top: 2px;
    font: var(--MH-Type-Body-Small);
    color: var(--MH-Theme-Neutrals-Grey-2, #5f6871);
    font-style: italic;
  }
  .overviewTag {
    padding: 4px 10px;
    border-radius: 12px;
    font: var(--MH-Type-Label-Small);
  }
  .overviewTag--urgent {
    background: var(--MH-Theme-Danger-Light, #fdecea);
    color: var(--MH-Theme-Warning-Dark, #8f1f14);
  }
  .overviewTag--soon {
    background: var(--MH-Theme-Accent-Light, #fdf2d0);
    color: var(--MH-Theme-Accent-Dark, #5d5763);
  }
  .overviewTag--anytime {
    background: var(--MH-Theme-Neutrals-Lighter, #f3f3f3);
    color: var(--MH-Theme-Neutrals-Grey-2, #5f6871);
  }
  a.overviewAction {
    display: inline-flex;
    align-items: center;
    min-height: 40px;
    padding: 0 16px;
    border-radius: 20px;
    border: 1px solid var(--MH-Theme-Primary-Dark, #336f8a);
    font: var(--MH-Type-Label-Base);
    text-decoration: none;
  }
  a.overviewAction:hover {
    background: var(--MH-Theme-Primary-Light, #def8fb);
  }
  .overviewWaiting {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 4px 12px;
    padding: 10px 0;
    font: var(--MH-Type-Body-Base);
  }
  .overviewActivityItem {
    display: flex;
    gap: 12px;
    padding: 12px 0;
  }
  .overviewAvatar {
    flex: 0 0 32px;
    height: 32px;
    border-radius: 16px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--MH-Theme-Additional-Accent-Light, #f5f2ff);
    color: var(--MH-Theme-Additional-Accent-Dark, #3f288f);
    font: var(--MH-Type-Label-Base);
    font-weight: 700;
    text-transform: uppercase;
  }
  .overviewActivityText {
    min-width: 0;
    font: var(--MH-Type-Body-Base);
  }
  .overviewActivityText a {
    color: var(--MH-Theme-Neutrals-Black, #171717);
    text-decoration: none;
  }
  .overviewActivityText a:hover {
    text-decoration: underline;
  }

  /* Areas */
  .overviewAreasHeading {
    margin-bottom: 12px;
  }
  .overviewAreas {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 16px;
  }
  .overviewArea {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .overviewAreaLabel {
    font: var(--MH-Type-Label-Small);
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: var(--MH-Theme-Neutrals-Grey-2, #5f6871);
  }
  .overviewAreaValue {
    font: var(--MH-Type-Heading-Small);
    color: var(--MH-Theme-Tertiary-Dark, #0d3944);
  }
  .overviewAreaDetail {
    font: var(--MH-Type-Body-Base);
  }
  a.overviewAreaLink {
    margin-top: auto;
    padding-top: 4px;
    font: var(--MH-Type-Label-Base);
    text-decoration: none;
  }
`;

export default StyledOverview;
