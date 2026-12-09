// Walking study.flow, the tree the Study Builder saves (lib/studyGraph/flow.js).
// Two blocks start nested flows:
//
//   { type: "design", conditions: [{ name, label, ..., flow }] }
//       between-subjects design: a participant is assigned to a condition at
//       random, and counted per condition
//   { type: "rule", branches: [{ name, label, rule, isDefault, flow }] }
//       conditional branching: a branch is chosen from an earlier answer
//
// Code that lists the tasks of a study, or labels data by condition, walks
// the flow through these helpers so it handles both blocks and keeps
// conditions and branches apart. Plain CommonJS for node:test.

const { LEGACY_TYPES } = require("./studyGraph/constants");

/**
 * The nested flows a stage starts, each with what it means for the
 * participants who follow it: { flow, conditionName, conditionLabel } for a
 * design block, { flow, branchName, branchLabel } for a rule block, none for
 * any other stage.
 */
function childFlows(stage) {
  if (stage?.type === LEGACY_TYPES.design) {
    return (stage.conditions || []).map((condition) => ({
      flow: condition?.flow || [],
      conditionName: condition?.name,
      conditionLabel: condition?.label,
    }));
  }
  if (stage?.type === LEGACY_TYPES.rule) {
    return (stage.branches || []).map((branch) => ({
      flow: branch?.flow || [],
      branchName: branch?.name,
      branchLabel: branch?.label,
    }));
  }
  return [];
}

/**
 * Calls visit(stage, context) for every stage of the flow, depth first in
 * flow order. `context` holds the condition and branch the stage sits in
 * ({ conditionName, conditionLabel, branchName, branchLabel }, each absent
 * outside of one); an inner design or rule block replaces only its own pair.
 */
function walkFlow(flow, visit, context = {}) {
  (Array.isArray(flow) ? flow : []).forEach((stage) => {
    visit(stage, context);
    childFlows(stage).forEach(({ flow: nested, ...meaning }) =>
      walkFlow(nested, visit, { ...context, ...meaning })
    );
  });
}

/** Task stages of the flow, each with the condition and branch it sits in. */
function flowTasks(flow) {
  const tasks = [];
  walkFlow(flow, (stage, context) => {
    if (stage?.type === LEGACY_TYPES.task) tasks.push({ stage, ...context });
  });
  return tasks;
}

module.exports = { childFlows, walkFlow, flowTasks };
