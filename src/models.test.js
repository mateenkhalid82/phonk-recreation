import assert from 'node:assert/strict';
import { SETS, COLORS, word, present, plate, heap, plus, plinths, CATEGORIES, findSets, stepsOf, stageAt } from './models.js';

for (const [name, cells] of [['word', word(['PLONK'])], ['present', present], ['plate', plate], ['plus', plus], ['plinths', plinths], ...SETS.map((s) => [s.id, s.cells])]) {
  assert.ok(cells.length > 50 && cells.length < 900, `${name}: ${cells.length} blocks`);
  assert.equal(new Set(cells.map((c) => c.slice(0, 3).join())).size, cells.length, `${name}: overlapping blocks`);
  assert.ok(cells.every((c) => COLORS[c[3]]), `${name}: unknown colour`);
  console.log(name, cells.length);
}
assert.ok(heap.every((c) => c.slice(0, 3).every(Number.isFinite)));

const s = [{ top: 0, height: 100 }, { top: 100, height: 170 }, { top: 270, height: 60 }];
assert.deepEqual([0, 50, 100, 170, 220, 270, 999].map((y) => stageAt(y, 100, s)), [0, 0.5, 1, 1, 1.5, 2, 2]);

assert.equal(new Set(SETS.map((x) => x.id)).size, SETS.length);
for (const c of CATEGORIES) assert.ok(findSets({ cat: c.id }).length && SETS.some((x) => x.id === c.face), c.id);
assert.ok(findSets({ age: 5 }).every((x) => x.from <= 5) && findSets({ under: 35 }).every((x) => x.price < 35));
assert.deepEqual(findSets({ query: 'whale  SUNDAY' }).map((x) => x.id), ['whale']);
assert.equal(findSets({ query: 'zzz' }).length, 0);
assert.equal(findSets({ sort: 'price' })[0].id, 'moon');
for (const x of SETS) assert.equal(stepsOf(x.cells).parts.flatMap((o) => Object.values(o)).reduce((a, b) => a + b), x.cells.length);
console.log('ok');
