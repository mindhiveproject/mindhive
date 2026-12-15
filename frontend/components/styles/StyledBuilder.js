import styled, { keyframes } from "styled-components";

import { getTaskTypeColor } from "../../lib/taskTypeColors";

export const StyledBuilder = styled.div`
  display: grid;
`;

export const StyledBuilderArea = styled.div`
  display: grid;
  height: 100vh;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  grid-template-rows: auto 1fr;
  overflow-x: hidden;
  .newProject {
    background: #f7f9f8;
    display: grid;
    width: 100%;
    height: 100vh;
    justify-content: center;
    align-content: center;
    .classChipRow {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin: 8px 0 4px;
      justify-content: center;
    }
    .modalEmpty {
      display: grid;
      grid-gap: 16px;
      max-width: 526px;
      text-align: center;
      font-style: normal;
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;
      color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
      .title {
        font: var(--MH-Type-Title-Large);
        letter-spacing: 0;
        color: var(--MH-Theme-Neutrals-Black, #171717);
      }
      .subtitle {
        font: var(--MH-Type-Body-Base);
        letter-spacing: 0;
      }
      .formSection {
        display: grid;
        gap: 8px;
        justify-items: center;
      }
      .backBtn {
        margin: 8px auto 0;
        padding: 10px 24px;
        font: var(--MH-Type-Label-Base);
        letter-spacing: 0;
        border: 1px solid var(--MH-Theme-Primary-Dark, #336f8a);
        border-radius: 100px;
        color: var(--MH-Theme-Primary-Dark, #336f8a);
        width: fit-content;
        min-width: 160px;
      }
    }
    .modal {
      display: grid;
      gap: 28px;
      background: #ffffff;
      padding: 32px;
      border-radius: 12px;
      max-width: 560px;
      width: min(560px, calc(100vw - 32px));
      box-shadow: 0 2px 16px rgba(23, 23, 23, 0.06);

      .formSections {
        display: grid;
        gap: 28px;
      }

      .formSection {
        display: grid;
        gap: 8px;
        align-content: start;
      }

      .title {
        font: var(--MH-Type-Title-Base);
        letter-spacing: 0;
        color: var(--MH-Theme-Neutrals-Black, #171717);
        margin: 0;
      }

      .helpText {
        font: var(--MH-Type-Body-Base);
        letter-spacing: 0;
        color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
        margin: 0;
      }

      input[type="text"],
      .ui.dropdown {
        font: var(--MH-Type-Body-Base);
        letter-spacing: 0;
      }

      input[type="text"] {
        min-height: 44px;
        padding: 12px 14px;
        border: 1px solid var(--MH-Theme-Neutrals-Medium, #a1a1a1);
        border-radius: 8px;
        color: var(--MH-Theme-Neutrals-Black, #171717);
      }

      input[type="text"]::placeholder {
        color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
      }

      input[type="text"]:focus {
        border-color: var(--MH-Theme-Primary-Dark, #336f8a);
        outline: none;
        box-shadow: 0 0 0 2px rgba(51, 111, 138, 0.16);
      }

      .ui.dropdown {
        min-height: 44px;
        border-radius: 8px !important;
        border-color: var(--MH-Theme-Neutrals-Medium, #a1a1a1) !important;
      }

      .ui.warning.message {
        margin: 0;
        width: 100%;
        box-sizing: border-box;
        font: var(--MH-Type-Body-Base);
        letter-spacing: 0;
        color: var(--MH-Theme-Neutrals-Black, #171717);
        border-radius: 8px;
      }

      .ui.warning.message .header {
        font: var(--MH-Type-Title-Small);
        letter-spacing: 0;
        margin-bottom: 4px;
      }

      .ui.warning.message p {
        margin: 0;
        font: var(--MH-Type-Body-Base);
        letter-spacing: 0;
        color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
      }

      .templateOptionCards {
        display: grid;
        gap: 10px;
        margin: 4px 0 0;
      }

      .templateOptionCard {
        display: grid;
        gap: 4px;
        width: 100%;
        padding: 14px 16px;
        text-align: left;
        border: 1px solid var(--MH-Theme-Neutrals-Light, #e6e6e6);
        border-radius: 10px;
        background: #f7f9f8;
        cursor: pointer;
        transition: border-color 0.15s ease, background 0.15s ease,
          box-shadow 0.15s ease;
      }

      .templateOptionCard:hover {
        border-color: var(--MH-Theme-Primary-Dark, #336f8a);
        background: #f0f8fa;
      }

      .templateOptionCardSelected {
        border: 2px solid var(--MH-Theme-Primary-Dark, #336f8a);
        background: rgba(222, 248, 251, 0.45);
        box-shadow: 0 0 0 1px rgba(51, 111, 138, 0.12);
        padding: 13px 15px;
      }

      .templateOptionCardDisabled,
      .templateOptionCardDisabled:hover {
        border-color: var(--MH-Theme-Neutrals-Light, #e6e6e6);
        background: var(--MH-Theme-Neutrals-Lighter, #fbfbfa);
        cursor: not-allowed;
        opacity: 0.7;
      }

      .templateOptionCardReason {
        font: var(--MH-Type-Body-Small, var(--MH-Type-Body-Base));
        letter-spacing: 0;
        color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
      }

      .templateOptionCardTitle {
        font: var(--MH-Type-Title-Small);
        letter-spacing: 0;
        color: var(--MH-Theme-Neutrals-Black, #171717);
        overflow-wrap: anywhere;
      }

      .templateOptionCardClass {
        font: var(--MH-Type-Body-Base);
        letter-spacing: 0;
        color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
        overflow-wrap: anywhere;
      }

      .classChipRow {
        justify-content: flex-start;
        margin: 0;
      }

      .createAction {
        display: flex;
        justify-content: flex-start;
        padding-top: 4px;
      }

      .createActionSplit {
        justify-content: space-between;
        align-items: center;
        gap: 12px;
      }
    }
  }
  .navigation {
    display: grid;
    &.navigationUnified {
      display: flex;
      align-items: center;
      column-gap: 20px;
      padding: 8px 8px 8px 16px;
      min-height: 55px;
      width: 100%;
      max-width: 100%;
      min-width: 0;
      box-sizing: border-box;
      background: var(--MH-Theme-Neutrals-White, #ffffff);
      border-bottom: 1px solid var(--MH-Theme-Neutrals-Light, #e6e6e6);

      /* Class-supervised study's stage (StudyStageChip), next to the title. */
      .navStudyStage {
        flex: 0 0 auto;
        display: flex;
        align-items: center;
      }
      /* The title shrinks before the tabs drop their labels: the tab strip
         holds --tabs-min (set by Navigation/Main.js for its current mode). */
      .navTitle {
        flex: 0 1 auto;
        min-width: 0;
        max-width: 360px;
        overflow: hidden;
      }
      &.navBar--xl .navTitle {
        max-width: 480px;
      }
      span.studyTitle {
        display: block;
        width: 100%;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        max-width: 100%;
        font: var(--MH-Type-Title-Large);
        letter-spacing: 0;
        color: var(--MH-Theme-Neutrals-Black, #171717);
        text-align: left;
      }
      .builderNavbar {
        flex: 1 1 0;
        min-width: var(--tabs-min, 240px);
        padding: 0 8px;
        overflow: hidden;
      }
      .right {
        display: flex;
        align-items: center;
        gap: 8px;
        flex: 0 0 auto;
      }
      &.navBar--md {
        column-gap: 12px;
      }
      /* Phone: back, title, stage and the right group on one row, the five
         tab icons sharing a second row. */
      &.navBar--sm {
        flex-wrap: wrap;
        column-gap: 8px;
        row-gap: 4px;
        padding: 8px 8px 0 8px;
        .navTitle {
          flex: 1 1 0;
          max-width: none;
        }
        .builderNavbar {
          order: 10;
          flex: 1 0 100%;
          min-width: 0;
          padding: 0;
          overflow-x: auto;
          .navbar-container {
            justify-content: space-around;
          }
        }
      }
    }
    .on {
    }
    .off {
      background: lightGrey;
      border: 1px solid lightGrey;
    }
    .firstLineNewProject {
      display: grid;
      grid-gap: 1rem;
      grid-template-columns: auto 1fr;
      align-items: center;
      padding: 12px 16px;
      a {
        font: var(--MH-Type-Label-Base);
        letter-spacing: 0;
        color: var(--MH-Theme-Primary-Dark, #336f8a);
        text-decoration: none;
      }
      .centralPanel {
        display: grid;
        justify-items: center;
        font: var(--MH-Type-Label-Base);
        letter-spacing: 0;
        text-align: center;
        color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
      }
    }
    .firstLine {
      display: grid;
      align-items: center;
      grid-template-columns: auto 1fr auto;
      grid-gap: 20px;
      padding: 8px 0px 8px 16px;
      min-height: 55px;
      background: #ffffff;
      box-shadow: 0px 2px 20px rgba(0, 0, 0, 0.07);

      .leftPanel {
        display: grid;
        align-items: center;
      }

      .rightPanel {
        display: flex;
        flex-direction: row;
        align-items: center;
        gap: 8px;
        padding-right: 16px;
      }
    }
    .middle {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      align-items: center;
      min-width: 0;

      span.studyTitle {
        display: block;
        width: 100%;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        max-width: 100%;
        font-style: normal;
        font: var(--MH-Type-Title-Large);
        letter-spacing: 0;
        color: var(--MH-Theme-Neutrals-Black, #171717);
      }
    }
    .right {
      display: flex;
      align-items: center;
      gap: 8px;
      padding-right: 8px;

      .saveFirstMessage {
        padding: 10px 10px;
        border-radius: 10px;
        background: white;
        color: #b9261a;
        border: solid 1px #b9261a;
      }

      .saveStatus {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        white-space: nowrap;
        font: var(--MH-Type-Label-Small);
        letter-spacing: 0;
        color: var(--MH-Theme-Neutrals-Dark, #5d5763);

        &.saveStatus--error {
          color: #b9261a;
        }

        .saveStatusRetry {
          padding: 0;
          border: none;
          background: none;
          font: inherit;
          color: inherit;
          text-decoration: underline;
          cursor: pointer;
        }
      }
    }
    .secondLine {
      /* Study journey tab bar — rendered via the shared Navbar component
         (variant="underline" dense). */
      padding: 0 8px;
      background: #f6f9f8;
      border-bottom: 1px solid #e6e6e6;
      border-top: 1px solid #e6e6e6;

      @media (max-width: 800px) {
        .navbar-container {
          flex-wrap: wrap;
          row-gap: 8px;
        }

        .navbar-item {
          flex: 1 1 45%;
        }
      }
    }
  }
  .board {
    display: grid;
    height: 100%;
  }
  .connectArea {
    display: flex;
    align-items: center;
    gap: 0;
  }
  .pyodideLoadingMessage {
    position: absolute;
    width: 100%;
    z-index: 1;
    padding: 10px;
  }
`;

