// Which links the Study Builder accepts. Shared by the canvas (to refuse a
// link while it is being dragged) and anything that edits the graph.

const {
  NODE_TYPES,
  IN_HANDLE,
  OUT_HANDLE,
  MAX_LINKS_PER_OUTPUT,
  RULE_OPERATORS,
  VALUELESS_OPERATORS,
  ORDER_OPERATORS,
  OPERATORS_BY_TYPE,
} = require("./constants");

/**
 * The operators a rule may use on a value type (see VALUE_TYPES); all of
 * them for a rule without a type.
 */
function operatorsFor(valueType) {
  return OPERATORS_BY_TYPE[valueType] || RULE_OPERATORS;
}

// A number, or a text that is one
const isNumberLike = (value) =>
  (typeof value === "number" && Number.isFinite(value)) ||
  (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value)));

/**
 * Output handles a node has: "out", one per design condition, or one per
 * branch of a conditional branching block.
 */
function outputHandles(node) {
  if (!node) return [];
  if (node.type === NODE_TYPES.DESIGN) {
    return (node.data?.conditions || []).map((c) => c?.name).filter(Boolean);
  }
  if (node.type === NODE_TYPES.RULE) {
    return (node.data?.branches || []).map((b) => b?.name).filter(Boolean);
  }
  if (node.type === NODE_TYPES.TASK || node.type === NODE_TYPES.ANCHOR) {
    return [OUT_HANDLE];
  }
  return [];
}

function hasInput(node) {
  return (
    node?.type === NODE_TYPES.TASK ||
    node?.type === NODE_TYPES.DESIGN ||
    node?.type === NODE_TYPES.RULE
  );
}

/** Ids of the nodes a node links to, in link order. */
function childIds(edges, nodeId) {
  return (edges || []).filter((e) => e.source === nodeId).map((e) => e.target);
}

/** True when a link source → target would close a loop. */
function wouldCreateCycle(edges, sourceId, targetId) {
  if (!sourceId || !targetId) return false;
  if (sourceId === targetId) return true;
  const visited = new Set();
  const queue = [targetId];
  while (queue.length) {
    const current = queue.shift();
    if (current === sourceId) return true;
    if (visited.has(current)) continue;
    visited.add(current);
    childIds(edges, current).forEach((id) => {
      if (!visited.has(id)) queue.push(id);
    });
  }
  return false;
}

/**
 * Whether a link may be made. Returns { ok: true } or { ok: false, reason }
 * where reason is one of "missing", "self", "handle", "start", "duplicate",
 * "limit", "cycle". Only "cycle" and "start" (a conditional branching block
 * right after the starting point, where no answer exists yet) are worth
 * telling the user about; the others are ordinary misses while dragging.
 */
function checkConnection(graph, { source, sourceHandle, target, targetHandle }) {
  const nodes = graph?.nodes || [];
  const edges = graph?.edges || [];
  const sourceNode = nodes.find((n) => n.id === source);
  const targetNode = nodes.find((n) => n.id === target);
  if (!sourceNode || !targetNode) return { ok: false, reason: "missing" };
  if (source === target) return { ok: false, reason: "self" };
  const handle = sourceHandle || OUT_HANDLE;
  if (!outputHandles(sourceNode).includes(handle)) {
    return { ok: false, reason: "handle" };
  }
  if (!hasInput(targetNode) || (targetHandle && targetHandle !== IN_HANDLE)) {
    return { ok: false, reason: "handle" };
  }
  if (
    sourceNode.type === NODE_TYPES.ANCHOR &&
    targetNode.type === NODE_TYPES.RULE
  ) {
    return { ok: false, reason: "start" };
  }
  const fromHandle = edges.filter(
    (e) => e.source === source && (e.sourceHandle || OUT_HANDLE) === handle
  );
  if (fromHandle.some((e) => e.target === target)) {
    return { ok: false, reason: "duplicate" };
  }
  if (fromHandle.length >= MAX_LINKS_PER_OUTPUT) {
    return { ok: false, reason: "limit" };
  }
  if (wouldCreateCycle(edges, source, target)) {
    return { ok: false, reason: "cycle" };
  }
  return { ok: true };
}

