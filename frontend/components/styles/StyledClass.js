import styled, { keyframes } from "styled-components";

const skeletonPulse = keyframes`
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.45;
  }
`;

const StyledClass = styled.div`
  display: grid;
  width: 100%;
  height: 100%;
  max-width: 100%;
  min-width: 0;
  /* clip avoids the overflow-x:hidden → overflow-y:auto pairing that breaks
     position:sticky descendants against the dashboard scroll wrapper */
  // overflow-x: clip;
  box-sizing: border-box;

  &.isProjectsFullscreen,
  &.isContentFullscreen,
  &.isMatchingRoundFullscreen {
    overflow-x: visible;
    height: 100%;
    max-height: 100%;
    min-height: 0;
    overflow-y: hidden;
  }

  &.isProjectsFullscreen > *,
  &.isContentFullscreen > *,
  &.isMatchingRoundFullscreen > * {
    max-width: none;
    min-height: 0;
    height: 100%;
  }

  > * {
    min-width: 0;
    max-width: 100%;
  }

  .teacherClassesHeader {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: 12px 16px;
    margin-bottom: 16px;
  }

  .teacherClassesHeader h1 {
    margin: 0;
  }

  .teacherClassesHeader > a {
    display: inline-flex;
    flex: 0 0 auto;
    width: fit-content;
    text-decoration: none;
  }

  .teacherClassesToolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
    padding: 12px 0;
  }

  .teacherClassesSortChip {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }

  .teacherClassesSortLabel {
    font: var(--MH-Type-Title-Small);
    letter-spacing: 0;
    color: #171717;
  }

  .teacherClassesSearch {
    flex: 1;
    width: 70%;
    min-width: 200px;
    max-width: 400px;
    min-height: 40px;
    padding: 8px 14px;
    box-sizing: border-box;
    border: 1px solid #a1a1a1;
    border-radius: 8px;
    background: #ffffff;
    color: #171717;
    font: var(--MH-Type-Body-Base);
    letter-spacing: 0;
    transition: border-color 0.2s, box-shadow 0.2s;
  }

  .teacherClassesSearch::placeholder {
    color: #6a6a6a;
  }

  .teacherClassesSearch:hover {
    border-color: #6a6a6a;
  }

  .teacherClassesSearch:focus {
    outline: none;
    border-color: var(--MH-Theme-Primary-Dark, #336f8a);
    box-shadow: 0 0 0 2px rgba(51, 111, 138, 0.2);
  }

  .classListNoMatch {
    margin-top: 24px;
    padding: 12px 0;
    max-width: 36rem;
    color: #666666;
  }

  .matchingRoundFullscreenLayout {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
    max-width: none;

    .matchingRoundWorkspaceSlot {
      flex: 1 1 0;
      min-height: 0;
      overflow: hidden;
      display: flex;
      flex-direction: column;

      > * {
        flex: 1 1 0;
        min-height: 0;
        height: 100%;
      }
    }
  }

  /* Between the class header and the tabs, on every tab: class-level controls
     such as the class project board picker (ClassPage/ClassTemplateBoardPicker). */
  .classPageNavActions {
    display: flex;
    flex-direction: column;
    margin-bottom: 16px;

    &:empty {
      display: none;
    }
  }

  /* Class detail tabs — Design System Navbar (see DesignSystem/Navbar SectionNavbar) */
  .classPageNav {
    margin-bottom: 30px;

    /* Up to 9 sections here — let the row wrap instead of overflowing. */
    .navbar-container {
      flex-wrap: wrap;
      row-gap: 4px;
    }
  }

  .classListHeader,
  .classListRow {
    display: grid;
    grid-template-columns:
      minmax(8rem, 2fr)
      minmax(6rem, 1.25fr)
      minmax(4.5rem, 0.75fr)
      minmax(7rem, 1fr)
      40px;
    column-gap: 16px;
    align-items: center;
  }

  .classListHeader {
    margin: 0;
    padding: 12px 16px 8px;
    font: var(--MH-Type-Label-Small);
    letter-spacing: 0;
    color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
  }

  .classListBoard {
    display: grid;
    gap: 12px;
    margin-top: 8px;
  }

  .classListContainer {
    margin-top: 8px;
    background-color: var(--MH-Theme-Neutrals-White, #ffffff);
    border: 1px solid var(--MH-Theme-Neutrals-Light, #e6e6e6);
    border-radius: 12px;
    padding: 8px 8px 16px;
  }

  .classListBoard a {
    display: block;
    color: inherit;
    text-decoration: none;
    border-radius: 8px;
  }

  .classListBoard a:focus-visible {
    outline: 2px solid var(--MH-Theme-Primary-Dark, #336f8a);
    outline-offset: 2px;
  }

  .classListRow {
    padding: 18px 16px;
    cursor: pointer;
    background: transparent;
    border-radius: 8px;
    border: none;
    font: var(--MH-Type-Body-Base);
    font-weight: 400;
    letter-spacing: 0;
    color: var(--MH-Theme-Neutrals-Black, #171717);
    transition:
      background-color 180ms ease-out,
      color 180ms ease-out;

    &:hover {
      background-color: var(--MH-Theme-Primary-Light, #def8fb);
    }
  }

  .classListRow > div {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .classListRowFavorite {
    overflow: visible;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .classListRowTitle,
  .classListRow > div:first-child {
    font-weight: 400;
  }

  .classListRowMeta {
    color: var(--MH-Theme-Neutrals-Black, #171717);
  }

  .classListRow:hover .classListRowMeta {
    color: inherit;
  }

  .classListEmpty {
    margin-top: 16px;
    padding: 8px 0 16px;
    max-width: 36rem;
  }

  .classListEmpty h3 {
    margin: 0 0 8px;
    font: var(--MH-Type-Title-Large);
    letter-spacing: 0;
    color: var(--MH-Theme-Neutrals-Black, #171717);
  }

  .classListEmpty p {
    margin: 0;
    font: var(--MH-Type-Body-Base);
    letter-spacing: 0;
    color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
  }

  .classListLoading {
    margin-top: 16px;
    color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
  }

  .classListError {
    margin-top: 16px;
    color: var(--MH-Theme-Danger-Dark, #8f1f14);
    max-width: 36rem;
  }

  @media (max-width: 720px) {
    .classListHeader,
    .classListRow {
      grid-template-columns: minmax(0, 1.4fr) minmax(8rem, 1fr) 40px;
    }

    .classListHeader > :nth-child(3),
    .classListHeader > :nth-child(4),
    .classListRow > :nth-child(3),
    .classListRow > :nth-child(4) {
      display: none;
    }
  }

  .studentClassLoading {
    display: flex;
    justify-content: center;
    padding: 24px 0 40px;
  }

  .studentClassLoadError {
    display: grid;
    justify-items: start;
    gap: 16px;
    max-width: 640px;
    padding: 24px 10px;
  }

  .editableClassHeader {
    display: grid;
    width: 100%;
    // margin-bottom: 20px;
    padding: 10px;
    /* Placeholder bars while the class query is pending (student class page). */
    .classHeaderSkeleton {
      display: block;
      border-radius: 8px;
      background: #ececec;
      animation: ${skeletonPulse} 1.4s ease-in-out infinite;
    }
    .classHeaderSkeletonTitle {
      width: min(360px, 70%);
      height: 1.1em;
      margin: 0.15em 0;
    }
    .classHeaderSkeletonChip {
      width: 140px;
      height: 32px;
      border-radius: 16px;
    }
    @media (prefers-reduced-motion: reduce) {
      .classHeaderSkeleton {
        animation: none;
      }
    }
    .infoPane {
      display: grid;
      // gap: 8px;
      width: 100%;
    }
    .infoPane label {
      margin-bottom: 8px;
      font: var(--MH-Type-Label-Base);
      letter-spacing: 0;
      color: #171717;
    }
    .classHeaderTitleBlock {
      display: grid;
      width: 100%;
      min-width: 0;
    }
    .classHeaderTitleDisplay {
      margin: 0;
      width: 100%;
      min-width: 0;
    }
    .classHeaderTitleDisplayEditable {
      cursor: pointer;
      border-radius: 4px;
      border: none;
      background: transparent;
      &:hover {
        background: transparent;
      }
      &:focus-visible {
        outline: 2px solid #007c70;
        outline-offset: 2px;
      }
    }
    .classHeaderTitleInput {
      margin-top: 0;
      margin-bottom: 0;
      background: transparent !important;
      border: none !important;
      &:focus,
      &:focus-visible {
        background: #fff !important;
        border: none !important;
      }
      &:focus-visible {
        outline: 1px solid #e6e6e6;
        outline-offset: 2px;
      }
    }
    .classHeaderTitleEditor {
      margin-top: 8px;
      width: 100%;
      min-width: 0;
    }
    .classHeaderTitleEditor .tiptapEditor,
    .classFormTitleEditor .tiptapEditor {
      min-height: 48px;
    }
    .classHeaderDescriptionEditor {
      display: flex;
      border-radius: 8px;
      width: 100%;
      min-width: 0;
      // &:hover {
      //   width: 100%;
      //   box-shadow: 0 0 0 1px #F2BE42 inset;
      //   background: #FDF2D0;
      // }
    }
    .classHeaderDescription {
      display: grid;
      grid-template-columns: auto fit-content(100%);
      padding: 8px;
      gap: 4px;
      width: 100%;
      min-width: 0;
    }
    .classHeaderDescriptionHtml {
      width: 100%;
      min-width: 0;
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;
      overflow-wrap: anywhere;
      padding: 0 8px 0 0;
      background: transparent;
      color: #3d3d3d;

      &.isCollapsed {
        max-height: 70px;
        overflow: hidden;
      }

      p {
        margin: 0 0 8px;
      }

      p:last-child {
        margin-bottom: 0;
      }

      ul,
      ol {
        margin: 8px 0;
        padding-left: 22px;
      }
    }
    .classHeaderDescriptionToggle {
      justify-self: start;
      width: fit-content;
      max-width: none;
      min-height: auto;
      padding: 0;
      font: var(--MH-Type-Label-Base);
      color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
      letter-spacing: 0;
    }
    .classHeaderMetaRow {
      display: flex;
      align-items: center;
      gap: 8px;
      width: 100%;
      max-width: 100%;
      margin: 0px 0 12px;
      border-radius: 8px;
      color: #171717;
      flex-wrap: wrap;
    }
    .classHeaderMentorsPanel {
      display: flex;
      align-items: center;
      gap: 8px;
      width: fit-content;
      max-width: 100%;
      margin: 0;
      flex-wrap: wrap;
    }
    .classHeaderMentorItem {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      flex-shrink: 0;
    }
    .classHeaderMetaBullet {
      font-size: 16px;
      line-height: 1;
      color: #6a6a6a;
      flex-shrink: 0;
    }
    .classHeaderMetaLabel {
      font: var(--MH-Type-Title-Small);
      letter-spacing: 0;
      color: #274e5b;
    }
    .classHeaderMetaLabel::after {
      content: ":";
      margin-left: 2px;
    }
    .classHeaderMetaValue {
      font: var(--MH-Type-Label-Base);
      letter-spacing: 0;
      color: #171717;
      word-break: break-word;
    }
    @media (max-width: 700px) {
      .classHeaderMetaRow {
        width: 100%;
      }
      .classHeaderMentorsPanel {
        width: fit-content;
      }
    }

    .classHeaderDescriptionEditor .tiptapEditor {
      min-height: 120px;
    }
    .classHeaderDescriptionEditor .tiptapEditor .ProseMirror {
      background: transparent !important;
      border: none !important;
      &:focus {
        background: #fff !important;
        outline: 1px solid #e6e6e6;
      }
    }
    input,
    textarea,
    select {
      background: #f6f9f8;
      width: 100%;
      border: 0px solid #e6e6e6;
      border-radius: 4px;
      &:focus {
        outline: 0;
        background: white;
        border-color: mintcream;
      }
    }
    .title {
      font-style: normal;
      font: var(--MH-Type-Heading-Base);
      letter-spacing: 0;
      text-align: left;
      color: #1a1a1a;
      margin-bottom: 10px;
      width: 100%;
      resize: vertical;
      white-space: pre-wrap;
      word-break: break-word;
      overflow-wrap: break-word;
      min-height: 40px;
    }
    .description {
      font-style: normal;
      font: var(--MH-Type-Body-Large);
      letter-spacing: 0;
      text-align: left;
      color: #666666;
      margin-bottom: 8px;
    }
  }

  .listHeader {
    display: grid;
    padding: 10px;
    grid-template-columns: 70px 1fr 1fr;
    font: var(--MH-Type-Title-Small);
    letter-spacing: 0;
  }

  .listWrapper {
    display: grid;
    grid-template-columns: 70px 1fr;
    .dropdownMenu {
      display: grid;
      justify-content: center;
      align-content: center;
      font-size: 1.5rem !important;
    }
    .dropdownItem {
      font-size: 1.5rem !important;
    }
  }
  .listRow {
    display: grid;
    padding: 1.5rem 1rem;
    margin-bottom: 2px;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    background: white;
    box-shadow: 0px 2px 4px 0px #00000026;
    transition: box-shadow 300ms ease-out;
    :hover {
      box-shadow: 0px 2px 24px 0px #0000001a;
    }
    border-radius: 4px;
  }

  .students {
    .topNavigation {
      display: grid;
      margin-bottom: 20px;
      padding: 20px;
      grid-template-columns: 2fr 1fr;
      grid-gap: 20px;
      background: white;
      .copyArea {
        display: grid;
        grid-template-columns: auto 1fr;
        grid-gap: 20px;
        justify-items: baseline;
      }
      .link {
        padding: 12px 16px 12px 17px;
        border: 1px solid #cccccc;
        border-radius: 4px;
      }
    }
    .buttons {
      display: grid;
      grid-template-columns: auto auto;
      grid-gap: 10px;
      justify-content: start;
    }
  }

  .mentors {
    .mentorsPageHeader {
      display: grid;
      margin-bottom: 20px;
      padding: 20px;
      grid-template-columns: 1fr;
      grid-gap: 20px;
      background: white;
      .copyArea {
        display: grid;
        grid-template-columns: auto 1fr;
        grid-gap: 20px;
        justify-items: baseline;
      }
      .link {
        padding: 12px 16px 12px 17px;
        border: 1px solid #cccccc;
        border-radius: 4px;
      }
      .infoText {
        margin: 1rem 0rem;
        font: var(--MH-Type-Body-Base);
        letter-spacing: 0;
      }
    }
  }

  .studies {
    .studiesHeader {
      display: grid;
      grid-gap: 10px;
      padding: 10px;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      font: var(--MH-Type-Title-Small);
      letter-spacing: 0;
    }
    .studiesRow {
      display: grid;
      grid-gap: 10px;
      padding: 10px;
      margin-bottom: 2px;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      background: white;
    }
  }

  .empty {
    display: grid;
    grid-template-columns: 1fr auto;
  }

  .resources {
    .subheader {
      padding-bottom: 16px;
    }
  }

  .assignments {
    .subheader {
      margin: 1rem 0rem;
      display: flex;
      justify-content: start;
      align-items: center;
      grid-gap: 1rem;
    }
    .backButton {
      margin: 0rem 0rem 2rem 0rem;
    }
    .tab {
      display: grid;
      grid-template-rows: auto 1fr;
      background: white;
      border-radius: 1rem;
      margin: 0.5rem 0rem;
      .header {
        padding: 25px 20px 10px 20px;
        display: grid;
        grid-gap: 20px;
        grid-template-columns: 1fr;
        align-items: center;
        .firstLine {
          display: grid;
          grid-gap: 2rem;
          grid-template-columns: 1fr auto;
          .title {
            display: grid;
            grid-gap: 2rem;
            grid-template-columns: auto 1fr;
            align-items: baseline;
          }
        }
        .closeBtn {
          line-height: 3rem;
          text-align: center;
          cursor: pointer;
          border-radius: 2.25rem;
          color: #5f6871;
          font-size: 2rem;
          cursor: pointer;
          :hover {
            transform: scale(1.5);
            transition: transform 0.5s;
            color: red;
          }
        }
      }
      .headerInfo {
        display: grid;
        grid-gap: 10px;
        grid-template-columns: 1fr auto;
        .buttons {
          display: grid;
          grid-template-columns: auto auto 1fr;
          grid-gap: 1rem;
        }
      }
      .content {
        padding: 15px 20px 20px 20px;
      }
      span {
        cursor: pointer;
      }
    }
    .selector {
      display: grid;
      grid-gap: 2rem;
      background: #f7f9f8;
      .head {
        display: grid;
        grid-gap: 20px;
        grid-template-columns: auto 1fr;
      }
      .closeBtn {
        line-height: 3rem;
        text-align: center;
        cursor: pointer;
        border-radius: 2.25rem;
        color: #5f6871;
      }
      .header {
        display: grid;
        margin: 5px;
        padding: 10px;
        grid-template-columns: repeat(auto-fit, minmax(100px, 1fr));
        font: var(--MH-Type-Title-Small);
        letter-spacing: 0;
      }
      .row {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(100px, 1fr));
        align-items: center;
        cursor: pointer;
        margin: 0.2rem 0rem;
        padding: 1.5rem 1rem;
        background: white;
        box-shadow: 0px 2px 4px 0px #00000026;
        transition: box-shadow 300ms ease-out;
        :hover {
          box-shadow: 0px 2px 24px 0px #0000001a;
        }
      }
    }
    .assignmentPage {
      display: grid;
      grid-gap: 2rem;
      .assignmentContent {
        display: grid;
        grid-template-rows: auto 1fr;
        background: white;
        border-radius: 1rem;
        .header {
          padding: 25px 20px 20px 20px;
          display: grid;
          grid-gap: 20px;
          grid-template-columns: 1fr;
          align-items: center;
          border-bottom: 5px solid #f7faf9;
        }
        .headerInfo {
          display: grid;
          grid-gap: 10px;
          grid-template-columns: 1fr auto auto;
        }
        .content {
          padding: 15px 20px 20px 20px;
        }
      }
      .homework {
        display: grid;
        .homeworkTab {
          display: grid;
          grid-template-columns: 1fr 1fr 1fr 1fr;
          background: white;
          padding: 1rem;
          margin: 0.2rem 0rem;
          border-radius: 1rem;
          cursor: pointer;
          box-shadow: 0px 2px 4px 0px #00000026;
          transition: box-shadow 300ms ease-out;
          :hover {
            box-shadow: 0px 2px 24px 0px #0000001a;
          }
        }
        .review {
          display: grid;
          height: 100%;
          grid-row-gap: 10px;
          font: var(--MH-Type-Body-Base);
          letter-spacing: 0;

          .proposalCardBoard {
            display: grid;
            grid-template-columns: 7fr 3fr;
          }

          .jodit-container {
            border: none !important;
          }

          label {
            display: block;
            font-style: normal;
            font: var(--MH-Type-Label-Base);
            letter-spacing: 0;
          }
          input,
          textarea,
          select {
            border: 1px solid #cccccc;
            border-radius: 4px;
            width: 100%;
            font: var(--MH-Type-Body-Base);
            letter-spacing: 0;
            padding: 12px;
            &:focus {
              outline: 0;
              border-color: ${(props) => props.theme.red};
            }
          }
          fieldset {
            display: grid;
            justify-self: center;
            grid-gap: 5px;
            width: 100%;
            border: 0;
            padding: 0;
            &[disabled] {
              opacity: 0.5;
            }
          }
          .cardHeader {
            margin-bottom: 15px;
            font-style: normal;
            font: var(--MH-Type-Title-Large);
            letter-spacing: 0;
            text-align: left;
          }
          .cardDescription {
            color: #666666;
            font-style: normal;
            font: var(--MH-Type-Body-Base);
            letter-spacing: 0;
            text-align: left;
            padding-bottom: 40px;
            margin-bottom: 44px;
            border-bottom: 2px solid #e6e6e6;
          }
          .textBoard {
            margin: 0px 10px;
          }
          .infoBoard {
            display: grid;
            grid-gap: 20px;
            align-content: baseline;
            background: #f7f9f8;
            border-radius: 0px 4px 4px 0px;
            padding: 53px 30px 30px 37px;
            font-style: normal;
            font: var(--MH-Type-Label-Large);
            letter-spacing: 0;
            text-align: left;
            height: 100%;
          }
          .proposalCardComments {
            display: grid;
          }

          .status {
            input {
              all: unset;
            }
            .info-status {
              display: table;
              font-style: normal;
              font: var(--MH-Type-Label-Small);
              letter-spacing: 0;
              border-radius: 30px;
              /* position: absolute; */
              margin: 8px;
            }
            /* Homework status colors match Builder Card scheme */
            .status-not-started {
              color: #666 !important;
              background: #FFFFFF !important;
            }
            .status-started {
              color: #5D5763 !important;
              background: #FFFFFF !important;
            }
            .status-needs-feedback {
              color: #3F288F !important;
              background: #FFFFFF !important;
            }
            .status-feedback-given {
              color: #0D3944 !important;
              background: #FFFFFF !important;
            }
            .status-completed {
              color: #337C84 !important;
              background: #FFFFFF !important;
            }
            .info-status :hover {
              background: #f7f7f7 !important;
            }
          }
        }
        .jodit {
          height: 100%;
          input,
          textarea,
          select {
            width: 100%;
            &:focus {
              outline: 0;
              background: white;
              border-color: mintcream;
            }
          }
          button {
            background: transparent;
            margin: 1px;
            border: 0px solid #e6e6e6;
            cursor: pointer;
          }
        }
      }
    }
  }
  .classTabPage {
    display: grid;
    gap: 28px;
    width: 100%;
    max-width: 100%;
    padding-bottom: 40px;

    .matchingRoundsList {
      display: grid;
      gap: 16px;
      width: 100%;
    }

    .matchingRoundsListCreate {
      display: flex;
      justify-content: flex-start;
      padding-top: 4px;
    }

    &.isMatchingRoundWorkspace {
      display: flex;
      flex-direction: column;
      height: 100%;
      min-height: 0;
      gap: 16px;
      padding-bottom: 0;
      overflow: hidden;
    }

    .matchingRoundEntryCard {
      gap: 0;
      padding: 0;
      overflow: hidden;
    }

    .matchingRoundEntryButton {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 16px;
      width: 100%;
      min-width: 0;
      padding: 16px 24px;
      border: none;
      background: transparent;
      text-align: left;
      cursor: pointer;

      &:hover:not(:disabled) {
        background: #def8fb;
      }

      &:focus-visible {
        outline: 2px solid #336f8a;
        outline-offset: -2px;
      }

      .expandableHeaderMain {
        display: grid;
        gap: 4px;
        min-width: 0;
        flex: 1;

        h3 {
          margin: 0;
          font-family: "Inter", sans-serif;
          font-size: 22px;
          font-weight: 700;
          line-height: 30px;
          color: #171717;
        }
      }

      .expandableSummaryHint {
        margin: 0;
        font-size: 14px;
        line-height: 20px;
        color: #625b71;
      }

      .matchingRoundHeaderActions {
        display: flex;
        align-items: flex-start;
        justify-content: flex-end;
        flex-shrink: 0;
        padding: 0;
      }

      .summaryStatus {
        display: inline-flex;
        align-items: flex-start;
        flex-shrink: 0;
        padding: 6px 12px;
        border-radius: 12px;
        background: #f0f4f6;
        color: #5f6871;
        font-size: 12px;
        font-weight: 600;
        line-height: 18px;

        &.summaryStatusMuted {
          background: #f5f0e8;
          color: #8a6d3b;
        }
      }
    }

    .matchingRoundWorkspace {
      display: flex;
      flex-direction: column;
      gap: 16px;
      min-width: 0;
      min-height: 0;
      width: 100%;
      height: 100%;
      flex: 1 1 auto;
    }

    .matchingRoundWorkspaceChrome {
      display: grid;
      gap: 12px;
      flex: 0 0 auto;
      min-width: 0;
      width: 100%;
      padding: 16px 20px;
      border: 1px solid var(--MH-Theme-Neutrals-Light, #e6e6e6);
      border-radius: 18px;
      background: var(--MH-Theme-Neutrals-White, #ffffff);
      align-content: start;
    }

    .matchingRoundWorkspaceHeader {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      min-width: 0;

      .matchingRoundWorkspaceHeaderMain {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        flex: 1 1 auto;
      }

      .matchingRoundWorkspaceBackButton {
        flex-shrink: 0;
      }

      .matchingRoundHeaderActions {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        flex-shrink: 0;
      }

      .summaryStatus {
        display: inline-flex;
        align-items: center;
        flex-shrink: 0;
        padding: 6px 12px;
        border-radius: 12px;
        background: #f0f4f6;
        color: #5f6871;
        font-size: 12px;
        font-weight: 600;
        line-height: 18px;

        &.summaryStatusMuted {
          background: #f5f0e8;
          color: #8a6d3b;
        }
      }
    }

    .matchingRoundWorkspaceTitle {
      margin: 0;
      flex: 1 1 auto;
      min-width: 0;
      font-family: "Inter", sans-serif;
      font-size: 22px;
      font-weight: 700;
      line-height: 30px;
      color: #171717;

      &.muted {
        color: #625b71;
      }
    }

    .matchingRoundWorkspaceBody {
      display: flex;
      flex-direction: column;
      gap: 16px;
      min-width: 0;
      min-height: 0;
      flex: 1 1 auto;
      overflow: hidden;
    }

    .classTabSection {
      display: grid;
      gap: 16px;
      padding: 24px;
      border: 1px solid #e6e6e6;
      border-radius: 18px;
      background: linear-gradient(180deg, #ffffff 0%, #fbfbfa 100%);
    }

    .classTabSectionHeader {
      display: grid;
      gap: 6px;
      max-width: 100%;

      h3 {
        margin: 0;
        font: var(--MH-Type-Title-Large);
        letter-spacing: 0;
        color: #171717;
      }

      p {
        margin: 0;
        font: var(--MH-Type-Body-Base);
        letter-spacing: 0;
        color: #625b71;
      }
    }

    /* Studies tab: header, New study and search on the left; the data
       collection milestone card on the right, wrapping below them on
       narrower screens. */
    .studiesTabTop {
      display: flex;
      flex-wrap: wrap;
      align-items: stretch;
      gap: 16px;
    }

    .studiesTabIntro {
      flex: 1 1 520px;
      min-width: 0;
      display: grid;
      align-content: start;
      gap: 16px;
    }

    .studiesMilestoneCard {
      flex: 1 1 360px;
      min-width: 0;
    }

    .classTabActionBar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
    }

    .studiesStudentFilters {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      margin-top: 12px;
    }

    .classTabInformationBlock {
      display: grid;
      gap: 16px;
      grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
      align-items: stretch;

      .block {
        display: grid;
        align-content: start;
        gap: 14px;
        width: 100%;
        padding: 20px;
        border: 1px solid #ece9e6;
        border-radius: 16px;
        background: #ffffff;
        box-shadow: 0 6px 18px rgba(23, 23, 23, 0.04);

        p {
          margin: 0;
        }

        &:only-child {
          grid-column: 1 / -1;
        }
      }
    }

    .classTabCopyArea {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;

      .classTabCodeValue,
      .classTabInfoText {
        flex: 1;
        min-width: 120px;
        margin: 0;
      }
    }

    .classTabInviteBlock {
      display: grid;
      gap: 12px;

      .classTabInviteLabel {
        margin: 0;
        font: var(--MH-Type-Label-Base);
        letter-spacing: 0;
        color: #625b71;
      }

      .classTabInviteLink {
        flex: 1;
        min-width: 200px;
        padding: 12px 16px;
        border: 1px solid #d9d6d2;
        border-radius: 12px;
        background: #f9faf9;
        font: var(--MH-Type-Body-Base);
        letter-spacing: 0;
        color: #171717;
        word-break: break-all;
      }
    }

    .classTabCodeValue {
      margin: 0;
      font: var(--MH-Type-Heading-Small);
      letter-spacing: 0;
      color: #171717;
    }

    .classTabInfoText {
      margin: 0;
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;
      color: #625b71;
    }

    /* Grids grow with their rows (domLayout="autoHeight"; they're
       paginated) so the page scrolls instead of the grid. */
    .classTabTable {
      width: 100%;
    }

    .classTabEmpty {
      display: grid;
      gap: 16px;
      justify-items: start;
      padding: 8px 0;
      color: #625b71;
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;
    }

    .classTabSubsection {
      display: grid;
      gap: 12px;
    }

    .classTabSubsectionTitle {
      margin: 0;
      font: var(--MH-Type-Title-Base);
      letter-spacing: 0;
      color: #171717;
    }

    .classTabSubsectionDescription {
      margin: 0;
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;
      color: #625b71;
    }

    .classTabSubsectionHeaderRow {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }

    .classTabSubsectionHeaderGroup {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }

    .classTabSubsectionDivider {
      margin: 8px 0;
      border-top: 1px solid #ece9e6;
    }

    .classTabOwnedShowcase {
      display: grid;
      gap: 16px;
      padding-bottom: 8px;
      border-bottom: 1px solid #ece9e6;
      margin-bottom: 8px;
    }

    .classTabTemplateList {
      display: grid;
      gap: 16px;
    }

    .classTabTemplateCard {
      display: grid;
      gap: 12px;
      padding: 18px;
      border: 1px solid #e6e6e6;
      border-radius: 14px;
      background: #f3f3f3;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
      transition: background-color 0.15s ease, box-shadow 0.15s ease;

      &:hover,
      &:focus-within {
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
        background: #ececec;
      }
    }

    .classTabTemplateCardActive {
      border: 2px solid #336f8a;
      background: rgba(222, 248, 251, 0.3);

      &:hover,
      &:focus-within {
        background: rgba(222, 248, 251, 0.55);
      }
    }

    .classTabTemplateCardClickable {
      grid-template-columns: minmax(0, 1fr) auto;
      align-items: stretch;
      padding: 0;
      gap: 0;
    }

    .classTabTemplateCardRow {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      align-items: start;
      gap: 12px 16px;
    }

    .classTabTemplateCardTitle {
      margin: 0;
      font: var(--MH-Type-Title-Base);
      letter-spacing: 0;
      color: #171717;
      word-break: break-word;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    .classTabTemplateCardTitleLink,
    .classTabTemplateCardHit {
      display: block;
      min-width: 0;
      max-width: 100%;
      text-decoration: none;
      color: inherit;
      cursor: pointer;

      &:hover .classTabTemplateCardTitle,
      &:focus-visible .classTabTemplateCardTitle {
        color: #336f8a;
        text-decoration: underline;
      }
    }

    .classTabTemplateCardHit {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 8px;
      padding: 18px;
      box-sizing: border-box;

      &:focus-visible {
        outline: 2px solid var(--MH-Theme-Primary-Dark, #336f8a);
        outline-offset: -4px;
      }
    }

    .classTabTemplateCardClickable .classTabTemplateCardActions {
      position: relative;
      z-index: 1;
      padding: 18px 18px 18px 12px;
      align-self: stretch;
    }

    .classTabTemplateCardTitleGroup {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 8px;
      min-width: 0;
    }

    .classTabTemplateCardDescription {
      margin: 0;
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;
      color: #625b71;
      word-break: break-word;
    }

    .classTabTemplateCardActions {
      display: flex;
      flex-wrap: nowrap;
      align-items: center;
      justify-content: flex-end;
      gap: 12px;
      flex-shrink: 0;
    }

    .classTabTemplateCardMeta {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 16px;
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;
      color: #8a8a8a;
    }

    .classTabExpandableCard {
      gap: 0;
      padding: 0;
      overflow: hidden;
    }

    .classTabExpandableHeaderBar {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      align-items: start;
      gap: 0;
      min-height: 0;

      .matchingRoundHeaderActions {
        display: flex;
        align-items: flex-start;
        justify-content: flex-end;
        flex-shrink: 0;
        padding: 16px 24px 16px 12px;
      }

      .summaryStatus {
        display: inline-flex;
        align-items: flex-start;
        flex-shrink: 0;
        padding: 6px 12px;
        border-radius: 12px;
        background: #f0f4f6;
        color: #5f6871;
        font: var(--MH-Type-Label-Small);
        letter-spacing: 0;

        &.summaryStatusMuted {
          background: #f5f0e8;
          color: #8a6d3b;
        }
      }
    }

    .classTabExpandableHeaderToggle {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 16px;
      width: 100%;
      min-width: 0;
      min-height: 100%;
      padding: 16px 12px 16px 24px;
      border: none;
      background: transparent;
      text-align: left;
      cursor: pointer;
      border-radius: 0;

      &:hover:not(:disabled) {
        background: #DEF8FB;
      }

      &:focus-visible {
        outline: 2px solid #336f8a;
        outline-offset: -2px;
      }

      &:disabled,
      &.isDisabled {
        cursor: default;
      }

      .expandableHeaderMain {
        display: grid;
        gap: 4px;
        min-width: 0;
        flex: 1;

        h3 {
          margin: 0;
          font: var(--MH-Type-Title-Large);
          letter-spacing: 0;
          color: #171717;
        }
      }

      .summaryRoundTitleMuted {
        color: #625b71;
      }

      .expandableSummaryHint {
        margin: 0;
        font: var(--MH-Type-Body-Base);
        letter-spacing: 0;
        color: #625b71;
      }

      .expandableChevron {
        flex-shrink: 0;
        margin-top: 7px;
        opacity: 0.7;
        transition: transform 0.2s ease;

        &.expanded {
          transform: rotate(180deg);
        }
      }
    }

    .classTabExpandableBody {
      display: grid;
      gap: 16px;
      padding: 12px 24px 24px;
      border-top: 1px solid #ece9e6;

      .expandableBodyDescription {
        margin: 16px 0 0;
        font: var(--MH-Type-Body-Base);
        letter-spacing: 0;
        color: #625b71;
      }
    }

    .classTabMatchingRoundNavRow {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      width: 100%;
      min-width: 0;
      padding-top: 12px;
      border-top: 1px solid var(--MH-Theme-Neutrals-Light, #e6e6e6);

      .navbar-container {
        flex: 1 1 auto;
        min-width: 0;
        flex-wrap: wrap;
      }

      .classTabMatchingRoundNavActions {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-left: auto;
        flex-shrink: 0;
      }
    }

    .classTabMatchingRoundNetworkRow {
      display: grid;
      gap: 12px;
      padding: 14px 16px;
      border: 1px solid #ece9e6;
      border-radius: 12px;
      background: var(--MH-Theme-Neutrals-Extra-Light, #f8fafb);

      .matchingRoundNetworkConfirm {
        display: grid;
        gap: 8px;
        min-width: 0;
      }

      .matchingRoundNetworkIdentity {
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 0;
      }

      .matchingRoundNetworkIcon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        width: 40px;
        height: 40px;
        border-radius: 10px;
        background: var(--MH-Theme-Neutrals-Light, #e6e6e6);

        img {
          width: 20px;
          height: 20px;
        }
      }

      .matchingRoundNetworkIdentityText {
        display: grid;
        gap: 2px;
        min-width: 0;
      }

      .matchingRoundNetworkLabel {
        font: var(--MH-Type-Label-Small);
        letter-spacing: 0;
        color: #625b71;
      }

      .matchingRoundNetworkTitle {
        margin: 0;
        font: var(--MH-Type-Title-Base);
        letter-spacing: 0;
        color: #171717;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .matchingRoundNetworkHint {
        margin: 0;
        font: var(--MH-Type-Body-Base);
        letter-spacing: 0;
        color: #625b71;
      }

      .matchingRoundNetworkActions {
        display: flex;
        flex-wrap: nowrap;
        align-items: center;
        justify-content: flex-start;
        gap: 8px 10px;
        min-width: 0;
        overflow-x: auto;
      }

      .matchingRoundNetworkInviteActions {
        display: flex;
        flex-wrap: nowrap;
        align-items: center;
        gap: 8px;
        flex-shrink: 0;
      }

      .matchingRoundNetworkActionsDivider {
        display: inline-block;
        width: 1px;
        height: 28px;
        margin: 0 2px;
        background: #ece9e6;
        flex-shrink: 0;
      }
    }

    .classTabMatchingRoundForm {
      display: flex;
      flex-direction: column;
      gap: 18px;
      min-height: 0;
      flex: 1 1 auto;
      overflow: hidden;
    }

    .classTabMatchingRoundPanel {
      display: flex;
      flex-direction: column;
      gap: 18px;
      min-height: 0;
      flex: 1 1 auto;
      overflow: auto;
    }

    .matchingRoundFormPicker {
      display: flex;
      flex-direction: column;
      gap: 16px;
      width: 100%;
      padding: 16px;
      border: 1px solid #E6E6E6;
      border-radius: 12px;
      background: #ffffff;
    }

    .matchingRoundSelectedFormsMessage {
      width: 100%;
      margin-bottom: 12px;
    }

    .matchingRoundFormSummary {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px 16px;
      width: 100%;
      padding: 16px;
      border: 1px solid var(--MH-Theme-Neutrals-Light, #e6e6e6);
      border-radius: 12px;
      background: var(--MH-Theme-Neutrals-White, #ffffff);
      color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
    }

    .matchingRoundFormSummary.isInformation {
      color: var(--MH-Theme-Additional-Accent-Dark, #3f288f);
    }

    .matchingRoundFormSummary.isSuccess {
      color: var(--MH-Theme-Success-Dark, #1d6b3a);
    }

    .matchingRoundFormSummaryCopy {
      flex: 1 1 200px;
      min-width: 0;
      display: grid;
      gap: 2px;
    }

    .matchingRoundFormSummaryTitle {
      margin: 0;
      font: var(--MH-Type-Title-Small);
      letter-spacing: 0;
      color: inherit;
    }

    .matchingRoundFormSummaryStatus {
      margin: 0;
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;
      color: inherit;
    }

    .matchingRoundFormSummaryManage {
      flex-shrink: 0;
    }

    .matchingRoundFormPickerHeader {
      display: grid;
      gap: 6px;
    }

    .matchingRoundFormPickerHeaderWithToggle {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px 16px;
    }

    .matchingRoundFormPickerHeaderCopy {
      flex: 1 1 220px;
      min-width: 0;
      display: grid;
      gap: 4px;
    }

    .matchingRoundFormPickerCollapse {
      flex: 0 0 auto;
      padding: 0;
      min-width: 0;
      width: fit-content;
      height: fit-content;
      font: var(--MH-Type-Label-Base);
      letter-spacing: 0;
      color: var(--MH-Theme-Primary-Dark, #336f8a);
    }

    .matchingRoundFollowUpCompletion {
      display: flex;
      flex-direction: column;
      gap: 12px;
      width: 100%;
      min-height: 0;
      flex: 1 1 auto;
      padding: 16px;
      border: 1px solid #e6e6e6;
      border-radius: 12px;
      background: #ffffff;
    }

    .matchingRoundFollowUpCompletionHeader {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px 16px;
      flex: 0 0 auto;
    }

    .matchingRoundFollowUpCompletionCopy {
      flex: 1 1 220px;
      min-width: 0;
      display: grid;
      gap: 4px;
    }

    .matchingRoundFollowUpCompletionTitle {
      margin: 0;
      font: var(--MH-Type-Title-Small);
      letter-spacing: 0;
      color: #171717;
    }

    .matchingRoundFollowUpCompletionSummary {
      margin: 0;
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;
      color: #5f6871;
    }

    .matchingRoundFollowUpCompletionFilters {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }

    .matchingRoundFollowUpCompletionSearchRow {
      display: grid;
      grid-template-columns: minmax(180px, 360px);
      width: 100%;
      min-width: 0;
      flex: 0 0 auto;
    }

    .matchingRoundFollowUpCompletionSearchInput {
      width: 100%;
      box-sizing: border-box;
      padding: 8px 12px;
      border: 1px solid #ece9e6;
      border-radius: 10px;
      background: #ffffff;
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;
      color: var(--MH-Theme-Neutrals-Black, #171717);

      &:focus {
        outline: 2px solid var(--MH-Theme-Primary-Dark, #336f8a);
        outline-offset: 1px;
      }
    }

    .matchingRoundFollowUpCompletionHiddenBanner {
      margin: 0;
      padding: 10px 12px;
      border-radius: 8px;
      border: 1px solid #e8d4a8;
      background: #fdf6e8;
      color: #8a6d3b;
      font: var(--MH-Type-Label-Small);
      letter-spacing: 0;
    }

    .matchingRoundFollowUpCompletionEmpty {
      display: grid;
      gap: 6px;
      padding: 8px 0 4px;
    }

    .matchingRoundFollowUpCompletionEmptyTitle {
      margin: 0;
      font: var(--MH-Type-Title-Small);
      letter-spacing: 0;
      color: #171717;
    }

    .matchingRoundFollowUpCompletionEmptyHint {
      margin: 0;
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;
      color: #5f6871;
    }

    .matchingRoundFollowUpCompletionEmptyAction {
      margin-top: 4px;
      padding: 0;
      border: none;
      background: transparent;
      color: var(--MH-Theme-Primary-Dark, #336f8a);
      font: var(--MH-Type-Label-Base);
      letter-spacing: 0;
      width: fit-content;
      cursor: pointer;
      text-align: left;
    }

    .matchingRoundFollowUpCompletionEmptyAction:hover {
      text-decoration: underline;
    }

    .matchingRoundFollowUpCompletionGrid {
      width: 100%;
      flex: 1 1 auto;
      min-height: 240px;
      height: 100%;
    }

    .matchingRoundFollowUpCompletionGrid .ag-root-wrapper {
      border-radius: 8px;
      border-color: #e6e6e6;
    }

    .matchingRoundFollowUpProgress {
      font: var(--MH-Type-Label-Small);
      letter-spacing: 0;
      color: #171717;
    }

    .matchingRoundFormPickerTitle {
      margin: 0;
      font: var(--MH-Type-Title-Small);
      letter-spacing: 0;
      color: #171717;
    }

    .matchingRoundFormPickerHint,
    .matchingRoundFormPickerNote,
    .matchingRoundFormPickerSectionHint {
      margin: 0;
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;
      color: #424242;
    }

    .matchingRoundFormPickerNote {
      color: #6b6b6b;
    }

    .matchingRoundFormPickerReuseNote {
      margin-top: 0;
    }

    .matchingRoundFormPickerSection {
      display: grid;
      gap: 10px;
      padding: 12px;
      border: 1px solid #E6E6E6;
      border-radius: 10px;
      background: #fafbfb;
    }

    .matchingRoundFormPickerSectionInRound {
      background: #f3f3f3;
      border-color: #e6e6e6;
    }

    .matchingRoundFormPickerSectionPublic:not(.isExpanded) {
      background: #f8f8f8;
    }

    .matchingRoundFormPickerSectionHeader {
      display: grid;
      gap: 4px;
    }

    .matchingRoundFormPickerLibraryHeader {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      justify-content: space-between;
      gap: 10px 16px;
    }

    .matchingRoundFormPickerSectionCopy {
      flex: 1 1 200px;
      min-width: 0;
      display: grid;
      gap: 4px;
    }

    .matchingRoundFormPickerSectionTitle {
      margin: 0;
      font: var(--MH-Type-Title-Small);
      letter-spacing: 0;
      color: #171717;
    }

    .matchingRoundFormPickerLibraryEmpty {
      margin: 0;
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;
      color: #6b6b6b;
    }

    .matchingRoundFormPickerLibraryList {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 8px;
    }

    .matchingRoundFormPickerLibraryToolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: flex-end;
      gap: 10px 12px;
      flex-shrink: 0;
    }

    .matchingRoundFormPickerPublicToggle {
      white-space: nowrap;
    }

    .matchingRoundFormPickerLibraryVisibility {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 10px;
      padding: 8px 10px;
      border: 1px solid var(--MH-Theme-Additional-Accent-Medium, #d8d3e7);
      border-radius: 8px;
      background: var(--MH-Theme-Additional-Accent-Light, #f5f2ff);
      box-sizing: border-box;
    }

    .matchingRoundFormPickerLibraryVisibility.isVisible {
      background: var(--MH-Theme-Neutrals-Light-Green, #f6f9f8);
      border-color: #b8dcc8;
    }

    .matchingRoundFormPickerVisibilityStatus {
      font: var(--MH-Type-Label-Small);
      letter-spacing: 0;
      color: var(--MH-Theme-Additional-Accent-Dark, #3f288f);
    }

    .matchingRoundFormPickerVisibilityStatus.isVisible {
      color: var(--MH-Theme-Success-Dark, #1d6b3a);
    }

    .matchingRoundFormPickerVisibilityStatus.isHidden {
      color: var(--MH-Theme-Additional-Accent-Dark, #3f288f);
    }

    .matchingRoundFormPickerVisibilityButton {
      flex-shrink: 0;
      width: fit-content;
      max-width: 100%;
    }

    .matchingRoundFormPickerLibraryVisibility:not(.isVisible)
      .matchingRoundFormPickerVisibilityButton:not(:disabled) {
      background: var(--MH-Theme-Additional-Accent-Dark, #3f288f) !important;
      color: var(--MH-Theme-Neutrals-White, #ffffff) !important;
    }

    .matchingRoundFormPickerLibraryVisibility.isVisible
      .matchingRoundFormPickerVisibilityButton:not(:disabled) {
      background: #F3F3F3 !important;
      color: var(--MH-Theme-Neutrals-Dark, #6a6a6a) !important;
      border: 1px solid var(--MH-Theme-Neutrals-Dark, #6a6a6a) !important;
    }

    .matchingRoundFormPickerLibraryActions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      flex-shrink: 0;
    }

    .matchingRoundFormPickerLibraryRow {
      width: 100%;
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 0;
      border: 1px solid #E6E6E6;
      border-radius: 8px;
      background: #ffffff;
      overflow: hidden;
    }

    .matchingRoundFormPickerLibraryRow.selected {
      border-color: #337c84;
      background: #f0f7f9;
    }

    .matchingRoundFormPickerRowChips {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: flex-end;
      gap: 6px;
      flex-shrink: 0;
      max-width: 55%;
    }

    .matchingRoundFormPickerLibraryRow.busy {
      opacity: 0.65;
    }

    .matchingRoundFormPickerLibraryRowSelect {
      flex: 1 1 auto;
      min-width: 0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 10px 12px;
      border: none;
      background: transparent;
      text-align: left;
      cursor: pointer;
      font: inherit;
      color: inherit;
    }

    .matchingRoundFormPickerLibraryRowSelect:hover {
      background: rgba(51, 124, 132, 0.06);
    }

    .matchingRoundFormPickerLibraryRowSelect:disabled {
      cursor: not-allowed;
    }

    .matchingRoundFormPickerLibraryRowActions {
      flex-shrink: 0;
      padding: 6px 8px 6px 0;
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .matchingRoundFormPickerAddButton {
      height: 30px !important;
      padding: 4px 12px !important;
      font: var(--MH-Type-Label-Small) !important;
      letter-spacing: 0;
      white-space: nowrap;
    }

    .matchingRoundFormPickerLibraryRowMain {
      display: grid;
      gap: 2px;
      min-width: 0;
      flex: 1 1 auto;
    }

    .matchingRoundFormPickerLibraryRowTitle {
      font: var(--MH-Type-Title-Small);
      letter-spacing: 0;
      color: #171717;
      overflow-wrap: anywhere;
      word-break: break-word;
    }

    .matchingRoundFormPickerLibraryRowMeta {
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;
      color: #6b6b6b;
    }

    .matchingRoundFormPickerCreateButton {
      flex-shrink: 0;
    }

    /* Form picker ownership chips (also used inside DropdownSelect portal via inline styles) */
    .matchingRoundFormOwnershipOption {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      width: 100%;
      min-width: 0;
    }

    .matchingRoundFormOwnershipOptionTitle {
      flex: 1 1 auto;
      min-width: 0;
      overflow-wrap: anywhere;
      word-break: break-word;
    }

    .matchingRoundFormOwnershipChip {
      flex-shrink: 0;
      height: 22px;
      padding: 2px 8px;
      font: var(--MH-Type-Label-Small);
      letter-spacing: 0;
    }

    .matchingRoundFormOriginChip--public,
    .matchingRoundFormOriginChip--custom,
    .matchingRoundFormOriginChip--owned {
      background: #ffffff !important;
      background-color: #ffffff !important;
      border-color: #a1a1a1 !important;
      color: #5f6871 !important;
    }

    .classTabFormGrid {
      display: grid;
      gap: 16px;
    }

    .classTabFormGridTwo {
      grid-template-columns: repeat(2, minmax(0, 1fr));

      @media (max-width: 700px) {
        grid-template-columns: 1fr;
      }
    }

    .classTabFormField {
      display: grid;
      align-content: start;
      gap: 6px;
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;
      color: #625b71;

      .fieldLabel {
        color: #171717;
        font: var(--MH-Type-Label-Base);
        letter-spacing: 0;
      }

      .fieldHint {
        margin: 0;
        font: var(--MH-Type-Body-Base);
        letter-spacing: 0;
        color: #888;
      }

      input[type="text"],
      input[type="date"],
      textarea,
      select {
        width: 100%;
        padding: 10px 14px;
        border: 1px solid #d9d6d2;
        border-radius: 12px;
        background: #ffffff;
        font: var(--MH-Type-Body-Base);
        letter-spacing: 0;
        color: #171717;
        outline: none;
        box-sizing: border-box;

        &:focus-visible {
          border-color: #336f8a;
        }

        &:disabled {
          background: #f3f3f2;
          color: #625b71;
        }
      }

      textarea {
        min-height: 72px;
        resize: vertical;
      }
    }

    .classTabFormSubsection {
      display: grid;
      gap: 10px;
      padding-top: 4px;

      h4 {
        margin: 0;
        font: var(--MH-Type-Title-Base);
        letter-spacing: 0;
        color: #171717;
      }

      .subsectionHint,
      .classTabEmptyInline {
        margin: 0;
        font: var(--MH-Type-Body-Base);
        letter-spacing: 0;
        color: #625b71;
      }
    }

    .classTabCheckboxList {
      display: grid;
      gap: 8px;
    }

    .classTabCheckboxRow {
      display: flex;
      align-items: flex-start;
      gap: 12px;
      padding: 12px 14px;
      border: 1px solid #ece9e6;
      border-radius: 12px;
      background: #ffffff;
      cursor: pointer;

      &.selected {
        border-color: #c8d8df;
        background: #eef5f9;
      }

      input {
        margin-top: 3px;
        width: 16px;
        height: 16px;
        flex-shrink: 0;
      }

      .checkboxBody {
        display: grid;
        gap: 4px;
        min-width: 0;
      }

      .checkboxTitle {
        font: var(--MH-Type-Title-Small);
        letter-spacing: 0;
        color: #171717;
      }

      .checkboxMeta {
        margin: 0;
        font: var(--MH-Type-Body-Base);
        letter-spacing: 0;
        color: #625b71;

        &.expired {
          color: #b3261e;
        }
      }

      .expiredBadge {
        display: inline-flex;
        align-items: center;
        margin-left: 8px;
        padding: 2px 8px;
        border-radius: 100px;
        background: #f8e1e1;
        color: #b3261e;
        font: var(--MH-Type-Label-Small);
        letter-spacing: 0;
      }
    }

    .classTabFormActions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: flex-end;
      gap: 12px;
      padding-top: 4px;
    }

    .matchingRoundOpportunitiesGridShell {
      display: flex;
      flex-direction: column;
      gap: 10px;
      width: 100%;
      min-width: 0;
      min-height: 0;
      flex: 1 1 auto;
    }

    .matchingRoundOpportunitiesSearchRow {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 10px;
      flex: 0 0 auto;
    }

    .matchingRoundOpportunitiesSearchField {
      display: grid;
      min-width: 0;
    }

    .matchingRoundOpportunitiesSearchInput {
      width: 100%;
      box-sizing: border-box;
      padding: 8px 12px;
      border: 1px solid #ece9e6;
      border-radius: 10px;
      background: #ffffff;
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;
      color: var(--MH-Theme-Neutrals-Black, #171717);

      &:focus {
        outline: 2px solid var(--MH-Theme-Primary-Dark, #336f8a);
        outline-offset: 1px;
      }
    }

    .matchingRoundOpportunitiesGrid {
      flex: 1 1 auto;
      min-height: 240px;
      height: 100%;
      width: 100%;
      scrollbar-width: none;
      -ms-overflow-style: none;

      &::-webkit-scrollbar {
        display: none;
      }

      .ag-body-vertical-scroll-viewport,
      .ag-body-horizontal-scroll-viewport,
      .ag-center-cols-viewport,
      .ag-body-viewport {
        scrollbar-width: none;
        -ms-overflow-style: none;
      }

      .ag-body-vertical-scroll-viewport::-webkit-scrollbar,
      .ag-body-horizontal-scroll-viewport::-webkit-scrollbar,
      .ag-center-cols-viewport::-webkit-scrollbar,
      .ag-body-viewport::-webkit-scrollbar {
        display: none;
        width: 0;
        height: 0;
      }

      .ag-root-wrapper {
        border-radius: 12px;
        overflow: hidden;
      }

      .matchingRoundOppRowReturned {
        background-color: #f3f3f3 !important;
        color: #8a8680;

        &.ag-row-hover,
        &.ag-row-selected {
          background-color: #ebebeb !important;
        }

        .ag-cell {
          color: #8a8680;
        }
      }

      .matchingRoundOppReviewButtonUnread {
        border: 1px solid var(--MH-Theme-Additional-Accent-Dark, #3f288f) !important;
        background: var(--MH-Theme-Additional-Accent-Light, #f5f2ff) !important;
        border-radius: 100px !important;

        &:hover {
          background: var(--MH-Theme-Additional-Accent-Light, #f5f2ff) !important;
          filter: brightness(0.96);
        }

        .DesignSystem-Button-LeadingIcon {
          width: 16px;
          height: 16px;
        }
      }

      .matchingRoundOppReviewUnreadIcon {
        display: block;
        width: 16px;
        height: 16px;
        background-color: var(--MH-Theme-Additional-Accent-Dark, #3f288f);
        mask: url("/assets/icons/message.svg") center / contain no-repeat;
        -webkit-mask: url("/assets/icons/message.svg") center / contain no-repeat;
      }
    }

    .matchingRoundOppInfoGridCell {
      padding: 0 !important;
      height: 100%;

      .ag-cell-wrapper,
      .ag-cell-value,
      .ag-react-container {
        display: flex;
        width: 100%;
        height: 100%;
        min-height: 100%;
        align-items: stretch;
      }
    }

    .matchingRoundOppVideoGridCell {
      padding: 0 !important;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;

      .ag-cell-wrapper,
      .ag-cell-value,
      .ag-react-container {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        height: 100%;
        min-height: 100%;
      }
    }

    .matchingRoundOppVideoGridHeader {
      padding-left: 0 !important;
      padding-right: 0 !important;

      .ag-header-cell-comp-wrapper {
        justify-content: center;
      }

      .ag-header-cell-label {
        justify-content: center;
        overflow: visible;
      }

      .ag-header-cell-text {
        display: none;
      }

      .ag-sort-indicator-container {
        margin: 0;
      }

      .ag-header-cell-filter-button {
        margin: 0;
      }
    }

    .matchingRoundOppVideoCell {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      height: 100%;
    }

    .matchingRoundOppVideoIcon {
      display: block;
      width: 20px;
      height: 20px;
      flex: 0 0 auto;
      object-fit: contain;
    }

    .matchingRoundOppInfoCellTrigger {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      height: 100%;
    }

    .matchingRoundOppInfoCell {
      display: flex;
      align-items: center;
      justify-content: center;
      box-sizing: border-box;
      width: 28px;
      height: 28px;
      flex: 0 0 28px;
      padding: 0;
      border: 2px solid transparent;
      border-radius: 100px;
      background: transparent;
      color: #625b71;
      font: var(--MH-Type-Title-Small);
      letter-spacing: 0;
      line-height: 1;
      cursor: pointer;

      &:hover {
        background: #eef5f9;
        color: #336f8a;
      }

      &.matchingRoundOppInfoCellAppointment {
        border-color: #B9261A;
        background: #FEECEB;
        color: #B9261A;

        &:hover {
          background: #CF6D6A;
          color: #B9261A;
        }
      }

      &.matchingRoundOppInfoCellReturned {
        border-color: #9e9e9e;
        background: #cfcfcf;
        color: #3f288f;

        &:hover {
          background: #c4c4c4;
          color: #3f288f;
        }
      }

      &.matchingRoundOppInfoCellReturnedQuiet {
        border-color: #bdbdbd;
        background: #d9d9d9;
        color: #6a6a6a;

        &:hover {
          background: #cecece;
          color: #5a5a5a;
        }
      }
    }

    [aria-expanded="true"] .matchingRoundOppInfoCell {
      background: #eef5f9;
      color: #336f8a;
    }

    [aria-expanded="true"] .matchingRoundOppInfoCellReturned {
      background: #c4c4c4;
      color: #3f288f;
    }

    [aria-expanded="true"] .matchingRoundOppInfoCellAppointment {
      background: #ffd633;
      color: #5c4a00;
    }

    [aria-expanded="true"] .matchingRoundOppInfoCellReturnedQuiet {
      background: #cecece;
      color: #5a5a5a;
    }

    .classTabSecondaryLink {
      display: inline-flex;
      align-items: center;
      padding: 8px 16px;
      border-radius: 100px;
      border: 1px solid #336f8a;
      color: #336f8a;
      font: var(--MH-Type-Label-Base);
      letter-spacing: 0;
      text-decoration: none;

      &:hover {
        background: #eef5f9;
      }
    }

    @media (max-width: 760px) {
      .classTabSection {
        padding: 18px;
        border-radius: 14px;
      }

      .classTabInformationBlock {
        grid-template-columns: 1fr;
      }

      .classTabTemplateCardRow,
      .classTabTemplateCardClickable {
        grid-template-columns: 1fr;
      }

      .classTabTemplateCardActions {
        justify-content: flex-start;
        flex-wrap: wrap;
      }

      .classTabTemplateCardClickable .classTabTemplateCardActions {
        padding-top: 0;
      }
    }
  }

  /* Settings tab: one continuous page plus a slim "on this page" rail. */
  .settingsLayout {
    display: grid;
    grid-template-columns: minmax(0, 980px) 188px;
    gap: 40px;
    align-items: start;
    padding-bottom: 40px;
  }

  .settingsSectionNav {
    position: sticky;
    top: 24px;

    .settingsSectionNavGroups {
      display: grid;
      gap: 16px;
    }

    .settingsSectionNavGroup {
      display: grid;
      gap: 6px;
    }

    .settingsSectionNavGroupLabel {
      padding-left: 16px;
      color: #8a8494;
      font: var(--MH-Type-Label-Small, 600 11px/16px Inter, sans-serif);
      letter-spacing: 0.06em;
      text-transform: uppercase;
    }

    ul {
      display: grid;
      gap: 2px;
      margin: 0;
      padding: 0;
      list-style: none;
      border-left: 2px solid #ece9e6;
    }

    a {
      display: block;
      margin-left: -2px;
      padding: 6px 0 6px 14px;
      border-left: 2px solid transparent;
      color: #625b71;
      font: var(--MH-Type-Label-Base);
      letter-spacing: 0;
      text-decoration: none;
      transition: color 0.2s ease, border-color 0.2s ease;

      &:hover {
        color: #171717;
      }

      &.active {
        color: var(--MH-Theme-Primary-Dark, #336f8a);
        border-left-color: var(--MH-Theme-Primary-Dark, #336f8a);
      }
    }
  }

  @media (max-width: 1100px) {
    .settingsLayout {
      grid-template-columns: minmax(0, 1fr);
    }

    .settingsSectionNav {
      display: none;
    }
  }

  .settings {
    display: grid;
    gap: 16px;
    min-width: 0;

    /* Leave a little air above a section the rail jumps to. */
    > * {
      scroll-margin-top: 16px;
    }

    /* Theme heading opening each group of sections. */
    > .settingsGroupTitle {
      margin: 32px 0 0;
      color: #171717;
      font: var(--MH-Type-Headline-Small, 600 24px/32px Inter, sans-serif);
      letter-spacing: 0;

      &:first-child {
        margin-top: 0;
      }
    }

    /* Sections moved in from other tabs keep the Settings rhythm. */
    > .classTabPage {
      gap: 16px;
      padding-bottom: 0;
    }

    .settingsSection {
      display: grid;
      gap: 16px;
      padding: 24px;
      border: 1px solid #e6e6e6;
      border-radius: 18px;
      background: linear-gradient(180deg, #ffffff 0%, #fbfbfa 100%);
      box-shadow: 0 10px 30px rgba(23, 23, 23, 0.06);
    }

    .curriculumTypeChips {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    .settingsSectionHeader {
      display: grid;
      gap: 6px;
      max-width: 100%;

      h3 {
        margin: 0;
        font: var(--MH-Type-Title-Large);
        letter-spacing: 0;
        color: #171717;
      }

      p {
        margin: 0;
        font: var(--MH-Type-Body-Base);
        letter-spacing: 0;
        color: #625b71;
      }
    }

    .informationBlock {
      display: grid;
      gap: 16px;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      .block {
        display: grid;
        align-content: start;
        gap: 14px;
        padding: 20px;
        border: 1px solid #ece9e6;
        border-radius: 16px;
        background: #ffffff;
        box-shadow: 0 6px 18px rgba(23, 23, 23, 0.04);

        p {
          margin: 0;
        }

        ul {
          display: grid;
          gap: 8px;
          margin: 0;
          padding-left: 20px;
          color: #3d3d3d;
          font: var(--MH-Type-Body-Base);
          letter-spacing: 0;
        }
      }
      .curriculumTypeBlock {
        grid-column: 1 / -1;
      }
    }

    .settingsQuestion {
      font: var(--MH-Type-Title-Base);
      letter-spacing: 0;
      color: #171717;
    }

    .settingsCheckboxRow {
      display: flex;
      align-items: center;
      gap: 8px;
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;
      color: #171717;
    }

    .classDescriptionSettingsHint {
      margin: 0;
      color: #625b71;
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;
    }

    .settingsChoiceGroup {
      display: grid;
      gap: 12px;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));

      label {
        display: flex;
        align-items: center;
        gap: 12px;
        min-height: 48px;
        padding: 12px 14px;
        border: 1px solid #d9d6d2;
        border-radius: 14px;
        background: #f9faf9;
        color: #333333;
        cursor: pointer;
        font: var(--MH-Type-Label-Base);
        letter-spacing: 0;
        transition: border-color 0.2s ease, background-color 0.2s ease,
          box-shadow 0.2s ease, color 0.2s ease;

        input {
          flex-shrink: 0;
          width: 17px;
          height: 17px;
          margin: 0;
          accent-color: var(--MH-Theme-Primary-Dark, #336f8a);
        }

        &:hover {
          border-color: rgba(51, 111, 138, 0.45);
          background: #f6f9f8;
        }

        &.active {
          border-color: var(--MH-Theme-Primary-Dark, #336f8a);
          background: rgba(51, 111, 138, 0.08);
          color: #265568;
          box-shadow: 0 8px 20px rgba(51, 111, 138, 0.14);
        }
      }
    }

    .networkTypeSections {
      display: grid;
      gap: 18px;
    }

    .networkTypeSection {
      display: grid;
      gap: 12px;
      padding: 16px;
      border: 1px solid #ece9e6;
      border-radius: 18px;
      background: rgba(255, 255, 255, 0.72);
    }

    .networkTypeSection--school {
      border-color: rgba(51, 111, 138, 0.28);
      background: linear-gradient(
        180deg,
        rgba(51, 111, 138, 0.06) 0%,
        rgba(255, 255, 255, 0.88) 48%
      );

      .networkTypeSectionIcon {
        background: rgba(51, 111, 138, 0.12);
      }

      .networkTypeSectionIcon img {
        filter: invert(36%) sepia(18%) saturate(1260%) hue-rotate(155deg)
          brightness(92%) contrast(88%);
      }
    }

    .networkTypeSection--feedback {
      border-color: rgba(124, 102, 194, 0.28);
      background: linear-gradient(
        180deg,
        rgba(124, 102, 194, 0.07) 0%,
        rgba(255, 255, 255, 0.88) 48%
      );

      .networkTypeSectionIcon {
        background: rgba(124, 102, 194, 0.12);
      }

      .networkTypeSectionIcon img {
        filter: invert(42%) sepia(24%) saturate(1140%) hue-rotate(214deg)
          brightness(92%) contrast(90%);
      }

      .networkCard:hover,
      .networkCard:focus-within {
        border-color: rgba(124, 102, 194, 0.45);
        background: #f7f5fc;
        box-shadow: 0 10px 24px rgba(124, 102, 194, 0.12);
      }
    }

    .networkTypeSectionHeader {
      display: grid;
      gap: 6px;

      h4 {
        margin: 0;
        color: #171717;
        font: var(--MH-Type-Title-Large);
        letter-spacing: 0;
      }

      p {
        margin: 0;
        color: #625b71;
        font: var(--MH-Type-Body-Base);
        letter-spacing: 0;
      }
    }

    .networkTypeSectionTitleRow {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }

    .networkTypeSectionIcon {
      flex: none;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 36px;
      height: 36px;
      border-radius: 10px;

      img {
        width: 20px;
        height: 20px;
        object-fit: contain;
      }
    }

    .networkTypeSectionActions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      justify-content: flex-start;
    }

    .networkCardGrid {
      display: grid;
      gap: 12px;
      width: 100%;
      grid-template-columns: repeat(
        auto-fill,
        minmax(min(100%, 360px), 360px)
      );
      align-items: stretch;
      justify-content: start;
    }

    .networkSectionActions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      margin-top: 12px;
    }

    .networkEmptyState {
      margin: 0;
      padding: 16px;
      border: 1px dashed #d3dae0;
      border-radius: 14px;
      background: #ffffff;
      color: #625b71;
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;
    }

    .networkCard {
      display: grid;
      gap: 10px;
      width: 100%;
      max-width: 100%;
      min-width: 0;
      box-sizing: border-box;
      padding: 14px;
      border: 1px solid #e6e6e6;
      border-radius: 16px;
      background: #ffffff;
      color: inherit;
      text-align: left;
      box-shadow: 0 6px 18px rgba(23, 23, 23, 0.03);
      transition: border-color 0.2s ease, background-color 0.2s ease,
        box-shadow 0.2s ease, transform 0.2s ease;
    }

    .networkCard:hover,
    .networkCard:focus-within {
      border-color: rgba(51, 111, 138, 0.45);
      background: #f6f9f8;
      box-shadow: 0 10px 24px rgba(23, 23, 23, 0.08);
      transform: translateY(-1px);
    }

    .networkCardHeader {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 8px;
      min-width: 0;
    }

    .networkCardTitle {
      display: -webkit-box;
      margin: 0;
      overflow: hidden;
      color: #171717;
      font: var(--MH-Type-Title-Base);
      letter-spacing: 0;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
    }

    .networkCardDescription {
      display: -webkit-box;
      overflow: hidden;
      color: #625b71;
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
    }

    .networkCardMeta {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
      color: #a1a1a1;
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;
    }

    .networkCardAction {
      justify-self: start;
      color: var(--MH-Theme-Primary-Dark, #336f8a);
      font: var(--MH-Type-Label-Base);
      letter-spacing: 0;
    }

    .networkCardActions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
    }

    .curriculumTypeSelector {
      border: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 12px;
    }

    .curriculumTypeHelp {
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;
      color: #625b71;
      margin: 0 0 16px 0;
    }

    .curriculumTypeOptions {
      display: grid;
      gap: 12px;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    }

    .curriculumTypeOption {
      display: flex;
      align-items: center;
      gap: 12px;
      min-width: 0;
      padding: 16px;
      border: 1px solid #a1a1a1;
      border-radius: 16px;
      background: #ffffff;
      cursor: pointer;
      transition: border-color 0.2s, background-color 0.2s,
        box-shadow 0.2s;

      input {
        flex-shrink: 0;
        width: 16px;
        height: 16px;
        margin: 0;
        accent-color: var(--MH-Theme-Primary-Dark, #336f8a);
      }

      &:hover {
        background: #f6f9f8;
        border-color: rgba(51, 111, 138, 0.45);
      }

      &.curriculumTypeOptionSelected {
        border-color: var(--MH-Theme-Primary-Yellow, #f9d978);
        background: #fffaf0;
        box-shadow: 0 8px 20px rgba(242, 190, 66, 0.18);
      }
    }

    .curriculumTypeOptionContent {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 8px;
    }

    .curriculumTypeLogo {
      width: min(200px, 100%);
      height: 42px;
      object-fit: contain;
    }

    .curriculumTypeLabel {
      font: var(--MH-Type-Label-Base);
      letter-spacing: 0;
      color: #171717;
    }

    .curriculumTypeFallbackNote {
      margin: 8px 0 0;
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;
      color: #625b71;
    }

    .teachingTeamRoster {
      display: grid;
      gap: 8px;
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .teachingTeamRosterItem {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 16px;
      border: 1px solid #ece9e6;
      border-radius: 12px;
      background: #ffffff;

      div {
        display: grid;
        gap: 2px;
      }

      span {
        font: var(--MH-Type-Body-Base);
        color: #625b71;
      }
    }

    .teachingTeamAddRow {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      align-items: center;

      input[type="email"] {
        flex: 1 1 240px;
        min-height: 44px;
        padding: 0 14px;
        border: 1px solid #d6d3d1;
        border-radius: 12px;
        font: var(--MH-Type-Body-Base);
      }
    }

    .teachingTeamFeedbackError {
      margin: 0;
      color: #b62524;
      font: var(--MH-Type-Body-Base);
    }

    .teachingTeamFeedbackOk {
      margin: 0;
      color: var(--MH-Theme-Primary-Dark, #336f8a);
      font: var(--MH-Type-Body-Base);
    }

    .settingsDangerSection {
      border-color: #f2d2d1;
      background: linear-gradient(180deg, #fffefe 0%, #fff8f7 100%);

      .block {
        border-color: #f3dfdd;
      }
    }

    .settingsDeleteButton {
      justify-self: start;
      min-height: 44px;
      padding: 0 18px;
      border: 1px solid #b62524;
      border-radius: 12px;
      background: #d53533;
      color: #ffffff;
      font: var(--MH-Type-Label-Base);
      letter-spacing: 0;
      cursor: pointer;
      transition: background-color 0.2s ease, border-color 0.2s ease,
        box-shadow 0.2s ease;

      &:hover:not(:disabled) {
        background: #b62524;
        border-color: #9f1f1f;
        box-shadow: 0 8px 20px rgba(213, 53, 51, 0.2);
      }

      &:disabled {
        cursor: not-allowed;
        opacity: 0.6;
      }
    }

    @media (max-width: 760px) {
      .settingsSection {
        padding: 18px;
        border-radius: 14px;
      }

      .informationBlock {
        grid-template-columns: 1fr;
      }

      .networkCardGrid {
        grid-template-columns: minmax(0, 1fr);
      }
    }
  }
  .dashboard {
    width: 100%;
    max-width: 100%;
    min-width: 0;
    overflow-x: hidden;
    box-sizing: border-box;

    .ag-cell-button {
      color: black;
      width: 100%;
      height: 100%;
      border: none;
      background: transparent;
      cursor: pointer;
      text-align: left;
      padding: 0 10px;
    }

    .ag-cell-button:hover {
      background-color: #f0f0f0;
    }

    .manageModal {
      display: grid;
      grid-template-columns: 1fr 1fr;
      grid-gap: 10px;
    }
  }
`;

export default StyledClass;
