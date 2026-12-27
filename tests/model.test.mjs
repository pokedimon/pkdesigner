import { test } from 'node:test';
import assert from 'node:assert/strict';
import { projectSchema } from '../src/types/editor.ts';
import { addImages, library, imageLayer } from '../src/utils/assets.ts';
import { starter } from '../src/utils/initialElements.ts';
import { place, cloneNodeWithFreshIds } from '../src/utils/treeUtils.ts';
import { patch, resolve } from '../src/utils/styles.ts';
import { route, uniquePath, withTree, pageNodes } from '../src/utils/projects.ts';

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
test('responsive inheritance and reset are independent of pseudo-states', () => {
  const { widths, pages } = starter();
  const n = pages[0].nodes[0].children[1];
  const changed = patch(patch(n, 768, 'Default', { color: 'green' }), 390, 'Hover', { color: 'red' });
  assert.equal(resolve(changed, widths, 320, 'Hover').color, 'red');
  assert.equal(resolve(changed, widths, 390).color, 'green');
  assert.equal(resolve(changed, widths, 1280).color, '#ffffff');
  assert.equal(resolve(patch(changed, 390, 'Hover', { color: '' }), widths, 390, 'Hover').color, 'green');
});
test('routing, unique slugs and shared regions', () => {
  const p = starter(),
    [home, dest] = p.pages;
  assert.equal(route(p, '/'), home);
  assert.equal(route(p, dest.path), dest);
  assert.equal(uniquePath(p, 'Home'), '/home-2');
  const changed = withTree(p, home, [...p.header, ...home.nodes]);
  assert.ok(!pageNodes(changed, dest).includes(p.footer[0]));
});

test('data bindings survive JSON export without allowing credentials or arbitrary paths', () => {
  const project = starter();
  const heading = project.pages[0].nodes[0].children[1];
  heading.binding = { kind: 'record', table: 'trips', field: 'city', id: 2 };
  assert.deepEqual(projectSchema.parse(JSON.parse(JSON.stringify(project))), project);
  heading.binding.key = 'not-allowed';
  assert.equal(projectSchema.safeParse(project).success, false);
  heading.binding = { kind: 'list', table: '../other', limit: 5 };
  assert.equal(projectSchema.safeParse(project).success, false);
});

test('large multi-selection shares unmodified branches and respects ancestor locks', async () => {
  const { updateNodes, removeNodes, roots } = await import('../src/utils/treeUtils.ts');
  const template = starter().pages[0].nodes[0];
  const nodes = Array.from({ length: 1000 }, () => cloneNodeWithFreshIds(template, false));
  nodes[0].isLocked = true;
  const ids = nodes.slice(0, 900).map((n) => n.children[0].id);
  const selected = new Set(ids);
  const next = updateNodes(nodes, selected, (n) => ({ ...n, textContent: 'Edited' }));
  assert.equal(roots(next, ids).length, 900);
  assert.equal(next[0], nodes[0]);
  assert.equal(next[899].children[0].textContent, 'Edited');
  assert.equal(next[900], nodes[900]);
  assert.equal(next[1].children[1], nodes[1].children[1]);
  assert.equal(
    updateNodes(nodes, new Set(['absent']), (n) => ({ ...n })),
    nodes,
  );
  assert.equal(removeNodes(nodes, selected)[900], nodes[900]);
  assert.equal(removeNodes(nodes, new Set()), nodes);
});

test('image library reads old projects, deduplicates sources and validates JSON', () => {
  const p = starter();
  const old = library(p);
  assert.equal(p.assets, undefined);
  assert.ok(old.some((a) => a.src === '/images/lake.jpg'));
  assert.equal(old.filter((a) => a.src === '/images/coast.jpg').length, 1);
  const a = { id: 'new_photo', name: 'Trail.jpg', src: '/images/trail.jpg' };
  const updated = addImages(p, [a, { ...a, id: 'other' }]);
  assert.equal(updated.assets.length, old.length + 1);
  assert.deepEqual(projectSchema.parse(JSON.parse(JSON.stringify(updated))), updated);
  const layer = imageLayer(a);
  assert.equal(layer.attributes.alt, 'Trail');
  assert.equal(layer.attributes.src, a.src);
  assert.notEqual(layer.id, a.id);
  for (const entry of [a, { ...a, id: 'unsafe', src: 'javascript:void(0)' }]) {
    assert.equal(projectSchema.safeParse({ ...updated, assets: [...updated.assets, entry] }).success, false);
  }
});
test('shared header and footer cannot become nested by drag or paste', () => {
  const p = starter();
  const tree = pageNodes(p, p.pages[0]);
  const hero = p.pages[0].nodes[0];
  for (const item of [p.header[0], p.footer[0]]) {
    assert.equal(place(tree, [item], { id: hero.id, where: 'inside' }, true), tree);
    assert.equal(
      place(tree, [cloneNodeWithFreshIds(item)], { id: hero.children[0].id, where: 'after' }),
      tree,
    );
  }
});
