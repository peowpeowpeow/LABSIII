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
    <small>Личный кабинет</small><h1>Вход</h1>
    <p>{state?.from ? 'Для доступа к кабинету войдите. ' : ''}
      Выберите учебный профиль донора. Пароль не требуется.</p>
    {!result.data ? <Loading {...result} /> : result.data.length ?
      <form onSubmit={enter}>
        <label>Донор<select name="donor" required>
          {result.data.map(d => <option key={d.id} value={d.id}>{d.name} · № {d.id}</option>)}
        </select></label>
        <button>Войти в кабинет</button>
      </form> : <p>Профилей пока нет.</p>}
  </section>
}
