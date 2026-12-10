import { useState, useEffect } from 'react';
import { Link, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import DonorList from './components/DonorList';
import DonorDetails from './components/DonorDetails';
import LoginForm from './components/LoginForm';
import Chat from './components/Chat';
import StatsPanel from './components/StatsPanel';
import AdminPanel from './components/AdminPanel';
import AboutPage from './components/AboutPage';
import AppLayout from './components/AppLayout';
import { checkSession, logout } from './api';
import { DonorsProvider } from './context/DonorsContext';
import { useLanguage } from './context/SettingsContext';
import './App.css';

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
        <AppLayout currentUser={currentUser} isAuth={session === 'authenticated'} onLogout={handleLogout} onFiltersSlot={setDonorFiltersSlot}>
            <Routes>
                <Route path="/" element={<Navigate to="/catalog" replace />} />
                <Route element={<PublicLayout />}>
                    <Route path="/login" element={<LoginPage session={session} onLogin={() => { setSession('authenticated'); checkSession().then(setCurrentUser).catch(() => {}); }} />} />
                    <Route path="/about" element={<AboutPage />} />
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
        </AppLayout>
    );
}

export default App;