export const StyledCanvasBuilder = styled.div`
  display: grid;
  grid-template-columns: 1fr;
  padding: 0px;
  height: 100%;
  background: #f4f5f5;
  box-shadow: 0px 2px 20px rgba(0, 0, 0, 0.07);
  position: relative;

  /* Warning MessageCard beside the actions menu, under the study header. */
  .lockedMessageOverlay {
    flex: 0 1 440px;
    min-width: 0;
    pointer-events: auto;
  }

  /* The actions menu: under the header, as tall as its entries (scrolling
     rather than reaching the zoom controls), the canvas showing around it. */
  .boardActionsMenu {
    max-height: 100%;
    box-shadow: 4px 0px 7.5px rgba(0, 0, 0, 0.02);
    pointer-events: auto;
  }

  /* Positions the side panel; its surface, width and collapse animation are
     the design system's SideMenu (.studySidePanel), which folds to a rail of
     the three tabs. */
  .sidepanel {
    display: flex;
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    z-index: 2;
    max-width: calc(100% - 16px);
    margin: 8px;
    box-sizing: border-box;

    .studySidePanel {
      max-width: 100%;
      box-shadow: -4px 0px 7.5px rgba(0, 0, 0, 0.02);
    }

    /* Open: the tabs sit beside the toggle; the content scrolls under them
       with the side panel's own padding. */
    .studySidePanel .DesignSystem-SideMenu-Header {
      padding-bottom: 7px;
    }
    .studySidePanel:not(.DesignSystem-SideMenu--collapsed)
      .DesignSystem-SideMenu-Body {
      gap: 0;
      padding: 0 16px 16px;
    }

    .sidepanelContent {
      display: flex;
      flex-direction: column;
      flex: 1 0 auto;
      min-width: 0;
      width: 100%;
    }
    .sidepanelContent[hidden] {
      display: none;
    }

    .sidepanelNavbar {
      width: 100%;
      min-width: 0;
      box-sizing: border-box;

      .navbar-container {
        padding: 0;
        flex-wrap: nowrap;
        justify-content: start;
        width: 100%;
        min-width: 0;
        box-sizing: border-box;
      }
    }

    .sidepanelDefaultHost {
      display: flex;
      flex-direction: column;
      /* Grow with the content rather than being capped at the panel height:
         the sticky navbar and search row inside it can only stay stuck while
         this box extends below them, so a capped box pushed them out of view
         once the panel was scrolled past its height. */
      flex: 1 0 auto;
      min-width: 0;
      width: 100%;
    }

    .sidepanelDefaultHost[hidden] {
      display: none;
    }

    > .editPane,
    > .studyFlow,
    > .studySettings,
    .sidepanelDefaultHost > .editPane,
    .sidepanelDefaultHost > .studyFlow,
    .sidepanelDefaultHost > .studySettings {
      flex: 1;
      width: 100%;
      min-width: 0;
      max-width: 100%;
    }

    .blockPanel {
      display: flex;
      flex-direction: column;
      flex: 1;
      min-height: 0;
      min-width: 0;
      width: 100%;
    }

    .blockPanelLoading {
      margin: 16px 0;
      font: var(--MH-Type-Body-Base);
      color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
    }

    .blockPanelHeader {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 16px 0 8px;
      border-bottom: 1px solid var(--MH-Theme-Neutrals-Light, #e6e6e6);
    }

    .blockPanelTitle {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 8px;
      flex: 1;
      min-width: 0;
      h1 {
        margin: 0;
        min-width: 0;
        max-width: 100%;
        overflow-wrap: anywhere;
        font: var(--MH-Type-Title-Base);
        letter-spacing: 0;
        color: var(--MH-Theme-Neutrals-Black, #171717);
      }
    }

    .blockPanelHeaderMain {
      display: flex;
      flex-direction: row;
      justify-content: flex-end;
      align-items: center;
      gap: 8px;
      flex-shrink: 0;
    }
    .blockPanelActions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    .blockPanelBody {
      display: flex;
      flex-direction: column;
      gap: 20px;
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      padding: 8px 4px;

      scrollbar-width: none;
      -ms-overflow-style: none;
      &::-webkit-scrollbar {
        display: none;
        width: 0;
        height: 0;
      }
    }

    .blockPanelMetaRow {
      display: flex;
      gap: 12px;
      min-width: 0;
      align-items: stretch;
    }

    .blockPanelSection {
      display: grid;
      gap: 8px;
      .onLineHeader {
        display: flex;
        flex-direction: row;
        align-items: center;
        gap: 8px;
      }
      h2 {
        margin: 0;
        font: var(--MH-Type-Title-Base);
        letter-spacing: 0;
        color: var(--MH-Theme-Neutrals-Black, #171717);
      }
      p,
      li,
      div {
        font: var(--MH-Type-Body-Base, 400 14px/16px Inter, sans-serif);
        letter-spacing: 0;
        color: var(--MH-Theme-Neutrals-Black, #171717);
      }
      img {
        max-width: 100%;
        height: auto;
        border-radius: 8px;
      }
    }

    .blockPanelMuted {
      color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
      font: var(--MH-Type-Body-Base, 400 14px/20px Inter, sans-serif);
      letter-spacing: 0;
    }

    .blockPanelCard {
      background: var(--MH-Theme-Neutrals-White, #ffffff);
      border: 1px solid var(--MH-Theme-Neutrals-Light, #e6e6e6);
      border-radius: 12px;
      padding: 16px;
      box-sizing: border-box;
    }

    .blockPanelParticipantCard {
      background: var(--MH-Theme-Neutrals-Light-Green, #f6f9f8);
      border: 1px solid var(--MH-Theme-Neutrals-Light, #e6e6e6);
      border-radius: 8px;
      padding: 16px;
      box-sizing: border-box;
      p {
        margin: 0;
        font: var(--MH-Type-Body-Base, 400 14px/20px Inter, sans-serif);
        letter-spacing: 0;
        color: var(--MH-Theme-Neutrals-Black, #171717);
      }
    }

    .blockPanelDuration {
      display: flex;
      flex: 1;
      flex-direction: column;
      gap: 4px;
      min-width: 0;
      width: max-content;
      background: var(--MH-Theme-Neutrals-Light-Green, #f6f9f8);
      border: 1px solid var(--MH-Theme-Neutrals-Light, #e6e6e6);
      border-radius: 12px;
      padding: 12px 16px;
      box-sizing: border-box;
    }

    .blockPanelType {
      display: flex;
      flex: 1;
      flex-direction: column;
      gap: 4px;
      min-width: 0;
      width: content-fit;
      // border: 1px solid var(--MH-Theme-Neutrals-Light, #e6e6e6);
      border-radius: 12px;
      padding: 12px 16px;
      box-sizing: border-box;
    }

    .blockPanelDurationLabel,
    .blockPanelDurationValue {
      margin: 0;
      font: var(--MH-Type-Label-Base);
      letter-spacing: 0;
      color: var(--MH-Theme-Tertiary-Dark, #0d3944);
      overflow-wrap: anywhere;
    }

    .blockPanelVarList {
      list-style: disc;
      margin: 0;
      padding-left: 18px;
      display: grid;
      gap: 8px;
    }

    .blockPanelVarName {
      display: block;
      font: var(--MH-Type-Body-Base, 400 14px/20px Inter, sans-serif);
      letter-spacing: 0;
      color: var(--MH-Theme-Neutrals-Black, #171717);
    }

    .blockPanelVarDesc {
      display: block;
      font: var(--MH-Type-Body-Base, 400 14px/20px Inter, sans-serif);
      letter-spacing: 0;
      color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
    }

    .blockPanelList {
      margin: 0;
      padding-left: 18px;
      display: grid;
      gap: 8px;
    }

    .blockPanelReferences {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 12px;
      li {
        font: var(--MH-Type-Body-Small, 400 12px/16px Inter, sans-serif);
        letter-spacing: 0;
        color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
        overflow-wrap: anywhere;
      }
    }

    .blockPanelList {
      margin: 0;
      padding-left: 18px;
      display: grid;
      gap: 8px;
    }

    .blockPanelMoreInfo button {
      background: none;
      border: 0;
      padding: 0;
      cursor: pointer;
      font: var(--MH-Type-Label-Base);
      color: var(--MH-Theme-Primary-Dark, #336f8a);
    }

    /* Data source settings (DataSources/Settings.js) — sits in the same
       blockPanel shell as a block's panel. */
    .dataSourceSettingsTitle {
      gap: 0;
      p {
        margin: 0;
      }
    }

    .dataSourceSettingsNotice {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 12px 16px;
      border-radius: 8px;
      background: var(--MH-Theme-Tertiary-Light, #f6f9f8);
      p {
        margin: 0;
        font: var(--MH-Type-Body-Base);
        color: var(--MH-Theme-Tertiary-Dark, #0d3944);
      }
    }

    .dataSourceSettingsSection {
      display: flex;
      flex-direction: column;
      gap: 16px;
      padding-top: 20px;
      border-top: 1px solid var(--MH-Theme-Neutrals-Light, #e6e6e6);
      p {
        margin: 0;
        font: var(--MH-Type-Body-Base);
      }
    }

    .dataSourceSettingsSectionHeader {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      width: 100%;
      padding: 0;
      border: none;
      background: none;
      cursor: pointer;
      text-align: left;
      h2 {
        margin: 0;
        font: var(--MH-Type-Title-Base);
        color: var(--MH-Theme-Neutrals-Black, #171717);
      }
    }

    .dataSourceSettingsChevron {
      display: flex;
    }

    .dataSourceSettingsChevron--open {
      transform: rotate(180deg);
    }

    .dataSourceSettingsToggle {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .dataSourceSettingsToggleText {
      display: flex;
      flex-direction: column;
      flex: 1;
      min-width: 0;
    }

    .dataSourceSettingsRecord {
      padding: 12px;
      border-radius: 12px;
      background: var(--MH-Theme-Neutrals-Light-Green, #f6f9f8);
    }

    .dataSourceSettingsChips {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
    }

    .studyFlow {
      margin: 0;
      padding: 0;
      width: 100%;
      min-width: 0;
      max-width: 100%;
      box-sizing: border-box;

      /* One path per row in the side panel — the review page's two-column
         grid (StyledTasksPreview) squeezes the cards and their chips. */
      .studyTasksPreview {
        grid-template-columns: 1fr;
      }

      .studyFlowDesign {
        display: flex;
        flex-direction: column;
        gap: 8px;
        margin-bottom: 16px;
      }

      .studyFlowDesignDescription {
        margin: 0;
        font: var(--MH-Type-Body-Base);
        letter-spacing: 0;
        color: #5d5763;
      }

      .studyFlowEmpty {
        display: flex;
        flex-direction: column;
        gap: 8px;
        width: 100%;
        min-width: 0;
        padding: 24px 8px;
        box-sizing: border-box;
        text-align: center;

        h3 {
          margin: 0;
          font: var(--MH-Type-Title-Base);
          letter-spacing: 0;
          color: #171717;
        }

        p {
          margin: 0;
          font: var(--MH-Type-Body-Base);
          letter-spacing: 0;
          color: #6a6a6a;
        }
      }
    }

    .studySettings {
      margin: 0;
      padding: 8px 8px 24px;
      width: 100%;
      min-width: 0;
      max-width: 100%;
      box-sizing: border-box;
      display: grid;
      gap: 12px;

      .settingsCard {
        display: grid;
        gap: 12px;
        margin: 0;
        padding: 16px;
        background: var(--MH-Theme-Neutrals-White, #ffffff);
        border: 1px solid var(--MH-Theme-Neutrals-Light, #e6e6e6);
        border-radius: 8px;
        box-sizing: border-box;
        width: 100%;
        min-width: 0;
      }

      /* Opened from the header's stage chip: clear of the panel's tabs. */
      #studyStatus {
        scroll-margin-top: 140px;
      }

      .settingsSection {
        display: grid;
        gap: 12px;
        min-width: 0;
      }

      .settingsSectionHeader {
        display: grid;
        gap: 4px;

        h2 {
          margin: 0;
          font: var(--MH-Type-Title-Base);
          letter-spacing: 0;
          color: var(--MH-Theme-Neutrals-Black, #171717);
        }
      }

      .settingsSectionNote,
      .settingsEmptyNote {
        margin: 0;
        font: var(--MH-Type-Body-Base);
        letter-spacing: 0;
        color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
      }

      .settingsField {
        display: grid;
        gap: 6px;
        min-width: 0;
      }

      .settingsFieldLabel {
        margin: 0;
        font: var(--MH-Type-Label-Base);
        letter-spacing: 0;
        color: var(--MH-Theme-Neutrals-Black, #171717);
      }

      .studyVersionInfo {
        display: grid;
        gap: 6px;
        padding: 12px;
        background: var(--MH-Theme-Neutrals-Lighter, #f3f3f3);
        border-radius: 8px;
      }

      .studyVersionInfoMeta {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        gap: 4px 12px;
        font: var(--MH-Type-Label-Small);
        letter-spacing: 0;
        color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
      }

      .studyVersionInfoName {
        margin: 0;
        font: var(--MH-Type-Title-Small);
        letter-spacing: 0;
        color: var(--MH-Theme-Neutrals-Black, #171717);
      }

      .studyVersionInfoDescription {
        margin: 0;
        font: var(--MH-Type-Body-Base);
        letter-spacing: 0;
        color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
      }

      /* Foldable header of a settings section */
      .settingsSectionToggle {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        width: 100%;
        padding: 0;
        background: none;
        border: none;
        cursor: pointer;
        text-align: left;

        h2 {
          display: flex;
          align-items: center;
          gap: 6px;
        }
      }

      .versionCount {
        padding: 0 6px;
        border-radius: 100px;
        background: var(--MH-Theme-Neutrals-Lighter, #f3f3f3);
        font: var(--MH-Type-Label-Small);
        letter-spacing: 0;
        color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
      }

      .versionChevron {
        flex: none;
        width: 0;
        height: 0;
        border-left: 5px solid transparent;
        border-right: 5px solid transparent;
        border-top: 5px solid var(--MH-Theme-Neutrals-Dark, #6a6a6a);
        transform: rotate(-90deg);
        transition: transform 0.15s ease;
      }

      .versionChevron.open {
        transform: rotate(0deg);
      }

      .versionCollectionNote {
        margin: 0;
        font: var(--MH-Type-Body-Base);
        letter-spacing: 0;
        color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);

        strong {
          color: var(--MH-Theme-Neutrals-Black, #171717);
          font-weight: 600;
        }
      }

      .versionList {
        display: grid;
        margin: 0;
        padding: 0;
        list-style: none;
        max-height: 216px;
        overflow-y: auto;
        min-width: 0;
        border: 1px solid var(--MH-Theme-Neutrals-Light, #e6e6e6);
        border-radius: 8px;
      }

      .versionListItem {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 4px;
        min-width: 0;

        &:not(:last-child) {
          border-bottom: 1px solid var(--MH-Theme-Neutrals-Lighter, #f3f3f3);
        }

        &:hover {
          background: var(--MH-Theme-Neutrals-Lighter, #f3f3f3);
        }
      }

      .versionFilterRow {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        align-items: center;
      }

      .versionStarBtn {
        flex: none;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 24px;
        height: 24px;
        padding: 0;
        border: none;
        border-radius: 4px;
        background: none;
        cursor: pointer;
        color: var(--MH-Theme-Neutrals-Medium, #a1a1a1);

        &:hover {
          color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
        }

        &.isFavorite {
          color: var(--MH-Theme-Primary-Dark, #336f8a);
        }
      }

      .versionListItemText {
        display: grid;
        min-width: 0;
        flex: 1;
      }

      .versionListItemNameRow {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
      }

      .versionListItemName {
        font: var(--MH-Type-Title-Small);
        letter-spacing: 0;
        color: var(--MH-Theme-Neutrals-Black, #171717);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      /* chip marking the version used for data collection */
      .versionListItemBadge {
        flex: none;
        padding: 0 6px;
        border-radius: 100px;
        background: var(--MH-Theme-Primary-Light, #def8fb);
        font: var(--MH-Type-Label-Base);
        letter-spacing: 0;
        white-space: nowrap;
        color: var(--MH-Theme-Primary-Dark, #336f8a);
      }

      .versionListItemDate {
        font: var(--MH-Type-Body-Base);
        letter-spacing: 0;
        color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .versionModalActions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        justify-content: flex-end;
        align-items: center;
      }

      /* StudyTagger lives under settingsCard */
      h2 {
        margin: 0;
        font: var(--MH-Type-Title-Base);
        letter-spacing: 0;
        color: var(--MH-Theme-Neutrals-Black, #171717);
      }

      p {
        margin: 0;
        font: var(--MH-Type-Body-Base);
        letter-spacing: 0;
        color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
      }

      #studyTags {
        display: grid;
        gap: 8px;
      }
    }
  }

  .board {
    display: block;
    height: 100%;
    min-width: 0;
    position: relative;
    overflow: hidden;

    /* The canvas: the whole board, under the floating header, actions menu
       and side panel. */
    > *:not(.sidepanel):not(.boardTopStack) {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      z-index: 0;
    }

    :active {
      .my-in-port:hover {
        background-color: #ffc107;
      }
    }
  }

  /* Floating over the canvas, from its left edge to 8px before the side
     panel: the study header, then a row with the actions menu and the locked
     warning. The row stops above the bottom-left zoom controls and minimap
     (React Flow's 150px minimap + its 15px margin, plus an 8px gap). Clicks
     in the gaps go through to the canvas. */
  .boardTopStack {
    --board-canvas-controls-h: 173px;
    position: absolute;
    z-index: 10;
    top: 8px;
    bottom: var(--board-canvas-controls-h);
    left: 8px;
    /* --sidepanel-w is set on the board from the side panel's width (open or
       its rail), animated like the panel's own collapse. */
    right: calc(var(--sidepanel-w, 548px) + 16px);
    display: flex;
    flex-direction: column;
    gap: 8px;
    pointer-events: none;
    transition: right 280ms cubic-bezier(0.22, 0.61, 0.36, 1);
  }

  .boardTopStackBody {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    flex: 1 1 auto;
    min-height: 0;
  }

  /* Floating card styled like the side panel (same border, radius and
     shadow): the study title, then who has access to the study. */
  .boardTopBar {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 4px;
    width: 100%;
    min-width: 0;
    padding: 8px 8px 8px 16px;
    box-sizing: border-box;
    background: var(--MH-Theme-Neutrals-White, #ffffff);
    border: 1px solid var(--MH-Theme-Neutrals-Light, #e6e6e6);
    border-radius: 12px;
    box-shadow: 0px 4px 7.5px 0px rgba(0, 0, 0, 0.02);
    pointer-events: auto;
  }

  /* Short title and people that fit in full beside it: one row, the people
     (and "+") taking the rest of it. See useTopBarLayout. */
  .boardTopBar--inline {
    flex-direction: row;
    align-items: center;
    gap: 16px;

    .boardTopBarTitleButton {
      align-self: center;
    }

    .boardTopBarPeople {
      flex: 1 1 auto;
      align-items: center;
    }
  }

  /* One line of people chips, faded out at the right edge when they run past
     it, or wrapped onto more lines ("View more"). "+" and "View more" stay on
     the right, level with the first line. */
  .boardTopBarPeople {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    min-width: 0;
  }

  .boardTopBarPeopleChips {
    display: flex;
    align-items: center;
    gap: 8px;
    flex: 1 1 auto;
    min-width: 0;
    min-height: 40px;
    overflow: hidden;

    > * {
      flex-shrink: 0;
    }

    /* the card is white, so fading the chips out reads as a fade to white */
    &.boardTopBarPeopleChips--faded {
      -webkit-mask-image: linear-gradient(
        to right,
        #000 calc(100% - 48px),
        transparent
      );
      mask-image: linear-gradient(to right, #000 calc(100% - 48px), transparent);
    }

    &.boardTopBarPeopleChips--wrapped {
      flex-wrap: wrap;
    }
  }

  .boardTopBarPeopleActions {
    display: flex;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
  }

  .boardTopBarTitle {
    flex: 0 1 auto;
    margin: 0 0 0 -8px;
    min-width: 0;
    max-width: 100%;
    padding: 6px 8px;
    border: 1px solid transparent;
    border-radius: 8px;
    background: transparent;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    text-align: left;
    color: var(--MH-Theme-Neutrals-Black, #171717);
  }

  .boardTopBarTitleButton {
    align-self: flex-start;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    cursor: text;

    .boardTopBarTitleText {
      min-width: 0;
      overflow: hidden;
      white-space: nowrap;
      font: var(--MH-Type-Title-Large);
      text-overflow: ellipsis;
    }

    .boardTopBarTitleEditIcon {
      flex-shrink: 0;
      width: 20px;
      height: 20px;
      opacity: 1;
      transition: opacity 0.15s;
    }

    &:hover:not(:disabled) .boardTopBarTitleEditIcon,
    &:focus-visible .boardTopBarTitleEditIcon {
      opacity: 1;
    }

    &:hover:not(:disabled) {
      background: var(--MH-Theme-Primary-Lighter, #f4f8f7);
    }

    &:focus-visible {
      outline: 2px solid var(--MH-Theme-Primary-Dark, #336f8a);
      outline-offset: 2px;
    }

    &:disabled {
      cursor: default;
    }
  }

  .boardTopBarTitleInput {
    flex: 1 1 auto;
    border-color: var(--MH-Theme-Neutrals-Medium, #a1a1a1);
    background: var(--MH-Theme-Neutrals-White, #ffffff);
    outline: none;

    &:focus {
      border-color: var(--MH-Theme-Primary-Dark, #336f8a);
    }
  }

  .background {
    position: fixed;
    height: 100%;
    width: 100%;
    top: 0;
    right: 0;
    background: rgba(188, 188, 188, 0.7);
    backdrop-filter: blur(4px);
    z-index: 2;
  }

  .modal {
    display: grid;
    background: #f4f5f5;
    align-content: baseline;
    box-shadow: 0px 2px 20px rgba(0, 0, 0, 0.07);
    position: fixed;
    height: 100%;
    top: 0;
    right: 0;
    min-width: 80%;
    max-width: 90%;
    bottom: 0;
    transition: all 0.3s;
    box-shadow: 0 0 10px 3px rgba(0, 0, 0, 0.2);
    z-index: 5;
    overflow-y: auto;
  }

  svg {
    overflow: visible;
  }

  .taskViewerHeader {
    display: grid;
    grid-template-columns: 70% auto;
    grid-gap: 20px;
    padding: 50px;
    background: #ffffff;
    .rightPanel {
      padding-top: 50px;
    }
  }

  .taskViewerButtons {
    width: 100%;
    display: grid;
    grid-gap: 10px;
    justify-items: end;
    button {
      cursor: pointer;
      border-radius: 4px;
      align-items: center;
      padding: 14px 24px;
      font-style: normal;
      font: var(--MH-Type-Label-Base);
      letter-spacing: 0;
      text-align: center;
    }
    .addBtn {
      background: #007c70;
      color: white;
      border-radius: 100px;
      border: 0px;
    }
    .previewBtn {
      background: #e9ecef;
      color: black;
      border-radius: 100px;
      border: 0px;
    }
    .closeBtn {
      position: absolute;
      top: 1%;
      right: 1%;
      width: 2.2em;
      line-height: 2em;
      text-align: center;
      cursor: pointer;
      border-radius: 2.25em;
      background-color: #007c70;
      color: white;
      padding-bottom: 5px;
      font-size: 2em;
      :hover {
        transform: scale(1.1);
        transition: transform 0.5s;
      }
    }
  }

  .taskViewerContent {
    display: grid;
    grid-template-columns: 60% auto;
    column-gap: 1px;
    .leftPanel {
      display: grid;
      grid-gap: 15px;
      padding: 50px 70px 0px 70px;
      background-color: #f7f9f8;
    }
    .rightPanel {
      display: grid;
      grid-gap: 15px;
      padding: 50px;
      background-color: #f7f9f8;
    }
    .contentBlock {
      ul {
        padding-left: 20px;
      }
    }
    .symbolBlock {
      background: #ffffff;
      box-shadow: 0px 2px 10px rgba(0, 0, 0, 0.07);
      border-radius: 8px;
      padding: 15px;
      margin-bottom: 50px;
    }
    p,
    li,
    span {
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;
    }
    img {
      width: 100%;
    }
  }

  /* the settings of a conditional branching block (Modal/RuleSettings.js) */
  .ruleEditor {
    display: grid;
    gap: 12px;
    width: 100%;
    min-width: 0;

    p {
      margin: 0;
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;
      overflow-wrap: anywhere;
    }

    .ruleIntro {
      color: var(--MH-Theme-Neutrals-Black, #171717);
    }

    .ruleHint {
      color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
    }

    .ruleBranch {
      display: grid;
      gap: 8px;
      padding: 12px;
      border: 1px solid var(--MH-Theme-Neutrals-Light, #e6e6e6);
      border-left: 4px solid #7a5ab5;
      border-radius: 8px;
    }

    .ruleBranchDefault {
      border-left-color: var(--MH-Theme-Neutrals-Dark, #a1a1a1);
    }

    .ruleBranchHeader {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 8px;
      align-items: center;
    }

    .ruleBranchActions {
      display: flex;
      gap: 4px;
      align-items: center;
    }

    .ruleField {
      display: grid;
      gap: 4px;
      min-width: 0;

      > span,
      > label > span {
        font: var(--MH-Type-Label-Base);
        color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
      }

      > label {
        display: grid;
        gap: 4px;
        min-width: 0;
      }
    }

    input[type="text"],
    input[type="number"],
    select {
      width: 100%;
      min-width: 0;
      height: 40px;
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;
      color: var(--MH-Theme-Neutrals-Black, #171717);
      background: var(--MH-Theme-Neutrals-White, #ffffff);
      border: 1px solid var(--MH-Theme-Neutrals-Dark, #a1a1a1);
      border-radius: 8px;
      padding: 0 12px;
      box-sizing: border-box;
    }

    .ruleChoices {
      display: grid;
      gap: 4px;
      margin: 0;
      padding: 0;
      border: none;

      legend {
        font: var(--MH-Type-Label-Base);
        color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
        margin-bottom: 4px;
      }

      label {
        display: flex;
        gap: 8px;
        align-items: center;
        font: var(--MH-Type-Body-Base);
      }
    }

    .ruleProblems {
      margin: 0;
      padding-left: 20px;
      color: var(--MH-Theme-Error-Dark, #b3261e);
      font: var(--MH-Type-Body-Base);
    }

    .ruleDescription {
      color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;
    }

    /* "Try a value" */
    .ruleTester {
      display: grid;
      gap: 8px;
      padding-top: 12px;
      border-top: 1px solid var(--MH-Theme-Neutrals-Light, #e6e6e6);

      h2 {
        margin: 0;
        font: var(--MH-Type-Label-Large);
        letter-spacing: 0;
        color: var(--MH-Theme-Neutrals-Black, #171717);
      }
    }

    .ruleTesterChosen {
      color: var(--MH-Theme-Neutrals-Black, #171717);
    }

    .ruleTesterBlock {
      display: grid;
      gap: 8px;
      padding: 12px;
      border: 1px solid var(--MH-Theme-Neutrals-Light, #e6e6e6);
      border-radius: 8px;
    }

    .ruleTesterBlockHeader {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .ruleTesterReported {
      margin: 4px 0 0;
      font: var(--MH-Type-Body-Small, var(--MH-Type-Body-Base));
      letter-spacing: 0;
      color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
    }

    .ruleTesterOther {
      summary {
        cursor: pointer;
        color: #5a3f8c;
      }

      ul {
        display: grid;
        gap: 4px;
        margin: 8px 0 0;
        padding: 0;
        list-style: none;
      }

      li {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }

      code {
        overflow-wrap: anywhere;
      }
    }

    .ruleTesterBranches {
      display: grid;
      gap: 4px;
      margin: 0;
      padding: 0;
      list-style: none;
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;

      li {
        display: grid;
        grid-template-columns: 20px minmax(0, 1fr);
        gap: 4px;
        padding: 4px 8px;
        border-radius: 8px;
        color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
        overflow-wrap: anywhere;
      }

      li.isChosen {
        background: #efeaf7;
        color: #5a3f8c;
      }
    }

    .ruleTesterYes {
      color: var(--MH-Theme-Success-Dark, #1e6b3a);
      font-weight: 600;
    }

    .ruleTesterNo {
      color: var(--MH-Theme-Neutrals-Dark, #a1a1a1);
    }
  }

  .portsEditor {
    display: grid;
    margin: 0;
    width: 100%;
    min-width: 0;
    gap: 4px;

    .port {
      display: grid;
      grid-gap: 8px;
      grid-template-columns:
        minmax(140px, 1.6fr) minmax(72px, 0.7fr) 24px minmax(72px, 0.8fr) auto;
      margin: 0;
      padding: 8px 0;
      align-items: center;
      border-bottom: 1px solid var(--MH-Theme-Neutrals-Light, #e6e6e6);
      box-sizing: border-box;

      p {
        margin: 0;
        font: var(--MH-Type-Body-Base);
        letter-spacing: 0;
        color: var(--MH-Theme-Neutrals-Black, #171717);
        overflow-wrap: anywhere;
      }

      input,
      select {
        width: 100%;
        min-width: 0;
        height: 40px;
        font: var(--MH-Type-Body-Base);
        letter-spacing: 0;
        color: var(--MH-Theme-Neutrals-Black, #171717);
        background: var(--MH-Theme-Neutrals-White, #ffffff);
        border: 1px solid var(--MH-Theme-Neutrals-Dark, #a1a1a1);
        border-radius: 8px;
        padding: 0 12px;
        box-sizing: border-box;
      }
    }

    .portChance {
      min-width: 0;
    }

    .portPercent span {
      font: var(--MH-Type-Label-Base);
      color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
    }

    .portParticipants {
      min-width: 0;
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;
    }

    .portActions {
      display: flex;
      justify-content: flex-end;
      min-width: 0;
    }

    .footer {
      display: flex;
      margin: 12px 0 0;
    }
  }

  .editPane {
    display: flex;
    flex-direction: column;
    width: 100%;
    min-width: 0;
    max-width: 100%;
    box-sizing: border-box;

    .addBlockFilters {
      position: sticky;
      /* Sticks to the top of the side panel's scrolling body (the tabs are
         in the panel's header, above it). */
      top: 0;
      z-index: 2;
      display: flex;
      flex-direction: row;
      align-items: center;
      gap: 12px;
      width: 100%;
      min-width: 0;
      padding: 8px 0;
      background: #ffffff;
      box-sizing: border-box;
    }

    .addBlockSearch {
      display: flex;
      align-items: center;
      gap: 8px;
      flex: 1 1 0;
      min-width: 96px;
      height: 40px;
      padding: 4px 16px 4px 8px;
      border: 1px solid #a1a1a1;
      border-radius: 8px;
      background: #ffffff;
      color: #6a6a6a;
      box-sizing: border-box;

      input {
        flex: 1;
        min-width: 0;
        height: 100%;
        border: none;
        outline: none;
        background: transparent;
        padding: 0;
        font: var(--MH-Type-Body-Base);
        letter-spacing: 0;
        color: #171717;

        &::placeholder {
          color: #6a6a6a;
        }
      }
    }

    .addBlockFavorite {
      display: flex;
      flex: 0 0 auto;
      align-items: center;
      justify-content: flex-start;
      gap: 12px;
      white-space: nowrap;
    }

    /* At rest search shrinks so both toggles stay on its row (no half-empty
       wrapped row); while searching it takes the row, toggles go below. */
    .addBlockFilters.isSearchExpanded {
      flex-wrap: wrap;
      row-gap: 8px;

      .addBlockSearch {
        flex: 1 0 100%;
      }
    }

    .blockCardVersion {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
      overflow-wrap: anywhere;
    }

    .addBlockChips {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: flex-start;
      width: 100%;
      min-width: 0;
    }

    .blocksMenu {
      display: flex;
      flex-direction: column;
      gap: 16px;
      width: 100%;
      min-width: 0;
      max-width: 100%;
      padding: 8px 0;
      box-sizing: border-box;

      .blocksMenuContent {
        display: flex;
        flex-direction: column;
        gap: 16px;
        width: 100%;
        min-width: 0;
        padding: 0 0 16px;
        box-sizing: border-box;
      }

      .blocksMenuDescription {
        margin: 0;
        width: 100%;
        min-width: 0;
        font: var(--MH-Type-Body-Base);
        letter-spacing: 0;
        color: #5d5763;
        overflow-wrap: anywhere;
      }

      .blocksMenuSurveyBuilder {
        display: flex;
        flex-direction: column;
        gap: 8px;
        width: 100%;
        min-width: 0;
        padding: 12px 16px 16px;
        border-radius: 16px;
        background: #f3f3f3;
        box-sizing: border-box;
      }

      .blocksMenuSurveyBuilderHint {
        margin: 0;
        font: var(--MH-Type-Body-Base);
        letter-spacing: 0;
        color: #6a6a6a;
      }

      .blocksMenuSurveyBuilderHintStrong {
        margin: 0;
        font: var(--MH-Type-Body-Base);
        letter-spacing: 0;
        color: #171717;
      }
    }

    .blockCard {
      display: flex;
      align-items: stretch;
      gap: 8px;
      width: 100%;
      min-width: 0;
      max-width: 100%;
      background: #ffffff;
      border: 1px solid #e6e6e6;
      border-radius: 12px;
      overflow: hidden;
      margin-bottom: 8px;
      box-sizing: border-box;
    }

    .blockCardAccent {
      width: 8px;
      flex-shrink: 0;
      background: var(--block-accent, #cf6d6a);
    }

    .blockCardBody {
      display: flex;
      flex: 1;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
      min-width: 0;
      padding: 8px;
      box-sizing: border-box;
    }

    .blockCardTitle {
      display: flex;
      flex-direction: column;
      gap: 8px;
      flex: 1;
      min-width: 0;

      .node-type-label {
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        padding: 0;
        font: var(--MH-Type-Title-Base);
        letter-spacing: 0;
        max-height: 48px;
        color: #171717;
        overflow: hidden;
        overflow-wrap: anywhere;
        word-break: break-word;
        white-space: normal;
      }

      .subtitle {
        display: none;
      }
    }

    .blockCardHint {
      margin: 0;
      font: var(--MH-Type-Body-Small, var(--MH-Type-Body-Base));
      letter-spacing: 0;
      color: #6a6a6a;
    }

    .blockCardActions {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 8px;
      flex-shrink: 0;
      max-width: 100%;
    }

    .templateCard {
      display: flex;
      flex-direction: column;
      gap: 12px;
      width: 100%;
      min-width: 0;
      max-width: 100%;
      padding: 16px;
      background: #ffffff;
      border: 1px solid #e6e6e6;
      border-radius: 12px;
      margin-bottom: 8px;
      box-sizing: border-box;
    }

    .templateCardBody {
      .node-type-label {
        padding: 0 0 8px;
        font: var(--MH-Type-Title-Base);
        letter-spacing: 0;
        color: #171717;
      }
    }

    .templateCardDescription {
      margin: 0;
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;
      color: #6a6a6a;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    .templateCardActions {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      flex-wrap: wrap;
      gap: 8px;
      width: 100%;
      min-width: 0;
    }

    label {
      display: block;
    }
    input,
    select {
      width: 100%;
      height: 46px;
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;
      background: #ffffff;
      border: 1px solid #cccccc;
      border-radius: 4px;
      padding: 0px 0px 0px 10px;
    }
    input[type="checkbox"] {
      width: 24px;
      height: 24px;
    }
    textarea {
      width: 100%;
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;
      border: 1px solid #e6e6e6;
      border-radius: 4px;
      &:focus {
        outline: 0;
        background: mintcream;
        border-color: ${(props) => props.theme.red};
      }
    }
    .discoverMenu {
      display: grid;
      grid-template-columns: 1fr 1fr 1fr 1fr;
      margin: 20px 6px 29px 6px !important;
      cursor: pointer;
      .discoverMenuTitle {
        padding-bottom: 10px !important;
        display: grid;
        justify-content: center;
        border-bottom: 2px solid #e6e6e6;
        p {
          font: var(--MH-Type-Label-Large);
          letter-spacing: 0;
        }
      }
      .selectedMenuTitle {
        border-bottom: 4px solid #ffc107 !important;
        p {
          color: #1a1a1a;
        }
      }
    }
    .consentSelector {
      margin-top: 10px;
      margin-bottom: 10px;
    }
    .closeBtnContainerEdit {
      display: grid;
      justify-self: end;
    }
    .closeBtnEdit {
      display: grid;
      justify-self: end;
      cursor: pointer;
      color: #5f6871;
      margin: 0px -35px 0px 0px;
      font-size: 2.5rem;
      :hover {
        transform: scale(1.2);
        transition: transform 0.5s;
      }
    }
  }
`;

