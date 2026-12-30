import { useState } from 'react';
import type { CSSProperties } from 'react';
import {
  AREAS,
  RING_POSITIONS,
  areaByKey,
  areaName,
  areaPalette,
  areaProgress,
  chartProgress,
  countInYear,
  currentStreak,
  effectiveTarget,
  emptyHabit,
  encodeShareChart,
  focusSecondsToday,
  formatFocusDuration,
  formatPercent,
  generateIcsForChart,
  habit,
  habitProgress,
  isLeapYear,
  longestStreak,
  periodCompletions,
  todayStatus,
} from '../../../domain/goal';
import type { AreaKey, Chart, Habit, HabitFrequency, HabitPriority, Language } from '../../../domain/goal';
import type { Selection } from '../../board/types';
import { downloadTextFile, exportMandalaPng } from '../../../shared/exportBoard';
import { dateString } from '../../../shared/date';
import { t } from '../../../shared/i18n';
import { Icon } from '../../../shared/ui/Icon';
import { NiceSelect } from '../../../shared/ui/NiceSelect';
import { ProgressRing } from '../../../shared/ui/ProgressRing';
import { Calendar } from './Calendar';

const WEEKDAYS = [
  { value: 1, tr: 'Pzt', en: 'Mon' }, { value: 2, tr: 'Sal', en: 'Tue' },
  { value: 3, tr: 'Çar', en: 'Wed' }, { value: 4, tr: 'Per', en: 'Thu' },
  { value: 5, tr: 'Cum', en: 'Fri' }, { value: 6, tr: 'Cmt', en: 'Sat' },
  { value: 0, tr: 'Paz', en: 'Sun' },
];

type Props = {
  chart: Chart;
  selection: Selection;
  open: boolean;
  selectedDate: string;
  month: Date;
  language: Language;
  dark: boolean;
  lockFutureDates: boolean;
  readOnly?: boolean;
  onClose: () => void;
  onArea: (key: AreaKey) => void;
  onHabit: (key: AreaKey, index: number) => void;
  onChartEdit: (patch: Partial<Chart>) => void;
  onAreaEdit: (key: AreaKey, title: string) => void;
  onAreaColorEdit: (key: AreaKey, color?: string) => void;
  onHabitEdit: (key: AreaKey, index: number, patch: Partial<Habit>) => void;
  onMonth: (offset: number) => void;
  onDate: (date: string) => void;
  onToggleDay: () => void;
  onToggleLockFuture: (value: boolean) => void;
};

