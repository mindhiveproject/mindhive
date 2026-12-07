import styled, { css } from "styled-components";

/** Keep overflow scroll behavior without showing scrollbars (Chrome / Firefox / legacy Edge). */
const hideScrollbars = css`
  scrollbar-width: none;
  -ms-overflow-style: none;
  &::-webkit-scrollbar {
    display: none;
    width: 0;
    height: 0;
  }
`;

/** Collapsible data layout panel (graph bar plot + statistical test axes under .selectorsStats) */
const barPlotDataFormatPanelStyles = css`
  .barPlotDataFormat {
    display: grid;
    grid-gap: 10px;
    min-width: 0;
    max-width: 100%;
  }
  .barPlotDataFormat__panel {
    display: grid;
    grid-gap: 12px;
    min-width: 0;
    max-width: 100%;
    padding-top: 2px;
    box-sizing: border-box;
  }
  .barPlotDataFormat__card {
    display: grid;
    grid-gap: 12px;
    padding: 12px 14px;
    border-radius: 12px;
    border: 1px solid #e6e6e6;
    background: #ffffff;
    min-width: 0;
    max-width: 100%;
    box-sizing: border-box;
  }
  .barPlotDataFormat__figureWrap {
    width: 70%;
    max-width: 100%;
    margin-left: auto;
    margin-right: auto;
    box-sizing: border-box;
  }
  .barPlotDataFormat__figure {
    display: block;
    width: 100%;
    height: auto;
    vertical-align: top;
  }
  .barPlotDataFormat__title {
    margin: 0;
    font: var(--MH-Type-Title-Base);
    letter-spacing: 0;
    color: #171717;
    display: -webkit-box;
    -webkit-line-clamp: 4;
    -webkit-box-orient: vertical;
    line-clamp: 4;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: normal;
    overflow-wrap: anywhere;
    word-break: break-word;
  }
  .barPlotDataFormat__desc {
    margin: 0;
    font: var(--MH-Type-Body-Base);
    letter-spacing: 0;
    color: #5d5763;
    overflow-wrap: break-word;
  }
  .barPlotDataFormat__slides {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    flex-wrap: wrap;
    font: var(--MH-Type-Body-Base);
    letter-spacing: 0;
    min-width: 0;
  }
  .barPlotDataFormat__slides img {
    flex-shrink: 0;
    margin-top: 1px;
  }
  .barPlotDataFormat__slides a {
    color: #7D70AD;
    text-decoration: underline;
    word-break: break-word;
  }
`;

export const StyledDataArea = styled.div`
  display: grid;
  grid-template-rows: minmax(0, 1fr);
  align-content: stretch;
  background: #f8f9f8;
  height: 100%;
  min-height: 0;
`;

export const StyledDataJournal = styled.div`
  display: grid;
  grid-template-rows: minmax(0, 1fr);
  align-content: stretch;
  height: 100%;
  min-height: 0;
`;

export const StyledSidebar = styled.div`
  display: flex;
  flex-direction: column;
  grid-gap: 10px;
  margin: 10px;
  font-style: normal;
  font: var(--MH-Type-Body-Base);
  letter-spacing: 0;
  border-radius: 16px;
  .navigationPanelHeader {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
    .collapsePanelBtn {
      display: flex;
      align-items: center;
      gap: 8px;
      justify-content: flex-start;
      .collapsePanelBtnIcon {
        opacity: 0.5;
      }
    }
  }
  .journals {
    display: grid;
    .journal {
      display: grid;
      grid-gap: 4px;
      margin-bottom: 20px;
      padding: 10px 12px;
      border-radius: 12px;
      border: 1px solid var(--MH-Theme-Neutrals-Light, #e6e6e6);
      background: #ffffff;
      box-sizing: border-box;
      transition: background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
    }
    .journal:not(.journal--selected):hover {
      background: var(--MH-Theme-Neutrals-Lighter, #f3f3f3);
      border-color: var(--MH-Theme-Neutrals-Medium, #a1a1a1);
      box-shadow: 2px 2px 8px rgba(0, 0, 0, 0.08);
    }
    .journal.journal--selected {
      border: 1.5px solid var(--MH-Theme-Neutrals-Light, #e6e6e6);
    }
    .journal.journal--selected:hover {
      background: #F6F9F8;
      border-color: var(--MH-Theme-Neutrals-Light, #e6e6e6);
    }
    .titleHeader {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      grid-gap: 8px;
      align-items: center;
    }
    .journalTitleButton {
      margin: 0;
      padding: 0;
      border: none;
      background: none;
      text-align: left;
      font: inherit;
      color: inherit;
      cursor: pointer;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      display: -webkit-box;
      -webkit-line-clamp: 4;
      -webkit-box-orient: vertical;
      line-clamp: 4;
      white-space: normal;
      overflow-wrap: anywhere;
      word-break: break-word;
    }
    .journalTitleButton:focus-visible {
      outline: 2px solid var(--MH-Theme-Primary-Dark, #336f8a);
      outline-offset: 2px;
      border-radius: 4px;
    }
    .title {
      font: var(--MH-Type-Label-Large);
      letter-spacing: 0;
      color: #888888;
      display: -webkit-box;
      -webkit-line-clamp: 4;
      -webkit-box-orient: vertical;
      line-clamp: 4;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: normal;
      overflow-wrap: anywhere;
      word-break: break-word;
    }
    .selectedTitle {
      font: var(--MH-Type-Label-Large);
      letter-spacing: 0;
      color: inherit;
      display: -webkit-box;
      -webkit-line-clamp: 4;
      -webkit-box-orient: vertical;
      line-clamp: 4;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: normal;
      overflow-wrap: anywhere;
      word-break: break-word;
    }
    .dataSourceRow {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      background: transparent;
      // padding: 8px 10px;
      width: 100%;
      max-width: 100%;
      box-sizing: border-box;
    }
    .dataSourceChips {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
    }
    .addActionsRow {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      margin: 8px 0;
    }
  }
  .workspaces {
    display: grid;
    grid-gap: 10px;
    margin: 10px 0px 10px 17px;

    font: var(--MH-Type-Label-Large);
    letter-spacing: 0;

    .titleLine {
      display: grid;
      grid-template-columns: auto 1fr;
      grid-gap: 8px;
      align-items: center;
    }

    .workspace {
      display: grid;
      cursor: pointer;
      font-weight: 400;
    }
    .selectedWorkspace {
      display: grid;
      color: #5d5763;
      cursor: pointer;
      font-weight: 700;

      .titleHeader {
        display: flex;
        flex-direction: row; 
        align-items: center; 
        justify-content: flex-start;
        gap: 8px; 
        width: 100%;

        .component {
          min-width: 0;
          flex: 1 1 0%;
          align-items: center;
        }
      }
      }
    }
  }
  
  .createJournalBtn,
  .addWorkspaceBtn,
  .addComponentBtn {
    display: flex;
    width: fit-content;
    justify-content: center;
    align-items: center;
    border-radius: 8px;

    > div > button,
    > button {
      transition: background-color 0.15s ease, box-shadow 0.15s ease;
    }

    &:hover > div > button,
    &:hover > button {
      background-color: #e8eeec !important;
      box-shadow: var(
        --MH-Theme-Elevation-Medium,
        0 1px 4px rgba(0, 0, 0, 0.08)
      );
    }
  }

  .component {
    display: grid;
    grid-template-columns: auto 1fr;
    grid-gap: 8px;
    align-items: center;
    width: 100%;
    padding: 4px 8px;
    border: none;
    background: transparent;
    border-radius: 6px;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
    transition: background-color 0.15s ease;

    .componentTitle {
      min-width: 0;
      overflow: visible;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    &:hover {
      background-color: #e8eeec;
    }

    &:focus-visible {
      outline: 2px solid #5b8def;
      outline-offset: 2px;
    }

    &.component--active {
      background-color: #e8eeec;
      font-weight: 600;
    }
  }

  .components {
    display: grid;
    grid-gap: 10px;
    margin: 15px 0px 10px 17px;

    font: var(--MH-Type-Label-Large);
    letter-spacing: 0;
  }
  /* Change the default styles of the Dropdown Menu */
  .menu {
    border-radius: 8px !important;
    box-shadow: 0px 4px 12px 0px rgba(0, 0, 0, 0.07) !important;
  }
  /* Add the styles to the Dropdown Item inside the menu */
  .menuItem {
    display: grid;
    grid-template-columns: auto 1fr;
    grid-gap: 12px;
    align-items: center;
    color: #000;
    font-style: normal;
    font: var(--MH-Type-Label-Base);
    letter-spacing: 0;
    cursor: pointer;
  }
  /* The button in the side menu */
  .menuButton {
    display: grid;
    text-align: center;
    padding: 11px 33px 11px 13px;
    border-radius: 8px;
    background: #fff;
    box-shadow: 0px 4px 12px 0px rgba(0, 0, 0, 0.07);
    color: #000000;
    cursor: pointer;
  }
`;

