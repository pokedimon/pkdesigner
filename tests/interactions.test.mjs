import { test } from 'node:test';
import assert from 'node:assert/strict';
import { projectSchema } from '../src/types/editor.ts';
import { starter } from '../src/utils/initialElements.ts';
import { saveItem, instance, syncItem } from '../src/utils/kit.ts';
import { cloneBranch } from '../src/utils/treeUtils.ts';
import { checkSite } from '../src/export/checks.ts';

const motion = { trigger: 'view', repeat: true, effect: 'fade', duration: 500, delay: 0, easing: 'ease' };

test('copies and published components keep actions inside their own instance', () => {
  let p = starter();
  const hero = p.pages[0].nodes[0];
  const [badge, title, description] = hero.children;
  badge.action = { kind: 'toggle', target: description.id };
  description.action = { kind: 'scroll', target: p.footer[0].id };
  const [copy, other] = cloneBranch([badge, description]);
  assert.equal(copy.action.target, other.id);
  assert.notEqual(other.id, description.id);
  assert.equal(other.action.target, p.footer[0].id);
  assert.equal(cloneBranch([badge])[0].action.target, description.id);
  p = saveItem(p, hero, 'component', 'Hero', 'hero');
  const item = p.kit[0];
  const created = instance(item);
  assert.equal(created.children[0].action.target, created.children[2].id);
  p.pages[1].nodes.push(created);
  const updated = structuredClone(p.pages[0].nodes[0]);
  updated.children[0].action.target = title.id;
  const result = syncItem(p, item, updated, true);
  const [control, headline] = result.pages[1].nodes.at(-1).children;
  assert.equal(control.action.target, headline.id);
  assert.equal(headline.id, created.children[1].id);
  assert.ok(projectSchema.safeParse(result).success);
});

test('export checks consider the layer boundary, hidden targets and all pages of shared controls', () => {
  const p = starter(),
    home = p.pages[0];
  const [badge, title] = home.nodes[0].children;
  const check = (layer) => checkSite(p, home, layer, (en) => en);
  badge.action = { kind: 'animate', target: title.id };
  assert.match(check()[0].message, /Choose an animation/);
  title.motion = motion;
  title.startHidden = true;
  badge.action.kind = 'toggle';
  assert.deepEqual(check(), []);
  assert.equal(check(badge)[0].tab, 'events');
  title.isHidden = true;
  assert.match(check()[0].message, /missing or hidden/);
  title.isHidden = false;
  p.header[0].children[0].action = { kind: 'scroll', target: title.id };
  const errors = check();
  assert.equal(errors.length, 1);
  assert.equal(errors[0].page, p.pages[1]);
});

test('project import restricts actions, target identifiers, timings and effect names', () => {
  const p = starter();
  const [control] = p.pages[0].nodes;
  control.action = { kind: 'show', target: control.id };
  control.motion = motion;
  assert.ok(projectSchema.safeParse(JSON.parse(JSON.stringify(p))).success);
  for (const invalid of [{ delay: -1 }, { duration: 10001 }, { trigger: 'unknown' }, { effect: 'unknown' }]) {
    control.motion = { ...motion, ...invalid };
    assert.equal(projectSchema.safeParse(p).success, false);
  }
  control.motion = motion;
  for (const action of [
    { kind: 'show', target: '[x]' },
    { kind: 'unknown', target: control.id },
  ]) {
    control.action = action;
    assert.equal(projectSchema.safeParse(p).success, false);
  }
});

test('sequence validation and copying preserve each step, including references in a component', () => {
  const p = starter(),
    hero = p.pages[0].nodes[0];
  const [badge, title, description] = hero.children;
  const step = { kind: 'show', target: description.id, wait: 200 };
  badge.action = {
    kind: 'hide',
    target: title.id,
    steps: [step, { kind: 'scroll', target: p.footer[0].id }],
  };
  const item = saveItem(p, hero, 'component', 'Hero', 'hero').kit[0];
  const [control, head, detail] = instance(item).children;
  assert.equal(control.action.target, head.id);
  assert.deepEqual(control.action.steps, [{ ...step, target: detail.id }, badge.action.steps[1]]);
  assert.ok(projectSchema.safeParse(p).success);
  const check = () => checkSite(p, p.pages[0], undefined, (en) => en);
  assert.deepEqual(check(), []);
  description.isHidden = true;
  assert.match(check()[0].message, /Step 2/);
  badge.action.steps = Array(10).fill(step);
  assert.equal(projectSchema.safeParse(p).success, false);
  badge.action.steps = [{ ...step, wait: -2 }];
  assert.equal(projectSchema.safeParse(p).success, false);
  badge.action.steps = [step];
  title.motion = { ...motion, extra: [motion] };
  assert.equal(projectSchema.safeParse(p).success, false);
  title.motion.extra = [{ ...motion, trigger: 'hover' }];
  assert.ok(projectSchema.safeParse(p).success);
});