export const StyledCard = styled.div`
  display: grid;
  align-items: center;
  grid-template-columns: 30px 4fr 1fr;
  grid-gap: 10px;
  background: #ffffff;
  box-shadow: 0px 2px 10px rgba(0, 0, 0, 0.07);
  border-radius: 8px;
  margin-bottom: 10px;

  border-top: 8px solid;
  border-top-color: ${(props) =>
    getTaskTypeColor(props.taskType, "#FFE29D")};

  .addBlock {
    margin: 0px 10px;
  }
  .movableCard {
    display: grid;
    width: 100%;
    height: 100%;
  }
  .icons {
    display: grid;
    align-items: center;
    grid-template-columns: 1fr 1fr 1fr;
    grid-gap: 10px;
    padding: 16px;
    .icon {
      display: grid;
      align-items: center;
      justify-items: center;
      background: #f3f5f6;
      width: 42px;
      height: 42px;
      border-radius: 20px;
      cursor: pointer;
    }
  }
`;

export const StyledParticipantPage = styled.div`
  /* Same shell as the Study Builder: neutral canvas + floating white side panel */
  display: grid;
  grid-template-columns: minmax(0, 1fr) clamp(380px, 38%, 580px);
  height: 100%;
  min-height: 0;
  padding: 0;
  background: #f4f5f5;

  /* ---------- Canvas: framed participant view ---------- */
  .preview {
    min-width: 0;
    min-height: 0;
    overflow-y: auto;
    padding: 40px clamp(16px, 4vw, 56px) 64px;
    box-sizing: border-box;
  }

  /* The landing page sits straight on the canvas, at the public page's width */
  .previewSurface {
    flex-shrink: 0;
    width: 100%;
    max-width: 1200px;
    margin: 0 auto;
  }

  /* Same look as the Study Builder's lockedMessageOverlay, but in the flow so
     it does not cover the page */
  .lockedBanner {
    flex-shrink: 0;
    width: 100%;
    max-width: 1200px;
    margin: 0 auto 24px;
    padding: 16px 20px;
    box-sizing: border-box;
    background: rgba(255, 230, 230, 0.95);
    border: 1px solid #cc0000;
    border-radius: 8px;
    color: #cc0000;
    h3 {
      margin: 0 0 4px;
      font: var(--MH-Type-Title-Large);
      letter-spacing: 0;
    }
    p {
      margin: 0;
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;
    }
  }

  .previewFields,
  .studySettings {
    margin: 0;
    border: 0;
    min-width: 0;
  }
  .previewFields {
    padding: 0;
  }

  /* Locked: read like the published page, with no editing affordances */
  .preview--locked {
    .editable,
    .editable:hover {
      border-color: transparent;
      background: transparent;
      cursor: default;
    }
    .editable:disabled {
      color: inherit;
      opacity: 1;
      -webkit-text-fill-color: currentColor;
    }
    .editable::placeholder {
      color: transparent;
    }
    .imageSlot {
      cursor: default;
    }
    .imageSlotAction,
    .imageSlot input[type="file"],
    .infoTabDelete,
    .infoTabAdd,
    .infoTabsEmpty {
      display: none;
    }
    /* Disabled inputs swallow clicks; let them reach the tab to switch it */
    .infoTab .editable {
      pointer-events: none;
    }
  }

  /* The landing page grid already defines the column; drop its tall min-height */
  .participantPagePreview {
    min-height: 0;
  }

  /* Editable fields look like the final page; an outline reveals them on hover */
  .editable {
    display: block;
    width: 100%;
    margin: 0;
    padding: 4px 8px;
    margin-left: -8px;
    background: transparent;
    border: 1px dashed transparent;
    border-radius: 6px;
    font: inherit;
    letter-spacing: inherit;
    color: inherit;
    resize: none;
    field-sizing: content;
    transition: border-color 0.15s ease, background-color 0.15s ease;
    &::placeholder {
      color: var(--MH-Theme-Neutrals-Medium, #a1a1a1);
    }
    &:hover {
      border-color: var(--MH-Theme-Neutrals-Medium, #a1a1a1);
    }
    &:focus {
      outline: 0;
      border-style: solid;
      border-color: var(--MH-Theme-Primary-Dark, #336f8a);
      background: #ffffff;
    }
  }

  .editable.title {
    font: var(--MH-Type-Heading-Large);
    color: #1a1a1a;
    margin-bottom: 8px;
  }
  /* An auto-saved study's title reads as text; Rename opens a draft */
  .titleDisplay {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;
    h1.title {
      flex: 1;
      min-width: 0;
      margin: 0;
      padding: 4px 0;
      font: var(--MH-Type-Heading-Large);
      color: #1a1a1a;
      overflow-wrap: anywhere;
    }
    .titleRenameButton {
      flex-shrink: 0;
    }
  }
  .titleRename {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-bottom: 8px;
    /* The field's outline lines up with the message card below it, instead of
       bleeding into the gutter like the in-place fields do */
    .editable.title {
      margin: 0;
      box-sizing: border-box;
    }
  }
  .titleRenameActions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }

  .editable.description {
    font: var(--MH-Type-Body-Large);
    color: #4a4a4a;
    min-height: 3em;
  }
  .studyDescription {
    margin-bottom: 24px;
  }

  .studyImage {
    padding: 0 0 16px;
  }
  .imageSlot {
    position: relative;
    display: grid;
    place-items: center;
    min-height: 140px;
    border: 1px dashed var(--MH-Theme-Neutrals-Medium, #a1a1a1);
    border-radius: 8px;
    background: var(--MH-Theme-Neutrals-Lighter, #f3f3f3);
    cursor: pointer;
    overflow: hidden;
    img {
      display: block;
      width: 100%;
      max-height: 360px;
      object-fit: cover;
    }
    input[type="file"] {
      position: absolute;
      inset: 0;
      opacity: 0;
      cursor: pointer;
    }
  }
  .imageSlot--filled {
    border: 0;
    background: transparent;
    .imageSlotAction {
      position: absolute;
      top: 12px;
      right: 12px;
      opacity: 0;
      transition: opacity 0.15s ease;
    }
    &:hover .imageSlotAction,
    &:focus-within .imageSlotAction {
      opacity: 1;
    }
  }

  .timeInformationBlock {
    display: block;
    label {
      display: block;
      max-width: 280px;
    }
    .editable {
      font: var(--MH-Type-Body-Base);
    }
  }

  .infoTabsContainer {
    display: grid;
    gap: 16px;
  }
  .infoTabsMenu {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 4px;
    border-bottom: 1px solid var(--MH-Theme-Neutrals-Light, #e6e6e6);
  }
  .infoTab {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    padding: 6px 4px 6px 12px;
    margin-bottom: -1px;
    border: 1px solid transparent;
    border-radius: 6px 6px 0 0;
    cursor: pointer;
    font: var(--MH-Type-Body-Base);
    color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
    .editable {
      width: auto;
      margin-left: 0;
      padding: 2px 4px;
      field-sizing: content;
    }
  }
  .infoTab--active {
    background: #ffffff;
    border-color: var(--MH-Theme-Neutrals-Light, #e6e6e6);
    border-bottom-color: #ffffff;
    color: #1a1a1a;
  }
  .infoTabDelete,
  .infoTabAdd {
    border: 0;
    background: transparent;
    cursor: pointer;
    color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
    border-radius: 4px;
    &:hover {
      background: var(--MH-Theme-Neutrals-Lighter, #f3f3f3);
      color: #1a1a1a;
    }
  }
  .infoTabDelete {
    width: 22px;
    height: 22px;
    font-size: 16px;
    line-height: 1;
    opacity: 0;
  }
  .infoTab:hover .infoTabDelete,
  .infoTab--active .infoTabDelete {
    opacity: 1;
  }
  .infoTabAdd {
    padding: 6px 10px;
    margin-bottom: 4px;
    font: var(--MH-Type-Label-Base);
  }
  .infoTabContent {
    font: var(--MH-Type-Body-Base);
    min-height: 5em;
  }
  .infoTabsEmpty {
    margin: 0;
    font: var(--MH-Type-Body-Base);
    color: var(--MH-Theme-Neutrals-Medium, #a1a1a1);
  }

  /* The Participate button is shown, not used, in the preview */
  .studyContent {
    margin: 24px 0 0;
    padding: 0;
  }
  .controlBtns {
    pointer-events: none;
    margin-bottom: 0;
  }

  /* ---------- Side panel (mirrors the Study Builder's .sidepanel) ---------- */
  .settings {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    margin: 8px;
    padding: 0 16px 16px;
    overflow-y: auto;
    overflow-x: hidden;
    background: #ffffff;
    border: 1px solid #e6e6e6;
    border-radius: 12px;
    box-sizing: border-box;
    box-shadow: -4px 0px 7.5px rgba(0, 0, 0, 0.02);
  }
  .settingsPanelHeader {
    position: sticky;
    top: 0;
    z-index: 2;
    padding: 16px 0 12px;
    background: #ffffff;
    border-bottom: 1px solid var(--MH-Theme-Neutrals-Light, #e6e6e6);
    h1 {
      margin: 0;
      font: var(--MH-Type-Title-Large);
      letter-spacing: 0;
      color: var(--MH-Theme-Neutrals-Black, #171717);
    }
  }

  .studySettings {
    display: grid;
    gap: 12px;
    padding: 12px 0 8px;
    min-width: 0;
  }
  .settingsCard {
    display: grid;
    gap: 12px;
    padding: 20px;
    background: var(--MH-Theme-Neutrals-White, #ffffff);
    border: 1px solid var(--MH-Theme-Neutrals-Light, #e6e6e6);
    border-radius: 8px;
    min-width: 0;
  }
  .settingsSection {
    display: grid;
    gap: 16px;
    min-width: 0;
  }
  .settingsSectionHeader h2 {
    margin: 0;
    font: 500 18px/26px "Inter", sans-serif;
    letter-spacing: 0;
    color: var(--MH-Theme-Neutrals-Black, #171717);
  }
  .settingsSectionNote {
    margin: 0;
    font: 400 14px/20px "Inter", sans-serif;
    letter-spacing: 0;
    color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
  }
  .settingsField {
    display: grid;
    gap: 6px;
    min-width: 0;
  }
  .settingsFieldLabel {
    margin: 0;
    font: var(--MH-Type-Label-Large);
    letter-spacing: 0;
    color: var(--MH-Theme-Neutrals-Black, #171717);
  }

  /* CopyButton's label grid sizes to its text; let it shrink so the URL ellipsises */
  .studyUrlCopy {
    width: 100%;
    max-width: 100%;
    justify-content: flex-start;
    span {
      min-width: 0;
    }
  }
  .studyUrl {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .slugInput {
    display: flex;
    align-items: center;
    border: 1px solid #ced4da;
    border-radius: 8px;
    overflow: hidden;
    &:focus-within {
      border-color: var(--MH-Theme-Primary-Dark, #336f8a);
    }
    .slugPrefix {
      padding: 10px 0 10px 12px;
      font: var(--MH-Type-Body-Base);
      color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
    }
    input {
      flex: 1;
      min-width: 0;
      padding: 10px 12px 10px 2px;
      border: 0;
      font: var(--MH-Type-Body-Base);
      &:focus {
        outline: 0;
      }
    }
  }

  .settingsList {
    display: grid;
  }
  .settingsRow {
    display: grid;
    gap: 10px;
    padding: 16px 0;
    border-top: 1px solid var(--MH-Theme-Neutrals-Light, #e6e6e6);
    &:first-child {
      border-top: 0;
      padding-top: 0;
    }
    &:last-child {
      padding-bottom: 0;
    }
  }
  .settingsRowMain {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
  }
  .settingsRowText {
    display: grid;
    gap: 2px;
    min-width: 0;
  }
  .settingsRowTitle {
    font: var(--MH-Type-Label-Large);
    letter-spacing: 0;
    color: var(--MH-Theme-Neutrals-Black, #171717);
  }
  .settingsRowDesc {
    font: 400 14px/20px "Inter", sans-serif;
    letter-spacing: 0;
    color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
  }
`;

