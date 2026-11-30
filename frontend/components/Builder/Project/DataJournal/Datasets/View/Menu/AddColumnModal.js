"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import styled from "styled-components";
import clsx from "clsx";
import useTranslation from "next-translate/useTranslation";

import Modal from "../../../../../../DesignSystem/Modal";
import Button from "../../../../../../DesignSystem/Button";
import {
  ContentPasteGoIcon,
  DatabaseRecodeIcon,
  DatabaseReverseIcon,
  TableChartViewIcon,
} from "../../../../../../DesignSystem/Icons";

import Copy, { canSubmitCopy } from "./Operations/Copy";
import Compute, { canSubmitCompute } from "./Operations/Compute";
import Reverse, { canSubmitReverse } from "./Operations/Reverse";
import Recode, { canSubmitRecode } from "./Operations/Recode";
import { M } from "./Operations/Field";

const OPERATIONS = [
  {
    type: "copy",
    Icon: ContentPasteGoIcon,
    labelKey: "dataJournal.datasetMenu.operations.copyExisting",
    defaultLabel: "Copy existing variable",
    defaultDescription: "Duplicate a column under a new name.",
    Pane: Copy,
    canSubmit: canSubmitCopy,
  },
  {
    type: "compute",
    Icon: TableChartViewIcon,
    labelKey: "dataJournal.datasetMenu.operations.computeNew",
    defaultLabel: "Compute new variable",
    defaultDescription: "Combine columns with arithmetic or an average.",
    Pane: Compute,
    canSubmit: canSubmitCompute,
  },
  {
    type: "reverse",
    Icon: DatabaseReverseIcon,
    labelKey: "dataJournal.datasetMenu.operations.reverseScore",
    defaultLabel: "Reverse score",
    defaultDescription: "Flip a scale so high scores become low.",
    Pane: Reverse,
    canSubmit: canSubmitReverse,
  },
  {
    type: "recode",
    Icon: DatabaseRecodeIcon,
    labelKey: "dataJournal.datasetMenu.operations.recodeVariable",
    defaultLabel: "Recode a variable",
    defaultDescription: "Replace each value of a column with a new one.",
    Pane: Recode,
    canSubmit: canSubmitRecode,
  },
];

const EMPTY_INPUTS = {};

const StyledBody = styled.div`
  display: grid;
  grid-template-columns: 240px minmax(0, 1fr);
  gap: 24px;
  height: 100%;
  min-height: 0;
  color: var(--MH-Theme-Neutrals-Black, #171717);

  .AddColumnModal-Rail {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin: 0;
    padding: 0 16px 0 0;
    list-style: none;
    border-right: 1px solid var(--MH-Theme-Neutrals-Light, #e6e6e6);
    overflow-y: auto;
  }

  .AddColumnModal-RailItem {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    width: 100%;
    padding: 10px 12px;
    border: none;
    border-radius: 8px;
    background: transparent;
    color: var(--MH-Theme-Neutrals-Black, #171717);
    text-align: left;
    cursor: pointer;
    transition: background-color 0.15s ease;

    .AddColumnModal-RailIcon {
      flex-shrink: 0;
      color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
    }

    &:hover {
      background: var(--MH-Theme-Neutrals-Lighter, #f3f3f3);
    }

    &:focus-visible {
      outline: 2px solid var(--MH-Theme-Primary-Dark, #336f8a);
      outline-offset: 2px;
    }
  }

  .AddColumnModal-RailItem--selected,
  .AddColumnModal-RailItem--selected:hover {
    background: var(--MH-Theme-Primary-Light, #def8fb);
    color: var(--MH-Theme-Primary-Dark, #336f8a);

    .AddColumnModal-RailIcon {
      color: var(--MH-Theme-Primary-Dark, #336f8a);
    }
  }

  .AddColumnModal-RailText {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .AddColumnModal-RailDescription {
    color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
  }

  .AddColumnModal-Pane {
    display: flex;
    flex-direction: column;
    gap: 16px;
    min-width: 0;
    min-height: 0;
  }

  .AddColumnModal-PaneTitle {
    margin: 0;
    flex-shrink: 0;
  }

  .AddColumnModal-PaneScroll {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 2px 4px 2px 2px;
  }
`;