export const StyledTopNavigation = styled.div`
  display: grid;
  grid-template-columns: auto 1fr auto;
  grid-gap: 10px;
  height: 56px;
  align-content: center;
  align-items: center;
  border-bottom: 1px solid #e6e6e6;
  background: white;
  padding: 8px;
  /* Datasets area: tabs | Add dataset | library filters | actions on one
     row; the filters scroll horizontally instead of wrapping when narrow. */
  &.withDatasetScopes {
    grid-template-columns: auto auto minmax(0, 1fr) auto;
    .centerColumn {
      min-width: 0;
      display: flex;
      align-items: center;
      overflow-x: auto;
      padding: 0 4px;
      scrollbar-width: thin;
    }
    .datasetScopeNavWithAdd {
      display: flex;
      flex-wrap: nowrap;
      gap: 16px;
      align-items: center;
      min-width: 0;
    }
    .addDatasetNavBtn {
      flex-shrink: 0;
    }
    .datasetScopeNav {
      display: flex;
      flex-wrap: nowrap;
      gap: 12px;
      align-items: center;
      min-width: 0;
      white-space: nowrap;
    }
  }
  .buttons {
    display: flex;
    justify-content: flex-end;
    align-items: center;
    gap: 10px;
  }
  .topNavJournalActions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    justify-content: flex-end;
  }
  .canvaExportControl {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 4px;
    max-width: 220px;
  }
  .canvaExportMessage {
    margin: 0;
    font: var(--MH-Type-Body-Base);
    letter-spacing: 0;
    text-align: right;
  }
  .canvaExportMessageError {
    color: #b42318;
  }
  .canvaExportMessageWarn {
    color: #5d5763;
  }
  /* TopNav is under StyledDataWorkspace, not StyledDataJournal — mirror journal pill hovers here */
  .addWorkspaceBtn,
  .addComponentBtn {
    display: flex;
    width: fit-content;
    justify-content: center;
    align-items: center;
    border-radius: 8px;

    > div > button,
    > button {
      transition: background-color 0.15s ease, box-shadow 0.15s ease;
    }

    &:hover > div > button,
    &:hover > button {
      background-color: #e8eeec !important;
      box-shadow: var(
        --MH-Theme-Elevation-Medium,
        0 1px 4px rgba(0, 0, 0, 0.08)
      );
    }
  }
  .leftIconNav {
    padding-right: 10px;
    display: flex;
    align-items: center;
    gap: 0;
    border-right: 1px solid #e6e6e6;
    .leftNavChip {
      min-width: 120px;
      justify-content: center;
    }
  }
`;

export const StyledDataComponent = styled.div`
  display: grid;
  align-content: baseline;
  textarea {
    width: 100%;
    min-height: 100px;
    resize: vertical;
  }
  .buttons {
    display: grid;
    grid-template-columns: auto auto;
    grid-gap: 10px;
    justify-content: end;
    margin-bottom: 10px;
    .actionIcon {
      color: #336f8a;
      cursor: pointer;
      padding: 8px;
      border-radius: 8px;
      &:hover {
        background: #f4f8f7;
      }
    }
  }
  .menuItemThreeDiv {
    display: grid;
    grid-template-columns: 15px auto;
    grid-column-gap: 12px;
    grid-row-gap: 7px;
    max-width: 250px;
    align-items: center;
    color: #000;
    font-style: normal;
    font: var(--MH-Type-Label-Base);
    letter-spacing: 0;
    cursor: pointer;
  }
  .menuItem {
    display: grid;
    grid-template-columns: auto 1fr;
    grid-gap: 12px;
    align-items: center;
    color: #000;
    font-style: normal;
    font: var(--MH-Type-Label-Base);
    letter-spacing: 0;
    cursor: pointer;
  }
  .menuButton {
    padding: 11px 33px 11px 13px;
    border-radius: 8px;
    background: #fff;
    box-shadow: 0px 4px 12px 0px rgba(0, 0, 0, 0.07);
    color: #000000;
    cursor: pointer;
  }
  .menuItemDataStruct {
    display: grid;
    grid-template-columns: 350px;
    grid-template-rows: 200px auto;
    padding: 20px;
    grid-gap: 12px;
    align-items: start;
    font-style: normal;
    font: var(--MH-Type-Label-Base);
    letter-spacing: 0;
    cursor: pointer;
    .img {
      width: 100%;
      height: auto;
    }
    div {
      display: flex;
      justify-content: start;
      width: 350px;
    }
    h3 {
      font: var(--MH-Type-Title-Base);
      letter-spacing: 0;
      color: #007c70;
      margin: 0;
    }
    p {
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;
      width: auto;
      margin: 0 4;
      word-break: break-word;
      white-space: normal;
    }
  }
`;

