import { useSettings } from './settings'
import React from 'react'
export function Loading({ failed, retry }) {
  const { t } = useSettings()
  return failed ? <div role="alert">{t('Не удалось загрузить данные.', 'Unable to load data.')} <button onClick={retry}>{t('Повторить', 'Retry')}</button></div>
    : <p role="status">{t('Загрузка…', 'Loading…')}</p>
}
