import { test } from 'node:test';
import assert from 'node:assert/strict';
import { projectSchema } from '../src/types/editor.ts';
import { starter } from '../src/utils/initialElements.ts';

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
