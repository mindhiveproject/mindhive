// Builds study.flow, the tree the study runtime walks
// (Studies/Run/Manager.js, keystone/lib/runtime/runtimeCore.js), from the
// design graph. The shape is the one the Storm canvas wrote:
//
//   [ { id, type: "my-anchor", position: 0 },
//     { id, type: "my-node", componentID, testId, ..., position: 1 },
//     { id, type: "design", name, details, position: 2,
//       conditions: [{ name, label, probability, ..., flow: [ ... ] }] },
//     { id, type: "rule", name, details, position: 3,
//       branches: [{ name, label, rule, isDefault, flow: [ ... ] }] } ]
//
// Each block is pushed after the block that links to it; a design block
// starts one nested flow per condition, a conditional branching block one
// per branch. The two keep different keys (`conditions`, `branches`) so that
// nothing mistakes a branch for a randomly assigned condition.

const {
  NODE_TYPES,
  LEGACY_TYPES,
  OUT_HANDLE,
  TASK_FIELDS,
  CONDITION_FIELDS,
  BRANCH_FIELDS,
} = require("./constants");

function pick(source, fields) {
  const out = {};
  fields.forEach((field) => {
    if (source?.[field] !== undefined) out[field] = source[field];
  });
  return out;
}

function flowEntry(node, position) {
  const base = { id: node.id, type: LEGACY_TYPES[node.type] };
  if (node.type === NODE_TYPES.TASK) {
    return { ...base, ...pick(node.data, TASK_FIELDS), position };
  }
  if (node.type === NODE_TYPES.DESIGN) {
    return {
      ...base,
      ...pick(node.data, ["name", "details"]),
      position,
      conditions: (node.data?.conditions || []).map((condition) => ({
        ...pick(condition, CONDITION_FIELDS),
        flow: [],
      })),
    };
  }
  if (node.type === NODE_TYPES.RULE) {
    return {
      ...base,
      ...pick(node.data, ["name", "details"]),
      position,
      branches: (node.data?.branches || []).map((branch) => ({
        ...pick(branch, BRANCH_FIELDS),
        flow: [],
      })),
    };
  }
  return { ...base, position };
}

// The outputs of a block that start nested flows, with the flow entry list
// each one fills: a design block's conditions, a rule block's branches.
function nestedOutputs(node, entry) {
  if (node.type === NODE_TYPES.DESIGN) {
    return (node.data?.conditions || []).map((condition, index) => ({
      handle: condition?.name,
      flow: entry.conditions[index].flow,
    }));
  }
  if (node.type === NODE_TYPES.RULE) {
    return (node.data?.branches || []).map((branch, index) => ({
      handle: branch?.name,
      flow: entry.branches[index].flow,
    }));
  }
  return null;
}

function buildStudyFlow(graph) {
  const nodes = graph?.nodes || [];
  const edges = graph?.edges || [];
  const byId = new Map(nodes.map((n) => [n.id, n]));

  const childrenOf = (nodeId, handle) =>
    edges
      .filter(
        (e) =>
          e.source === nodeId &&
          (e.sourceHandle || OUT_HANDLE) === handle &&
          byId.has(e.target)
      )
      .map((e) => byId.get(e.target));

  const visit = (node, flow, position, path) => {
    // a node already on the current path closes a loop; one reached along
    // two different paths is visited twice (the runtime skips the repeat)
    if (!node || path.has(node.id)) return;
    const nextPath = new Set(path).add(node.id);
    const entry = flowEntry(node, position);
    flow.push(entry);

    const nested = nestedOutputs(node, entry);
    if (nested) {
      nested.forEach(({ handle, flow: nestedFlow }) => {
        childrenOf(node.id, handle).forEach((child) =>
          visit(child, nestedFlow, position + 1, nextPath)
        );
      });
      return;
    }
    childrenOf(node.id, OUT_HANDLE).forEach((child) =>
      visit(child, flow, position + 1, nextPath)
    );
  };

  const flow = [];
  const anchor = nodes.find((n) => n.type === NODE_TYPES.ANCHOR);
  visit(anchor, flow, 0, new Set());
  return flow;
}

module.exports = { buildStudyFlow };
