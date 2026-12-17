import React, { createContext, useContext, useEffect, useReducer } from 'react'
import { goalsReducer, restore } from './goalsReducer'
import { useAuth } from './Auth'

const Goals = createContext([])
const Dispatch = createContext(null)
export const useGoals = () => useContext(Goals)
export const useGoalDispatch = () => useContext(Dispatch)

export function GoalScope({ children }) {
  const { id } = useAuth()
  // Новый ключ при смене профиля запускает инициализатор заново.
  return <GoalProvider key={id || 'guest'} id={id}>
    {children}
  </GoalProvider>
}

function GoalProvider({ id, children }) {
  const key = 'donor.pz24.goals.' + id
  const [rows, dispatch] = useReducer(goalsReducer, key,
    name => id ? restore(localStorage.getItem(name)) : [])

  useEffect(() => {
    if (id) localStorage.setItem(key, JSON.stringify(rows))
  }, [key, id, rows])

  return <Dispatch.Provider value={dispatch}>
    <Goals.Provider value={rows}>{children}</Goals.Provider>
  </Dispatch.Provider>
}
