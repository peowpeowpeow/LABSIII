import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { english } from './translations';

const LanguageContext = createContext(null);
const ThemeContext = createContext(null);
const systemThemeQuery = '(prefers-color-scheme: dark)';

function savedTheme() {
    try {
        const theme = localStorage.getItem('theme');
        return theme === 'light' || theme === 'dark' ? theme : 'system';
    } catch {
        return 'system';
    }
}

export function SettingsProvider({ children }) {
    const [theme, setTheme] = useState(savedTheme);
    const [systemTheme, setSystemTheme] = useState(() => window.matchMedia(systemThemeQuery).matches ? 'dark' : 'light');
    const [language, setLanguage] = useState(() => localStorage.getItem('language') === 'en' ? 'en' : 'ru');
    const resolvedTheme = theme === 'system' ? systemTheme : theme;

    useEffect(() => {
        const media = window.matchMedia(systemThemeQuery);
        const update = (event) => setSystemTheme(event.matches ? 'dark' : 'light');
        media.addEventListener('change', update);
        update(media);
        return () => media.removeEventListener('change', update);
    }, []);

    useEffect(() => {
        document.documentElement.dataset.theme = resolvedTheme;
        try { localStorage.setItem('theme', theme); } catch {}
    }, [theme, resolvedTheme]);

    useEffect(() => {
        document.documentElement.lang = language;
        localStorage.setItem('language', language);
    }, [language]);

    const appearance = useMemo(() => ({
        theme,
        resolvedTheme,
        setTheme
    }), [theme, resolvedTheme]);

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
