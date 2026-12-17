import React, { createContext, useContext, useEffect, useMemo, useState } from 'react'

const SettingsContext = createContext(null)
export const useSettings = () => useContext(SettingsContext)

export function SettingsProvider({ children }) {
  const [theme, setTheme] = useState(() =>
    localStorage.getItem('donor.theme') === 'dark' ? 'dark' : 'light')
  const [lang, setLang] = useState(() =>
    localStorage.getItem('donor.lang') === 'en' ? 'en' : 'ru')

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.lang = lang
    localStorage.setItem('donor.theme', theme)
    localStorage.setItem('donor.lang', lang)
  }, [theme, lang])

  const value = useMemo(() => ({
    theme, lang,
    t: (ru, en) => lang === 'ru' ? ru : en,
    toggleTheme: () => setTheme(v => v === 'light' ? 'dark' : 'light'),
    toggleLanguage: () => setLang(v => v === 'ru' ? 'en' : 'ru')
  }), [theme, lang])

  return <SettingsContext.Provider value={value}>
    {children}
  </SettingsContext.Provider>
}
