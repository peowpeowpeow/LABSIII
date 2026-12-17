import { GoalsPanel } from './Goals'
import { useSettings } from './settings'
import React from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { useData } from './data'
import { Loading } from './Loading'
import { useAuth } from './Auth'
import { NotFound } from './Pages'

export function Catalog() {
  const { t } = useSettings()
  const result = useData()
  const [params, setParams] = useSearchParams()
  const q = params.get('q') || ''
  const desc = params.get('sort') === 'desc'
  if (!result.data) return <Loading {...result} />
  const rows = result.data.filter(d => d.name.toLowerCase().includes(q.trim().toLowerCase()))
  if (desc) rows.reverse()
  function update(key, value) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }
  return <>
    <h1>{t('Доноры', 'Donors')}</h1>
    <div className="tools">
      <input type="search" value={q} placeholder={t('Поиск по фамилии или имени', 'Search by name')}
        aria-label={t('Поиск донора', 'Find a donor')} onChange={e => update('q', e.target.value)} />
      <button className="quiet" onClick={() => update('sort', desc ? '' : 'desc')}>
        {desc ? t('Я → А', 'Z → A') : t('А → Я', 'A → Z')}</button>
    </div>
    {!rows.length && <p>{t('Совпадений нет.', 'No results.')}</p>}
    {rows.map(d => <Link className="row" key={d.id} to={String(d.id)}
      state={{ search: params.toString() }}>
      <b>{d.bloodType}</b><strong>{d.name}</strong><span>№ {d.id} →</span>
    </Link>)}
  </>
}

export function Donor() {
  // Например, для /app/donors/2 значение id равно строке «2».
  const { id } = useParams()
  const { state } = useLocation()
  return <Profile id={id} search={state?.search} />
}

export function Dashboard() {
  const { id } = useAuth()
  return <Profile id={id} personal />
}

function Profile({ id, personal, search }) {
  const { t } = useSettings()
  const result = useData(id)
  if (result.data === null) return <NotFound donor />
  if (!result.data) return <Loading {...result} />
  const { donor, visits, centers } = result.data
  const labels = { planned: t('Запланирован', 'Scheduled'), done: t('Выполнен', 'Completed'), cancelled: t('Отменён', 'Cancelled') }
  return <>
    <Link to={{ pathname: '/donors', search }}>{t('← Все доноры', '← All donors')}</Link>
    <section className="panel profile">
      <small>{personal ? t('Личный кабинет', 'Dashboard') : t('Карточка донора', 'Donor profile')} · № {id}</small>
      <h1>{donor.name}</h1>
      <p>{t('Группа крови', 'Blood type')} <b>{donor.bloodType}</b></p>
      {personal && <GoalsPanel />}
      <h2>{personal ? t('Мои визиты', 'My visits') : t('Визиты', 'Visits')}</h2>
      {!visits.length && <p>{t('Визитов пока нет.', 'No visits yet.')}</p>}
      {visits.map(v => {
        const center = centers.find(c => c.id === v.centerId)
        return <article key={v.id}>
          <strong>{v.date.split('-').reverse().join('.')} · {v.time}</strong>
          <span>{labels[v.status]}</span>
          <div>{center?.name} · {center?.address}</div>
        </article>
      })}
    </section>
  </>
}
