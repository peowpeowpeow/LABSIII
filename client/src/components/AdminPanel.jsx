import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { confirmDonation, fetchAdminOverview, getErrorMessage } from '../api';
import { useLanguage } from '../context/SettingsContext';

export default function AdminPanel() {
    const { t, locale } = useLanguage();
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState('');
    const refresh = useCallback(() => {
        fetchAdminOverview().then((result) => { setData(result); setError(''); })
            .catch((err) => setError(getErrorMessage(err, t)));
    }, [t]);
    useEffect(() => { refresh(); }, [refresh]);

    const confirm = async (item) => {
        setBusy(item.donationId);
        try { await confirmDonation(item.donorId, item.donationId); refresh(); }
        catch (err) { setError(getErrorMessage(err, t)); }
        finally { setBusy(''); }
    };

    return <section className="admin-panel">
        <div className="admin-title"><div><h2>{t('Панель администратора')}</h2><p>{t('Регистрации и сдачи крови')}</p></div><button type="button" onClick={refresh}>{t('Обновить')}</button></div>
        {error && <p role="alert" className="error-box">{error}</p>}
        {!data ? <p role="status">{t('Загрузка данных...')}</p> : <>
            <div className="admin-stats">
                <div><strong>{data.userCount}</strong><span>{t('Пользователей')}</span></div>
                <div><strong>{data.donorCount}</strong><span>{t('Всего доноров')}</span></div>
                <div><strong>{data.completed}</strong><span>{t('Подтверждённые сдачи')}</span></div>
                <div><strong>{data.pending.length}</strong><span>{t('Ожидают подтверждения')}</span></div>
            </div>
            <div className="admin-sections">
                <section><h3>{t('Ожидают подтверждения')}</h3>
                    {!data.pending.length ? <p>{t('Нет заявок на проверку')}</p> : <ul>{data.pending.map((item) => <li key={item.donationId}>
                        <div><Link to={`/catalog/${item.donorId}`}>{item.fullName}</Link><span>{item.center} · {item.volumeMl} мл · {new Date(item.date).toLocaleDateString(locale)}</span></div>
                        <button type="button" disabled={busy === item.donationId} onClick={() => confirm(item)}>{t('Подтвердить сдачу')}</button>
                    </li>)}</ul>}
                </section>
                <section><h3>{t('Последние сдачи')}</h3><ul>{data.recent.map((item, index) => <li key={`${item.donorId}-${index}`}><div><Link to={`/catalog/${item.donorId}`}>{item.fullName}</Link><span>{item.center} · {item.volumeMl} мл · {new Date(item.date).toLocaleDateString(locale)}</span></div></li>)}</ul></section>
                <section><h3>{t('Новые пользователи')}</h3><ul>{data.users.map((user) => <li key={user.id}><div><strong>{user.name || user.email}</strong><span>{user.email} · {new Date(user.createdAt).toLocaleDateString(locale)}</span></div></li>)}</ul></section>
            </div>
        </>}
    </section>;
}