export const StyledCollectPage = styled.div`
  display: grid;
  width: 100%;
  overflow-y: auto;
  /* same canvas as the Project Board tab */
  background: #f7f9f8;
  padding: 24px 20px;
  box-sizing: border-box;
  align-content: start;
  .clickable {
    cursor: pointer;
  }
  .collectBoard {
    display: grid;
    max-width: 1600px;
    margin: 0;
    width: 100%;
    min-width: 0;
    justify-self: center;
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas:
      "header"
      "participants";
    grid-gap: 24px;
    align-content: baseline;

    .header {
      display: grid;
      grid-area: header;
      grid-gap: 10px;
    }
    .participants {
      grid-area: participants;
    }
    .noresponses {
    }

    /* the three header sections (share link, all data, data by task) are each
       a card, like the sections of the Project Board */
    .study {
      display: grid;
      grid-gap: 24px;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      align-items: stretch;

      & > div {
        display: grid;
        align-content: start;
        grid-gap: 12px;
        min-width: 0;
        background: var(--MH-Theme-Neutrals-White, #ffffff);
        border: 1.5px solid var(--MH-Theme-Neutrals-Light, #e6e6e6);
        border-radius: 8px;
        padding: 24px;
      }

      h3 {
        margin: 0;
        font: var(--MH-Type-Title-Base);
        letter-spacing: 0;
        color: var(--MH-Theme-Neutrals-Black, #171717);
      }
      p {
        margin: 0;
        font: var(--MH-Type-Body-Base);
        letter-spacing: 0;
        color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
      }

      .shareStudy {
        .studyLink {
          max-width: 100%;
        }
      }

      /* why a download card shows no download buttons */
      p.downloadEmpty {
        padding: 12px;
        background: var(--MH-Theme-Neutrals-Lighter, #f3f3f3);
        border-radius: 8px;
        font: var(--MH-Type-Body-Small, var(--MH-Type-Body-Base));
      }

      /* design system download buttons, stacked */
      .downloadOptions,
      .downloadButtons {
        justify-items: start;
      }
      .downloadButtons {
        display: grid;
        grid-gap: 12px;
      }
      .buttons {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        justify-content: start;
        align-items: center;
        margin-top: 4px;
      }
    }

    /* participants table: match the board's card border and radius */
    #collectTable {
      --ag-border-color: var(--MH-Theme-Neutrals-Light, #e6e6e6);
      --ag-wrapper-border-radius: 8px;
      --ag-header-background-color: var(--MH-Theme-Neutrals-Lighter, #f3f3f3);
      --ag-font-family: inherit;
      .ag-root-wrapper {
        border-width: 1.5px;
      }
      /* Stop a sideways trackpad scroll at the grid's edge, so it never
         reaches the browser's swipe-back gesture. */
      .ag-body-viewport,
      .ag-center-cols-viewport,
      .ag-body-horizontal-scroll-viewport {
        overscroll-behavior-x: contain;
      }
    }

    .searchArea {
      display: grid;

      span {
        font: var(--MH-Type-Label-Base);
        letter-spacing: 0;
        margin-bottom: 0.5rem;
      }
      input {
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
    }
    .participantsBoard {
      display: grid;
      margin: 0px 1rem;
      .tableHeader {
        display: grid;
        padding: 10px;
        grid-template-columns: repeat(auto-fit, minmax(100px, 1fr));
        grid-gap: 2rem;
        p {
          font: var(--MH-Type-Title-Small);
          letter-spacing: 0;
        }
      }
      .tableRow {
        display: grid;
        margin: 5px 0px;
        padding: 10px 10px;
        grid-template-columns: repeat(auto-fit, minmax(100px, 1fr));
        grid-gap: 2rem;
        background: white;
        align-items: center;
        .switcher {
          height: 2rem;
          display: grid;
          justify-items: start;
        }
      }

      .ui.toggle.checkbox input:checked ~ .box:before,
      .ui.toggle.checkbox input:checked ~ label:before {
        background-color: #007c70 !important;
      }
    }
  }
  .participantPage {
    display: grid;
    max-width: 1100px;
    margin: 0;
    width: 100%;
    justify-self: center;
    grid-template-columns: 1fr;
    grid-gap: 24px;
    align-content: baseline;
    .resultItem {
      display: grid;
      margin: 6px 0px;
      padding: 12px;
      grid-template-columns: repeat(auto-fit, minmax(30px, 1fr));
      background: var(--MH-Theme-Neutrals-White, #ffffff);
      border: 1px solid var(--MH-Theme-Neutrals-Light, #e6e6e6);
      border-radius: 8px;
    }
    .infoItem {
      display: grid;
      margin: 6px 0px;
      padding: 12px;
      grid-template-columns: repeat(auto-fit, minmax(100px, 1fr));
      background: var(--MH-Theme-Neutrals-White, #ffffff);
      border: 1px solid var(--MH-Theme-Neutrals-Light, #e6e6e6);
      border-radius: 8px;
    }
    .ui.toggle.checkbox input:checked ~ .box:before,
    .ui.toggle.checkbox input:checked ~ label:before {
      background-color: #007c70 !important;
    }
    .downloadArea {
      cursor: pointer;
    }
  }
`;

