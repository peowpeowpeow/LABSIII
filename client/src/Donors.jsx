import React from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { useData } from './data'
import { Loading } from './Loading'
import { useAuth } from './Auth'
import { NotFound } from './Pages'

export function Catalog() {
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
    <h1>Доноры</h1>
    <div className="tools">
      <input type="search" value={q} placeholder="Поиск по фамилии или имени"
        aria-label="Поиск донора" onChange={e => update('q', e.target.value)} />
      <button className="quiet" onClick={() => update('sort', desc ? '' : 'desc')}>
        {desc ? 'Я → А' : 'А → Я'}</button>
    </div>
    {!rows.length && <p>Совпадений нет.</p>}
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
  const result = useData(id)
  if (result.data === null) return <NotFound donor />
  if (!result.data) return <Loading {...result} />
  const { donor, visits, centers } = result.data
  const labels = { planned: 'Запланирован', done: 'Выполнен', cancelled: 'Отменён' }
  return <>
    <Link to={{ pathname: '/donors', search }}>← Все доноры</Link>
    <section className="panel profile">
      <small>{personal ? 'Личный кабинет' : 'Карточка донора'} · № {id}</small>
      <h1>{donor.name}</h1>
      <p>Группа крови <b>{donor.bloodType}</b></p>
      <h2>{personal ? 'Мои визиты' : 'Визиты'}</h2>
      {!visits.length && <p>Визитов пока нет.</p>}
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
