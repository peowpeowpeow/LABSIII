import React from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from './Auth'

export function Layout() {
  const { id, logout } = useAuth()
  const navigate = useNavigate()
  return <>
    <header><div className="wrap bar">
      <Link to="/" className="brand"><i />ДонорКровь</Link>
      <nav aria-label="Основное меню">
        <NavLink to="/" end>Главная</NavLink>
        <NavLink to="/donors">Доноры</NavLink>
        <NavLink to="/about">О проекте</NavLink>
        <NavLink to="/dashboard">Кабинет</NavLink>
      </nav>
      {id ? <button className="quiet" onClick={() => {
        logout()
        navigate('/', { replace: true })
      }}>Выйти</button> : <NavLink className="quiet" to="/login">Войти</NavLink>}
    </div></header>
    <main className="wrap"><Outlet /></main>
  </>
}

export function Home() {
  return <section className="panel hero">
    <div><small>ДонорКровь</small><h1>Ваши визиты<br />в одном месте</h1>
      <p>Найдите свою карточку, уточните время следующего визита и адрес центра сдачи крови.</p>
      <Link className="button" to="/donors">Найти донора →</Link>
      <Link className="more" to="/dashboard">Личный кабинет</Link>
    </div>
    <svg viewBox="0 0 300 300" aria-hidden="true">
      <circle cx="150" cy="150" r="143" fill="#ffe1e0"/>
      <path d="M150 31C128 76 63 139 63 188a87 87 0 0 0 174 0C237 139 172 76 150 31" fill="#c81738"/>
      <path d="M150 218l-42-42c-23-27 14-57 42-27 28-30 65 0 42 27Z" fill="white"/>
    </svg>
  </section>
}
export function About() {
  return <section className="panel"><small>ДонорКровь</small><h1>О проекте</h1>
    <p>Платформа объединяет каталог доноров и расписание визитов в центры сдачи крови.</p>
    <h2>Как найти свой визит</h2>
    <p>В каталоге введите фамилию и откройте карточку. В личном кабинете визиты выбранного донора доступны сразу после входа.</p>
    <p>В учебной версии используются вымышленные профили. После перезапуска сервера список возвращается к исходным примерам.</p>
    <Link to="/donors">Перейти в каталог →</Link></section>
}
export function NotFound({ donor = false }) {
  return <section className="panel"><small>Ошибка 404</small>
    <h1>{donor ? 'Донор не найден' : 'Страница не найдена'}</h1>
    <p>{donor ? 'Проверьте номер карточки или найдите донора по фамилии.' : 'Проверьте адрес страницы.'}</p>
    <Link className="button" to={donor ? '/donors' : '/'}>{donor ? 'К списку доноров' : 'На главную'}</Link></section>
}