/**
 * Task blocks that can run before `nodeId`: every task block with a path of
 * links to it, nearest first. A rule may test the answers of these blocks.
 */
function upstreamTaskBlocks(graph, nodeId) {
  const nodes = graph?.nodes || [];
  const edges = graph?.edges || [];
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const result = [];
  const visited = new Set([nodeId]);
  const queue = [nodeId];
  while (queue.length) {
    const current = queue.shift();
    edges
      .filter((e) => e.target === current && !visited.has(e.source))
      .forEach((e) => {
        visited.add(e.source);
        const parent = byId.get(e.source);
        if (!parent) return;
        if (parent.type === NODE_TYPES.TASK) result.push(parent);
        queue.push(parent.id);
      });
  }
  return result;
}

const isEmptyValue = (value) =>
  value === undefined ||
  value === null ||
  (typeof value === "string" && value.trim() === "") ||
  (Array.isArray(value) && value.length === 0);

/**
 * What is wrong with the conditional branching blocks of a design, as a list
 * of { nodeId, branchName, problem }. A branch name is absent for problems
 * of the whole block. Problems:
 *   "noBranches"    only the default branch (nothing to choose between)
 *   "noDefault"     no default branch, or it is not the last one
 *   "noRule"        a branch (not the default one) without a rule
 *   "missingSource" the rule's block is not on the canvas or is not a task
 *   "notUpstream"   the rule's block does not run before this block
 *   "noVariable"    the rule names no variable
 *   "noOperator"    the rule's operator is missing or unknown
 *   "noValue"       the operator needs a value and has none
 *   "operatorNotForType" the operator does not suit the rule's valueType
 *   "valueNotNumber" a number rule (or an ordered scale rule) compares
 *                   with something that is not a number
 * Rules saved without a valueType are checked as before.
 */
function ruleProblems(graph) {
  const nodes = graph?.nodes || [];
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const problems = [];
  nodes
    .filter((node) => node.type === NODE_TYPES.RULE)
    .forEach((node) => {
      const add = (problem, branchName) =>
        problems.push(
          branchName === undefined
            ? { nodeId: node.id, problem }
            : { nodeId: node.id, branchName, problem }
        );
      const branches = node.data?.branches || [];
      const ruled = branches.filter((b) => !b?.isDefault);
      const defaults = branches.filter((b) => b?.isDefault);
      if (!ruled.length) add("noBranches");
      if (defaults.length !== 1 || !branches[branches.length - 1]?.isDefault) {
        add("noDefault");
      }
      const upstream = new Set(
        upstreamTaskBlocks(graph, node.id).map((n) => n.id)
      );
      ruled.forEach((branch) => {
        const rule = branch?.rule;
        if (!rule) {
          add("noRule", branch?.name);
          return;
        }
        const source = byId.get(rule.source);
        if (!source || source.type !== NODE_TYPES.TASK) {
          add("missingSource", branch?.name);
        } else if (!upstream.has(source.id)) {
          add("notUpstream", branch?.name);
        }
        if (isEmptyValue(rule.variable)) add("noVariable", branch?.name);
        const needsNumber =
          rule.valueType === "number" ||
          (rule.valueType === "scale" && ORDER_OPERATORS.includes(rule.operator));
        const values = Array.isArray(rule.value) ? rule.value : [rule.value];
        if (!RULE_OPERATORS.includes(rule.operator)) {
          add("noOperator", branch?.name);
        } else if (!operatorsFor(rule.valueType).includes(rule.operator)) {
          add("operatorNotForType", branch?.name);
        } else if (VALUELESS_OPERATORS.includes(rule.operator)) {
          // nothing to compare with
        } else if (isEmptyValue(rule.value)) {
          add("noValue", branch?.name);
        } else if (needsNumber && !values.every(isNumberLike)) {
          add("valueNotNumber", branch?.name);
        }
      });
    });
  return problems;
}

module.exports = {
  outputHandles,
  hasInput,
  wouldCreateCycle,
  checkConnection,
  upstreamTaskBlocks,
  ruleProblems,
  operatorsFor,
};