export default function AddColumnModal({
  open,
  onClose,
  data,
  variables,
  updateDataset,
}) {
  const { t } = useTranslation("builder");
  const [selectedType, setSelectedType] = useState("copy");
  const [inputs, setInputs] = useState(EMPTY_INPUTS);
  const submitRef = useRef(null);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const reset = useCallback(() => {
    setInputs(EMPTY_INPUTS);
    setSelectedType("copy");
    submitRef.current = null;
  }, []);

  const handleClose = useCallback(() => {
    reset();
    onCloseRef.current();
  }, [reset]);

  useEffect(() => {
    if (!open) reset();
  }, [open, reset]);

  const setInput = useCallback((name, value) => {
    setInputs((prev) => ({ ...prev, [name]: value }));
  }, []);

  const selectType = (type) => {
    if (type === selectedType) return;
    // Each operation reads different fields; only the new column name carries over.
    setInputs((prev) => (prev.name ? { name: prev.name } : EMPTY_INPUTS));
    setSelectedType(type);
  };

  const variableOptions = useMemo(
    () =>
      (variables || [])
        .filter((variable) => !variable?.hide && variable?.field)
        .map((variable) => ({
          value: String(variable.field),
          label: String(variable.field),
        })),
    [variables],
  );

  const selectedOp =
    OPERATIONS.find((o) => o.type === selectedType) || OPERATIONS[0];
  const { Pane } = selectedOp;
  const canSubmit = selectedOp.canSubmit(inputs, variables);

  const opLabel = (op) => t(op.labelKey, {}, { default: op.defaultLabel });

  return (
    <Modal
      open={open}
      onClose={handleClose}
      maxWidth={880}
      height="min(640px, 90vh)"
      title={t(`${M}.title`, {}, { default: "Add a column" })}
      bodyStyle={{ overflow: "hidden" }}
      actions={
        <>
          <Button variant="text" type="button" onClick={handleClose}>
            {t(`${M}.cancel`, {}, { default: "Cancel" })}
          </Button>
          <Button
            variant="filled"
            type="button"
            disabled={!canSubmit}
            onClick={() => submitRef.current?.()}
          >
            {t(`${M}.submit`, {}, { default: "Add column" })}
          </Button>
        </>
      }
    >
      <StyledBody>
        <ul
          className="AddColumnModal-Rail"
          aria-label={t(`${M}.chooseAction`, {}, {
            default: "Choose an action",
          })}
        >
          {OPERATIONS.map((op) => {
            const selected = op.type === selectedType;
            return (
              <li key={op.type}>
                <button
                  type="button"
                  aria-pressed={selected}
                  className={clsx(
                    "AddColumnModal-RailItem",
                    selected && "AddColumnModal-RailItem--selected",
                  )}
                  onClick={() => selectType(op.type)}
                >
                  <op.Icon className="AddColumnModal-RailIcon" />
                  <span className="AddColumnModal-RailText">
                    <span className="MH-Type-Label-Base">{opLabel(op)}</span>
                    <span className="AddColumnModal-RailDescription MH-Type-Body-Small">
                      {t(`${M}.descriptions.${op.type}`, {}, {
                        default: op.defaultDescription,
                      })}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        <section className="AddColumnModal-Pane">
          <h3 className="AddColumnModal-PaneTitle MH-Type-Title-Small">
            {opLabel(selectedOp)}
          </h3>
          <div className="AddColumnModal-PaneScroll">
            <Pane
              key={selectedOp.type}
              data={data}
              variables={variables}
              variableOptions={variableOptions}
              inputs={inputs}
              setInput={setInput}
              updateDataset={updateDataset}
              submitRef={submitRef}
              onSuccess={handleClose}
            />
          </div>
        </section>
      </StyledBody>
    </Modal>
  );
}
