// Column names for a study dataset's table, decided once per study.
//
// Two tasks can report the same variable (both have "score"). The task that
// comes first in the study's flow keeps the plain name; each later task gets
// its subtitle appended ("score_Flanker"). Deciding this per study, not per
// participant, keeps a column meaning the same thing on every row: before,
// whichever result of a participant arrived first kept the plain name, so in
// counterbalanced studies one column mixed two tasks, and a first value of 0
// let the second task overwrite it.
//
// A participant who did the same task twice keeps today's behaviour: the
// repeat goes to "<field>_<subtitle>" (see repeatColumnName).

function suffixFor(component, testVersion) {
  return component?.subtitle || component?.name || testVersion || "task";
}

/**
 * @param {{
 *   rows: Array<{ testVersion?: string, fields: string[] }>,
 *   components: Array<{ testId?: string, subtitle?: string, name?: string }>,
 *   reserved?: string[],
 * }} params  rows in any order; components in study flow order
 * @returns {(testVersion: string, field: string) => string}
 */
function planStudyColumnNames({ rows, components = [], reserved = [] }) {
  const fieldsByTask = new Map();
  for (const row of rows || []) {
    const tv = row?.testVersion ?? "";
    if (!fieldsByTask.has(tv)) fieldsByTask.set(tv, []);
    const fields = fieldsByTask.get(tv);
    for (const field of row?.fields || []) {
      if (!fields.includes(field)) fields.push(field);
    }
  }

  const componentByTask = new Map();
  for (const c of components) {
    if (c?.testId != null && !componentByTask.has(c.testId)) {
      componentByTask.set(c.testId, c);
    }
  }
  // flow order first, then tasks no longer in the flow, as they appear
  const order = [
    ...[...componentByTask.keys()].filter((tv) => fieldsByTask.has(tv)),
    ...[...fieldsByTask.keys()].filter((tv) => !componentByTask.has(tv)),
  ];

  const claimed = new Set(reserved);
  const names = new Map();
  for (const tv of order) {
    const suffix = suffixFor(componentByTask.get(tv), tv);
    for (const field of fieldsByTask.get(tv)) {
      let name = claimed.has(field) ? `${field}_${suffix}` : field;
      if (claimed.has(name)) name = `${field}_${suffix}_${tv}`;
      claimed.add(name);
      names.set(`${tv}\u0000${field}`, name);
    }
  }
  return (testVersion, field) =>
    names.get(`${testVersion ?? ""}\u0000${field}`) ?? field;
}

/** Where a participant's repeated run of a task goes (unchanged behaviour). */
function repeatColumnName(field, subtitle) {
  return `${field}_${subtitle}`;
}

module.exports = { planStudyColumnNames, repeatColumnName };
