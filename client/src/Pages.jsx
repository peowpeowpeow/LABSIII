import { Summary } from './Goals'
import { useSettings } from './settings'
import React from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from './Auth'

export function Layout() {
  const { t, theme, lang, toggleTheme, toggleLanguage } = useSettings()
  const { id, logout } = useAuth()
  const navigate = useNavigate()
  return <>
    <header><div className="wrap bar">
      <Link to="/" className="brand"><i />ДонорКровь</Link>
      <nav aria-label={t('Основное меню', 'Main menu')}>
        <NavLink to="/" end>{t('Главная', 'Home')}</NavLink>
        <NavLink to="/donors">{t('Доноры', 'Donors')}</NavLink>
        <NavLink to="/about">{t('О проекте', 'About')}</NavLink>
        <NavLink to="/dashboard">{t('Кабинет', 'Dashboard')}</NavLink>
      </nav>
      <div className="choices">
        <button className="quiet" onClick={toggleTheme}>
          {theme === 'light' ? t('Тёмная', 'Dark') : t('Светлая', 'Light')}
        </button>
        <button className="quiet" onClick={toggleLanguage}>{lang === 'ru' ? 'EN' : 'RU'}</button>
      {id ? <button className="quiet" onClick={() => {
        logout()
        navigate('/', { replace: true })
      }}>{t('Выйти', 'Log out')}</button> : <NavLink className="quiet" to="/login">{t('Войти', 'Log in')}</NavLink>}
      </div>
    </div>
    {id && <div className="total"><Link to="/dashboard"><Summary /></Link></div>}
    </header>
    <main className="wrap"><Outlet /></main>
  </>
}

export function Home() {
  const { t } = useSettings()
  return <section className="panel hero">
    <div><small>ДонорКровь</small><h1>{t('Ваши визиты', 'Your visits')}<br />{t('в одном месте', 'in one place')}</h1>
      <p>{t('Найдите свою карточку, уточните время следующего визита и адрес центра сдачи крови.', 'Find your donor profile, check your next visit and locate the donation centre.')}</p>
      <Link className="button" to="/donors">{t('Найти донора →', 'Find a donor →')}</Link>
      <Link className="more" to="/dashboard">{t('Личный кабинет', 'Dashboard')}</Link>
    </div>
    <svg viewBox="0 0 300 300" aria-hidden="true">
      <circle cx="150" cy="150" r="143" fill="#ffe1e0"/>
      <path d="M150 31C128 76 63 139 63 188a87 87 0 0 0 174 0C237 139 172 76 150 31" fill="#c81738"/>
      <path d="M150 218l-42-42c-23-27 14-57 42-27 28-30 65 0 42 27Z" fill="white"/>
    </svg>
  </section>
}
export function About() {
  const { t } = useSettings()
  return <section className="panel"><small>ДонорКровь</small><h1>{t('О проекте', 'About')}</h1>
    <p>{t('Платформа объединяет каталог доноров и расписание визитов в центры сдачи крови.', 'The platform brings together a donor directory and a schedule of visits to donation centres.')}</p>
    <h2>{t('Как найти свой визит', 'How to find a visit')}</h2>
    <p>{t('В каталоге введите фамилию и откройте карточку. В личном кабинете визиты выбранного донора доступны сразу после входа.', 'Search by surname and open a profile. Your visits appear on your dashboard after login.')}</p>
    <p>{t('В учебной версии используются вымышленные профили. После перезапуска сервера список возвращается к исходным примерам.', 'This demo uses fictional profiles. Restarting the server restores the sample records.')}</p>
    <p><Link to="/demo">{t('Как передаётся тема', 'How the theme is shared')}</Link></p>
    <Link to="/donors">{t('Перейти в каталог →', 'Open directory →')}</Link></section>
}
export function NotFound({ donor = false }) {
  const { t } = useSettings()
  return <section className="panel"><small>{t('Ошибка 404', 'Error 404')}</small>
    <h1>{donor ? t('Донор не найден', 'Donor not found') : t('Страница не найдена', 'Page not found')}</h1>
    <p>{donor ? t('Проверьте номер карточки или найдите донора по фамилии.', 'Check the ID or search by surname.') : t('Проверьте адрес страницы.', 'Check the address.')}</p>
    <Link className="button" to={donor ? '/donors' : '/'}>{donor ? t('К списку доноров', 'Back to donors') : t('На главную', 'Home')}</Link></section>
}
