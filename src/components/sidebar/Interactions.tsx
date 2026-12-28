import { Choice } from '../common/Choice';
import { useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  ArrowDown,
  ArrowUp,
  ArrowLeft,
  ArrowRight,
  Maximize2,
  Activity,
  Blend,
  Play,
  MousePointerClick,
  Zap,
  RotateCcw,
  LocateFixed,
  Timer,
} from 'lucide-react';
import {
  actionKinds,
  effects,
  triggers,
  timings,
  stepLimit,
  type Step,
  type Motion,
} from '../../types/editor';
import { useEditor } from '../../context/useEditor';
import { actionsOf, sequence, motionsOf, animations, targets } from '../../utils/interactions';
import { locked } from '../../utils/treeUtils';
import { playMotion } from '../../export/motion.js';
import { Button, Section } from '../common/UI';

const initial: Motion = { effect: 'rise', trigger: 'load', duration: 550, delay: 0, easing: 'ease-out' };
function TimeField({
  name,
  value,
  delay = false,
  change,
}: {
  name: string;
  value: number;
  delay?: boolean;
  change: (n: number) => void;
}) {
  const low = delay ? 0 : 50,
    high = delay ? 30000 : 10000;
  const { t } = useEditor();
  return (
    <div className="motionTime">
      <div className="line">
        <span>{name}</span>
        <div className="row">
          <input
            type="number"
            key={value}
            aria-label={name}
            defaultValue={value}
            min={low}
            max={high}
            step={50}
            onBlur={(e) => {
              const raw = e.target.value;
              const next = raw ? Math.max(low, Math.min(high, Math.round(Number(raw)))) : value;
              e.target.value = String(next);
              if (next !== value) change(next);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
            }}
          />
          <small>{t('ms', 'мс')}</small>
        </div>
      </div>
      <input
        type="range"
        min={low}
        max={Math.max(3000, value)}
        step={50}
        aria-label={name + t(' slider', ' · ползунок')}
        value={value}
        onChange={(e) => change(Number(e.target.value))}
      />
    </div>
  );
}

