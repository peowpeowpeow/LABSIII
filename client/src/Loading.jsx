import React from 'react'
export function Loading({ failed, retry }) {
  return failed ? <div role="alert">Не удалось загрузить данные. <button onClick={retry}>Повторить</button></div>
    : <p role="status">Загрузка…</p>
}
