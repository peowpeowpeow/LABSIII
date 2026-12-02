import { useState, useEffect, useRef } from 'react';
import { Link, Navigate, NavLink, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import DonorList from './components/DonorList';
import DonorDetails from './components/DonorDetails';
import LoginForm from './components/LoginForm';
import Chat from './components/Chat';
import StatsPanel from './components/StatsPanel';
import Profile from './components/Profile';
import Notifications from './components/Notifications';
import AdminPanel from './components/AdminPanel';
import { checkSession, logout } from './api';
import { DonorsProvider } from './context/DonorsContext';
import { useLanguage, useTheme } from './context/SettingsContext';
import './App.css';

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

function PublicLayout() {
    const { t } = useLanguage();

    useEffect(() => {
        document.title = t('Платформа донорства крови');
    }, [t]);

    return <Outlet />;
}

function PrivateRoute({ session, retry }) {
    const { t } = useLanguage();
    const location = useLocation();

    if (session === 'checking') return <p className="empty-state" role="status">{t('Проверяем вход…')}</p>;
    if (session === 'unavailable') {
        return (
            <div className="error-box">
                <p role="alert">{t('Не удалось проверить вход.')}</p>
                <button className="btn-primary" onClick={retry}>{t('Повторить')}</button>
            </div>
        );
    }
    return session === 'authenticated'
        ? <DonorsProvider><Outlet /></DonorsProvider>
        : <Navigate to="/login" replace state={{ from: location }} />;
}

function LoginPage({ session, onLogin }) {
    const { t } = useLanguage();
    const navigate = useNavigate();
    const { state } = useLocation();
    const target = state?.from || '/dashboard';

    if (session === 'checking') return <p className="empty-state" role="status">{t('Проверяем вход…')}</p>;
    if (session === 'authenticated') return <Navigate to={target} replace />;

    return <LoginForm onLogin={() => {
        onLogin();
        navigate(target, { replace: true });
    }} />;
}

function App() {
    const { t } = useLanguage();
    const [session, setSession] = useState(() => localStorage.getItem('token') ? 'checking' : 'anonymous');
    const [sessionCheck, setSessionCheck] = useState(0);
    const [currentUser, setCurrentUser] = useState(null);
    const [donorFiltersSlot, setDonorFiltersSlot] = useState(null);
    const isAuth = session === 'authenticated';

    useEffect(() => {
        const handler = () => { setSession('anonymous'); setCurrentUser(null); };
        window.addEventListener('logout', handler);
        return () => window.removeEventListener('logout', handler);
    }, []);

    useEffect(() => {
        if (!localStorage.getItem('token')) return;

        const controller = new AbortController();
        checkSession(controller.signal)
            .then((user) => {
                if (!controller.signal.aborted) { setCurrentUser(user); setSession('authenticated'); }
            })
            .catch((error) => {
                if (controller.signal.aborted) return;
                if ([401, 404].includes(error.response?.status)) {
                    logout();
                    setSession('anonymous');
                    return;
                }
                setSession('unavailable');
            });

        return () => controller.abort();
    }, [sessionCheck]);

    const retrySession = () => {
        setSession('checking');
        setSessionCheck((count) => count + 1);
    };

    const handleLogout = () => {
        logout();
        setSession('anonymous');
        setCurrentUser(null);
    };

    return (
        <div className="app-wrapper">
            <header className="header">
                <div className="header-content">
                    <div className="header-title">
                        <h1>{t('Платформа донорства крови')}</h1>
                        <p>{t('Управление базой доноров')}</p>
                    </div>
                    <div className="header-actions">
                        <HeaderSettings />
                        {isAuth && <Notifications key={currentUser?.id} />}
                        {isAuth && <Profile onLogout={handleLogout} />}
                    </div>
                </div>
            </header>

            <div className={isAuth ? 'app-content has-sidebar' : 'app-content'}>
                {isAuth && (
                    <div className="site-sidebar">
                        <nav className="tabs" aria-label={t('Разделы сайта')}>
                            <NavLink className="tab" to="/catalog">{t('Доноры')}</NavLink>
                            <NavLink className="tab" to="/dashboard">{t('Аналитика')}</NavLink>
                            <NavLink className="tab" to="/chat">{t('Чат')}</NavLink>
                            {currentUser?.role === 'admin' && <NavLink className="tab" to="/admin">{t('Администратор')}</NavLink>}
                        </nav>
                        <div className="sidebar-filter-slot" ref={setDonorFiltersSlot} />
                    </div>
                )}
                <main className="main-content">
                    <Routes>
                        <Route path="/" element={<Navigate to="/catalog" replace />} />
                        <Route element={<PublicLayout />}>
                            <Route path="/login" element={<LoginPage session={session} onLogin={() => { setSession('authenticated'); checkSession().then(setCurrentUser).catch(() => {}); }} />} />
                            <Route path="/about" element={
                                <section className="route-card">
                                    <h2>{t('О проекте')}</h2>
                                    <p>{t('Платформа донорства крови — учебный веб-проект для ведения карточек доноров, записи на сдачу крови и учёта донаций.')}</p>
                                    <p>{t('Пользователь может создать и редактировать свою карточку, указать центр, дату и планируемый объём сдачи. Администратор управляет карточками и подтверждает донации; после подтверждения они появляются в истории и аналитике.')}</p>
                                    <p>{t('Каталог позволяет находить доноров, аналитика показывает завершённые донации по группам крови, месяцам и центрам. Для общения есть чат, а уведомления о событиях собираются в колокольчике.')}</p>
                                    <p>{t('Учётные записи хранятся в PostgreSQL, карточки доноров, донации и сообщения чата — в MongoDB.')}</p>
                                </section>
                            } />
                            <Route path="*" element={
                                <section className="route-card">
                                    <h2>{t('404 · Страница не найдена')}</h2>
                                    <Link to="/">{t('На главную')}</Link>
                                </section>
                            } />
                        </Route>
                        <Route element={<PrivateRoute session={session} retry={retrySession} />}>
                            <Route path="/catalog">
                                <Route index element={<DonorList filtersSlot={donorFiltersSlot} currentUser={currentUser} />} />
                                <Route path=":id" element={<DonorDetails currentUser={currentUser} />} />
                            </Route>
                            <Route path="/dashboard" element={<StatsPanel />} />
                            <Route path="/chat" element={<Chat />} />
                            <Route path="/admin" element={currentUser?.role === 'admin' ? <AdminPanel /> : <Navigate to="/catalog" replace />} />
                        </Route>
                    </Routes>
                </main>
            </div>

            <footer className="footer">
                <div className="footer-content">
                    <p>© {new Date().getFullYear()} {t('Платформа донорства крови')}</p>
                    <p>{t('Разработал')}: <span className="author">Двораковский Д. А.</span></p>
                    <p>{t('Почта')}: <a href="mailto:mryangest@gmail.com" className="email">mryangest@gmail.com</a></p>
                    <Link className="email" to="/about">{t('О проекте')}</Link>
                </div>
            </footer>
        </div>
    );
}

export default App;