const loading = keyframes`
  from {
    background-position: 0 0;
  }

  to {
    background-position: 100% 100%;
  }
`;


export const StyledChatGPTPage = styled.div`
  display: grid;
  width: 100%;
  overflow-y: auto;
 
  .title {
    color: #000;
    text-align: center;
    font-style: normal;
    font: var(--MH-Type-Heading-Small);
    letter-spacing: 0;
  }

  .subtitle {
      color: #000;
      margin-left: 25%;
      margin-right: 25%;
      text-align: center;
      font-style: normal;
      font: var(--MH-Type-Body-Large);
      letter-spacing: 0;
      margin-top: 1rem;
      margin-bottom: 2rem;
  }

  .text {
      color: #000;
      margin-left: 10%;
      margin-right: 10%;
      text-align: center;
      font-style: normal;
      font: var(--MH-Type-Body-Large);
      letter-spacing: 0;
  }


  input.promptInput {
      text-align: center;
      display:block; 
      line-height: 3.75rem;
      margin: auto;
      border-radius: 5rem;
      border: 1px solid #ABABAB;
      background: #FFF;
      box-shadow: 0px 4px 12px 0px rgba(0, 0, 0, 0.07);
  }

  .row {
      display: flex;
      width: 100%;
  }

  .centered {
      display: block;
      margin-left: auto;
      margin-right: auto;
      justify-content: center;
      width: 20%;
      text-align: center;
  }

  .column {
      flex: 50%;
      flex-flow: column wrap;
      align-items: center;
  }

  .graph {
      display: block;
      margin-left: auto;
      margin-right: auto;
      margin-top: 30%;
      justify-content: center;
  }
  th, td {
      padding: 5px;
      border: 1px solid #ddd;
  }
  table {
      border-spacing: 0px;
  }
`;
