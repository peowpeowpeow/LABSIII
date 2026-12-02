import { useState, useEffect, useCallback } from 'react';
import { fetchMongoStats, fetchDonationTrends, getErrorMessage } from '../api';
import { withRetry } from '../utils/retry';
import { useLanguage } from '../context/SettingsContext';

const MAX_RETRIES = 3;

const bloodTypeLabels = {
    'A+': 'A+ (Вторая положительная)',
    'A-': 'A- (Вторая отрицательная)',
    'B+': 'B+ (Третья положительная)',
    'B-': 'B- (Третья отрицательная)',
    'AB+': 'AB+ (Четвертая положительная)',
    'AB-': 'AB- (Четвертая отрицательная)',
    'O+': 'O+ (Первая положительная)',
    'O-': 'O- (Первая отрицательная)'
};

function plural(n, one, few, many) {
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return one;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return few;
    return many;
}

function StatsPanel() {
    const { language, locale, t } = useLanguage();
    const [stats, setStats] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [attempt, setAttempt] = useState(1);
    const [reloadKey, setReloadKey] = useState(0);

    const [trends, setTrends] = useState({ months: [], centers: [] });

    const loadStats = useCallback((signal) => {
        withRetry(() => fetchMongoStats(signal), {
            retries: MAX_RETRIES,
            delay: 1000,
            signal: signal,
            onAttempt: setAttempt
        })
            .then((data) => {
                setStats(Array.isArray(data) ? data : []);
                fetchDonationTrends(signal).then(setTrends).catch(() => setTrends({ months: [], centers: [] }));
            })
            .catch((err) => {
                if (!signal.aborted) setError(err);
            })
            .finally(() => {
                if (!signal.aborted) setLoading(false);
            });
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        setError(null);
        loadStats(controller.signal);
        return () => controller.abort();
    }, [reloadKey, loadStats]);

    if (loading) {
        return (
            <div className="stats-loading">
                <div className="spinner"></div>
                <p>{t('Загрузка аналитики...')}</p>
                {attempt > 1 && <p className="retry-info">{t('Попытка')} {attempt} {t('из')} {MAX_RETRIES}</p>}
            </div>
        );
    }

    if (error) {
        return (
            <div className="error-box">
                <h3>{t('Не удалось загрузить аналитику')}</h3>
                <p>{getErrorMessage(error, t)}</p>
                <button className="btn-primary" onClick={() => setReloadKey(k => k + 1)}>{t('Повторить')}</button>
            </div>
        );
    }

    const totalDonors = stats.reduce((s, r) => s + r.donorsCount, 0);
    const totalDonations = stats.reduce((s, r) => s + r.donationsCount, 0);
    const totalVolume = stats.reduce((s, r) => s + r.totalVolumeMl, 0);
    const maxVolume = stats.reduce((m, r) => Math.max(m, r.totalVolumeMl), 0);

    return (
        <div className="analytics">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2 style={{ margin: 0, fontSize: '20px', color: 'var(--text-main)', fontWeight: 600 }}>{t('Аналитика')}</h2>

            </div>

            {stats.length === 0 ? (
                <div className="empty-state">{t('Пока нет завершённых донаций — статистика пуста')}</div>
            ) : (
                <>
                    <div className="analytics-summary">
                        <div className="summary-card">
                            <div className="summary-value">{totalVolume.toLocaleString(locale)}</div>
                            <div className="summary-label">{t('Всего собрано, мл')}</div>
                        </div>
                        <div className="summary-card">
                            <div className="summary-value">{totalDonors}</div>
                            <div className="summary-label">{language === 'en' ? t('Доноры с донациями') : `${plural(totalDonors, 'Донор', 'Донора', 'Доноров')} с донациями`}</div>
                        </div>
                        <div className="summary-card">
                            <div className="summary-value">{totalDonations}</div>
                            <div className="summary-label">{language === 'en' ? t('Завершённые донации') : `Завершённ${plural(totalDonations, 'ая', 'ые', 'ых')} донаци${plural(totalDonations, 'я', 'и', 'й')}`}</div>
                        </div>
                    </div>

                    <div className="chart-card">
                        <h3>{t('Собрано крови по группам')}</h3>
                        <div className="chart-rows">
                            {stats.map((row) => {
                                const percent = maxVolume > 0 ? (row.totalVolumeMl / maxVolume) * 100 : 0;
                                return (
                                    <div className="chart-row" key={row.bloodType}>
                                        <div className="chart-row-header">
                                            <div className="chart-row-left">
                                                <span className="blood-badge" title={t(bloodTypeLabels[row.bloodType])}>
                                                    {row.bloodType}
                                                </span>
                                                <div className="chart-stats">
                                                    {row.totalVolumeMl.toLocaleString(locale)} {t('мл')}
                                                    <span>
                                                        {row.donorsCount} {language === 'en' ? t(row.donorsCount === 1 ? 'донор' : 'доноров') : plural(row.donorsCount, 'донор', 'донора', 'доноров')} · {row.donationsCount} {language === 'en' ? t(row.donationsCount === 1 ? 'донация' : 'донаций') : plural(row.donationsCount, 'донация', 'донации', 'донаций')}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="chart-track">
                                            <div className="chart-bar" style={{ width: `${percent}%` }} />
                                        </div>
                                        <div className="chart-donors-list">
                                            {t('Сдали')}: <b>{row.donorNames.join(', ')}</b>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </>
            )}

            {trends.months.length > 0 && <div className="chart-card"><h3>{t('Сдачи по месяцам')}</h3><div className="trend-chart">
                {trends.months.map((month) => <div key={month.label} className="trend-row"><span>{month.label}</span><div className="chart-track"><div className="chart-bar" style={{ width: `${month.count / Math.max(...trends.months.map((item) => item.count)) * 100}%` }} /></div><strong>{month.count}</strong></div>)}
            </div></div>}
            {trends.centers.length > 0 && <div className="chart-card"><h3>{t('Сдачи по центрам')}</h3><div className="trend-chart">
                {trends.centers.map((center) => <div key={center.name} className="trend-row"><span>{center.name}</span><div className="chart-track"><div className="chart-bar" style={{ width: `${center.volumeMl / Math.max(...trends.centers.map((item) => item.volumeMl)) * 100}%` }} /></div><strong>{center.volumeMl.toLocaleString(locale)} {t('мл')}</strong></div>)}
            </div></div>}
        </div>
    );
}

export default StatsPanel;
