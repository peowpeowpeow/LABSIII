import { Component, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchNotifications, markNotificationRead, markAllNotificationsRead } from '../api';
import { useLanguage } from '../context/SettingsContext';

function NotificationsContent() {
    const { t, locale } = useLanguage();
    const [items, setItems] = useState([]);
    const [unread, setUnread] = useState(0);
    const [open, setOpen] = useState(false);
    const [error, setError] = useState('');
    const container = useRef(null);

    useEffect(() => {
        let active = true;
        const load = () => fetchNotifications().then((data) => {
            if (active) { setItems(data.items.filter((item) => item && typeof item.message === 'string' && item._id)); setUnread(Number(data.unread) || 0); setError(''); }
        }).catch(() => { if (active) setError(t('Не удалось загрузить уведомления')); });
        load();
        const timer = setInterval(load, 30000);
        return () => { active = false; clearInterval(timer); };
    }, [t]);

    useEffect(() => {
        if (!open) return;
        const close = (event) => { if (!container.current?.contains(event.target)) setOpen(false); };
        document.addEventListener('pointerdown', close);
        return () => document.removeEventListener('pointerdown', close);
    }, [open]);

    const read = async (item) => {
        if (item.readAt) return;
        try {
            await markNotificationRead(item._id);
            setItems((current) => current.map((entry) => entry._id === item._id ? { ...entry, readAt: new Date().toISOString() } : entry));
            setUnread((count) => Math.max(0, count - 1));
        } catch { setError(t('Не удалось отметить уведомление прочитанным')); }
    };

    const readAll = async () => {
        try {
            await markAllNotificationsRead();
            setItems((current) => current.map((item) => ({ ...item, readAt: item.readAt || new Date().toISOString() })));
            setUnread(0);
        } catch { setError(t('Не удалось отметить уведомления прочитанными')); }
    };

    return <div className="notification-area" ref={container}>
        <button type="button" className="notification-toggle" aria-label={t('Уведомления')} title={t('Уведомления')} aria-expanded={open} aria-controls="notification-panel" onClick={() => setOpen((value) => !value)}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a2 2 0 0 0-2 2.1A7 7 0 0 0 5 11v4.3l-1.7 2.5a1 1 0 0 0 .8 1.6h15.8a1 1 0 0 0 .8-1.6L19 15.3V11a7 7 0 0 0-5-6.9A2 2 0 0 0 12 2ZM9.7 21a2.5 2.5 0 0 0 4.6 0H9.7Z" /></svg>
            {unread > 0 && <span className="notification-count">{unread > 99 ? '99+' : unread}</span>}
        </button>
        {open && <div className="notification-panel" id="notification-panel">
            <div className="notification-heading">
                <h2>{t('Уведомления')}</h2>
                <div className="notification-controls">
                    <button type="button" onClick={readAll} disabled={!unread} aria-label={t('Прочитать все')} title={t('Прочитать все')}>✓</button>
                    <button type="button" onClick={() => setOpen(false)} aria-label={t('Закрыть')} title={t('Закрыть')}>×</button>
                </div>
            </div>
            {error && <p className="notification-error" role="alert">{error}</p>}
            <div className="notification-scroll">
                {!items.length && <p className="notification-empty">{t('Пока нет уведомлений')}</p>}
                <ul>{items.map((item) => <li key={item._id} className={item.readAt ? '' : 'notification-unread'}>
                    <p>{item.message}</p>
                    <div className="notification-meta">
                        <time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' })}</time>
                        {item.link ? <Link to={item.link} onClick={() => { read(item); setOpen(false); }}>{t('Посмотреть')}</Link>
                            : !item.readAt && <button type="button" onClick={() => read(item)}>{t('Прочитать')}</button>}
                    </div>
                </li>)}</ul>
            </div>
        </div>}
    </div>;
}

class NotificationErrorBoundary extends Component {
    state = { failed: false };

    static getDerivedStateFromError() { return { failed: true }; }

    componentDidCatch(error) { console.error('Ошибка панели уведомлений:', error); }

    render() {
        if (this.state.failed) return <span role="alert" className="notification-fallback">Уведомления временно недоступны</span>;
        return this.props.children;
    }
}

export default function Notifications() {
    return <NotificationErrorBoundary><NotificationsContent /></NotificationErrorBoundary>;
}
