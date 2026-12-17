import React from 'react'
import { useSettings } from './settings'
import { types } from './goalsReducer'
import { useGoals, useGoalDispatch } from './GoalContext'

export function Summary() {
  const rows = useGoals()
  const { t } = useSettings()
  const total = field => rows.reduce((sum, row) => sum + row[field], 0)
  return <strong>{t('Цели', 'Goals')} · {total('done')} / {total('target')}</strong>
}

export function GoalsPanel() {
  const rows = useGoals()
  const dispatch = useGoalDispatch()
  const { t } = useSettings()
  const names = { whole: t('Цельная кровь', 'Whole blood'),
    plasma: t('Плазма', 'Plasma'), platelets: t('Тромбоциты', 'Platelets') }
  return <section className="goals">
    <h2>{t('Мои цели', 'My goals')}</h2>
    <p>{t('Выберите вид донации и задайте количество. Отметки о выполнении видны только в этом браузере.',
      'Choose a donation type and a target. Progress is saved in this browser only.')}</p>
    <div className="choices">{types.map(kind =>
      <button key={kind} className="quiet" disabled={rows.some(x => x.kind === kind)}
        onClick={() => dispatch({ type: 'ADD', kind })}>+ {names[kind]}</button>)}</div>
    {!rows.length && <p>{t('Целей пока нет.', 'No goals yet.')}</p>}
    {rows.map(({ kind, done, target }) => {
      const send = (type, value) => dispatch({ type, kind, value })
      return <article key={kind} aria-label={names[kind]}>
        <div className="goalLine">
          <strong>{names[kind]}</strong>
          <div className="choices">
            <button className="quiet" disabled={target <= Math.max(1, done)}
              aria-label={t('Уменьшить цель', 'Decrease target')}
              onClick={() => send('TARGET', target - 1)}>−</button>
            <strong aria-live="polite">{done} / {target}</strong>
            <button className="quiet" disabled={target >= 99}
              aria-label={t('Увеличить цель', 'Increase target')}
              onClick={() => send('TARGET', target + 1)}>+</button>
          </div>
        </div>
        <progress aria-label={names[kind]} value={done} max={target} />
        <div className="choices">
          <button disabled={done === target} onClick={() => send('DONE', done + 1)}>
            {done === target ? t('Цель достигнута', 'Goal reached') : t('Отметить сдачу', 'Mark as done')}</button>
          <button className="quiet" disabled={!done} onClick={() => send('DONE', done - 1)}>
            {t('Отменить отметку', 'Undo')}</button>
          <button className="quiet" onClick={() => {
            if (confirm(t('Удалить цель?', 'Delete goal?'))) send('REMOVE')
          }}>{t('Удалить', 'Delete')}</button>
        </div>
      </article>
    })}
    {rows.length > 1 && <button className="quiet" onClick={() => {
      if (confirm(t('Удалить все цели?', 'Clear all goals?'))) dispatch({ type: 'RESET' })
    }}>{t('Сбросить все цели', 'Clear all goals')}</button>}
  </section>
}