export function DetailPanel({ chart, selection, open, selectedDate, month, language, dark,
  lockFutureDates, readOnly = false, onClose, onArea, onHabit, onChartEdit, onAreaEdit,
  onAreaColorEdit, onHabitEdit, onMonth, onDate, onToggleDay, onToggleLockFuture }: Props) {
  const area = selection.kind === 'main' ? null : areaByKey(selection.area);
  const item = selection.kind === 'habit' ? habit(chart, selection.area, selection.index) : null;
  const pal = area ? areaPalette(chart, area) : { color: '#4f5d53' };
  const [editing, setEditing] = useState(() => selection.kind === 'habit' && !item?.title.trim() && !readOnly);
  const [draftChart, setDraftChart] = useState({ title: chart.title, year: chart.year });
  const [draftArea, setDraftArea] = useState({ name: area ? areaName(chart, area) : '', color: area ? chart.areaColors?.[area.key] || '' : '' });
  const [draftHabit, setDraftHabit] = useState<Habit>(() => item
    ? { ...item, frequency: item.title ? item.frequency || 'custom' : 'daily' }
    : emptyHabit());
  const [draftTags, setDraftTags] = useState((item?.tags || []).join(', '));
  const [draftLockFuture, setDraftLockFuture] = useState(lockFutureDates);
  const [shareMsg, setShareMsg] = useState(false);
  const today = dateString(new Date());

  const beginEdit = () => {
    setDraftChart({ title: chart.title, year: chart.year });
    if (area) setDraftArea({ name: areaName(chart, area), color: chart.areaColors?.[area.key] || '' });
    if (item) {
      setDraftHabit({ ...item, frequency: item.frequency || 'custom' });
      setDraftTags((item.tags || []).join(', '));
    }
    setDraftLockFuture(lockFutureDates);
    setEditing(true);
  };

  const cancelEdit = () => {
    if (item && !item.title.trim()) onClose();
    else setEditing(false);
  };

  const saveEdit = () => {
    if (selection.kind === 'main') {
      onChartEdit({ title: draftChart.title.trim() || chart.title, year: draftChart.year });
    } else if (selection.kind === 'area') {
      onAreaEdit(selection.area, draftArea.name.trim() || area!.name);
      if ((chart.areaColors?.[selection.area] || '') !== draftArea.color) onAreaColorEdit(selection.area, draftArea.color || undefined);
    } else {
      if (!draftHabit.title.trim()) return;
      onHabitEdit(selection.area, selection.index, {
        title: draftHabit.title.trim(),
        frequency: draftHabit.frequency, frequencyCount: draftHabit.frequencyCount,
        customRule: draftHabit.customRule, target: effectiveTarget(draftHabit, chart.year),
        priority: draftHabit.priority, unit: draftHabit.unit?.trim() || '',
        tags: draftTags.split(',').map((value) => value.trim()).filter(Boolean),
      });
      if (draftLockFuture !== lockFutureDates) onToggleLockFuture(draftLockFuture);
    }
    setEditing(false);
  };

  const copyShare = async () => {
    const token = encodeShareChart(chart);
    const url = `${location.origin}${location.pathname}#/share?data=${token}`;
    try { await navigator.clipboard.writeText(url); }
    catch { window.prompt('Link:', url); }
    setShareMsg(true);
    setTimeout(() => setShareMsg(false), 2600);
  };

  const title = selection.kind === 'main' ? chart.title
    : selection.kind === 'area' ? areaName(chart, area!)
      : item?.title || (language === 'en' ? 'New habit' : 'Yeni alışkanlık');
  const kicker = selection.kind === 'main' ? language === 'en' ? 'MAIN GOAL' : 'ANA HEDEF'
    : selection.kind === 'area' ? language === 'en' ? 'AREA' : 'ALAN'
      : areaName(chart, area!).toUpperCase();

  const frequency = draftHabit.frequency || 'custom';
  const customKind = draftHabit.customRule?.kind || 'total';
  const missingWeekday = selection.kind === 'habit' && frequency === 'custom' && customKind === 'weekdays'
    && !(draftHabit.customRule?.weekdays || []).length;
  const setFrequency = (next: HabitFrequency) => setDraftHabit((previous) => ({
    ...previous, frequency: next,
    frequencyCount: next === 'weekly' ? previous.frequency === 'weekly' ? previous.frequencyCount || 3 : 3
      : next === 'monthly' ? previous.frequency === 'monthly' ? previous.frequencyCount || 4 : 4
        : previous.frequencyCount,
    customRule: next === 'custom' ? previous.customRule || { kind: 'total' } : previous.customRule,
  }));

  return <aside className={`goal-sidebar detail-panel ${open ? 'is-open' : ''}`}
    style={{ '--selected-accent': pal.color } as CSSProperties}
    onKeyDown={(event) => { if (editing && event.key === 'Escape') { event.stopPropagation(); cancelEdit(); } }}
    aria-label={editing ? (language === 'en' ? 'Edit goal' : 'Hedef düzenleme') : title}>
    <div className="sidebar-top">
      <div><span className="section-kicker">{editing ? language === 'en' ? 'EDIT' : 'DÜZENLE' : kicker}</span>
        <h2>{title}</h2></div>
      <div className="sidebar-top-actions">
        {!readOnly && !editing && <button type="button" className="sidebar-icon-action" onClick={beginEdit}
          aria-label={language === 'en' ? 'Edit' : 'Düzenle'} title={language === 'en' ? 'Edit' : 'Düzenle'}>
          <Icon name="edit" size={18} /></button>}
        <button type="button" className="close-button" onClick={onClose} aria-label={language === 'en' ? 'Close' : 'Kapat'}>
          <Icon name="close" size={20} /></button>
      </div>
    </div>
    {editing ? <div className="sidebar-scroll detail-content detail-edit-content">
      {selection.kind === 'main' && <>
        <label className="field-label" htmlFor="edit-chart-title">{language === 'en' ? 'Main goal name' : 'Ana hedef adı'}</label>
        <input id="edit-chart-title" className="text-field" maxLength={64} value={draftChart.title}
          onChange={(event) => setDraftChart((previous) => ({ ...previous, title: event.target.value }))} />
        <label className="field-label" htmlFor="edit-chart-year">{language === 'en' ? 'Plan year' : 'Plan yılı'}</label>
        <input id="edit-chart-year" className="text-field" type="number" min={2020} max={2100} value={draftChart.year}
          onChange={(event) => setDraftChart((previous) => ({ ...previous, year: Math.max(2020, Math.min(2100, Number(event.target.value) || chart.year)) }))} />
      </>}
      {selection.kind === 'area' && <>
        <label className="field-label" htmlFor="edit-area-name">{language === 'en' ? 'Area name' : 'Alan adı'}</label>
        <input id="edit-area-name" className="text-field" maxLength={64} value={draftArea.name}
          onChange={(event) => setDraftArea((previous) => ({ ...previous, name: event.target.value }))} />
        <label className="field-label" htmlFor="edit-area-color">{language === 'en' ? 'Area color' : 'Alan rengi'}</label>
        <div className="color-picker-controls"><input id="edit-area-color" type="color" value={draftArea.color || area!.color}
          onChange={(event) => setDraftArea((previous) => ({ ...previous, color: event.target.value }))} />
          {draftArea.color && <button type="button" className="ghost-pill" onClick={() => setDraftArea((previous) => ({ ...previous, color: '' }))}>
            {language === 'en' ? 'Default' : 'Varsayılan'}</button>}</div>
      </>}
      {selection.kind === 'habit' && <>
        <label className="field-label" htmlFor="edit-habit-name">{language === 'en' ? 'Habit name' : 'Alışkanlık adı'}</label>
        <input id="edit-habit-name" className="text-field" autoFocus maxLength={64} value={draftHabit.title}
          placeholder={language === 'en' ? 'e.g. Read a book' : 'Örn. Kitap oku'}
          onChange={(event) => setDraftHabit((previous) => ({ ...previous, title: event.target.value }))} />
        <label className="field-label">{language === 'en' ? 'How often?' : 'Ne sıklıkla?'}</label>
        <div className="schedule-options">
          {([
            ['daily', language === 'en' ? 'Every day' : 'Her gün'],
            ['weekly', language === 'en' ? 'Weekly' : 'Haftada'],
            ['monthly', language === 'en' ? 'Monthly' : 'Ayda'],
            ['custom', language === 'en' ? 'Custom' : 'Özel ayarla'],
          ] as [HabitFrequency, string][]).map(([value, label]) =>
            <button key={value} type="button" className={frequency === value ? 'is-active' : ''}
              aria-pressed={frequency === value} onClick={() => setFrequency(value)}>{label}</button>)}
        </div>
        {(frequency === 'weekly' || frequency === 'monthly') && <div className="schedule-count">
          <span>{language === 'en' ? 'Complete' : 'Tamamla'}</span>
          <input type="number" min={1} max={frequency === 'weekly' ? 7 : 31}
            aria-label={language === 'en' ? 'Times per period' : 'Dönem başına gün sayısı'}
            value={draftHabit.frequencyCount || 1} onChange={(event) => setDraftHabit((previous) => ({ ...previous,
              frequencyCount: Math.max(1, Math.min(frequency === 'weekly' ? 7 : 31, Number(event.target.value) || 1)),
            }))} />
          <span>{frequency === 'weekly' ? language === 'en' ? 'different days each week' : 'farklı gün / hafta'
            : language === 'en' ? 'different days each month' : 'farklı gün / ay'}</span>
        </div>}
        {frequency === 'custom' && <div className="custom-rule-box">
          <label className="field-label" htmlFor="custom-rule">{language === 'en' ? 'Custom rule' : 'Özel kural'}</label>
          <NiceSelect<'total' | 'weekdays' | 'interval'> id="custom-rule"
            label={language === 'en' ? 'Custom rule' : 'Özel kural'} value={customKind}
            onChange={(next) => setDraftHabit((previous) => ({ ...previous, customRule: {
              kind: next,
              weekdays: previous.customRule?.weekdays || [1, 3, 5],
              intervalDays: previous.customRule?.intervalDays || 2,
              startDate: previous.customRule?.startDate || `${chart.year}-01-01`,
            } }))}
            options={[
              { value: 'total', label: language === 'en' ? 'Total completions' : 'Toplam yapılma sayısı' },
              { value: 'weekdays', label: language === 'en' ? 'Specific weekdays' : 'Haftanın belirli günleri' },
              { value: 'interval', label: language === 'en' ? 'Every X days' : 'X günde bir' },
            ]} />
          {customKind === 'total' && <div className="schedule-count"><span>{language === 'en' ? 'Goal' : 'Hedef'}</span>
            <input type="number" min={1} max={isLeapYear(chart.year) ? 366 : 365} value={draftHabit.target}
              onChange={(event) => setDraftHabit((previous) => ({ ...previous,
                target: Math.max(1, Math.min(isLeapYear(chart.year) ? 366 : 365, Number(event.target.value) || 1)),
              }))} />
            <span>{language === 'en' ? 'completed days' : 'tamamlanan gün'}</span></div>}
          {customKind === 'weekdays' && <div className="weekday-picks">
            {WEEKDAYS.map((day) => <button type="button" key={day.value}
              className={(draftHabit.customRule?.weekdays || []).includes(day.value) ? 'is-active' : ''}
              aria-pressed={(draftHabit.customRule?.weekdays || []).includes(day.value)}
              onClick={() => setDraftHabit((previous) => {
                const days = previous.customRule?.weekdays || [];
                return { ...previous, customRule: { ...previous.customRule, kind: 'weekdays', weekdays: days.includes(day.value)
                  ? days.filter((value) => value !== day.value) : [...days, day.value] } };
              })}>{language === 'en' ? day.en : day.tr}</button>)}
          </div>}
          {missingWeekday && <p className="inline-notice">{language === 'en' ? 'Choose at least one day.' : 'En az bir gün seç.'}</p>}
          {customKind === 'interval' && <div className="schedule-count"><span>{language === 'en' ? 'Every' : 'Her'}</span>
            <input type="number" min={2} max={365} value={draftHabit.customRule?.intervalDays || 2}
              onChange={(event) => setDraftHabit((previous) => ({ ...previous, customRule: {
                ...previous.customRule, kind: 'interval', intervalDays: Math.max(2, Math.min(365, Number(event.target.value) || 2)),
              } }))} /><span>{language === 'en' ? 'days' : 'günde bir'}</span></div>}
          {customKind === 'interval' && <><label className="field-label" htmlFor="interval-start">{language === 'en' ? 'Starting on' : 'Başlangıç günü'}</label>
            <input id="interval-start" className="text-field" type="date" min={`${chart.year}-01-01`} max={`${chart.year}-12-31`}
              value={draftHabit.customRule?.startDate || `${chart.year}-01-01`}
              onChange={(event) => setDraftHabit((previous) => ({ ...previous, customRule: {
                ...previous.customRule, kind: 'interval', startDate: event.target.value,
              } }))} /></>}
        </div>}
        <details className="edit-advanced"><summary>{language === 'en' ? 'More options' : 'Diğer seçenekler'} <Icon name="chevron" size={16} /></summary>
          <label className="field-label" htmlFor="edit-priority">{t(language, 'priority')}</label>
          <NiceSelect<HabitPriority> id="edit-priority" label={t(language, 'priority')}
            value={draftHabit.priority || 'medium'}
            onChange={(next) => setDraftHabit((previous) => ({ ...previous, priority: next }))}
            options={[
              { value: 'high', label: t(language, 'prioHigh') },
              { value: 'medium', label: t(language, 'prioMedium') },
              { value: 'low', label: t(language, 'prioLow') },
            ]} />
          <label className="field-label" htmlFor="edit-unit">{t(language, 'unit')}</label>
          <input id="edit-unit" className="text-field" maxLength={16} value={draftHabit.unit || ''}
            onChange={(event) => setDraftHabit((previous) => ({ ...previous, unit: event.target.value }))} />
          <label className="field-label" htmlFor="edit-tags">{t(language, 'tags')}</label>
          <input id="edit-tags" className="text-field" value={draftTags}
            onChange={(event) => setDraftTags(event.target.value)} />
          <label className="lock-future-toggle"><input type="checkbox" checked={draftLockFuture}
            onChange={(event) => setDraftLockFuture(event.target.checked)} /><span>{t(language, 'lockFuture')}</span></label>
        </details>
      </>}
      <div className="detail-edit-actions">
        <button type="button" className="ghost-pill" onClick={cancelEdit}>{language === 'en' ? 'Cancel' : 'Vazgeç'}</button>
        <button type="button" className="primary-button" disabled={(selection.kind === 'habit' && !draftHabit.title.trim()) || missingWeekday}
          onClick={saveEdit}>{language === 'en' ? 'Save' : 'Kaydet'}</button>
      </div>
    </div> : <div className="sidebar-scroll detail-content detail-view-content">
      {selection.kind === 'main' && <>
        <div className="detail-hero-summary"><ProgressRing value={chartProgress(chart)} secondary="" />
          <div><span className="section-kicker">{language === 'en' ? 'PLAN PROGRESS' : 'PLAN İLERLEMESİ'}</span>
            <strong>{formatPercent(chartProgress(chart))}</strong><p>{chart.year}</p></div></div>
        <h3 className="sidebar-section-title">{language === 'en' ? 'Areas' : 'Ana alanlar'}</h3>
        {AREAS.map((entry) => <button key={entry.key} type="button" className="linked-goal" onClick={() => onArea(entry.key)}>
          <span>{areaName(chart, entry)}</span><strong>{formatPercent(areaProgress(chart, entry.key))}</strong><Icon name="right" size={16} /></button>)}
        <details className="detail-more"><summary>{language === 'en' ? 'Share and export' : 'Paylaş ve dışa aktar'} <Icon name="chevron" size={16} /></summary>
          <div className="export-actions"><button type="button" className="ghost-pill" onClick={() => exportMandalaPng(chart, dark)}>
            <Icon name="image" size={14} /> {t(language, 'exportPng')}</button>
            <button type="button" className="ghost-pill" onClick={() => downloadTextFile(
              `${chart.title.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.ics`, generateIcsForChart(chart), 'text/calendar;charset=utf-8',
            )}><Icon name="calendar" size={14} /> {t(language, 'exportIcs')}</button>
            <button type="button" className="ghost-pill" onClick={() => void copyShare()}><Icon name="share" size={14} /> {t(language, 'shareLink')}</button></div>
          {shareMsg && <p className="inline-notice">{t(language, 'shareCopied')}</p>}
        </details>
      </>}
      {selection.kind === 'area' && <>
        <div className="detail-hero-summary"><ProgressRing value={areaProgress(chart, selection.area)} secondary="" />
          <div><span className="section-kicker">{language === 'en' ? 'AREA PROGRESS' : 'ALAN İLERLEMESİ'}</span>
            <strong>{formatPercent(areaProgress(chart, selection.area))}</strong>
            <p>{RING_POSITIONS.filter((index) => habit(chart, selection.area, index).title.trim()).length}/8 {language === 'en' ? 'habits defined' : 'alışkanlık tanımlı'}</p></div></div>
        <h3 className="sidebar-section-title">{language === 'en' ? 'Habits in this area' : 'Bu alandaki alışkanlıklar'}</h3>
        {RING_POSITIONS.map((index, position) => {
          const child = habit(chart, selection.area, index);
          return <button key={index} type="button" className="linked-goal" onClick={() => onHabit(selection.area, index)}>
            <span>{child.title || `${position + 1}. ${language === 'en' ? 'Add habit' : 'Alışkanlık ekle'}`}</span>
            <strong>{child.title ? formatPercent(habitProgress(child, chart.year)) : '—'}</strong><Icon name="right" size={16} /></button>;
        })}
      </>}
      {selection.kind === 'habit' && item && <>
        <div className="habit-view-top"><div className="habit-view-progress"><span>{language === 'en' ? 'Progress' : 'İlerleme'}</span>
          <strong>{countInYear(item, chart.year)}/{effectiveTarget(item, chart.year)}</strong>
          <div className="sidebar-progress-track"><span style={{ width: `${habitProgress(item, chart.year) * 100}%` }} /></div></div>
          <div className="habit-view-streak"><span>🔥 {currentStreak(item.dates.filter((day) => day.startsWith(`${chart.year}-`)))} {language === 'en' ? 'days' : 'gün'}</span>
            <small>{language === 'en' ? 'Best' : 'En iyi'} {longestStreak(item.dates.filter((day) => day.startsWith(`${chart.year}-`)))}</small></div></div>
        {item.title && chart.year === new Date().getFullYear() && <div className="habit-due-note">
          {item.frequency === 'weekly' || item.frequency === 'monthly'
            ? `${periodCompletions(item, today)}/${item.frequencyCount || 1} · ${item.frequency === 'weekly' ? language === 'en' ? 'this week' : 'bu hafta' : language === 'en' ? 'this month' : 'bu ay'}`
            : todayStatus(item, today, chart.year) === 'optional' ? language === 'en' ? 'Unscheduled goal' : 'Planlanmamış hedef'
              : item.frequency === 'daily' ? language === 'en' ? 'Every day' : 'Her gün'
                : language === 'en' ? 'Custom schedule' : 'Özel tekrar kuralı'}</div>}
        <Calendar item={item} month={month} selectedDate={selectedDate} year={chart.year}
          language={language} lockFutureDates={lockFutureDates} onMonth={onMonth} onDate={onDate} />
        <div className="selected-day-card"><div><span>{language === 'en' ? 'SELECTED DAY' : 'SEÇİLİ GÜN'}</span>
          <strong>{new Date(`${selectedDate}T12:00:00`).toLocaleDateString(language === 'en' ? 'en-US' : 'tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })}</strong></div>
          {!readOnly && chart.year === new Date().getFullYear() && (!lockFutureDates || selectedDate <= today) && <button type="button"
            className={`done-button ${item.dates?.includes(selectedDate) ? 'is-done' : ''}`} onClick={onToggleDay}>
            <Icon name={item.dates?.includes(selectedDate) ? 'check' : 'plus'} size={16} />
            {item.dates?.includes(selectedDate) ? language === 'en' ? 'Done' : 'Yapıldı' : language === 'en' ? 'Mark done' : 'Yapıldı'}</button>}
        </div>
        {focusSecondsToday(item, selectedDate) > 0 && <div className="habit-work-summary">
          <Icon name="timer" size={18} /><span>{language === 'en' ? 'Worked' : 'Çalışıldı'} <strong>{formatFocusDuration(focusSecondsToday(item, selectedDate))}</strong></span></div>}
        {(item.entries?.[selectedDate]?.focusSessions || []).length > 0 && <details className="detail-more">
          <summary>{language === 'en' ? 'Focus sessions' : 'Çalışma oturumları'} <Icon name="chevron" size={16} /></summary>
          {(item.entries?.[selectedDate]?.focusSessions || []).map((session) => <div className="detail-log-row" key={session.id}>
            <span>{new Date(session.endedAt).toLocaleTimeString(language === 'en' ? 'en-US' : 'tr-TR', { hour: '2-digit', minute: '2-digit' })}</span>
            <strong>{formatFocusDuration(session.seconds)}</strong></div>)}
        </details>}
        <details className="detail-more"><summary>{language === 'en' ? 'Daily note' : 'Günlük not'} <Icon name="chevron" size={16} /></summary>
          {item.unit && <><label className="field-label" htmlFor="habit-day-value">{t(language, 'dailyValue')} ({item.unit})</label>
            <input id="habit-day-value" className="text-field" type="number" min={0}
              disabled={readOnly || chart.year !== new Date().getFullYear() || (lockFutureDates && selectedDate > today)}
              value={item.entries?.[selectedDate]?.value ?? ''}
              onChange={(event) => onHabitEdit(selection.area, selection.index, { entries: {
                ...(item.entries || {}), [selectedDate]: { ...(item.entries?.[selectedDate] || { date: selectedDate }),
                  value: event.target.value === '' ? undefined : Number(event.target.value) },
              } })} /></>}
          <textarea className="text-field day-note-area" rows={3}
            disabled={readOnly || chart.year !== new Date().getFullYear() || (lockFutureDates && selectedDate > today)}
            value={item.entries?.[selectedDate]?.note || ''}
            placeholder={language === 'en' ? 'How did it go?' : 'Bugün nasıl geçti?'}
            onChange={(event) => onHabitEdit(selection.area, selection.index, { entries: {
              ...(item.entries || {}), [selectedDate]: { ...(item.entries?.[selectedDate] || { date: selectedDate }), note: event.target.value },
            } })} />
        </details>
      </>}
    </div>}
  </aside>;
}
