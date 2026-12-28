import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { starter } from '../src/utils/initialElements.ts';
import { generate } from '../src/export/generate.ts';
import { newPage } from '../src/utils/projects.ts';

const source = (name) => readFileSync(new URL('../src/export/' + name, import.meta.url), 'utf8');
const sources = {
  choices: source('choices.js'),
  calendar: source('calendar.js'),
  calendarCSS: source('calendar.css'),
  visitor: source('visitor.js'),
  motion: source('motion.js'),
  listCSS: source('lists.css'),
  staticJS: source('static.js'),
  bindings: source('Bindings.tsx'),
  fonts: '',
};
const html = { format: 'html', lang: 'en', compact: false };

test('export nested routes, metadata, responsive states, rich text and safe values', () => {
  const p = starter();
  p.pages[1].path = '/shop/coast';
  p.pages[1].title = '</title><script>1</script>';
  p.pages[1].description = '"><style>body{display:none}</style>';
  p.pages.push(newPage('Missing', '/404'));
  const [hero] = p.pages[0].nodes;
  const [badge, title, copy] = hero.children;
  badge.isHidden = true;
  copy.textContent = 'abc <script>';
  copy.marks = [{ start: 0, end: 3, styles: { fontWeight: '700' } }];
  title.variants[390] = { Hover: { color: 'blue' } };
  title.variants[1920] = { Default: { fontSize: '145px' } };
  title.styles.opacity = '1;} body{display:none';
  const { files, assets } = generate(p, html, sources);
  assert.match(files['index.html'], /href="shop\/coast\/index.html"/);
  assert.match(files['index.html'], />abc<\/span> &lt;script&gt;/);
  assert.doesNotMatch(files['index.html'], /CURATED ADVENTURES/);
  assert.doesNotMatch(files['index.html'], /data-pk-/);
  assert.doesNotMatch(files['site.js'], /bindInteractions/);
  assert.match(files['shop/coast/index.html'], /href="\.\.\/\.\.\/index.html"/);
  assert.match(files['shop/coast/index.html'], /src="\.\.\/\.\.\/media\/alps.jpg"/);
  assert.doesNotMatch(files['shop/coast/index.html'], /<script>|<style>/);
  assert.match(files['404.html'], /<title>Missing<\/title>/);
  assert.match(files['site.css'], /@media \(max-width: 390px\)[^]*\.pk-hero_heading:hover/);
  assert.match(files['site.css'], /@media \(min-width: 1920px\)[^]*145px/);
  assert.doesNotMatch(files['site.css'], /body\{display:none/);
  assert.equal(assets.size, 4);
  assert.equal(assets.get('/images/lake.jpg'), 'media/lake.jpg');
  assert.match(files['site.css'], /url\("media\/lake.jpg"\)/);
  assert.deepEqual(Object.keys(generate(p, { ...html, compact: true }, sources).files), Object.keys(files));
});

test('export a layer with escaped TSX and deduplicated embedded media', () => {
  const p = starter(),
    layer = p.pages[0].nodes[1];
  const cards = layer.children[1].children;
  for (const card of cards) card.children[0].attributes.src = 'data:image/png;base64,QQ==';
  cards[1].children[1].textContent = 'Код {4} </h3> "раз"';
  const { files, assets } = generate(p, { ...html, layer, format: 'react' }, sources);
  assert.equal(assets.size, 1);
  assert.deepEqual(
    Object.keys(files).filter((f) => f.endsWith('.html')),
    ['index.html'],
  );
  const code = files['src/Component.tsx'];
  assert.match(code, /export default function Component/);
  assert.match(code, /Код \{4\} <\/h3> \\"раз\\"/);
  assert.doesNotMatch(code, /Into the wild|data:image/);
  assert.equal(JSON.parse(files['package.json']).scripts.build, 'tsc --noEmit && vite build');
});

test('only live pages receive the public site ID', () => {
  const p = starter(),
    siteId = 'a'.repeat(32);
  p.pages[0].nodes[0].children[1].binding = { kind: 'record', table: 'trips', field: 'city', id: 10 };
  const { files } = generate(p, { ...html, siteId }, sources);
  assert.ok(files['index.html'].includes(siteId));
  assert.match(files['index.html'], /data-query="\/10"/);
  assert.ok(!files['about/index.html'].includes(siteId));
  assert.doesNotMatch(files['site.js'], /Authorization|localStorage|^import |^export /m);
  const invalid = generate(p, { ...html, siteId: siteId + '.secret' }, sources);
  assert.doesNotMatch(invalid.files['index.html'], /secret/);
});

import { checkSite } from '../src/export/checks.ts';

test('export checks locate stale links and incomplete bindings without repeating shared regions', () => {
  const p = starter(),
    home = p.pages[0];
  const check = (layer) => checkSite(p, home, layer, (en) => en);
  assert.deepEqual(check(), []);
  p.header[0].children[0].attributes.page = 'missing';
  const form = p.pages[1].nodes[0];
  form.binding = { kind: 'form', table: 'contact' };
  const issues = check();
  assert.equal(issues.filter((i) => i.node.tag === 'a').length, 1);
  assert.deepEqual(
    check(form).map((i) => i.message),
    ['No linked fields', 'Add a submit button'],
  );
  form.isHidden = true;
  assert.equal(check().length, 1);
});

import { listSource } from '../src/utils/listSource.ts';
import { projectSchema } from '../src/types/editor.ts';

test('catalog options validate, encode literal filters and keep older bindings compatible', () => {
  const p = starter(),
    home = p.pages[0],
    hero = home.nodes[0];
  const b = { kind: 'list', table: 'places', limit: 5 };
  hero.binding = b;
  hero.children[0].binding = { kind: 'field', field: 'city' };
  assert.deepEqual(listSource(b), { query: '?limit=5', controls: '' });
  assert.ok(projectSchema.safeParse(p).success);
  const value = 'Москва & "A" #1? <west>';
  Object.assign(b, {
    filter: { field: 'region', value },
    order: 'asc',
    sort: 'city',
    paginate: true,
    searchable: true,
  });
  assert.ok(projectSchema.safeParse(p).success);
  const { query, controls } = listSource(b);
  assert.equal(controls, 'search page');
  assert.equal(new URLSearchParams(query).get('eq'), value);
  const { files } = generate(p, html, sources);
  assert.match(files['site.css'], /\.pk-list-pages/);
  assert.doesNotMatch(files['index.html'], /<west>/);
  assert.match(files['index.html'], /limit=5&amp;sort=city&amp;order=asc/);
  b.filter.value = '';
  assert.equal(checkSite(p, home, hero, (en) => en)[0].tab, 'data');
  for (const change of [
    { order: 'bad' },
    { sort: 'bad field' },
    { filter: { field: 'name', value: 'x'.repeat(513) } },
    { paginate: 1 },
  ]) {
    hero.binding = { ...b, ...change };
    assert.equal(projectSchema.safeParse(p).success, false);
  }
});
test('multiple filters preserve pair order, reject extra conditions and check all values', () => {
  const p = starter(),
    home = p.pages[0],
    hero = home.nodes[0];
  const binding = { kind: 'list', table: 'products', limit: 10, filter: { field: 'name', value: 'A&B' } };
  hero.binding = binding;
  assert.equal(listSource(binding).query, '?limit=10&filter=name&eq=A%26B');
  const extra = [
    { field: 'score', op: 'gte', value: '1' },
    { field: 'score', op: 'lte', value: '10' },
  ];
  binding.filter.and = extra;
  assert.ok(projectSchema.safeParse(p).success);
  const params = new URLSearchParams(listSource(binding).query);
  assert.deepEqual(params.getAll('filter'), ['name', 'score', 'score']);
  assert.deepEqual(params.getAll('eq'), ['A&B', '1', '10']);
  assert.deepEqual(params.getAll('op'), ['eq', 'gte', 'lte']);
  extra[1].value = '';
  assert.ok(checkSite(p, home, hero, (en) => en).some((issue) => issue.message === 'Enter a filter value'));
  extra[1].op = 'unknown';
  assert.equal(projectSchema.safeParse(p).success, false);
  binding.filter.and = Array(5).fill(extra[0]);
  assert.ok(projectSchema.safeParse(p).success);
  binding.filter.and.push(extra[0]);
  assert.equal(projectSchema.safeParse(p).success, false);
});
