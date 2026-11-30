const test = require('node:test');
const assert = require('node:assert/strict');
const {
  OVERRIDES_KEY,
  applyDerivations,
  planDerivations,
  withOverride,
  stripReservedKeys,
  recodeValue,
} = require('./dataJournalDerivations');

const v = (field, derived) => ({ field, type: 'user', editable: true, derived });

test('new rows get values from each recipe', () => {
  const variables = [
    { field: 'q1' },
    { field: 'q2' },
    v('q1_copy', { op: 'copy', source: 'q1' }),
    v('sum', { op: 'compute', operation: 'add', variable1: 'q1', variable2: 'q2' }),
    v('avg', { op: 'compute', operation: 'average', variables: ['q1', 'q2'] }),
    v('q1_reversed', { op: 'reverse', source: 'q1', min: 1, max: 5 }),
    v('q1_label', { op: 'recode', source: 'q1', mapping: { 1: 'low', 5: 'high' }, saveAs: 'text' }),
  ];
  const [row] = applyDerivations([{ q1: 1, q2: '4' }], variables);
  assert.equal(row.q1_copy, 1);
  assert.equal(row.sum, 5);
  assert.equal(row.avg, 2.5);
  assert.equal(row.q1_reversed, 5);
  assert.equal(row.q1_label, 'low');
});

test('a typed-in cell keeps its value, the rest of the row recomputes', () => {
  const variables = [
    { field: 'q1' },
    v('q1_reversed', { op: 'reverse', source: 'q1', min: 1, max: 5 }),
    v('q1_copy', { op: 'copy', source: 'q1' }),
  ];
  const rows = [{ q1: 2, q1_reversed: 99, q1_copy: 0, [OVERRIDES_KEY]: ['q1_reversed'] }];
  const [row] = applyDerivations(rows, variables);
  assert.equal(row.q1_reversed, 99);
  assert.equal(row.q1_copy, 2);

  const reset = withOverride(row, 'q1_reversed', false);
  assert.equal(OVERRIDES_KEY in reset, false);
  assert.equal(applyDerivations([reset], variables)[0].q1_reversed, 4);
});

test('a column built on another derived column runs after it', () => {
  const variables = [
    v('avg', { op: 'compute', operation: 'average', variables: ['a_reversed', 'b'] }),
    { field: 'a' },
    { field: 'b' },
    v('a_reversed', { op: 'reverse', source: 'a', min: 1, max: 5 }),
  ];
  const [row] = applyDerivations([{ a: 1, b: 3 }], variables);
  assert.equal(row.a_reversed, 5);
  assert.equal(row.avg, 4);
});

test('a column whose source is gone keeps its values, and so do its dependents', () => {
  const variables = [
    v('x_copy', { op: 'copy', source: 'x' }),
    v('x_copy2', { op: 'copy', source: 'x_copy' }),
  ];
  const { frozen, order } = planDerivations(variables);
  assert.deepEqual([...frozen].sort(), ['x_copy', 'x_copy2']);
  assert.equal(order.length, 0);
  const rows = [{ x: 3, x_copy: 7, x_copy2: 8 }];
  assert.equal(applyDerivations(rows, variables), rows);
});

test('columns that depend on each other in a loop are frozen', () => {
  const variables = [
    v('a', { op: 'copy', source: 'b' }),
    v('b', { op: 'copy', source: 'a' }),
  ];
  const { frozen } = planDerivations(variables);
  assert.deepEqual([...frozen].sort(), ['a', 'b']);
});

test('nothing changed: the same array comes back', () => {
  const variables = [{ field: 'q1' }, v('c', { op: 'copy', source: 'q1' })];
  const rows = [{ q1: 1, c: 1 }];
  assert.equal(applyDerivations(rows, variables), rows);
  const plain = [{ q1: 1 }];
  assert.equal(applyDerivations(plain, [{ field: 'q1' }, { field: 'old', type: 'user' }]), plain);
});

test('recode leaves values it was not told about blank', () => {
  assert.equal(recodeValue({ value: 3, mapping: { 1: '10' }, saveAs: 'number' }), null);
  assert.equal(recodeValue({ value: 1, mapping: { 1: '10' }, saveAs: 'number' }), 10);
  assert.equal(recodeValue({ value: 1, mapping: { 1: 'ten' }, saveAs: 'number' }), 'ten');
  assert.equal(recodeValue({ value: '', mapping: { '': 'x' }, saveAs: 'text' }), null);
});

test('reverse and compute leave non-numbers blank', () => {
  const variables = [
    { field: 'a' },
    { field: 'b' },
    v('r', { op: 'reverse', source: 'a', min: 1, max: 7 }),
    v('d', { op: 'compute', operation: 'divide', variable1: 'a', variable2: 'b' }),
  ];
  const [row] = applyDerivations([{ a: 'n/a', b: 2 }], variables);
  assert.equal(row.r == null, true);
  assert.equal(row.d == null, true);
});

test('stripReservedKeys drops the overrides list only', () => {
  assert.deepEqual(stripReservedKeys({ a: 1, [OVERRIDES_KEY]: ['a'] }), { a: 1 });
  const row = { a: 1 };
  assert.equal(stripReservedKeys(row), row);
});
