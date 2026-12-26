import type { ElementNode, ElementStyles, SupportedTag } from '../types/editor.ts';
import { cloneNodeWithFreshIds } from './treeUtils.ts';
import { generateId } from './elementPresets.ts';
import { newProject, newPage } from './projects.ts';

function block(
  tag: SupportedTag,
  name: string,
  styles: ElementStyles,
  content: string | ElementNode[],
  mobile?: ElementStyles,
): ElementNode {
  return {
    id: generateId(),
    tag,
    name,
    styles,
    attributes: {},
    ...(typeof content === 'string' ? { textContent: content } : { children: content }),
    ...(mobile ? { variants: { 768: { Default: mobile } } } : {}),
  };
}
const serif = 'DM Serif Display';
const row: ElementStyles = { display: 'flex', alignItems: 'center', justifyContent: 'space-between' };
const button: ElementStyles = {
  borderRadius: '80px',
  fontWeight: '550',
  padding: '16px 27px',
  fontSize: '18px',
  cursor: 'pointer',
  display: 'inline-block',
};
export function starter() {
  const p = newProject('Terra Travel');
  const home = p.pages[0],
    places = newPage('Destinations', '/destinations'),
    about = newPage('About', '/about');
  function link(name: string, text: string, page: string, styles: ElementStyles, mobile?: ElementStyles) {
    return { ...block('a', name, styles, text, mobile), attributes: { page } };
  }
  const cards = [
    ['alps', 'Yosemite', 'United States'],
    ['coast', 'Algarve', 'Portugal'],
    ['peak', 'Rocky Mountains', 'Canada'],
  ].map(([img, title, country]) =>
    block('article', title, { display: 'grid', gap: '8px' }, [
      {
        ...block(
          'img',
          'Landscape',
          { width: '100%', height: '270px', objectFit: 'cover', borderRadius: '18px', margin: '0 0 12px' },
          '',
        ),
        attributes: { src: '/images/' + img + '.jpg', alt: title },
      },
      block('h3', 'Location', { fontFamily: serif, fontSize: '32px' }, title),
      block('span', 'Country', { color: '#63716b', fontSize: '18px' }, country),
    ]),
  );
  const collection = block(
    'section',
    'Destinations',
    { padding: '62px 6% 85px', backgroundColor: '#fcfbf7' },
    [
      block('div', 'Section header', row, [
        block(
          'h2',
          'Section title',
          { fontFamily: serif, fontSize: '56px', letterSpacing: '-1.6px' },
          'Featured escapes',
          { fontSize: '32px' },
        ),
        link(
          'All destinations',
          'View all  ↗',
          places.id,
          { fontSize: '19px', fontWeight: '500' },
          { fontSize: '14px' },
        ),
      ]),
      block(
        'div',
        'Cards',
        { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '26px', margin: '34px 0 0' },
        cards,
        { gridTemplateColumns: '1fr' },
      ),
    ],
    { padding: '32px 5%' },
  );
  const heading = block(
    'h1',
    'Hero heading',
    {
      fontFamily: serif,
      color: '#ffffff',
      fontWeight: '400',
      fontSize: '112px',
      lineHeight: '1.1',
      letterSpacing: '-4px',
      textAlign: 'center',
    },
    'Into the wild.',
    { fontSize: '58px', letterSpacing: '-2px' },
  );
  heading.id = 'hero_heading';
  p.header = [
    block(
      'header',
      'Navigation',
      { ...row, backgroundColor: '#fcfbf7', padding: '24px 6%' },
      [
        link(
          'Wordmark',
          'Terra.',
          home.id,
          { fontFamily: serif, fontSize: '45px', lineHeight: '1', letterSpacing: '-2px' },
          { fontSize: '32px' },
        ),
        block(
          'nav',
          'Menu',
          { ...row, gap: '43px', fontSize: '18px', fontWeight: '500' },
          [
            link('Home', 'Home', home.id, {}, { display: 'none' }),
            link('Destinations', 'Destinations', places.id, {}),
            link('About', 'About', about.id, {}),
          ],
          { gap: '16px', fontSize: '14px' },
        ),
        link(
          'Plan trip',
          'Plan a trip  ↗',
          about.id,
          { ...button, backgroundColor: '#18362c', color: '#ffffff' },
          { display: 'none' },
        ),
      ],
      { padding: '18px 5%' },
    ),
  ];
  home.nodes = [
    block(
      'section',
      'Hero section',
      {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '674px',
        color: '#ffffff',
        backgroundImage: 'linear-gradient(#10251e38, #0c211f5e), url("/images/lake.jpg")',
        backgroundPosition: 'center 56%',
        backgroundSize: 'cover',
        padding: '68px 5%',
      },
      [
        block(
          'span',
          'Eyebrow',
          { fontSize: '16px', letterSpacing: '4px', fontWeight: '600', margin: '0 0 20px' },
          'CURATED ADVENTURES',
          { fontSize: '12px' },
        ),
        heading,
        block(
          'p',
          'Description',
          {
            maxWidth: '575px',
            fontSize: '24px',
            lineHeight: '1.52',
            textAlign: 'center',
            margin: '44px 0 40px',
          },
          'Discover untamed landscapes and unforgettable journeys off the beaten path.',
          { fontSize: '17px' },
        ),
        link(
          'Explore button',
          'Explore destinations   →',
          places.id,
          { ...button, color: '#19332c', backgroundColor: '#ffffff', padding: '20px 34px' },
          { fontSize: '15px' },
        ),
      ],
      { minHeight: '520px' },
    ),
    collection,
  ];
  places.nodes = [cloneNodeWithFreshIds(collection, false)];
  about.nodes = [
    block('main', 'About', { padding: '10%', backgroundColor: '#fcfbf7' }, [
      block('h1', 'Title', { fontFamily: serif, fontSize: '64px' }, 'About Terra.'),
      block(
        'p',
        'Intro',
        { fontSize: '24px' },
        'We plan small-group journeys through the mountains and along the coast.',
      ),
      link('Contact', 'Plan your trip →', places.id, {
        ...button,
        margin: '32px 0',
        backgroundColor: '#18362c',
        color: '#ffffff',
      }),
    ]),
  ];
  p.pages.push(places, about);
  p.footer = [
    block('footer', 'Footer', { backgroundColor: '#18362c', color: '#ffffff', padding: '40px 6%' }, [
      link('Back home', '© Terra Travel', home.id, { fontSize: '18px' }),
    ]),
  ];
  return p;
}
