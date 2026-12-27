import type { ElementNode, ElementStyles, SupportedTag } from '../types/editor.ts';
import { generateId } from './elementPresets.ts';
import type { Translate } from '../context/useEditor.ts';

export const sectionNames = [
  ['Cover', 'Обложка'],
  ['Image gallery', 'Галерея'],
  ['About us', 'О нас'],
  ['Pricing', 'Тарифы'],
  ['Testimonial', 'Отзыв'],
  ['Contact form', 'Форма связи'],
] as const;

export function createSection(index: number, t: Translate): ElementNode {
  const block = (
    tag: SupportedTag,
    name: string,
    styles: ElementStyles,
    content: string | ElementNode[],
    mobile?: ElementStyles,
  ): ElementNode => ({
    id: generateId(),
    tag,
    name,
    attributes: {},
    styles,
    ...(typeof content === 'string' ? { textContent: content } : { children: content }),
    ...(mobile ? { variants: { 768: { Default: mobile } } } : {}),
  });
  const title = (label: string) =>
    block(
      'h2',
      t('Title', 'Заголовок'),
      { fontFamily: 'DM Serif Display', fontSize: '74px', lineHeight: '1.03', letterSpacing: '-2px' },
      label,
      { fontSize: '40px', letterSpacing: '-1px' },
    );
  const caption = (label: string) =>
    block(
      'span',
      t('Caption', 'Подпись'),
      { fontSize: '14px', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '2px' },
      label,
    );
  const text = (value: string) =>
    block(
      'p',
      t('Description', 'Описание'),
      { fontSize: '21px', lineHeight: '1.55', maxWidth: '490px' },
      value,
      { fontSize: '17px' },
    );
  const button = (label: string) =>
    block(
      'button',
      label,
      {
        backgroundColor: '#dbf199',
        color: '#143831',
        borderRadius: '28px',
        fontWeight: '600',
        fontSize: '18px',
        padding: '15px 26px',
        cursor: 'pointer',
        width: 'fit-content',
      },
      label,
    );
  const photo = (file: string, alt: string, height: string) => ({
    ...block('img', alt, { width: '100%', height, objectFit: 'cover', borderRadius: '18px' }, '', {
      height: '260px',
    }),
    attributes: { src: '/images/' + file + '.jpg', alt },
  });
  const stack = {
    display: 'flex',
    flexDirection: 'column',
    gap: '24px',
    alignItems: 'flex-start',
    justifyContent: 'center',
  };
  const name = t(sectionNames[index][0], sectionNames[index][1]);
  const section = (items: ElementNode[], styles: ElementStyles = {}) =>
    block(
      'section',
      name,
      { ...stack, padding: '80px 7%', backgroundColor: '#faf9f4', color: '#143831', ...styles },
      items,
      { padding: '46px 6%', gap: '22px', gridTemplateColumns: 'minmax(0, 1fr)' },
    );
  const columns = {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    gap: '7%',
    alignItems: 'center',
  };
  const three = (items: ElementNode[]) =>
    block(
      'div',
      name,
      { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '22px', width: '100%' },
      items,
      { gridTemplateColumns: 'minmax(0, 1fr)' },
    );
  switch (index) {
    case 0:
      return section(
        [
          caption(t('Field notes   /   01', 'Путевые заметки   /   01')),
          title(t('The high trail', 'Тропа к вершинам')),
          text(
            t(
              'Follow the ridge from alpine meadows to the last light on the summit.',
              'Пройдите от альпийских лугов по горному хребту и встретьте закат на вершине.',
            ),
          ),
          button(t('Plan a hike', 'Выбрать поход')),
        ],
        {
          minHeight: '660px',
          color: '#fff',
          backgroundImage: 'linear-gradient(90deg, #102d29bf, #102d291a), url("/images/trail.jpg")',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        },
      );
    case 1:
      return section([
        title(t('Field journal', 'Дневник путешествий')),
        three(
          [
            ['coast', t('Sea cliffs', 'Утёсы')],
            ['alps', t('Pine forests', 'Сосновый лес')],
            ['peak', t('Glaciers', 'Ледники')],
          ].map(([file, label]) =>
            block('article', label, { ...stack, gap: '16px' }, [photo(file, label, '380px'), caption(label)]),
          ),
        ),
      ]);
    case 2:
      return section(
        [
          photo('lake', t('Mountain lake', 'Горное озеро'), '500px'),
          block('div', name, stack, [
            caption(name),
            title(t('Local guides', 'Местные гиды')),
            text(
              t(
                'We live in the valleys we explore. Our small groups travel on foot and stay in family-run cabins.',
                'Мы живём в долинах, по которым водим группы. Ходим пешком, ночуем в семейных гостевых домах.',
              ),
            ),
          ]),
        ],
        columns,
      );
    case 3:
      return section([
        title(t('Choose a route', 'Выберите маршрут')),
        three(
          [t('Day walk', 'Прогулка'), t('Weekend', 'Выходные'), t('Expedition', 'Экспедиция')].map(
            (label, i) =>
              block(
                'article',
                label,
                {
                  ...stack,
                  padding: '34px 9%',
                  borderRadius: '20px',
                  backgroundColor: i === 1 ? '#143831' : '#edf0e7',
                  color: i === 1 ? '#ffffff' : '#143831',
                },
                [
                  caption(label),
                  block(
                    'h3',
                    t('Price', 'Цена'),
                    { fontSize: '42px', fontWeight: '600' },
                    t(['$40', '$150', '$780'][i], ['4 000 ₽', '15 000 ₽', '78 000 ₽'][i]),
                  ),
                  text([t('Half a day', 'Полдня'), t('Two days', 'Два дня'), t('A full week', 'Неделя')][i]),
                  button(t('Book', 'Забронировать')),
                ],
              ),
          ),
        ),
      ]);
    case 4:
      return section(
        [
          caption(t('Guest notes', 'Впечатления')),
          title(
            t(
              '“We reached the pass just as the clouds opened.”',
              '«Мы вышли на перевал, когда расступились облака».',
            ),
          ),
          text(t('Ana · Dolomites', 'Анна · Доломиты')),
        ],
        { backgroundColor: '#143831', color: '#faf9f4', alignItems: 'center', textAlign: 'center' },
      );
    default: {
      const field = (tag: 'input' | 'textarea', placeholder: string) => ({
        ...block(
          tag,
          placeholder,
          {
            backgroundColor: '#ffffff',
            padding: '18px',
            borderRadius: '10px',
            width: '100%',
            color: '#143831',
            fontSize: '18px',
            minHeight: tag === 'textarea' ? '130px' : '50px',
          },
          '',
        ),
        attributes: { placeholder },
      });
      return section(
        [
          block('div', name, stack, [
            caption(t('Get in touch', 'Контакты')),
            title(t('Ask a guide', 'Вопрос гиду')),
            text(
              t(
                'Tell us about the trip you have in mind.',
                'Расскажите о путешествии, которое вы планируете.',
              ),
            ),
          ]),
          block('div', name, { ...stack, gap: '14px' }, [
            field('input', t('Your email', 'Ваша почта')),
            field('textarea', t('Message', 'Сообщение')),
            button(t('Send request', 'Отправить заявку')),
          ]),
        ],
        { ...columns, backgroundColor: '#e7ece5' },
      );
    }
  }
}
