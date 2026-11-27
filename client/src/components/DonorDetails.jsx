import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { fetchDonor, getErrorMessage } from '../api';

function DonorDetails() {
    const { id } = useParams();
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
                        error: getErrorMessage(error)
                    });
                }
            });

        return () => controller.abort();
    }, [id, validId, attempt]);

    const donor = current?.donor;

    return (
        <section className="route-card">
            <Link to="/catalog">К списку доноров</Link>
            {!validId || current?.missing ? <h2>Донор не найден</h2> : donor ? (
                <>
                    <h2>{donor.fullName}</h2>
                    <dl>
                        <div><dt>Группа крови</dt><dd>{donor.bloodType}</dd></div>
                        <div><dt>Телефон</dt><dd>{donor.phone}</dd></div>
                        {donor.email && <div><dt>Email</dt><dd>{donor.email}</dd></div>}
                        {donor.registrationDate && <div><dt>Дата записи</dt><dd>{donor.registrationDate}</dd></div>}
                    </dl>
                </>
            ) : current?.error ? (
                <>
                    <p role="alert">{current.error}</p>
                    <button className="btn-primary" onClick={() => setAttempt((count) => count + 1)}>Повторить</button>
                </>
            ) : <p role="status">Загрузка карточки…</p>}
        </section>
    );
}

export default DonorDetails;
