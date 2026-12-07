import styled from "styled-components";

export const StyledDatasetView = styled.div`
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;

  /* Spacing rule: containers (.dataset-content, .left-panel) only set the gap
     between cards; each card (.datasetCard, .right-panel) owns its padding. */
  .dataset-content {
    display: flex;
    flex: 1;
    min-height: 0;
    width: 100%;
    gap: 12px;
    overflow: hidden;
  }

  .left-panel {
    display: flex;
    flex-direction: column;
    gap: 12px;
    width: 40%;
    min-width: 320px;
    max-width: 480px;
    min-height: 0;

    .datasetCard {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 16px;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      box-sizing: border-box;
      min-width: 0;
    }

    .datasetCard--header {
      flex: 0 0 auto;
    }

    /* Scrolls on its own; the search stays pinned at its top. */
    .datasetCard--variables {
      flex: 1 1 auto;
      min-height: 0;
      overflow-y: auto;
      padding-top: 0;
      scrollbar-width: thin;
    }

      .header {
        display: grid;
        grid-template-columns: auto 1fr;
        align-items: center;
        gap: 12px;
        padding-bottom: 12px;
        border-bottom: 1px solid #e0e0e0;

        .header-icon {
          width: 24px;
          height: 24px;
          flex-shrink: 0;
        }

        .header-title {
          font: var(--MH-Type-Title-Large);
          letter-spacing: 0;
          color: #1e293b;
          margin: 0;
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .metaStrip {
          grid-column: 1 / -1;
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 6px;
          margin-top: 2px;
        }
      }


      .toolbar {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;

        /* The add-notes icon is drawn dark; white on the filled button. */
        .toolbarIcon--onFilled {
          filter: brightness(0) invert(1);
        }
      }

      .variables-global-search {
        position: sticky;
        top: 0;
        z-index: 2;
        margin: 0 -16px;
        padding: 16px 16px 4px;
        background: #ffffff;
      }

      .variables-global-search__input {
        width: 100%;
        box-sizing: border-box;
        padding: 8px 12px;
        border-radius: 8px;
        border: 1.5px solid #e0e0e0;
        background: #ffffff;
        color: #1e293b;
        font: var(--MH-Type-Body-Base);
        letter-spacing: 0;
        min-width: 0;
        transition: border-color 0.15s ease, box-shadow 0.15s ease;

        &::placeholder {
          color: #A1A1A1;
        }

        &:focus {
          outline: none;
          border-color: var(--MH-Theme-Primary-Dark, #336f8a);
          box-shadow: 0 0 0 2px rgba(51, 111, 138, 0.15);
        }
      }

      .variables-section {
        display: flex;
        flex-direction: column;
        gap: 8px;

        .section-header {
          font: var(--MH-Type-Title-Base);
          letter-spacing: 0;
          color: #1e293b;
          margin-bottom: 4px;
          padding: 12px;
          border: 1px solid #e0e0e0;
          border-radius: 8px;
          background: #F3F3F3;
        }

        .variables {
          display: grid;
          gap: 0.5rem;
          min-width: 0;
        }

        .variables-section__searchEmpty {
          font: var(--MH-Type-Body-Base);
          letter-spacing: 0;
          color: #64748b;
          padding: 8px 4px;
        }

        .variableRow {
          border: 1px solid #e6e6e6;
          border-radius: 10px;
          padding: 4px 4px 4px 4px;
          background: #ffffff;
          box-sizing: border-box;
          min-width: 0;
          width: 100%;
          transition: background-color 0.15s ease, border-color 0.15s ease;

          &.hidden {
            opacity: 0.7;
            background: #f8fafc;
          }
        }

        .variableRowHeader {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.5rem;
          min-width: 0;
          width: 100%;
        }

        .variableRowLabel {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          margin: 0;
          min-width: 0;
          flex: 1 1 auto;
        }

        .variableRowName {
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          font: var(--MH-Type-Body-Base);
          letter-spacing: 0;
          color: #000000;
        }

        /* Name as a button (focusable rows): reset to look like text. */
        button.variableRowName {
          flex: 1 1 auto;
          padding: 0;
          border: none;
          background: none;
          text-align: left;
          cursor: inherit;
          border-radius: 4px;

          &:focus-visible {
            outline: 2px solid var(--MH-Theme-Primary-Dark, #336f8a);
            outline-offset: 2px;
          }
        }

        .variableRow--focusable {
          cursor: pointer;

          &:hover {
            border-color: #c4c4c4;
            background: #f8fafc;
          }
        }

        .DesignSystem-IconButton-Icon img {
          width: 20px;
          height: 20px;
        }

        .variableRowActions {
          display: flex;
          align-items: center;
          gap: 4px;
          flex: 0 0 auto;
        }
      }

      .ui.accordion {
        .title {
          .task {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            font: var(--MH-Type-Title-Small);
            letter-spacing: 0;
            color: #1e293b;
            border: 1.5px solid #F3F3F3;
            border-radius: 8px;
            background: #F6F9F8;
            margin-left: 8px;
            padding: 8px;

            .ui.icon {
              color: #666666;
            }

            .title {
              font-weight: 600;
            }

            .subtitle {
              font: var(--MH-Type-Body-Base);
              letter-spacing: 0;
              color: #666666;
            }
          }
        }

        .content {
          padding: 8px;
        }
      }
  }

  .right-panel {
    flex: 1;
    min-width: 0;
    /* No card: the grid fills the space; only the corners match the cards. */
    overflow: hidden;
    border-radius: 12px;

    &::-webkit-scrollbar {
      display: none;
    }

    .datasetEmpty {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      justify-content: center;
      min-height: 100%;
      box-sizing: border-box;
      padding: 32px 24px;
      background: #ffffff;
      gap: 8px;
    }

    .datasetEmptyTitle {
      margin: 0;
      font-family: "Inter", sans-serif;
      font-size: 16px;
      font-weight: 700;
      color: var(--MH-Theme-Primary-Dark, #336f8a);
    }

    .datasetEmptyBody {
      margin: 0;
      max-width: 36rem;
      font-family: Inter, sans-serif;
      font-size: 14px;
      line-height: 1.5;
      color: #5d5763;
    }

    .ag-theme-quartz {
      --ag-font-family: "Inter", sans-serif;
      --ag-font-size: 14px;
      --ag-header-background-color: #f8fafc;
      --ag-header-foreground-color: #1e293b;
      --ag-border-color: #e0e0e0;
      --ag-row-hover-color: #f1f5f9;
      --ag-background-color: #ffffff;
      /* Flash when a variable row focuses its column (Table.js focusColumn). */
      --ag-value-change-value-highlight-background-color: var(--MH-Theme-Tertiary-Light, #F6F9F8);
      height: 100%;
      width: 100%;
      --ag-wrapper-border-radius: 12px;
      border-radius: 12px;

      .ag-header-cell {
        transition: background-color 300ms ease-out;
      }
      .ag-header-cell.columnFocusFlash {
        background-color: var(--MH-Theme-Tertiary-Light, #F6F9F8);
        transition: none;
      }
      @media (prefers-reduced-motion: reduce) {
        .ag-header-cell {
          transition: none;
        }
      }

      /* Stop a sideways trackpad scroll at the grid's edge, so it never
         reaches the browser's swipe-back gesture. */
      .ag-body-viewport,
      .ag-center-cols-viewport,
      .ag-body-horizontal-scroll-viewport {
        overscroll-behavior-x: contain;
      }

      // .ag-body-vertical-scroll-viewport,
      // .ag-body-horizontal-scroll-viewport,
      // .ag-center-cols-viewport,
      // .ag-body-viewport {
      //   scrollbar-width: none;
      //   -ms-overflow-style: none;
      // }

      // .ag-body-vertical-scroll-viewport::-webkit-scrollbar,
      // .ag-body-horizontal-scroll-viewport::-webkit-scrollbar,
      // .ag-center-cols-viewport::-webkit-scrollbar,
      // .ag-body-viewport::-webkit-scrollbar {
      //   width: 0;
      //   height: 0;
      //   display: none;
      // }
    }
  }

  @media (max-width: 1200px) {
    .left-panel {
      width: 35%;
      min-width: 280px;
    }
  }

  @media (max-width: 1024px) {
    .dataset-content {
      flex-direction: column;
    }

    .left-panel {
      width: 100%;
      max-width: none;
      max-height: 40vh;
    }
  }
`;