export const StyledComponentEditor = styled.div`
  display: grid;
  align-content: baseline;
  // grid-gap: 10px;
  margin: 0;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  min-height: 0;
  box-sizing: border-box;
  overflow-x: hidden;
  height: 100%;
  align-self: stretch;
  & > * {
    min-width: 0;
  }
  .editorPanelBody {
    box-sizing: border-box;
    width: 100%;
    max-width: 100%;
    min-width: 0;
    background: #ffffff;
    // border-radius: 12px;
    border-top: 1px solid #e6e6e6;
    border-bottom: 1px solid #e6e6e6;
    margin: 0;
    padding: 8px;
    overflow-x: visible;
    overflow-y: visible;

    /* TipTap (paragraph panel): flush content chrome; one vertical scroller on this panel */
    .tiptapEditor {
      max-width: 100%;
      border-radius: 0;
      border-top: 1px solid #E6E6E6;
    }
    .editorContainer {
      margin-top: 0;
    }
    .tiptapEditorHost {
      max-width: 100%;
    }
    .tiptapEditor .ProseMirror {
      border: none;
      border-radius: 0;
      padding: 0;
      margin: 0;
      max-height: none;
      overflow-x: visible;
      overflow-y: visible;
    }

    .tiptapEditorHost {
      position: relative;
      width: 100%;
      min-width: 0;
      min-height: 5.5rem;
    }
    .tiptapEditorHost .tiptapEmptyInvite {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: flex-start;
      justify-content: flex-start;
      margin: 1rem 0 0 0;
      width: fit-content;
      height: fit-content;
      pointer-events: none;
      color: #5D5763;
      border: 1px solid #5D5763;
      background-color: #F6F9F8;
      border-radius: 12px;
      padding: 0.5rem 1rem;
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;
      font-style: italic;
    }
  }
  .datasetSourceSelect {
    padding: 12px 12px;
    box-sizing: border-box;
  }
  .editor-header {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: flex-start;
    gap: 12px;
    min-width: 0;
    margin: 08px;
    h2 {
      margin: 0;
      min-width: 0;
      flex: 1 1 auto;
      overflow-wrap: break-word;
      word-break: break-word;
    }
  }
  .editor-header .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .ui.tab {
    max-width: 100%;
  }
  .ui.menu {
    flex-wrap: wrap;
  }
  /* HypVis Variables tab: pane should fit the right rail; graph-dashboard CSS handles width */
  .graph .hypvis-tab-pane {
    overflow-x: hidden;
    -webkit-overflow-scrolling: touch;
    min-width: 0;
    max-width: 100%;
    box-sizing: border-box;
    padding: 1rem;
  }
  .outputArea {
    width: 100%; /* ← takes full available width */
    box-sizing: border-box; /* ← very important! includes padding + border in width */
    /* Optional but very useful improvements */
    padding: 0.75rem 1rem;
    border: 1px solid #d1d5db; /* gray-300 */
    border-radius: 0.375rem;
    font: var(--MH-Type-Body-Base);
    letter-spacing: 0;
    resize: vertical; /* or resize: none / both / horizontal */
    min-height: 80px;
    background-color: white;
  }
  /* globals.css or .module.css */
  .editor-wrapper {
    width: 100%;
    max-width: 100%;
    margin: 0;
    border: 1px solid #e6e6e6;
    // border-radius: 8px;
    /* overflow:visible — overflow:hidden clips Monaco’s transformed line DOM while scrolling */
    overflow: visible;
    // background: #fafbfc;
  }

  .editor-wrapper .data-journal-monaco-root {
    width: 100%;
    min-width: 0;
  }

  .editor-wrapper .data-journal-monaco-root > section {
    width: 100% !important;
  }

  /* Monaco uses a textarea for IME/keyboard; form/global textarea rules (min-height, resize,
     width:100%, borders) leak in and show a visible “ghost” box. Do not override Monaco’s
     inline position/size with !important — only reset inherited form chrome. */
  .editor-wrapper .monaco-editor textarea {
    resize: none !important;
    min-height: 0 !important;
    min-width: 0 !important;
    border-radius: 0 !important;
    border: 0 !important;
    padding: 0 !important;
    margin: 0 !important;
    box-shadow: none !important;
    background: transparent !important;
    outline: none !important;
  }

  .runCodeButton {
    display: grid;
    margin: 10px 0px !important;
  }

  .editor-wrapper .monaco-editor {
    width: 100% !important;
  }

  .editor-header {
    display: grid;
    grid-template-columns: auto 1fr auto;
    grid-gap: 8px;
    align-items: center;
    .editor-component-name-input {

      input {
        border: 1px solid #cccccc;
        border-radius: 10px;
        width: 100%;
        padding: 12px;
        &:focus {
          outline: 0;
          border-color: #69BBC4;
        }
      }
    }
    .editor-component-name {
      display: flex;
      flex-direction: row;
      grid-template-columns: auto 1fr;
      justify-content: space-between;
      align-items: center;
      border: 1px solid #d3e0e3;
      padding: 2px 8px 2px 16px;
      border-radius: 8px;
      background: white;
      cursor: pointer;
      .editor-component-title {
        min-width: 0;
        overflow: hidden;
        display: -webkit-box;
        -webkit-line-clamp: 4;
        -webkit-box-orient: vertical;
        line-clamp: 4;
        text-overflow: ellipsis;
        white-space: normal;
        word-break: break-word;
      }
    }
    .button {
      cursor: pointer;
    }
  }
`;

export const StyledDatasetsRoot = styled.div`
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  padding: 0 12px 12px;
  box-sizing: border-box;
  overflow-y: auto;

  .datasets {
    display: flex;
    flex-direction: column;
    min-height: 0;
  }

  /* Toolbar + scope description, pinned while the list scrolls. */
  .datasets-list-header {
    position: sticky;
    top: 0;
    z-index: 5;
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin: 0 0 20px;
    padding: 16px;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
  }

  .datasets-list-intro {
    margin: 0;
    width: 100%;
    font: var(--MH-Type-Body-Base);
    letter-spacing: 0;
    color: #4a5568;
  }

  .datasets-list-empty {
    margin: 0 0 16px;
    font: var(--MH-Type-Body-Base);
    letter-spacing: 0;
    color: #5d5763;
  }

  .datasets-list-empty--filtered {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
  }

  .datasets-list-more {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 16px;
    margin: 24px 0 8px;
    font: var(--MH-Type-Body-Base);
    color: #5d5763;
  }

  .add-dataset-row {
    display: flex;
    justify-content: flex-start;
    margin-top: 4px;
  }
`;

export const StyledComponentPanel = styled.div`
  display: grid;
  align-content: baseline;
  grid-gap: 10px;
  min-width: 0;
  width: 100%;
  box-sizing: border-box;
  .subtitle {
    font: var(--MH-Type-Title-Small);
    letter-spacing: 0;
    border-bottom: 1px solid lightgrey;
    padding-bottom: 5px;
  }
  .cards {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    grid-gap: 10px;
    margin: 8px 0 20px;
    width: 100%;

    /* Tooltip shrink-wraps by default; fill the 1fr track so titles wrap
       on the column, not on the 72px icon. */
    .DesignSystem-Tooltip-trigger,
    .DesignSystem-Tooltip-trigger--fill {
      width: 100%;
      max-width: 100%;
      display: flex;
      justify-content: center;
    }
  }
  .card {
    cursor: pointer;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
    align-items: start;
    justify-items: center;
    width: 100%;
    box-sizing: border-box;
    border: 1px solid transparent;
    border-radius: 16px;
    padding: 8px;
    transition: border-color 0.15s ease, box-shadow 0.15s ease;
    background: #fff;

    font: var(--MH-Type-Title-Base);
    letter-spacing: 0;
    text-align: center;

    &:hover {
      background: #F6F9F8;
      border: 1px solid #A1A1A1;
      box-shadow: 0px 1px 4px 0px #00000012;
    }
  }

  .cardImage {
    width: 72px;
    height: 72px;
    border-radius: 8px;
    border: 1px solid #D3E0E3;
    overflow: hidden;
    display: grid;
    place-items: center;
    background: #F6F9F8;
    padding: 4px 8px 4px 8px;

    img {
      width: 100%;
      height: 100%;
      object-fit: contain;
      object-position: center;
      display: block;
    }
  }

  .cardContent {
    min-width: 0;
    display: grid;
    gap: 0;
    align-content: start;
    justify-items: center;
  }

  .cardTitle {
    font: var(--MH-Type-Title-Base);
    letter-spacing: 0;
    color: #111827;
    max-width: 100%;
    text-align: center;
    overflow-wrap: break-word;
  }
`;

