// A participant's way through a study: which blocks of study.flow come next.
//
// The participant's path (studiesInfo[studyId].info.path) lists what they
// were given, in order:
//
//   { type: "registration" }                   the starting point
//   { id, type: "task", componentID, ... }     a task (finished: true once done)
//   { id, type: "branching", conditionName, conditionLabel }
//       between-subjects design: the condition assigned at random
//   { id, type: "routing", branchName, branchLabel, routingValue }
//       conditional branching: the branch an earlier answer chose
//   { type: "end" }
//
// Moved here from Studies/Run/Main.js and Manager.js so it can be tested.
// `selectCondition({ conditions })` picks a between-subjects condition (it
// needs the study's live condition counts, see lib/studyConditions.js).
// Plain CommonJS for node:test.

const { conditionFlow } = require("./studyConditions");
const { selectBranch, branchFlow, pathValue } = require("./studyRules");
const { childFlows } = require("./studyFlow");

const STAGE = {
  anchor: "my-anchor",
  task: "my-node",
  design: "design",
  rule: "rule",
};

function branchingStep(stage, { conditionName, conditionLabel }, now) {
  return {
    ...stage,
    type: "branching",
    timestampRun: now(),
    conditionName,
    conditionLabel,
  };
}

/**
 * The routing step for a rule block, chosen from the answers in `path`.
 * The branches (with their nested flows) are not copied into the path.
 */
function routingStep(stage, path, now) {
  const chosen = selectBranch({
    branches: stage?.branches,
    valueOf: (blockId, variable) => pathValue(path, blockId, variable),
  });
  const { branches, ...rest } = stage;
  return { ...rest, type: "routing", timestampRun: now(), ...chosen };
}

/**
 * The steps a participant starts from `position` of `flow` with: the
 * registration, any design and rule blocks, up to and including the first
 * task. `knownPath` is what the path holds already (rules read answers from
 * it). Studies/Run/Main.js, for a new participant and after a study changed.
 */
function stepsFrom({
  flow,
  position = 0,
  selectCondition,
  knownPath = [],
  now = Date.now,
  stages = [],
}) {
  const stage = Array.isArray(flow) ? flow[position] : undefined;
  if (!stage) return stages;
  const next = (nestedFlow, nestedPosition) =>
    stepsFrom({
      flow: nestedFlow,
      position: nestedPosition,
      selectCondition,
      knownPath,
      now,
      stages,
    });

  if (stage.type === STAGE.anchor) {
    stages.push({ ...stage, type: "registration", timestampFinished: now() });
    return next(flow, 1);
  }
  if (stage.type === STAGE.task) {
    stages.push({ ...stage, type: "task", timestampStarted: now() });
    return stages;
  }
  if (stage.type === STAGE.design) {
    const assigned = selectCondition({ conditions: stage.conditions });
    stages.push(branchingStep(stage, assigned, now));
    return next(conditionFlow(stage.conditions, assigned), 0);
  }
  if (stage.type === STAGE.rule) {
    const step = routingStep(stage, knownPath.concat(stages), now);
    stages.push(step);
    return next(branchFlow(stage.branches, step), 0);
  }
  return stages;
}

/**
 * The steps that follow once a task is finished: the next task not in the
 * path yet, with the design and rule blocks on the way. A block the path
 * already holds is followed the way it went then (its condition or branch),
 * so a participant who comes back later stays on their branch. Returns []
 * at the end of the study. The steps may end without a task, when the chosen
 * condition or branch holds no block: that is the end of the study too
 * (see reachesTask). Studies/Run/Manager.js.
 */
