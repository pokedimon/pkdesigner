import { useMemo, useState } from 'react';
import { FileCode2, FileArchive, Copy, Check, Folder, Braces, Files, Layers } from 'lucide-react';
import { useEditor } from '../context/useEditor';
import { connection } from '../utils/backend';
import { archive, buildSite } from '../export/archive';
import { filename, type Options } from '../export/generate';
import { Button, Modal } from './common/UI';
import '../css/code.css';

export default function Code() {
  const { project, selected, t, page, show } = useEditor();
  const [format, choose] = useState<Options['format']>('html');
  const [selection, select] = useState(false);
  const [compact, minify] = useState(false);
  const [active, open] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState('');
  const [copied, mark] = useState('');
  const lang = t('en', 'ru') as Options['lang'];
  const layer = selection && selected ? selected : undefined;
  const siteId = connection(project.id)?.id;
  const site = useMemo(
    () => buildSite(project, { format, lang, layer, compact, siteId }),
    [project, format, lang, layer, compact, siteId],
  );
  const main =
    format === 'react'
      ? layer
        ? 'src/Component.tsx'
        : 'src/Page' + (project.pages.indexOf(page) + 1) + '.tsx'
      : layer
        ? 'index.html'
        : filename(project, page);
  const current = Object.hasOwn(site.files, active) ? active : main;
  const code = site.files[current];
  const files = Object.keys(site.files).sort((a, b) =>
    a === main ? -1 : b === main ? 1 : a.localeCompare(b),
  );
  const size = new TextEncoder().encode(code).byteLength;
  function reset() {
    open('');
    fail('');
    mark('');
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      mark(current);
      window.setTimeout(() => mark(''), 2000);
    } catch {
      fail(t('Select the code and copy it manually.', 'Выделите и скопируйте код вручную.'));
    }
  }
  async function download() {
    setBusy(true);
    fail('');
    try {
      const file = await archive(site);
      const link = document.createElement('a');
      link.href = URL.createObjectURL(file);
      link.download = (layer?.name || project.name) + '-' + format + '.zip';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    } catch (e) {
      fail(t('Cannot package resource · ', 'Ошибка упаковки ресурса · ') + (e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title={t('Code & export', 'Код и экспорт')} close={() => show(null)}>
      <div className="codeTools row">
        <div className="segment">
          {(['html', 'react'] as const).map((f) => (
            <Button
              key={f}
              aria-pressed={f === format}
              className={format === f ? 'chosen' : ''}
              disabled={busy}
              onClick={() => {
                choose(f);
                reset();
              }}
            >
              {f === 'html' ? 'HTML / CSS / JS' : 'React / TSX'}
            </Button>
          ))}
        </div>
        <div className="spacer" />
        <label className="row">
          {layer ? <Layers /> : <Files />}
          <select
            aria-label={t('Export scope', 'Область экспорта')}
            disabled={busy}
            value={layer ? 'layer' : 'all'}
            onChange={(e) => {
              select(e.target.value === 'layer');
              reset();
            }}
          >
            <option value="all">
              {t('All pages', 'Все страницы')} ({project.pages.length})
            </option>
            <option value="layer" disabled={!selected || selected.isHidden}>
              {t('Selected layer', 'Выбранный слой')} {selected ? '· ' + selected.name : ''}
            </option>
          </select>
        </label>
      </div>
      <div className="codeView">
        <nav>
          <div className="row">
            <Folder />
            {t('Files', 'Файлы')}
          </div>
          {files.map((file) => (
            <Button
              key={file}
              title={file}
              className={file === current ? 'active' : ''}
              onClick={() => {
                reset();
                open(file);
              }}
            >
              {file.endsWith('.html') ? <FileCode2 /> : <Braces />}
              <span>{file}</span>
            </Button>
          ))}
          <small>
            {site.resources.size} {t('media files', 'медиафайлов')}
          </small>
        </nav>
        <section>
          <div className="line">
            <strong>{current}</strong>
            <Button onClick={copy}>
              {copied === current ? <Check /> : <Copy />}
              {copied === current ? t('Copied', 'Скопировано') : t('Copy', 'Копировать')}
            </Button>
          </div>
          <pre key={current} tabIndex={0}>
            <code>{code}</code>
          </pre>
          <small>
            {code.split('\n').length} {t('lines', 'строк')} · {(size / 1024).toFixed(1)} KB
          </small>
        </section>
      </div>
      <div className="line codeBottom">
        <label className="row">
          <input
            type="checkbox"
            checked={compact}
            disabled={busy}
            onChange={(e) => {
              minify(e.target.checked);
              mark('');
            }}
          />
          {t('Compact HTML & CSS', 'Сжать HTML и CSS')}
        </label>
        <Button className="primary" disabled={busy} onClick={download}>
          <FileArchive />
          {busy ? t('Packing…', 'Упаковка…') : t('Download ZIP', 'Скачать ZIP')}
        </Button>
      </div>
      <small>
        {format === 'react'
          ? t(
              'Unzip and run npm install, then npm run dev.',
              'Распакуйте и выполните npm install, затем npm run dev.',
            )
          : t('Unzip and open index.html.', 'Распакуйте архив и откройте index.html.')}{' '}
        {t(
          'Remote images and Google Fonts stay online.',
          'Внешние изображения и Google Fonts загружаются из сети.',
        )}
      </small>
      {site.live && (
        <small className={siteId ? '' : 'danger'}>
          {siteId
            ? t(
                'Live data requires Flask at /api/ on the same origin. The management key is excluded.',
                'Данные требуют Flask на том же домене по адресу /api/. Ключ управления исключён.',
              )
            : t('Connect the backend to make data bindings work.', 'Для работы привязок подключите бэкенд.')}
        </small>
      )}
      {error && (
        <span role="alert" className="danger">
          {error}
        </span>
      )}
    </Modal>
  );
}