export const StyledDataWorkspace = styled.div`
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  align-content: baseline;
  background: #f8f9f8;
  gap: 10px;
  --dashboard-gap: 10px;
  /* Space between the left journal sidebar and the grid canvas when the sidebar is open */
  --left-panel-canvas-gap: 16px;
  --left-sidebar-width: 430px;

  .segment {
    border: none;
    background: none;
    box-shadow: none;
  }

  .datasets {
    display: grid;
    .datasetCard {
      display: grid;
    }
    .addDataset {
      display: grid;
    }
  }

  .dashboard {
    background: transparent;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr);
    gap: var(--dashboard-gap);
    align-content: stretch;
    flex: 1 1 auto;
    min-width: 0;
    min-height: 0;
    overflow: hidden;

    .dashboardMain {
      min-width: 0;
      min-height: 0;
      overflow: hidden;
      position: relative;
      display: grid;
      grid-template-rows: minmax(0, 1fr);
      gap: var(--dashboard-gap);
    }

    .openPanelBtnSlot {
      position: absolute;
      top: 10px;
      left: 10px;
      z-index: 3;
    }

    .openPanelBtn {
      cursor: pointer;
      padding: 16px;
      border-radius: 12px;
      background: white;
      border: 1px solid #e6e6e6;
      box-shadow: 2px 2px 8px 0px #0000001a;
    }

    /* Two-pane journal: flex row + container query so canvas width stays constant when rail collapses */
    .journalShell {
      position: relative;
      display: flex;
      flex-direction: row;
      align-items: stretch;
      align-self: stretch;
      min-width: 0;
      min-height: 0;
      width: 100%;
      height: 100%;
      max-height: 100%;
      overflow: hidden;
      box-sizing: border-box;
      gap: var(--left-panel-canvas-gap);
      container-type: inline-size;
      container-name: journal-shell;
    }

    .journalLeftRail {
      flex: 0 0 var(--left-sidebar-width);
      max-width: var(--left-sidebar-width);
      min-width: 0;
      /* Let the rail shrink inside the flex row so inner .sidebarModeBody can scroll */
      min-height: 0;
      max-height: 100%;
      height: 100%;
      overflow: hidden;
      display: grid;
      grid-template-rows: minmax(0, 1fr);
      box-sizing: border-box;
      background: white;
      border: 1px solid #e6e6e6;
      border-left: none;
      border-top-left-radius: 0;
      border-bottom-left-radius: 0;
      border-top-right-radius: 12px;
      border-bottom-right-radius: 12px;
      border-radius: 0 16px 0 0;
      box-shadow: none;
      transition:
        flex-basis 0.2s ease,
        max-width 0.2s ease,
        opacity 0.15s ease,
        border-color 0.15s ease;
    }

    &.noLeftSidebar .journalLeftRail {
      flex: 0 0 0;
      max-width: 0;
      min-width: 0;
      opacity: 0;
      pointer-events: none;
      border-color: transparent;
    }

    &.hasLeftSidebar .journalLeftRail {
      opacity: 1;
      pointer-events: auto;
    }

    .journalCanvasColumn {
      flex: 1 1 auto;
      min-width: 0;
      min-height: 0;
      max-height: 100%;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      box-sizing: border-box;
    }

    &.hasLeftSidebar .journalCanvasColumn {
      align-items: stretch;
    }

    &.noLeftSidebar .journalCanvasColumn {
      align-items: center;
      /* Gutters without shrinking journalShell — keeps cqi stable when rail toggles */
      margin-inline: 16px;
      overflow-x: hidden;
      overflow-y: auto;
      -webkit-overflow-scrolling: touch;
      ${hideScrollbars}
    }

    /* Width from full journal row (cqi), not remaining flex space — RGL does not resize when rail toggles */
    .journalShell .canvas {
      width: calc(
        100cqi - var(--left-sidebar-width) - var(--left-panel-canvas-gap)
      );
      max-width: 100%;

      flex: 1 1 0;
      min-height: 0;
      overflow-x: hidden;
      overflow-y: auto;
      scrollbar-width: none; /* Firefox */
      -ms-overflow-style: none; /* legacy Edge */

      &::-webkit-scrollbar {
        display: none; /* Chrome, Safari, Opera */
      }
    }
  }
  .sidebarModeShell {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    min-height: 0;
    height: 100%;
    overflow: hidden;
  }
  .sidebarModeHeader {
    position: sticky;
    top: 0;
    z-index: 2;
    background: #ffffff;
    border-bottom: 1px solid #e6e6e6;
    margin: 0;
    padding: 10px;
  }
  .navigationPanelHeader {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
    .collapsePanelBtn {
      display: flex;
      align-items: center;
      gap: 8px;
      justify-content: flex-start;
      .collapsePanelBtnIcon {
        opacity: 0.5;
      }
    }
  }
  .sidebarModeBody {
    min-height: 0;
    overflow-x: hidden;
    overflow-y: auto;
    scrollbar-width: none; /* Firefox */
    -ms-overflow-style: none; /* legacy Edge */

    &::-webkit-scrollbar {
      display: none; /* Chrome, Safari, Opera */
    }
  }
  .canvas {
    display: grid;
    width: 100%;
    min-width: 0;
    min-height: 0;
    box-sizing: border-box;

    background: white;
    // box-shadow: 2px 2px 8px 0px #0000001a;
    border: 1px solid #e6e6e6;
    border-radius: 12px;

    .widgetContainer {
      border-radius: 14px;
      border: 2px solid #F3F3F3;
      &:hover {
        outline: 4px solid #e6e6e6;
        outline-offset: 2px;
      }
    }

    .react-grid-placeholder {
      background: rgba(228, 223, 246, 0.45) !important;
      border: 2px solid #e4dff6 !important;
      border-radius: 14px !important;
      opacity: 1 !important;
    }

    .react-grid-item.react-draggable-dragging {
      z-index: 3 !important;
      border-radius: 14px;
      box-shadow: 0 0 0 3px rgba(228, 223, 246, 0.9) !important;
    }

    .react-grid-item.resizing {
      z-index: 3 !important;
      border-radius: 14px;
      box-shadow: 0 0 0 3px rgba(228, 223, 246, 0.9) !important;
    }

    .react-grid-item > .react-resizable-handle {
      width: 40px;
      height: 40px;
      padding: 0 !important;
      z-index: 4;
      background: none !important;
      background-image: none !important;
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.15s ease;
      transform: none !important;
    }

    .react-grid-item:hover > .react-resizable-handle,
    .react-grid-item:has(.active) > .react-resizable-handle,
    .react-grid-item.resizing > .react-resizable-handle {
      opacity: 1;
      pointer-events: auto;
    }

    .react-grid-item > .react-resizable-handle-w,
    .react-grid-item > .react-resizable-handle-e {
      margin-top: -16px;
    }

    .react-grid-item > .react-resizable-handle-n,
    .react-grid-item > .react-resizable-handle-s {
      margin-left: -16px;
    }

    /* Override react-grid-layout default grey SE corner on every handle */
    .react-grid-item > .react-resizable-handle::after {
      content: "";
      position: absolute;
      display: block;
      width: 14px;
      height: 14px;
      top: auto !important;
      right: auto !important;
      bottom: auto !important;
      left: auto !important;
      border: none !important;
      background: transparent !important;
      box-shadow: none;
    }

    .react-grid-item > .react-resizable-handle-se::after {
      right: 5px !important;
      bottom: 5px !important;
      border-right: 3px solid #A1A1A1 !important;
      border-bottom: 3px solid #A1A1A1 !important;
      border-bottom-right-radius: 8px;
    }

    .react-grid-item > .react-resizable-handle-sw::after {
      left: 5px !important;
      bottom: 5px !important;
      border-left: 3px solid #A1A1A1!important;
      border-bottom: 3px solid #A1A1A1 !important;
      border-bottom-left-radius: 8px;
    }

    .react-grid-item > .react-resizable-handle-ne::after {
      right: 5px !important;
      top: 5px !important;
      border-right: 3px solid #A1A1A1 !important;
      border-top: 3px solid #A1A1A1 !important;
      border-top-right-radius: 8px;
    }

    .react-grid-item > .react-resizable-handle-nw::after {
      left: 5px !important;
      top: 5px !important;
      border-left: 3px solid #0d3944 !important;
      border-top: 3px solid #0d3944 !important;
      border-top-left-radius: 8px;
    }

    /* Paragraph widget on grid: match panel TipTap — no inner ProseMirror box chrome; WidgetContent scrolls */
    .paragraph .tiptapEditor {
      max-width: 100%;
      border-radius: 0;
      
    }
    .paragraph .editorContainer {
      margin-top: 0;
    }
    .paragraph .tiptapEditorHost {
      max-width: 100%;
    }
    .paragraph .tiptapEditor .ProseMirror {
      border: none;
      border-radius: 0;
      padding: 0;
      margin: 0;
      max-height: none;
      overflow-x: visible;
      overflow-y: visible;
    }
  }
  .dashboard.noLeftSidebar .journalShell .canvas {
    flex: 0 0 auto;
    min-height: 100%;
    max-width: min(1380px, 100%);
    overflow-y: visible;
  }
  .graph {
    display: grid;
    min-width: 0;
    max-width: 100%;
    box-sizing: border-box;

    .displayContainer {
      display: grid;
      grid-template-columns: 2fr 1fr;
      grid-gap: 10px;
    }

    .graphContainer {
      display: grid;
    }

    .templates {
      display: grid;
      grid-template-columns: 1fr 1fr;
      grid-gap: 12px;
      margin: 0px 0px 40px 0px;
      .template {
        display: grid;
        grid-template-columns: 1fr 4fr;
        grid-gap: 13px;
        border-radius: 8px;
        border: 1px solid #e6e6e6;
        cursor: pointer;
        padding: 22px 40px 22px 23px;
        align-content: center;
        .text {
          display: grid;
          grid-gap: 0px;
          .title {
            color: #000;
            font-style: normal;
            font: var(--MH-Type-Title-Base);
            letter-spacing: 0;
          }
          .description {
            color: var(--gray-500666666, #666);
            font-style: normal;
            font: var(--MH-Type-Body-Base);
            letter-spacing: 0;
          }
        }
      }
    }

    .graphRenderContainer {
      display: grid;
      grid-template-columns: 1fr;
      grid-gap: 10px;
      justify-content: center;
      box-shadow: 0px 2px 20px 0px rgba(0, 0, 0, 0.07);
      border-radius: 8px;

      .dashboardContainer {
      }
    }
    .tableRenderContainer {
      display: grid;
      grid-template-columns: 1fr;
      justify-content: center;
      max-width: 100%;
      margin: 20px 0px;
    }
    .graphArea {
      display: grid;
      justify-content: center;
      max-height: 80vh;
    }
    .selectors {
      display: grid;
      margin: 0;
      padding: 8px;
      box-sizing: border-box;
      grid-gap: 12px;
      min-width: 0;
      max-width: 100%;
      .header {
        display: grid;
        grid-gap: 10px;
        grid-template-columns: auto 1fr;
        font: var(--MH-Type-Title-Large);
        letter-spacing: 0;
        margin: 10px 0px 10px 0px;
      }

      ${barPlotDataFormatPanelStyles}
    }
    .selectorsTestStats {
      display: grid;
      grid-gap: 12px;
    }
    .selectorsStats {
      margin: 0;
      padding: 8px clamp(10px, 3vw, 24px) 16px;
      box-sizing: border-box;
      display: grid;
      grid-gap: 16px;
      min-width: 0;
      max-width: 100%;

      .statTestDataFormatSummary {
        font: var(--MH-Type-Body-Base);
        letter-spacing: 0;
        color: #000000;
        min-width: 0;
        max-width: 100%;
      }
      .statTestDataFormatSummary p {
        margin: 0 0 8px 0;
      }
      .statTestDataFormatSummary p:last-child {
        margin-bottom: 0;
      }

      .statisticsAxesFormatControls {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-start;
        gap: 10px;
        min-width: 0;
        max-width: 100%;
      }
      .statisticsAxesFormatControls .barPlotDataFormat--buttonOnly {
        display: inline-flex;
        width: auto;
        max-width: 100%;
        flex: 0 1 auto;
        min-width: 0;
      }

      ${barPlotDataFormatPanelStyles}
    }
    .graphEditorFieldRow {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      max-width: 100%;
      min-width: 0;
      grid-gap: 10px;
      // border-radius: 12px;
      // border: 1px solid #e6e6e6;
      background: #fff;
      // box-shadow: 0 1px 2px rgba(0, 0, 0, 0.4);
      color: #171717;
      font: var(--MH-Type-Label-Base);
      letter-spacing: 0;
      .graphEditorFieldRow__label {
        background: transparent;
        color: #0D3944;
        font-weight: 600;
        // padding: 10px 12px 4px;
        min-width: 0;
        max-width: 100%;
        display: -webkit-box;
        -webkit-line-clamp: 4;
        -webkit-box-orient: vertical;
        line-clamp: 4;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: normal;
        overflow-wrap: anywhere;
        word-break: break-word;
      }
      .graphEditorFieldRow__control {
        min-width: 0;
        max-width: 100%;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        gap: 6px;
        .dropdown {
          border: 0;
        }
      }
    }
    .graphEditorNestedFields {
      display: grid;
      gap: 12px;
      min-width: 0;
      max-width: 100%;
    }
    .selectorLine {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      grid-gap: 12px;
      max-width: 100%;
      background: #fff;
      color: #171717;
      font: var(--MH-Type-Label-Base);
      letter-spacing: 0;
      .title {
        color: #0D3944;
        font-weight: 600;
        background: transparent;
        min-width: 0;
        max-width: 100%;
        display: -webkit-box;
        -webkit-line-clamp: 4;
        -webkit-box-orient: vertical;
        line-clamp: 4;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: normal;
        overflow-wrap: anywhere;
        word-break: break-word;
      }
      .select {
        min-width: 0;
        padding: 0;
        .dropdown {
          border: 0;
        }
        select {
          min-height: 44px;
          min-width: 0;
          width: 100%;
          max-width: 100%;
          box-sizing: border-box;
          overflow-wrap: anywhere;
          word-wrap: break-word;
          word-break: break-word;
        }
      }
    }
    .tabs {
      display: flex;
      flex-direction: column;
      gap: 8px;
      min-width: 0;
      max-width: 100%;
    }
    .tabs > .graph {
      min-width: 0;
      max-width: 100%;
    }
    .customTabs {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: center;
      gap: 8px;
      width: 100%;
      max-width: 100%;
      min-width: 0;
      box-sizing: border-box;
      /* .menu {
        display: grid;
        grid-template-columns: repeat(3, auto);
        grid-gap: 10px;
        padding: 10px;
        background: #f8f9f8;
        border-bottom: 1px solid #e6e6e6;
        .item {
          font-family: Inter;
          font-weight: 600;
          font-size: 14px;
          line-height: 20px;
          padding: 10px 20px;
          cursor: pointer;
          border-radius: 8px;
          color: #666;
          &.active {
            background: #336f8a;
            color: white;
            font-weight: 700;
          }
        }
      } */
      .item {
        font: var(--MH-Type-Title-Small);
        letter-spacing: 0;
        padding: 10px 20px;
        cursor: pointer;
        border-radius: 8px;
        color: #666;
        &.active {
          background: #336f8a;
          color: white;
          font-weight: 700;
        }
      }
    }
    .tabContent {
      min-width: 0;
      max-width: 100%;
      box-sizing: border-box;
      background: white;
      border-radius: 0 0 10px 10px;
      .styleLayoutContainer {
        display: grid;
        grid-gap: 10px;
        h3 {
          font: var(--MH-Type-Title-Base);
          letter-spacing: 0;
          color: #333;
        }
        p {
          font: var(--MH-Type-Body-Base);
          letter-spacing: 0;
          color: #666;
        }
      }
    }
    /* Monaco (code tab): do not hide scrollbars on the tab pane — it breaks the editor’s
       internal scroll layers and can make lines disappear while scrolling. */
    .tabContent:not(:has(.editor-wrapper)) {
      overflow-x: auto;
      ${hideScrollbars}
    }
    .tabContent:has(.editor-wrapper) {
      overflow-x: visible;
      overflow-y: visible;
    }
  }
  .graphDashboard {
    display: grid;
    margin: 0 0 8px 0;
    padding: 0 2px;
    box-sizing: border-box;
    min-width: 0;
    max-width: 100%;

    .header {
      display: grid;
      grid-gap: 10px;
      grid-template-columns: auto 1fr;
      font: var(--MH-Type-Title-Large);
      letter-spacing: 0;
      margin: 0px 0px 10px 0px;
    }
    .subheader {
      background: transparent;
      padding: 2px 2px 0;
      margin-top: 4px;
      font: var(--MH-Type-Label-Small);
      color: #6a6a6a;
      text-transform: uppercase;
      letter-spacing: 0.02em;
    }
    .subsection {
      display: grid;
      grid-gap: 8px;
      padding: 4px 0 8px;
    }
    .title {
      color: #666666;
    }
    .ranges {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      width: 100%;
      min-width: 0;
      box-sizing: border-box;
      input {
        flex: 1;
        min-width: 0;
      }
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
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;
      min-height: 44px;
      border: 1px solid #cccccc;
      border-radius: 10px;
      width: 100%;
      padding: 10px 12px;
      &:focus {
        outline: 0;
        border-color: #0D3944;
      }
    }

    .graphColorHexRow {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      width: 100%;
      padding: 4px 8px;
      min-width: 0;
      box-sizing: border-box;
      border-radius: 8px;
      border: 1px solid #e6e6e6;
      background: #FFFFFF;
    }
    .graphColorHexRowLabel {
      flex: 1;
      min-width: 120px;
      font: var(--MH-Type-Label-Base);
      letter-spacing: 0;
      color: #3f3f46;
    }
    .graphColorHexRowControls {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-shrink: 0;
    }
    .graphColorHexRowControls input[type="color"] {
      width: 48px;
      min-height: 40px;
      height: 40px;
      padding: 2px;
      cursor: pointer;
    }
    .graphColorHexRowReset {
      font: var(--MH-Type-Label-Base);
      letter-spacing: 0;
      padding: 8px 12px;
      border-radius: 8px;
      border: 1px solid #cccccc;
      background: #fff;
      cursor: pointer;
      color: #374151;
      &:hover:not(:disabled) {
        border-color: #0d3944;
        color: #0d3944;
      }
      &:disabled {
        opacity: 0.45;
        cursor: not-allowed;
      }
    }
    .graphColorHint {
      margin: 0.25rem 0 0;
      color: #666666;
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;
    }
    .graphColorResetAll {
      margin-top: 4px;
      font: var(--MH-Type-Label-Base);
      letter-spacing: 0;
      padding: 8px 12px;
      border-radius: 8px;
      border: 1px solid #cccccc;
      background: #f9fafb;
      cursor: pointer;
      &:hover {
        border-color: #0d3944;
        color: #0d3944;
      }
    }
  }

  .graph-dashboard {
    color: inherit;
    display: flex;
    box-sizing: border-box;
    width: 100%;
    max-width: 100%;
    min-width: 0;
    align-self: stretch;
    flex-direction: column;
    align-items: stretch;
    gap: 22px;

    border-radius: 16px;
    background: var(--Schemes-On-Primary, #fff);

    .ui.selection.dropdown {
      min-width: 0 !important;
      max-width: 100%;
    }

    .ui.selection.dropdown .text {
      min-width: 0;
      max-width: 100%;
      white-space: normal;
      overflow-wrap: anywhere;
      word-break: break-word;
    }

    .ui.multiple.selection.dropdown > .label,
    .ui.multiple.selection.dropdown .label {
      max-width: 100%;
      white-space: normal;
      overflow-wrap: anywhere;
      word-break: break-word;
    }

    .ui.selection.dropdown > .dropdown.icon {
      flex-shrink: 0;
    }

    input.input-box,
    input.input-box-number,
    textarea.input-box {
      font: var(--MH-Type-Body-Base);
      letter-spacing: 0;
    }

    .header {
      display: flex;
      justify-content: center;
      align-items: center;
      gap: 8px;

      .header-title {
        color: var(--MH-Theme-Tertiary-Dark, #0d3944);

        /* MH-Theme/title/base */
        font: var(--MH-Type-Title-Base);
        font-style: normal;
        letter-spacing: 0;
      }
    }

    .text-input {
      display: flex;
      box-sizing: border-box;
      min-width: 0;
      width: 100%;
      padding: 0px 10px;
      flex-direction: column;
      align-items: flex-start;
      gap: 8px;
      align-self: stretch;

      .header-text {
        color: var(--MH-Theme-Neutrals-Black, #171717);

        /* MH-Theme/body/small */
        font: var(--MH-Type-Body-Base);
        font-style: normal;
        letter-spacing: 0;
        display: -webkit-box;
        -webkit-line-clamp: 4;
        -webkit-box-orient: vertical;
        line-clamp: 4;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: normal;
        max-width: 100%;
        overflow-wrap: anywhere;
        word-break: break-word;
      }

      .input-box {
        display: flex;
        box-sizing: border-box;
        min-width: 0;
        width: 100%;
        min-height: 40px;
        padding: 4px 16px;
        justify-content: flex-end;
        align-items: center;
        gap: 10px;
        align-self: stretch;

        border-radius: 8px;
        border: 1px solid var(--MH-Theme-Neutrals-Light, #e6e6e6);
      }

      .input-box-number {
        display: flex;
        height: 40px;
        padding: 4px 16px;
        justify-content: flex-end;
        align-items: center;
        gap: 10px;

        border-radius: 8px;
        border: 1px solid var(--MH-Theme-Neutrals-Light, #e6e6e6);
      }
    }

    .parameter-panel {
      display: flex;
      box-sizing: border-box;
      min-width: 0;
      width: 100%;
      flex-direction: column;
      align-items: flex-start;
      gap: 16px;
      align-self: stretch;

      .header {
        display: flex;
        padding: 8px 10px;
        justify-content: space-between;
        align-items: center;
        align-self: stretch;

        border-bottom: 1px solid var(--Schemes-On-Secondary-Container, #4a4459);

        .header-title {
          color: var(--MH-Theme-Neutrals-Black, #171717);

          /* MH-Theme/title/base */
          font: var(--MH-Type-Title-Base);
          font-style: normal;
          letter-spacing: 0;
        }
      }
    }

    .button-panel {
      display: flex;
      flex-wrap: wrap;
      padding: 3px 10px;
      align-items: center;
      gap: 10px;
      width: 100%;
      box-sizing: border-box;

      .clipboard-copy-button {
        display: flex;
        padding: 3px 10px;
        align-items: center;
        gap: 10px;

        border-radius: 4px;
        background: var(--MH-Theme-Primary-Lighter, #f4f8f7);
      }

      .clipboard-fig-copy-button {
        display: flex;
        padding: 3px 10px;
        align-items: center;
        gap: 10px;

        border-radius: 4px;
        background: var(--MH-Theme-Neutrals-Lighter, #f3f3f3);
      }

      .clipboard-AI-copy-button {
        display: flex;
        padding: 3px 10px;
        align-items: center;
        gap: 10px;

        border-radius: 4px;
        background: var(--MH-Theme-Accent-Light, #fdf2d0);
      }
    }

    .hypvis-corr-field {
      box-sizing: border-box;
      width: 100%;
      padding: 0px 10px;
    }

    .hypvis-corr-note {
      margin: 0;
      padding: 0px 10px;
      color: var(--MH-Theme-Neutrals-Dark, #625b71);
    }
    .hypvis-corr-note--warning {
      color: var(--MH-Theme-Warning-Dark, #8a4b0f);
    }

    .hypvis-corr-preview {
      box-sizing: border-box;
      width: calc(100% - 20px);
      margin: 0px 10px;
      padding: 12px 16px;
      border-radius: 8px;
      background: var(--MH-Theme-Primary-Lighter, #f4f8f7);
      color: var(--MH-Theme-Neutrals-Black, #171717);
      overflow-wrap: anywhere;
    }

    .fill-in-the-blanks {
      display: flex;
      padding: 0px 10px;
      align-items: center;
      align-content: center;
      gap: 10px 6px;
      align-self: stretch;
      flex-wrap: wrap;

      .text {
        color: var(--MH-Theme-Neutrals-Black, #171717);

        /* Smaller than body/base so a hypothesis sentence wraps less. */
        font: 400 14px/20px "Inter", sans-serif;
        font-style: normal;
        letter-spacing: 0;
      }

      /* One blank = a DesignSystem DropdownSelect (portaled, so never clipped). */
      .a-blank {
        display: inline-flex;
        flex: 0 1 auto;
        min-width: 120px;
        max-width: 100%;

        .DesignSystem-DropdownSelect {
          min-width: 120px;
        }

        .DesignSystem-DropdownSelect-trigger--default {
          padding: 6px 10px;
          gap: 4px;
          font-size: 13px;
          line-height: 18px;
        }
      }
    }

    .ranks-grid-l1 {
      display: flex;
      padding: 0px 8px;
      flex-direction: column;
      justify-content: center;
      align-items: flex-start;
      gap: 4px;
      align-self: stretch;
    }

    .fill-in-ranks {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      align-self: stretch;
      min-width: 0;

      input[type="range"] {
        min-width: 120px;
        flex: 1 1 160px;
        max-width: 100%;
      }

      .text {
        color: var(--MH-Theme-Neutrals-Black, #171717);

        /* MH-Theme/body/small */
        font: var(--MH-Type-Body-Base);
        font-style: normal;
        letter-spacing: 0;
      }

      /* One blank = a DesignSystem DropdownSelect (portaled, so never clipped). */
      .a-blank {
        display: inline-flex;
        flex: 0 1 auto;
        min-width: 160px;
        max-width: 100%;

        .DesignSystem-DropdownSelect {
          min-width: 160px;
        }
      }
    }
  }

  .addNewChapter {
    display: flex;
    height: 40px;
    padding: 8px 24px;
    justify-content: center;
    align-items: center;
    gap: 8px;
    border-radius: 100px;
    border: 1px solid var(--MH-Theme-Primary-Dark, #336f8a);
  }
`;

