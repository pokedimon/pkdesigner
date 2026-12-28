import calendar from './calendar.js?raw';
import calendarCSS from './calendar.css?raw';
import choices from './choices.js?raw';
import choiceCSS from './choices.css?raw';
import listCSS from './lists.css?raw';
import motion from './motion.js?raw';
import { strToU8, zipSync, type Zippable } from 'fflate';
import inter from '@fontsource-variable/inter/index.css?raw';
import serif from '@fontsource/dm-serif-display/latin-400.css?raw';
import interLicense from '@fontsource-variable/inter/LICENSE?raw';
import serifLicense from '@fontsource/dm-serif-display/LICENSE?raw';
import visitor from './visitor.js?raw';
import staticJS from './static.js?raw';
import bindings from './Bindings.tsx?raw';
import { generate, type Options } from './generate';
import type { Project } from '../types/editor';

const urls = import.meta.glob<string>(
  [
    '/node_modules/@fontsource-variable/inter/files/inter-*-wght-normal.woff2',
    '/node_modules/@fontsource/dm-serif-display/files/dm-serif-display-latin-400-normal.woff2',
  ],
  { eager: true, query: '?url', import: 'default' },
);

export function buildSite(project: Project, options: Options) {
  const fonts = (inter + '\n' + serif).replaceAll('./files/', 'media/');
  const site = generate(project, options, {
    visitor,
    staticJS,
    bindings,
    fonts,
    motion,
    choices,
    calendar,
    calendarCSS,
    listCSS: listCSS + choiceCSS,
  });
  const prefix = options.format === 'react' ? 'public/' : '';
  const resources = new Map<string, string>();
  for (const [source, path] of site.assets) resources.set(prefix + path, source);
  for (const [path, url] of Object.entries(urls)) {
    const name = path.split('/').at(-1)!;
    if (fonts.includes('/' + name + ')')) resources.set(prefix + 'media/' + name, url);
  }
  return { ...site, resources };
}

export async function archive(site: ReturnType<typeof buildSite>) {
  const content: Zippable = {
    'licenses/Inter.txt': strToU8(interLicense),
    'licenses/DM-Serif-Display.txt': strToU8(serifLicense),
  };
  for (const [file, code] of Object.entries(site.files)) content[file] = strToU8(code);
  await Promise.all(
    [...site.resources].map(async ([file, src]) => {
      const response = await fetch(src, { redirect: 'error' });
      if (!response.ok || response.headers.get('content-type')?.includes('text/html')) throw Error(file);
      content[file] = [new Uint8Array(await response.arrayBuffer()), { level: 0 }];
    }),
  );
  return new Blob([zipSync(content).slice()], { type: 'application/zip' });
}
