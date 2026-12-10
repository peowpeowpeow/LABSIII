import { Link, NavLink } from 'react-router-dom';
import { useLanguage } from '../context/SettingsContext';
import HeaderSettings from './HeaderSettings';
import Notifications from './Notifications';
import Profile from './Profile';

function AppLayout({ currentUser, isAuth, onLogout, onFiltersSlot, children }) {
    const { t } = useLanguage();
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
                        {isAuth && <Profile user={currentUser} onLogout={onLogout} />}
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
                        <div className="sidebar-filter-slot" ref={onFiltersSlot} />
                    </div>
                )}
                <main className="main-content">
                    {children}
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

export default AppLayout;