export const StyledDatasetGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 20px;
  margin-bottom: 30px;
`;

// Search + filters above the dataset list. A fixed row height and fixed
// field widths keep the list from shifting when the filters show or hide.
export const StyledDatasetsToolbar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 42px;
  margin: 0;

  .datasets-toolbar-search {
    flex: 1 1 360px;
    min-width: 220px;
  }

  .datasets-toolbar-filter {
    flex: 0 0 220px;
    min-width: 0;
  }
`;

// Placeholder card shown while the list loads; same box as a dataset card.
export const StyledDatasetCardSkeleton = styled.div`
  background: #ffffff;
  border-radius: 12px;
  border: 1px solid #eceef2;
  padding: 18px 20px;
  min-height: 120px;
  box-sizing: border-box;

  .bar {
    height: 14px;
    border-radius: 6px;
    background: #eef0f4;
    margin-bottom: 14px;
    animation: datasetSkeletonPulse 1.2s ease-in-out infinite;
  }
  .bar--title {
    width: 60%;
    height: 18px;
    margin-bottom: 22px;
  }
  .bar--short {
    width: 40%;
  }

  @keyframes datasetSkeletonPulse {
    0%,
    100% {
      opacity: 1;
    }
    50% {
      opacity: 0.5;
    }
  }
`;

