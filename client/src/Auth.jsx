import { useSettings } from './settings'
import React, { createContext, useContext, useState } from 'react'
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useData } from './data'
import { Loading } from './Loading'

const Auth = createContext(null)
const storageKey = 'donor.pz23.id'
export const useAuth = () => useContext(Auth)

export function AuthProvider({ children }) {
  const [id, setId] = useState(() => localStorage.getItem(storageKey))
  function login(value) {
    localStorage.setItem(storageKey, value)
    setId(value)
  }
  function logout() {
    localStorage.removeItem(storageKey)
    setId(null)
  }
  return <Auth.Provider value={{ id, login, logout }}>{children}</Auth.Provider>
}

export function PrivateRoute() {
  const { id } = useAuth()
  const location = useLocation()
  return id ? <Outlet /> :
    <Navigate to="/login" replace state={{ from: location.pathname }} />
}

export function Login() {
  const { t } = useSettings()
  const { id, login } = useAuth()
  const navigate = useNavigate()
  const { state } = useLocation()
  const result = useData()
  if (id) return <Navigate to="/dashboard" replace />
  function enter(event) {
    event.preventDefault()
    login(event.currentTarget.elements.donor.value)
    navigate('/dashboard', { replace: true })
  }
  return <section className="panel narrow">
    <small>{t('Личный кабинет', 'Dashboard')}</small><h1>{t('Вход', 'Log in')}</h1>
    <p>{state?.from ? t('Для доступа к кабинету войдите. ', 'Log in to view your dashboard. ') : ''}
      {t('Выберите учебный профиль донора. Пароль не требуется.', 'Choose a demo donor profile. No password is required.')}</p>
    {!result.data ? <Loading {...result} /> : result.data.length ?
      <form onSubmit={enter}>
        <label>{t('Донор', 'Donor')}<select name="donor" required>
          {result.data.map(d => <option key={d.id} value={d.id}>{d.name} · № {d.id}</option>)}
        </select></label>
        <button>{t('Войти в кабинет', 'Open dashboard')}</button>
      </form> : <p>{t('Профилей пока нет.', 'No profiles available.')}</p>}
  </section>
}
