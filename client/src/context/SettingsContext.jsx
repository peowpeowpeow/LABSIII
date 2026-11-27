import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { english } from './translations';

const LanguageContext = createContext(null);
const ThemeContext = createContext(null);

export function SettingsProvider({ children }) {
    const [theme, setTheme] = useState(() => {
        const savedTheme = localStorage.getItem('theme');
        if (savedTheme === 'light' || savedTheme === 'dark') return savedTheme;
        return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    });
    const [language, setLanguage] = useState(() => localStorage.getItem('language') === 'en' ? 'en' : 'ru');

    useEffect(() => {
        document.body.classList.toggle('dark-theme', theme === 'dark');
        localStorage.setItem('theme', theme);
    }, [theme]);

    useEffect(() => {
        document.documentElement.lang = language;
        localStorage.setItem('language', language);
    }, [language]);

    const appearance = useMemo(() => ({
        theme,
        toggleTheme: () => setTheme((value) => value === 'light' ? 'dark' : 'light')
    }), [theme]);

    const localization = useMemo(() => ({
        language,
        setLanguage,
        locale: language === 'en' ? 'en-US' : 'ru-RU',
        t: (text) => language === 'en' && Object.hasOwn(english, text) ? english[text] : text
    }), [language]);

    return (
        <LanguageContext.Provider value={localization}>
            <ThemeContext.Provider value={appearance}>{children}</ThemeContext.Provider>
        </LanguageContext.Provider>
    );
}

export const useTheme = () => useContext(ThemeContext);
export const useLanguage = () => useContext(LanguageContext);
