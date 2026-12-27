import { test } from 'node:test';
import assert from 'node:assert/strict';
import { projectSchema } from '../src/types/editor.ts';
import { starter } from '../src/utils/initialElements.ts';
import { createSection, sectionNames } from '../src/utils/sections.ts';
import { saveItem, instance, syncItem, applyStyle, removeItem } from '../src/utils/kit.ts';
import { generate } from '../src/export/generate.ts';

test('component publishes across pages, keeps ids, skips locked copies and detaches safely', () => {
  let p = starter();
  p = saveItem(p, p.pages[0].nodes[0], 'component', 'Hero', 'hero');
  const item = p.kit[0];
  const copy = instance(item);
  const locked = { ...instance(item), isLocked: true };
  p.pages[1].nodes.push(copy, locked);
  const source = structuredClone(p.pages[0].nodes[0]);
  source.children[1].textContent = 'New title';
  source.children.reverse();
  const next = syncItem(p, item, source, true);
  assert.equal(next.pages[1].nodes.at(-1), locked);
  const result = next.pages[1].nodes.at(-2);
  assert.equal(result.id, copy.id);
  assert.equal(result.children.at(-2).id, copy.children[1].id);
  assert.equal(result.children.at(-2).textContent, 'New title');
  assert.equal(copy.children[1].textContent, 'Into the wild.');
  const removed = removeItem(next, item);
  assert.equal(removed.pages[1].nodes.at(-2).componentId, undefined);
  assert.equal(removed.pages[1].nodes.at(-2).children.at(-2).textContent, 'New title');
  for (const project of [p, next, removed])
    assert.ok(projectSchema.safeParse(JSON.parse(JSON.stringify(project))).success);
});

test('styles and color variables survive breakpoints and export without leaking unused templates', () => {
  let p = starter();
  const [badge, title] = p.pages[0].nodes[0].children;
  title.styles.color = 'var(--pk-brand)';
  p.kit = [{ kind: 'color', id: 'brand', name: 'Berry', value: '#c03188' }];
  p = saveItem(p, title, 'style', 'Title', 'type');
  p = applyStyle(p, p.kit[1], new Set([badge.id]));
  const styled = p.pages[0].nodes[0].children[0];
  assert.equal(styled.textContent, badge.textContent);
  assert.deepEqual(styled.variants, title.variants);
  for (const format of ['html', 'react']) {
    const { files } = generate(p, { format, lang: 'ru', compact: true }, { fonts: '' });
    const css = files[(format === 'html' ? '' : 'public/') + 'site.css'];
    assert.match(css, /--pk-brand:#c03188/);
    assert.match(css, /color:var\(--pk-brand\)/);
  }
  p = removeItem(p, p.kit[0]);
  assert.equal(p.kit[0].styles.color, '#c03188');
  assert.equal(p.pages[0].nodes[0].children[0].styles.color, '#c03188');
  assert.ok(projectSchema.safeParse(p).success);
});
test('editable section templates have fresh ids in both languages and validate on import', () => {
  const p = starter();
  for (const lang of [0, 1]) {
    sectionNames.forEach((labels, i) => {
      const n = createSection(i, (...options) => options[lang]);
      assert.equal(n.name, labels[lang]);
      assert.ok(n.variants[768]);
      p.pages[0].nodes.push(n);
    });
  }
  assert.ok(projectSchema.safeParse(p).success);
  p.kit = [{ kind: 'color', id: 'bad', name: 'bad', value: 'red;display:none' }];
  assert.equal(projectSchema.safeParse(p).success, false);
});
