import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { fetchDonor, getErrorMessage } from '../api';
import { useDonors } from '../context/DonorsContext';
import { useLanguage } from '../context/SettingsContext';

function DonorDetails() {
    const { id } = useParams();
    const { donors } = useDonors();
    const { t } = useLanguage();
    const validId = /^[0-9a-f]{24}$/i.test(id ?? '');
    const [result, setResult] = useState(null);
    const [attempt, setAttempt] = useState(0);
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