export const StyledDatasetCard = styled.div`
  background: #ffffff;
  border-radius: 12px;
  border: 1px solid #eceef2;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.06);
  padding: 18px 20px;
  transition: box-shadow 0.18s ease-out, transform 0.18s ease-out,
    border-color 0.18s ease-out;
  cursor: pointer;

  &:hover {
    border-color: #d8dde5;
    box-shadow: 0 6px 16px rgba(15, 23, 42, 0.08);
    transform: translateY(-1px);
  }

  &:hover .dataset-actions,
  &:focus-within .dataset-actions {
    opacity: 1;
    pointer-events: auto;
  }

  .dataset-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 12px;
    margin-bottom: 14px;
  }

  .dataset-title {
    font: var(--MH-Type-Title-Base);
    letter-spacing: 0;
    color: #1f2937;
    margin: 0;
    flex: 1;
    word-break: break-word;
  }

  .dataset-actions {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.15s ease-out;
  }

  .dataset-meta {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .dataset-badges {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
  }

  .dataset-info {
    display: flex;
    gap: 8px;
    font: var(--MH-Type-Body-Base);
    letter-spacing: 0;
    color: #6b7280;
  }

  .author {
    font-weight: 500;
  }

  .updated {
    color: #9ca3af;
  }
`;

export const StyledDatasetView = styled.div`
  .dataset-view-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 20px;
    padding-bottom: 10px;
    border-bottom: 1px solid #e6e6e6;

    h2 {
      margin: 0;
      font: var(--MH-Type-Heading-Small);
      letter-spacing: 0;
      color: #333;
    }

    .header-actions {
      display: flex;
      gap: 10px;
    }

    .refresh-btn,
    .close-btn {
      background: #336f8a;
      color: white;
      border: none;
      padding: 8px 16px;
      border-radius: 6px;
      cursor: pointer;
      font: var(--MH-Type-Label-Base);
      letter-spacing: 0;

      &:hover {
        background: #2a5a6f;
      }
    }

    .close-btn {
      background: #ff4d4d;

      &:hover {
        background: #cc0000;
      }
    }
  }

  .dataset-tabs {
    display: flex;
    gap: 0;
    margin-bottom: 20px;
    border-bottom: 1px solid #e6e6e6;

    .tab-btn {
      background: none;
      border: none;
      padding: 12px 24px;
      cursor: pointer;
      font: var(--MH-Type-Title-Small);
      letter-spacing: 0;
      color: #666;
      border-bottom: 2px solid transparent;
      transition: all 0.2s ease;

      &:hover {
        color: #336f8a;
      }

      &.active {
        color: #336f8a;
        border-bottom-color: #336f8a;
      }
    }
  }

  .dataset-content {
    min-height: 400px;
  }

  .preview-container,
  .data-container,
  .settings-container {
    h4 {
      font: var(--MH-Type-Title-Large);
      letter-spacing: 0;
      margin-bottom: 15px;
      color: #333;
    }
  }

  .table-container {
    overflow-x: auto;
    border-radius: 8px;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);

    table {
      width: 100%;
      border-collapse: collapse;
      background: white;

      th,
      td {
        padding: 12px;
        text-align: left;
        border-bottom: 1px solid #e6e6e6;
        font: var(--MH-Type-Label-Base);
        letter-spacing: 0;
      }

      th {
        background: #f8f9f8;
        font-weight: 600;
        color: #333;
        position: sticky;
        top: 0;
      }

      tr:hover {
        background: #f8f9f8;
      }

      tbody tr:last-child td {
        border-bottom: none;
      }
    }
  }

  .row-count {
    margin-top: 10px;
    font: var(--MH-Type-Body-Base);
    letter-spacing: 0;
    color: #666;
    font-style: italic;
  }

  .settings-container {
    pre {
      background: #f8f9f8;
      padding: 16px;
      border-radius: 8px;
      /* monospace exception: raw JSON dump, keep the browser's default <pre> monospace family */
      font-size: 12px;
      line-height: 16px;
      overflow-x: auto;
      white-space: pre-wrap;
      word-wrap: break-word;
    }
  }

  .dataset-footer {
    margin-top: 20px;
    padding-top: 15px;
    border-top: 1px solid #e6e6e6;
    font: var(--MH-Type-Body-Base);
    letter-spacing: 0;
    color: #666;
  }
`;

