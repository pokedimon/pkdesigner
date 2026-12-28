import { useMemo, useRef, useState } from 'react';
import { ImagePlus, Plus, Search, Pencil, Trash2, Wallpaper, Replace, Type } from 'lucide-react';
import { useEditor } from '../../context/useEditor';
import { Button, TextDialog } from '../common/UI';
import { library, addImages, imageLayer, imageTypes, readImage } from '../../utils/assets';
import { start, clearDrop } from '../dnd';
import type { Asset } from '../../types/editor';

export function Assets() {
  const m = useEditor(),
    { t, selected, project, store } = m;
  const assets = useMemo(() => library(project), [project]);
  const locked = m.selectedPath.some((v) => v.isLocked);
  const [query, search] = useState('');
  const [target, rename] = useState<Asset>();
  const [busy, work] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const visible = assets.filter((a) => a.name.toLowerCase().includes(query.toLowerCase()));
  async function upload(files: File[]) {
    if (!files.length || busy) return;
    work(true);
    const results = await Promise.allSettled(files.map(readImage));
    const valid = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
    if (valid.length) store.edit((p) => addImages(p, valid));
    if (valid.length !== files.length)
      m.notify(t('Some files are not valid images.', 'Часть файлов не удалось открыть как изображения.'));
    search('');
    work(false);
  }
  return (
    <section
      className="assetPanel sideBody"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) e.preventDefault();
      }}
      onDrop={(e) => {
        e.preventDefault();
        upload(Array.from(e.dataTransfer.files));
      }}
    >
      <div className="line">
        <strong>
          {t('Assets', 'Ресурсы')} · {assets.length}
        </strong>
        <Button title={t('Manage fonts', 'Управление шрифтами')} onClick={() => m.show('fonts')}>
          <Type />
          {t('Fonts', 'Шрифты')}
        </Button>
      </div>
      <input
        ref={input}
        hidden
        type="file"
        aria-label={t('Upload images', 'Загрузить изображения')}
        multiple
        accept={imageTypes.join(',')}
        onChange={(e) => {
          upload(Array.from(e.target.files ?? []));
          e.target.value = '';
        }}
      />
      <Button className="uploadDrop" disabled={busy} onClick={() => input.current?.click()}>
        <ImagePlus />
        {busy ? t('Loading…', 'Загрузка…') : t('Upload or drop images', 'Загрузите или перетащите фото')}
        <small>PNG · JPG · WebP · GIF</small>
      </Button>
      <label className="search">
        <Search size={14} />
        <input
          value={query}
          onChange={(e) => search(e.target.value)}
          placeholder={t('Search images', 'Найти изображение')}
        />
      </label>
      {!visible.length && <p className="hint">{t('No images found', 'Изображений нет')}</p>}
      <div className="assetGrid">
        {visible.map((a) => (
          <article key={a.id}>
            <button
              className="assetImage"
              aria-label={t('Insert image', 'Вставить изображение') + ' · ' + a.name}
              draggable
              onDragStart={(e) => start(e, 'asset:' + a.id)}
              onDragEnd={clearDrop}
              onClick={() => m.insert([imageLayer(a)], m.into)}
            >
              <img src={a.src} alt={a.name} loading="lazy" draggable={false} />
              <Plus size={14} />
            </button>
            <strong data-tip={a.name}>{a.name}</strong>
            <div className="row">
              {selected?.tag === 'img' && (
                <Button
                  title={t('Replace image', 'Заменить изображение')}
                  disabled={locked || !!selected.binding}
                  onClick={() =>
                    m.update(selected.id, { attributes: { ...selected.attributes, src: a.src } })
                  }
                >
                  <Replace />
                </Button>
              )}
              {selected && (
                <Button
                  title={t('Set as background', 'Установить фоном')}
                  disabled={locked}
                  onClick={() =>
                    m.style(
                      {
                        backgroundImage: 'url(' + JSON.stringify(a.src) + ')',
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                      },
                      false,
                    )
                  }
                >
                  <Wallpaper />
                </Button>
              )}
              <Button title={t('Rename asset', 'Переименовать ресурс')} onClick={() => rename(a)}>
                <Pencil />
              </Button>
              <Button
                title={t('Remove from library', 'Убрать из библиотеки')}
                onClick={() => store.edit((p) => ({ ...p, assets: library(p).filter((v) => v.id !== a.id) }))}
              >
                <Trash2 />
              </Button>
            </div>
          </article>
        ))}
      </div>
      {target && (
        <TextDialog
          title={t('Rename asset', 'Переименовать ресурс')}
          value={target.name}
          t={t}
          close={() => rename(undefined)}
          submit={(name) =>
            store.edit((p) => ({
              ...p,
              assets: library(p).map((a) => (a.id === target.id ? { ...a, name } : a)),
            }))
          }
        />
      )}
    </section>
  );
}