function getNextSteps({
  flow,
  path,
  selectCondition,
  now = Date.now,
  position = 0,
  nextSteps = [],
}) {
  const stage = Array.isArray(flow) ? flow[position] : undefined;
  if (!stage) return nextSteps;
  const steps = path || [];
  const recorded = steps.find((step) => step?.id === stage.id);
  const next = (nestedFlow, nestedPosition) =>
    getNextSteps({
      flow: nestedFlow,
      path,
      selectCondition,
      now,
      position: nestedPosition,
      nextSteps,
    });

  if (stage.type === STAGE.anchor) return next(flow, 1);
  if (stage.type === STAGE.task) {
    if (recorded) return next(flow, position + 1);
    nextSteps.push({ ...stage, type: "task", timestampAssigned: now() });
    return nextSteps;
  }
  if (stage.type === STAGE.design) {
    let assigned = recorded;
    if (!assigned) {
      assigned = branchingStep(
        stage,
        selectCondition({ conditions: stage.conditions }),
        now
      );
      nextSteps.push(assigned);
    }
    return next(conditionFlow(stage.conditions, assigned), 0);
  }
  if (stage.type === STAGE.rule) {
    let routed = recorded;
    if (!routed) {
      routed = routingStep(stage, steps, now);
      nextSteps.push(routed);
    }
    return next(branchFlow(stage.branches, routed), 0);
  }
  // a block this version does not know ends the walk
  return nextSteps;
}

/**
 * For a participant who reached the end: the steps of blocks added after
 * their last task since (the study changed). The block right after that task
 * in its flow, and for a design or rule block the steps into its chosen
 * condition or branch. Studies/Run/Main.js.
 */
function stepsAfterUpdate({ flow, path, selectCondition, now = Date.now }) {
  const steps = path || [];
  const lastTaskId = steps[steps.length - 2]?.id;
  let withLastTask = null;
  const findTask = (list) => {
    (list || []).forEach((stage) => {
      if (stage?.type === STAGE.task && stage?.id === lastTaskId && !withLastTask) {
        withLastTask = list;
      }
      childFlows(stage).forEach((nested) => findTask(nested.flow));
    });
  };
  findTask(flow);
  if (!withLastTask) return [];
  const index = withLastTask.map((stage) => stage?.id).indexOf(lastTaskId);
  const nextBlock = withLastTask[index + 1];
  if (!nextBlock) return [];

  // only steps that lead to a new task are added: a condition or branch
  // without blocks leaves the participant at the end
  const leadingToTask = (added) => (reachesTask(added) ? added : []);
  if (nextBlock.type === STAGE.design) {
    const assigned = selectCondition({ conditions: nextBlock.conditions });
    return leadingToTask(
      [branchingStep(nextBlock, assigned, now)].concat(
        stepsFrom({
          flow: conditionFlow(nextBlock.conditions, assigned),
          selectCondition,
          knownPath: steps,
          now,
        })
      )
    );
  }
  if (nextBlock.type === STAGE.rule) {
    const step = routingStep(nextBlock, steps, now);
    return leadingToTask(
      [step].concat(
        stepsFrom({
          flow: branchFlow(nextBlock.branches, step),
          selectCondition,
          knownPath: steps.concat(step),
          now,
        })
      )
    );
  }
  return [nextBlock];
}

/**
 * Whether `steps` end with a task to run. Steps that end with a "branching"
 * or "routing" step went into a condition or branch without blocks: the
 * participant has reached the end of the study.
 */
function reachesTask(steps) {
  return Array.isArray(steps) && steps[steps.length - 1]?.type === "task";
}

/**
 * The conditional branching a participant's path went through: the labels
 * of the branches taken, once each in path order (the branch column of
 * Collect and the downloads, kept apart from the condition column).
 */
function pathBranchLabels(path) {
  const labels = (Array.isArray(path) ? path : [])
    .filter((step) => step?.type === "routing")
    .map((step) => step?.branchLabel || step?.branchName)
    .filter(Boolean);
  return [...new Set(labels)];
}

module.exports = {
  stepsFrom,
  getNextSteps,
  stepsAfterUpdate,
  reachesTask,
  pathBranchLabels,
};
