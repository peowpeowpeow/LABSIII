import { useState, useEffect } from 'react';
import { Link, Navigate, NavLink, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import DonorList from './components/DonorList';
import DonorDetails from './components/DonorDetails';
import LoginForm from './components/LoginForm';
import Chat from './components/Chat';
import StatsPanel from './components/StatsPanel';
import Profile from './components/Profile';
import { checkSession, logout } from './api';
import './App.css';

function PrivateRoute({ session, retry }) {
    const location = useLocation();

    if (session === 'checking') return <p className="empty-state" role="status">Проверяем вход…</p>;
    if (session === 'unavailable') {
        return (
            <div className="error-box">
                <p role="alert">Не удалось проверить вход.</p>
                <button className="btn-primary" onClick={retry}>Повторить</button>
            </div>
        );
    }
    return session === 'authenticated'
        ? <Outlet />
        : <Navigate to="/login" replace state={{ from: location }} />;
}

function LoginPage({ session, onLogin }) {
    const navigate = useNavigate();
    const { state } = useLocation();
    const target = state?.from || '/dashboard';

    if (session === 'checking') return <p className="empty-state" role="status">Проверяем вход…</p>;
    if (session === 'authenticated') return <Navigate to={target} replace />;

    return <LoginForm onLogin={() => {
        onLogin();
        navigate(target, { replace: true });
    }} />;
}

function App() {
    const [session, setSession] = useState(() => localStorage.getItem('token') ? 'checking' : 'anonymous');
    const [sessionCheck, setSessionCheck] = useState(0);
    const isAuth = session === 'authenticated';

    const [theme, setTheme] = useState(() => {
        const savedTheme = localStorage.getItem('theme');
        if (savedTheme) return savedTheme;
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        return prefersDark ? 'dark' : 'light';
    });

    useEffect(() => {
        if (theme === 'dark') {
            document.body.classList.add('dark-theme');
        } else {
            document.body.classList.remove('dark-theme');
        }
        localStorage.setItem('theme', theme);
    }, [theme]);

    useEffect(() => {
        const handler = () => setSession('anonymous');
        window.addEventListener('logout', handler);
        return () => window.removeEventListener('logout', handler);
    }, []);

    useEffect(() => {
        if (!localStorage.getItem('token')) return;

        const controller = new AbortController();
        checkSession(controller.signal)
            .then(() => {
                if (!controller.signal.aborted) setSession('authenticated');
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
    };

    const toggleTheme = () => {
        setTheme(prev => prev === 'light' ? 'dark' : 'light');
    };

    return (
        <div className="app-wrapper">
            <header className="header">
                <div className="header-content">
                    <div className="header-title">
                        <h1>Платформа донорства крови</h1>
                        <p>Управление базой доноров</p>
                    </div>
                    <div className="header-actions" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <button className="theme-toggle" onClick={toggleTheme} title="Сменить тему">
                            {theme === 'light' ? 'Темная тема' : 'Светлая тема'}
                        </button>
                        {isAuth && <Profile onLogout={handleLogout} />}
                    </div>
                </div>
            </header>

            {isAuth && (
                <nav className="tabs" aria-label="Разделы сайта">
                    <NavLink className="tab" to="/catalog">Доноры</NavLink>
                    <NavLink className="tab" to="/dashboard">Аналитика</NavLink>
                    <NavLink className="tab" to="/chat">Чат</NavLink>
                </nav>
            )}

            <main className="main-content">
                <Routes>
                    <Route path="/" element={<Navigate to="/catalog" replace />} />
                    <Route path="/login" element={<LoginPage session={session} onLogin={() => setSession('authenticated')} />} />
                    <Route path="/about" element={
                        <section className="route-card">
                            <h2>О проекте</h2>
                            <p>Платформа помогает вести карточки доноров и учёт донаций. В разделе «Аналитика» можно посмотреть объёмы по группам крови, а в чате — общаться по центрам переливания.</p>
                        </section>
                    } />
                    <Route element={<PrivateRoute session={session} retry={retrySession} />}>
                        <Route path="/catalog">
                            <Route index element={<DonorList />} />
                            <Route path=":id" element={<DonorDetails />} />
                        </Route>
                        <Route path="/dashboard" element={<StatsPanel />} />
                        <Route path="/chat" element={<Chat />} />
                    </Route>
                    <Route path="*" element={
                        <section className="route-card">
                            <h2>404 · Страница не найдена</h2>
                            <Link to="/">На главную</Link>
                        </section>
                    } />
                </Routes>
            </main>

            <footer className="footer">
                <div className="footer-content">
                    <p>© {new Date().getFullYear()} Платформа донорства крови</p>
                    <p>Разработал: <span className="author">Двораковский Д. А.</span></p>
                    <p>Почта: <a href="mailto:mryangest@gmail.com" className="email">mryangest@gmail.com</a></p>
                    <Link className="email" to="/about">О проекте</Link>
                    <div className="tech-stack">
                        <span className="tech-badge">React</span>
                        <span className="tech-badge">Node.js</span>
                        <span className="tech-badge">PostgreSQL</span>
                        <span className="tech-badge">MongoDB</span>
                        <span className="tech-badge">Socket.IO</span>
                    </div>
                </div>
            </footer>
        </div>
    );
}

export default App;