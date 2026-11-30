// Derived columns in a Data Journal dataset. A column added through "Add a
// column" (copy, compute, reverse score, recode) keeps the recipe it was made
// with on its variable (`variable.derived`), so its values can be worked out
// again for rows that arrive later: a live study dataset gains participants
// after the column was made, and a source cell can be edited.
//
// A cell a student typed into keeps their value: the field is listed in the
// row's OVERRIDES_KEY and recomputing skips it until it is reset to formula.
//
// Recipes (v1):
//   { op: "copy", source }
//   { op: "compute", operation: "add"|"subtract"|"multiply"|"divide",
//     variable1, variable2 }
//   { op: "compute", operation: "average", variables: [field, …] }
//   { op: "reverse", source, min, max }
//   { op: "recode", source, mapping: { [original]: replacement }, saveAs }

const OVERRIDES_KEY = "__mhOverrides";
const RECIPE_VERSION = 1;

const BINARY = ["add", "subtract", "multiply", "divide"];

const roundTo = (num, digits) => {
  const mult = 10 ** Math.max(0, digits);
  return Math.round(num * mult) / mult;
};

/** A replacement typed as text that reads as a finite number ("3", "-2.5"). */
function asNumber(raw) {
  const trimmed = String(raw ?? "").trim();
  if (trimmed === "") return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

function computeValue({ operation, var1, var2, row, variables }) {
  switch (operation) {
    case "add":
      return isNaN(var1) || isNaN(var2) ? null : var1 + var2;
    case "subtract":
      return isNaN(var1) || isNaN(var2) ? null : var1 - var2;
    case "multiply":
      return isNaN(var1) || isNaN(var2) ? null : var1 * var2;
    case "divide":
      return isNaN(var1) || isNaN(var2) ? null : var1 / var2;
    case "average": {
      const valid = (variables || [])
        .map((field) => parseFloat(row[field]))
        .filter((value) => !isNaN(value));
      if (!valid.length) return null;
      const sum = valid.reduce((acc, value) => acc + value, 0);
      return roundTo(sum / valid.length, 2);
    }
    default:
      return null;
  }
}

function reverseValue({ value, min, max }) {
  const n = parseFloat(value);
  if (isNaN(n)) return null;
  return min + max - n;
}

/** Store a recoded value as a number or as text, as the student chose. */
function recodeStoreValue(raw, saveAs) {
  if (raw == null) return raw;
  if (saveAs !== "number") return String(raw);
  const n = asNumber(raw);
  return n === null ? raw : n;
}

/**
 * The replacement for one original value. A value the mapping does not know
 * (a new participant's answer seen after the column was made) is left blank.
 */
function recodeValue({ value, mapping, saveAs }) {
  if (value === "" || value == null) return null;
  const key = String(value);
  if (!mapping || !Object.prototype.hasOwnProperty.call(mapping, key)) {
    return null;
  }
  return recodeStoreValue(mapping[key], saveAs);
}

/** The fields a recipe reads. */
function recipeSources(recipe) {
  if (!recipe || typeof recipe !== "object") return [];
  switch (recipe.op) {
    case "copy":
    case "reverse":
    case "recode":
      return recipe.source != null ? [String(recipe.source)] : [];
    case "compute":
      if (recipe.operation === "average") {
        return Array.isArray(recipe.variables) ? recipe.variables.map(String) : [];
      }
      return [recipe.variable1, recipe.variable2]
        .filter((f) => f != null)
        .map(String);
    default:
      return [];
  }
}

/** Whether a recipe has what it needs to compute a value. */
function isValidRecipe(recipe) {
  if (!recipe || typeof recipe !== "object") return false;
  switch (recipe.op) {
    case "copy":
      return recipe.source != null;
    case "reverse":
      return (
        recipe.source != null &&
        Number.isFinite(recipe.min) &&
        Number.isFinite(recipe.max)
      );
    case "recode":
      return recipe.source != null && recipe.mapping != null;
    case "compute":
      if (recipe.operation === "average") {
        return Array.isArray(recipe.variables) && recipe.variables.length > 0;
      }
      return (
        BINARY.includes(recipe.operation) &&
        recipe.variable1 != null &&
        recipe.variable2 != null
      );
    default:
      return false;
  }
}

/** The value a recipe gives for one row. */
function deriveValue(recipe, row) {
  const r = row || {};
  switch (recipe?.op) {
    case "copy":
      return r[recipe.source];
    case "compute":
      return computeValue({
        operation: recipe.operation,
        var1: parseFloat(r[recipe.variable1]),
        var2: parseFloat(r[recipe.variable2]),
        row: r,
        variables: recipe.variables,
      });
    case "reverse":
      return reverseValue({
        value: r[recipe.source],
        min: recipe.min,
        max: recipe.max,
      });
    case "recode":
      return recodeValue({
        value: r[recipe.source],
        mapping: recipe.mapping,
        saveAs: recipe.saveAs,
      });
    default:
      return undefined;
  }
}

/** Fields of this row a student typed into. */
function rowOverrides(row) {
  const list = row?.[OVERRIDES_KEY];
  return Array.isArray(list) ? list : [];
}

function isOverridden(row, field) {
  return rowOverrides(row).includes(field);
}

/** A copy of the row with `field` marked (or no longer marked) as typed in. */
function withOverride(row, field, on) {
  const current = rowOverrides(row);
  const has = current.includes(field);
  if (on === has) return row;
  const next = on ? [...current, field] : current.filter((f) => f !== field);
  const out = { ...row };
  if (next.length) out[OVERRIDES_KEY] = next;
  else delete out[OVERRIDES_KEY];
  return out;
}

/**
 * The derived columns in the order they must run (a column built from another
 * derived column runs after it), plus the ones that cannot be recomputed and
 * keep their values: a source variable is gone, a source is itself frozen, or
 * the columns depend on each other in a loop.
 * @returns {{ order: object[], frozen: Set<string> }}
 */
function planDerivations(variables) {
  const list = Array.isArray(variables) ? variables : [];
  const known = new Set(list.map((v) => v?.field).filter((f) => f != null));
  const derived = list.filter((v) => v?.field != null && isValidRecipe(v.derived));
  const byField = new Map(derived.map((v) => [v.field, v]));

  const frozen = new Set();
  const order = [];
  const state = new Map(); // field -> "visiting" | "done"

  const visit = (variable) => {
    const field = variable.field;
    if (state.get(field) === "done") return !frozen.has(field);
    if (state.get(field) === "visiting") {
      // a loop: every column on it stays as it is
      frozen.add(field);
      return false;
    }
    state.set(field, "visiting");
    let ok = true;
    for (const source of recipeSources(variable.derived)) {
      if (source === field || !known.has(source)) {
        ok = false;
        continue;
      }
      const dep = byField.get(source);
      if (dep && !visit(dep)) ok = false;
    }
    state.set(field, "done");
    if (ok && !frozen.has(field)) order.push(variable);
    else frozen.add(field);
    return ok && !frozen.has(field);
  };

  derived.forEach(visit);
  return { order: order.filter((v) => !frozen.has(v.field)), frozen };
}

const sameValue = (a, b) =>
  Object.is(a, b) || (a == null && b == null);

/**
 * Recompute every derived column on every row, except the cells a student
 * typed into. Rows whose values do not change are returned as they are; the
 * array itself is returned as is when nothing changed.
 */
function applyDerivations(rows, variables) {
  if (!Array.isArray(rows) || !rows.length) return rows;
  const { order } = planDerivations(variables);
  if (!order.length) return rows;

  let changed = false;
  const out = rows.map((row) => {
    if (!row || typeof row !== "object") return row;
    let next = row;
    for (const variable of order) {
      const field = variable.field;
      if (isOverridden(row, field)) continue;
      const value = deriveValue(variable.derived, next);
      if (sameValue(next[field], value)) continue;
      if (next === row) next = { ...row };
      next[field] = value;
    }
    if (next !== row) changed = true;
    return next;
  });
  return changed ? out : rows;
}

/** The row without keys that are bookkeeping, not data. */
function stripReservedKeys(row) {
  if (!row || typeof row !== "object" || !(OVERRIDES_KEY in row)) return row;
  const { [OVERRIDES_KEY]: _omit, ...rest } = row;
  return rest;
}

module.exports = {
  OVERRIDES_KEY,
  RECIPE_VERSION,
  asNumber,
  computeValue,
  reverseValue,
  recodeStoreValue,
  recodeValue,
  recipeSources,
  isValidRecipe,
  deriveValue,
  rowOverrides,
  isOverridden,
  withOverride,
  planDerivations,
  applyDerivations,
  stripReservedKeys,
};
