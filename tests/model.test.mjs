import { test } from 'node:test';
import assert from 'node:assert/strict';
import { projectSchema } from '../src/types/editor.ts';
import { starter } from '../src/utils/initialElements.ts';
import { place, cloneNodeWithFreshIds } from '../src/utils/treeUtils.ts';

test('round trip and reject malformed trees, unsafe links, duplicate IDs and unknown versions', () => {
  const p = starter();
  assert.deepEqual(projectSchema.parse(JSON.parse(JSON.stringify(p))), p);
  for (const mutate of [
    (p) => (p.version = 9),
    (p) => (p.home = 'invalid'),
    (p) => (p.header[0].tag = 'script'),
    (p) => p.pages[0].nodes.push(p.header[0]),
    (p) => (p.header[0].attributes.href = 'javascript:void(0)'),
    (p) => (p.footer[0].attributes.dangerouslySetInnerHTML = {}),
    (p) => (p.header[0].children[0].children = p.footer),
  ]) {
    const copy = structuredClone(p);
    mutate(copy);
    assert.equal(projectSchema.safeParse(copy).success, false);
  }
});
test('move, cycle, locked destination and invalid parent', () => {
  const tree = starter().pages[0].nodes;
  const [hero, grid] = tree;
  const [badge] = hero.children;
  for (const [item, target] of [
    [hero, badge],
    [grid, badge],
    [hero, hero],
  ])
    assert.equal(place(tree, [item], { where: 'inside', id: target.id }, true), tree);
  grid.isLocked = true;
  assert.equal(place(tree, [badge], { where: 'inside', id: grid.id }, true), tree);
  grid.isLocked = false;
  const moved = place(tree, [badge], { where: 'inside', id: grid.id }, true);
  assert.equal(moved[1].children.at(-1), badge);
  assert.ok(!moved[0].children.includes(badge));
  assert.equal(tree[0].children[0], badge);
  assert.notEqual(cloneNodeWithFreshIds(hero).children[0].id, badge.id);
});