export default function Interactions() {
  const m = useEditor(),
    { t, selected: n, nodes } = m;
  const [selectedStep, pickStep] = useState(0),
    [selectedTrack, pickTrack] = useState(0);
  const choices = useMemo(() => targets(nodes), [nodes]);
  if (!n) return null;
  if (m.selectedPath.some((v) => v.isLocked))
    return (
      <p className="hint">
        {t('Unlock this layer or its parent in Layers.', 'Снимите блокировку слоя или его родителя.')}
      </p>
    );
  if (m.ids.length > 1)
    return (
      <p className="hint">
        {t('Choose one layer to edit interactions.', 'Для настройки событий выберите один слой.')}
      </p>
    );
  const steps = actionsOf(n),
    tracks = motionsOf(n);
  const index = Math.max(0, Math.min(selectedStep, steps.length - 1)),
    track = Math.max(0, Math.min(selectedTrack, tracks.length - 1));
  const action = steps[index],
    motion = tracks[track];
  const target = choices.find((v) => v.id === action?.target)?.node;
  const labels = [
    t('Scroll to', 'Прокрутить к'),
    t('Toggle visibility', 'Переключить'),
    t('Show', 'Показать'),
    t('Hide', 'Скрыть'),
    t('Play animation', 'Запустить эффект'),
  ];
  const triggerNames = [
    t('Page load', 'Загрузка'),
    t('In view', 'Видимость'),
    t('Hover', 'Наведение'),
    t('Click', 'Нажатие'),
    t('Manual', 'Вручную'),
  ];
  const available = triggers.filter((kind) => !tracks.some((v) => v.trigger === kind));
  const saveSteps = (next: Step[], active: number) => {
    m.update(n.id, { action: sequence(next) });
    pickStep(Math.max(0, Math.min(active, next.length - 1)));
  };
  const changeStep = (next: Step | undefined) => {
    const copy = steps.slice();
    if (next) copy[index] = next;
    else copy.splice(index, 1);
    saveSteps(copy, index);
  };
  const move = (by: number) => {
    const copy = steps.slice();
    copy.splice(index, 1);
    copy.splice(index + by, 0, action);
    saveSteps(copy, index + by);
  };
  const set = (value: Partial<Motion>, key?: string) => {
    const next = tracks.slice();
    next[track] = { ...(motion ?? initial), ...value };
    m.update(n.id, { motion: animations(next) }, key && key + track);
  };
  const removeTrack = () => {
    m.update(n.id, { motion: animations(tracks.filter((_, i) => i !== track)) });
    pickTrack(Math.max(0, track - 1));
  };
  const showMotion = () => {
    const element = document.querySelector('.frame [data-selected]');
    if (motion && element && !playMotion(element, motion))
      m.notify(t('Check your reduced motion settings.', 'В системе включено уменьшение движения.'));
  };
  const waiting = action && !target;
  const info = t(
    'Actions run in Preview and on exported sites.',
    'Действия работают в просмотре и на экспортированном сайте.',
  );
  return (
    <div className="eventsPanel">
      <div className="eventIntro">
        <strong>
          <Zap />
          {n.name}
        </strong>
        <small>{info}</small>
      </div>
      <Section name={t('On click', 'При нажатии')} open>
        {!['input', 'textarea'].includes(n.tag) && (
          <>
            {steps.length > 1 && (
              <div className="stepList">
                {steps.map((step, i) => {
                  const name = choices.find((v) => v.id === step.target)?.node.name;
                  return (
                    <Button key={i} aria-pressed={i === index} onClick={() => pickStep(i)}>
                      <b>{i + 1}</b>
                      <span>
                        {labels[actionKinds.indexOf(step.kind)]}
                        <small>{name || t('Choose a layer…', 'Выберите слой…')}</small>
                      </span>
                      {!!step.wait && (
                        <small>
                          +{step.wait} {t('ms', 'мс')}
                        </small>
                      )}
                    </Button>
                  );
                })}
              </div>
            )}
            <label className="eventLine">
              <span>
                <MousePointerClick />
                {t('Action', 'Действие')}
              </span>
              <Choice
                aria-label={t('Click action', 'Действие при нажатии')}
                value={action?.kind ?? ''}
                onChange={(next) => {
                  const kind = next as (typeof actionKinds)[number];
                  changeStep(kind ? { ...action, kind, target: action?.target ?? '' } : undefined);
                }}
              >
                {steps.length <= 1 && <option value="">{t('Default', 'Обычное')}</option>}
                {actionKinds.map((kind, i) => (
                  <option key={kind} value={kind}>
                    {labels[i]}
                  </option>
                ))}
              </Choice>
            </label>
            {action && (
              <>
                <div className="targetPicker">
                  <small>{t('Target layer', 'Целевой слой')}</small>
                  <div className="row">
                    <Choice
                      aria-label={t('Target layer', 'Целевой слой')}
                      value={target?.id ?? ''}
                      onChange={(next) => changeStep({ ...action, target: next })}
                    >
                      <option value="">{t('Choose a layer…', 'Выберите слой…')}</option>
                      {choices.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.id === n.id ? t('This layer', 'Этот слой') : v.name}
                        </option>
                      ))}
                    </Choice>
                    <Button
                      title={t('Select target', 'Выбрать цель')}
                      disabled={!target}
                      onClick={() => {
                        m.select(target!.id);
                        m.setTab('events');
                        m.centerOn((v) => Math.abs(v) + 1);
                      }}
                    >
                      <LocateFixed />
                    </Button>
                  </div>
                </div>
                {waiting && (
                  <small className="danger">
                    {action.target
                      ? t('Target missing or hidden.', 'Цель отсутствует или скрыта.')
                      : t('Select a target to finish setup.', 'Укажите цель действия.')}
                  </small>
                )}
                {target && target !== n && ['toggle', 'show', 'hide'].includes(action.kind) && (
                  <label className="row">
                    <input
                      type="checkbox"
                      checked={!!target.startHidden}
                      disabled={locked(m.nodes, target.id)}
                      onChange={(e) => m.update(target.id, { startHidden: e.target.checked || undefined })}
                    />
                    {t('Hide target initially', 'Изначально скрыть цель')}
                  </label>
                )}
                {action.kind === 'animate' && target && !target.motion && (
                  <small className="danger">
                    {t('Choose an animation on the target.', 'Настройте анимацию целевого слоя.')}
                  </small>
                )}
                <label className="stepWait">
                  {t('Wait before step', 'Пауза до шага')}
                  <input
                    type="number"
                    min={0}
                    max={30000}
                    step={50}
                    key={index + ':' + (action.wait ?? 0)}
                    defaultValue={action.wait ?? 0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') e.currentTarget.blur();
                    }}
                    onBlur={(e) => {
                      const wait = Math.max(0, Math.min(30000, Math.round(Number(e.target.value))));
                      e.target.value = String(wait);
                      if (wait !== (action.wait ?? 0)) changeStep({ ...action, wait: wait || undefined });
                    }}
                  />
                  <small>{t('ms', 'мс')}</small>
                </label>
                <div className="stepTools">
                  <Button
                    disabled={steps.length >= stepLimit}
                    onClick={() => saveSteps([...steps, { kind: 'show', target: '' }], steps.length)}
                  >
                    <Plus />
                    {t('Add step', 'Добавить шаг')}
                  </Button>
                  {steps.length > 1 && (
                    <>
                      <Button
                        disabled={index === 0}
                        title={t('Move step up', 'Шаг выше')}
                        onClick={() => move(-1)}
                      >
                        <ArrowUp />
                      </Button>
                      <Button
                        disabled={index === steps.length - 1}
                        title={t('Move step down', 'Шаг ниже')}
                        onClick={() => move(1)}
                      >
                        <ArrowDown />
                      </Button>
                    </>
                  )}
                  <Button title={t('Remove step', 'Удалить шаг')} onClick={() => changeStep(undefined)}>
                    <Trash2 />
                  </Button>
                </div>
                {['button', 'a'].includes(n.tag) && (
                  <small>
                    {t(
                      'Remove all steps to restore the link or form submission.',
                      'Удалите все шаги, чтобы вернуть переход по ссылке или отправку формы.',
                    )}
                  </small>
                )}
              </>
            )}
          </>
        )}
        <label className="row">
          <input
            type="checkbox"
            checked={!!n.startHidden}
            onChange={(e) => m.update(n.id, { startHidden: e.target.checked || undefined })}
          />
          {t('Start this layer hidden', 'Скрыть слой при запуске')}
        </label>
      </Section>
      <Section name={t('Animation', 'Анимация')} open>
        {tracks.length > 1 && (
          <div className="trackTabs">
            {tracks.map((v, i) => (
              <Button key={i} aria-pressed={track === i} onClick={() => pickTrack(i)}>
                {i + 1} · {triggerNames[triggers.indexOf(v.trigger)]}
              </Button>
            ))}
          </div>
        )}
        <div className="effectGrid">
          {effects.map((effect, i) => {
            const Icon = [Blend, ArrowUp, ArrowDown, ArrowRight, ArrowLeft, Maximize2, Activity][i];
            const name = t(
              ['Fade', 'Rise', 'Drop', 'From left', 'From right', 'Zoom', 'Pulse'][i],
              ['Плавно', 'Вверх', 'Вниз', 'Слева', 'Справа', 'Масштаб', 'Пульс'][i],
            );
            return (
              <Button key={effect} aria-pressed={motion?.effect === effect} onClick={() => set({ effect })}>
                <Icon />
                {name}
              </Button>
            );
          })}
          <Button disabled={!motion} onClick={removeTrack}>
            <RotateCcw />
            {tracks.length > 1 ? t('Remove', 'Удалить') : t('None', 'Сброс')}
          </Button>
        </div>
        {motion && (
          <>
            <label className="eventLine">
              <span>
                <Zap />
                {t('Trigger', 'Запуск')}
              </span>
              <Choice
                aria-label={t('Animation trigger', 'Запуск анимации')}
                value={motion.trigger}
                onChange={(next) => set({ trigger: next as Motion['trigger'] })}
              >
                {triggers.map((kind, i) => (
                  <option
                    key={kind}
                    value={kind}
                    disabled={kind !== motion.trigger && !available.includes(kind)}
                  >
                    {triggerNames[i]}
                  </option>
                ))}
              </Choice>
            </label>
            {available.length > 0 && (
              <Button
                className="addTrack"
                onClick={() => {
                  m.update(n.id, {
                    motion: animations([
                      ...tracks,
                      { ...initial, trigger: available.includes('click') ? 'click' : available[0] },
                    ]),
                  });
                  pickTrack(tracks.length);
                }}
              >
                <Plus />
                {t('Add animation', 'Добавить анимацию')}
              </Button>
            )}
            {motion.trigger === 'view' && (
              <label className="row">
                <input
                  type="checkbox"
                  checked={!!motion.repeat}
                  onChange={(e) => set({ repeat: e.target.checked })}
                />
                {t('Repeat on re-entry', 'Повторять при появлении')}
              </label>
            )}
            {motion.trigger === 'manual' && (
              <small>
                {t(
                  'Use Play animation on another layer to start it.',
                  'В другом слое выберите действие «Запустить эффект».',
                )}
              </small>
            )}
            <TimeField
              name={t('Duration', 'Длительность')}
              value={motion.duration}
              change={(duration) => set({ duration }, 'duration')}
            />
            <TimeField
              name={t('Delay', 'Задержка')}
              delay
              value={motion.delay}
              change={(delay) => set({ delay }, 'delay')}
            />
            <label className="eventLine">
              <span>
                <Timer />
                {t('Easing', 'Темп')}
              </span>
              <Choice
                aria-label={t('Easing', 'Темп')}
                value={motion.easing}
                onChange={(next) => set({ easing: next as Motion['easing'] })}
              >
                {timings.map((value, i) => (
                  <option key={value} value={value}>
                    {t(value, ['Плавно', 'Замедление', 'Ускорение', 'Разгон и спад', 'Равномерно'][i])}
                  </option>
                ))}
              </Choice>
            </label>
            <div className="motionTrack" aria-hidden="true">
              <span style={{ marginLeft: (100 * motion.delay) / (motion.delay + motion.duration) + '%' }} />
            </div>
            <Button className="primary" onClick={showMotion}>
              <Play />
              {t('Play effect', 'Показать эффект')}
            </Button>
            <small>
              {t(
                'Respects the visitor’s reduced motion setting.',
                'Учитывает системную настройку уменьшения движения.',
              )}
            </small>
          </>
        )}
      </Section>
    </div>
  );
}