export const StyledDataSourceLabels = styled.span`
  font: var(--MH-Type-Label-Small);
  letter-spacing: 0;
  color: #336f8a;
  margin-left: 8px;
`;

export const StyledTableEditor = styled.div`
  box-sizing: border-box;
  width: 100%;
  max-width: 100%;
  min-width: 0;

  .tableEditorTitle {
    margin-top: 0;
    margin-bottom: 0.25rem;
    font: var(--MH-Type-Title-Large);
    letter-spacing: 0;
    color: #000000;
  }

  .tableEditorDescription,
  .tableEditorEmptyState {
    margin-top: 0;
    margin-bottom: 0.75rem;
    font: var(--MH-Type-Body-Base);
    letter-spacing: 0;
    color: #666666;
  }

  .tableEditorSearchInput,
  .tableEditorNumericInput {
    width: 100%;
    max-width: 100%;
    font: var(--MH-Type-Label-Base);
    letter-spacing: 0;
    color: #000000;
    border: 1px solid #cccccc;
    border-radius: 10px;
    padding: 10px 12px;
    box-sizing: border-box;
  }

  .tableEditorSearchInput {
    margin-bottom: 0.75rem;
  }

  .tableEditorActions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin-bottom: 0.75rem;
  }

  .tableEditorActionButton {
    height: 32px;
    padding: 6px 12px;
  }

  .tableEditorRows {
    display: grid;
    gap: 0.5rem;
    min-width: 0;
  }

  .tableEditorRow {
    border: 1px solid #e6e6e6;
    border-radius: 10px;
    padding: 0.65rem 0.75rem;
    box-sizing: border-box;
    min-width: 0;
    width: 100%;
  }

  .tableEditorRowHeader {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    min-width: 0;
    width: 100%;
  }

  .tableEditorRowLabel {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin: 0;
    min-width: 0;
    flex: 1 1 auto;
    font: inherit;
    color: inherit;
  }

  .tableEditorRowName {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font: var(--MH-Type-Body-Base);
    letter-spacing: 0;
    color: #000000;
  }

  .tableEditorFilterChip {
    flex: 0 0 auto;
    height: 32px;
    max-width: 100%;
  }

  .tableEditorFiltersPanel {
    margin-top: 0.6rem;
    padding-top: 0.6rem;
    border-top: 1px solid #f0f0f0;
    min-width: 0;
  }

  .tableEditorRangeGrid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.5rem;
    min-width: 0;
  }

  .tableEditorFieldLabel {
    margin-bottom: 0.25rem;
    font: var(--MH-Type-Body-Base);
    letter-spacing: 0;
    color: #6a6a6a;
  }
`;
