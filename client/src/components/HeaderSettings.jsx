import { useState, useEffect, useRef } from 'react';
import { useLanguage, useTheme } from '../context/SettingsContext';

function HeaderSettings() {
    const { theme, setTheme } = useTheme();
    const { language, setLanguage, t } = useLanguage();
    const [isOpen, setIsOpen] = useState(false);
    const settingsRef = useRef(null);
    const buttonRef = useRef(null);

    useEffect(() => {
        if (!isOpen) return;

        const closeOnOutsideClick = (event) => {
            if (!settingsRef.current?.contains(event.target)) setIsOpen(false);
        };
        document.addEventListener('pointerdown', closeOnOutsideClick);
        return () => document.removeEventListener('pointerdown', closeOnOutsideClick);
    }, [isOpen]);

    const handleKeyDown = (event) => {
        if (event.key === 'Escape' && isOpen) {
            setIsOpen(false);
            buttonRef.current?.focus();
        }
    };

    return (
        <div className="header-settings" ref={settingsRef} onKeyDown={handleKeyDown} onBlur={(event) => {
            if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setIsOpen(false);
        }}>
            <button
                type="button"
                className="settings-toggle"
                ref={buttonRef}
                aria-label={t('Настройки')}
                title={t('Настройки')}
                aria-expanded={isOpen}
                aria-controls="header-settings"
                onClick={() => setIsOpen((open) => !open)}
            >
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
                    <polygon points="9.5,3 14.5,3 15,5.6 16.4,6.4 18.9,5.5 21.4,9.8 19.4,11.5 19.4,12.5 21.4,14.2 18.9,18.5 16.4,17.6 15,18.4 14.5,21 9.5,21 9,18.4 7.6,17.6 5.1,18.5 2.6,14.2 4.6,12.5 4.6,11.5 2.6,9.8 5.1,5.5 7.6,6.4 9,5.6" />
                    <circle cx="12" cy="12" r="3.2" />
                </svg>
            </button>
            <div className="settings-panel" id="header-settings" hidden={!isOpen}>
                <div className="settings-heading">{t('Настройки')}</div>
                <div className="settings-theme">
                    <span id="settings-theme-label">{t('Тема оформления')}</span>
                    <div className="settings-theme-options" role="group" aria-labelledby="settings-theme-label">
                        {['light', 'dark', 'system'].map((option) => <button
                            key={option}
                            type="button"
                            aria-pressed={theme === option}
                            onClick={() => setTheme(option)}
                        >{t({ light: 'Светлая', dark: 'Тёмная', system: 'Системная' }[option])}</button>)}
                    </div>
                </div>
                <div className="settings-row">
                    <span>{t('Язык интерфейса')}</span>
                    <div className="settings-languages" role="group" aria-label={t('Язык интерфейса')}>
                        <button type="button" aria-pressed={language === 'ru'} onClick={() => setLanguage('ru')}>RU</button>
                        <button type="button" aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>EN</button>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default HeaderSettings;
