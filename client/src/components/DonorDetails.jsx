import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { fetchDonor, addMongoDonation, confirmDonation, fetchTransfusionCenters, getErrorMessage } from '../api';
import { useDonors } from '../context/DonorsContext';
import { useLanguage } from '../context/SettingsContext';
import { todayLocal } from '../utils/dates';

function DonorDetails({ currentUser }) {
    const { id } = useParams();
    const { donors } = useDonors();
    const { t } = useLanguage();
    const validId = /^[0-9a-f]{24}$/i.test(id ?? '');
    const [result, setResult] = useState(null);
    const [attempt, setAttempt] = useState(0);
    const [centers, setCenters] = useState([]);
    const [center, setCenter] = useState('');
    const [volume, setVolume] = useState(450);
    const [date, setDate] = useState(todayLocal);
    const [donationError, setDonationError] = useState('');
    const [saving, setSaving] = useState(false);
    useEffect(() => { fetchTransfusionCenters().then(setCenters).catch(() => {}); }, []);
    const current = result?.id === id && result.attempt === attempt ? result : null;

    useEffect(() => {
        if (!validId) return;
        const controller = new AbortController();

        fetchDonor(id, controller.signal)
            .then((donor) => {
                if (!controller.signal.aborted) setResult({ id, attempt, donor });
            })
            .catch((error) => {
                if (!controller.signal.aborted) {
                    setResult({
                        id,
                        attempt,
                        missing: error.response?.status === 404,
                        error
                    });
                }
            });

        return () => controller.abort();
    }, [id, validId, attempt]);

    const donor = current ? current.donor : donors.find((item) => item.id === id);

    const canAddDonation = donor && (currentUser?.role === 'admin' || donor.userId === currentUser?.id);
    const completeDonation = async (donationId) => {
        try {
            await confirmDonation(id, donationId);
            setAttempt((value) => value + 1);
        } catch (error) { setDonationError(getErrorMessage(error, t)); }
    };
    const saveDonation = async (event) => {
        event.preventDefault();
        setSaving(true);
        setDonationError('');
        try {
            await addMongoDonation(id, { volumeMl: Number(volume), center, date, status: currentUser?.role === 'admin' ? 'completed' : 'planned' });
            setAttempt((value) => value + 1);
        } catch (error) { setDonationError(getErrorMessage(error, t)); }
        finally { setSaving(false); }
    };
    return (
        <section className="route-card">
            <Link to="/catalog">{t('К списку доноров')}</Link>
            {!validId || current?.missing ? <h2>{t('Донор не найден')}</h2> : donor ? (
                <>
                    <h2>{donor.fullName}</h2>
                    <dl>
                        <div><dt>{t('Группа крови')}</dt><dd>{donor.bloodType}</dd></div>
                        <div><dt>{t('Телефон')}</dt><dd>{donor.phone}</dd></div>
                        {donor.email && <div><dt>Email</dt><dd>{donor.email}</dd></div>}
                        {donor.registrationDate && <div><dt>{t('Дата записи')}</dt><dd>{donor.registrationDate}</dd></div>}
                    </dl>
                    {!!donor.donations?.length && <section><h3>{t('История сдач')}</h3><ul>{donor.donations.map((entry) => <li key={entry._id}>{new Date(entry.status === 'completed' ? entry.completedAt || entry.date : entry.date).toLocaleDateString()} · {entry.center} · {entry.volumeMl} мл · {t(entry.status)} {currentUser?.role === 'admin' && entry.status === 'planned' && <button type="button" onClick={() => completeDonation(entry._id)}>{t('Подтвердить сдачу')}</button>}</li>)}</ul></section>}
                    {canAddDonation && <form className="donation-form" onSubmit={saveDonation}><h3>{t('Добавить сдачу')}</h3>
                        <input type="number" min="200" max="650" required value={volume} onChange={(event) => setVolume(event.target.value)} aria-label={t('Объём, мл')} />
                        <select required value={center} onChange={(event) => setCenter(event.target.value)} aria-label={t('Центр переливания')}><option value="">{t('Выберите центр')}</option>{centers.map((place) => <option key={place} value={place}>{place}</option>)}</select>
                        <label>{t(currentUser?.role === 'admin' ? 'Дата сдачи' : 'Планируемая дата')}<input type="date" value={date} onChange={(event) => setDate(event.target.value)} required /></label>
                        <button className="btn-primary" disabled={saving}>{t('Сохранить')}</button>
                        {donationError && <p role="alert">{donationError}</p>}
                    </form>}
                </>
            ) : current?.error ? (
                <>
                    <p role="alert">{getErrorMessage(current.error, t)}</p>
                    <button className="btn-primary" onClick={() => setAttempt((count) => count + 1)}>{t('Повторить')}</button>
                </>
            ) : <p role="status">{t('Загрузка карточки…')}</p>}
        </section>
    );
}

export default DonorDetails;
