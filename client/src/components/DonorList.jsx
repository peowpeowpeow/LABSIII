import { useState, useCallback, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
    addDonor, updateDonor, deleteDonor, getErrorMessage, fetchUnlinkedAccounts, linkDonorAccount, fetchTransfusionCenters
} from '../api';
import { useDonors, useDonorsDispatch, MAX_RETRIES } from '../context/DonorsContext';
import { useLanguage } from '../context/SettingsContext';
import Toast from './Toast';
import { todayLocal } from '../utils/dates';
import '../App.css';

const bloodTypes = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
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

const emptyForm = { fullName: '', bloodType: 'A+', phone: '', email: '', registrationDate: new Date().toISOString().split('T')[0] };
let nextPendingId = 0;
const donorNameOrder = new Intl.Collator('ru');

function DonorList({ filtersSlot, currentUser }) {
    const { visibleDonors: donors, loading, error, attempt } = useDonors();
    const dispatch = useDonorsDispatch();
    const { t } = useLanguage();

    const [accounts, setAccounts] = useState([]);
    const isAdmin = currentUser?.role === 'admin';
    const canEdit = (donor) => isAdmin || donor.userId === currentUser?.id;
    useEffect(() => {
        if (isAdmin) fetchUnlinkedAccounts().then(setAccounts).catch(() => {});
    }, [isAdmin]);
    const linkAccount = async (donor, id) => {
        if (!id) return;
        try {
            const updated = await linkDonorAccount(donor.id, Number(id));
            dispatch({ type: 'CHANGE_SAVED', id: donor.id, donor: updated });
            setAccounts((list) => list.filter((user) => user.id !== Number(id)));
        } catch (error) { showToast(getErrorMessage(error, t)); }
    };
    const [form, setForm] = useState(emptyForm);
    const [centers, setCenters] = useState([]);
    const [initialVolume, setInitialVolume] = useState('');
    const [initialCenter, setInitialCenter] = useState('');
    const [initialDate, setInitialDate] = useState('');
    useEffect(() => { fetchTransfusionCenters().then(setCenters).catch(() => {}); }, []);
    const [editingId, setEditingId] = useState(null);
    const [isModalOpen, setIsModalOpen] = useState(false);

    const [filterType, setFilterType] = useState('all');
    const [searchTerm, setSearchTerm] = useState('');

    const [toast, setToast] = useState(null);
    const showToast = (text, type = 'error') => setToast({ text, type, id: Date.now() });
    const closeToast = useCallback(() => setToast(null), []);

    const handleAdd = async (data) => {
        const id = `pending-${++nextPendingId}`;
        dispatch({ type: 'CHANGE_STARTED', id, preview: { ...data, id, pending: true } });
        try {
            const donor = await addDonor(data);
            dispatch({ type: 'CHANGE_SAVED', id, donor });
            showToast(t('Донор добавлен'), 'success');
        } catch (err) {
            dispatch({ type: 'CHANGE_FAILED', id });
            showToast(`${t('Не удалось добавить')}: ${getErrorMessage(err, t)}`);
        }
    };

    const handleUpdate = async (id, data) => {
        dispatch({ type: 'CHANGE_STARTED', id, preview: { ...data, id, pending: true } });
        try {
            const donor = await updateDonor(id, data);
            dispatch({ type: 'CHANGE_SAVED', id, donor });
            showToast(t('Изменения сохранены'), 'success');
        } catch (err) {
            dispatch({ type: 'CHANGE_FAILED', id });
            showToast(`${t('Не удалось сохранить')}: ${getErrorMessage(err, t)}`);
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm(t('Удалить донора?'))) return;
        dispatch({ type: 'CHANGE_STARTED', id, preview: null });
        try {
            await deleteDonor(id);
            dispatch({ type: 'CHANGE_SAVED', id });
            showToast(t('Донор удалён'), 'success');
        } catch (err) {
            dispatch({ type: 'CHANGE_FAILED', id });
            showToast(`${t('Не удалось удалить')}: ${getErrorMessage(err, t)}`);
        }
    };

    const handleChange = (e) => {
        setForm({ ...form, [e.target.name]: e.target.value });
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!form.fullName.trim() || !form.phone.trim()) {
            showToast(t('Заполните ФИО и телефон'));
            return;
        }
        if ((initialVolume || initialCenter) && (!initialVolume || !initialCenter)) {
            showToast(t('Укажите объём и центр сдачи'));
            return;
        }
        const data = { ...form };
        if (!editingId && initialVolume && initialCenter) data.initialDonation = { volumeMl: Number(initialVolume), center: initialCenter, date: initialDate };
        const id = editingId;
        setForm(emptyForm);
        setInitialVolume('');
        setInitialCenter('');
        setInitialDate('');
        setEditingId(null);
        setIsModalOpen(false);

        if (id) handleUpdate(id, data);
        else handleAdd(data);
    };

    const openAddModal = () => {
        setEditingId(null);
        setForm(emptyForm);
        setInitialVolume('');
        setInitialCenter('');
        setInitialDate(todayLocal());
        setIsModalOpen(true);
    };

    const handleEdit = (donor) => {
        setEditingId(donor.id);
        setForm({
            fullName: donor.fullName,
            bloodType: donor.bloodType,
            phone: donor.phone,
            email: donor.email || '',
            registrationDate: donor.registrationDate || ''
        });
        setIsModalOpen(true);
    };

    const closeModal = () => {
        setIsModalOpen(false);
        setEditingId(null);
        setForm(emptyForm);
    };

    const bloodTypeCounts = new Map();
    for (const { bloodType } of donors) {
        bloodTypeCounts.set(bloodType, (bloodTypeCounts.get(bloodType) ?? 0) + 1);
    }

    const filteredDonors = donors
        .filter((d) => {
            const matchesFilter = filterType === 'all' || d.bloodType === filterType;
            const matchesSearch = d.fullName.toLowerCase().includes(searchTerm.toLowerCase());
            return matchesFilter && matchesSearch;
        })
        .sort((a, b) => donorNameOrder.compare(a.fullName, b.fullName));

    const exportToCSV = () => {
        const headers = ['ID', 'ФИО', 'Группа крови', 'Телефон', 'Email', 'Дата записи'].map(t);
        const rows = filteredDonors.map(d => [
            d.id,
            d.fullName,
            d.bloodType,
            d.phone,
            d.email || '',
            d.registrationDate || ''
        ]);

        const csvContent = "data:text/csv;charset=utf-8,\uFEFF"
            + [headers.join(';'), ...rows.map(e => e.join(';'))].join('\n');

        const encodedUri = encodeURI(csvContent);
        const link = document.createElement('a');
        link.setAttribute('href', encodedUri);
        link.setAttribute('download', `donors_${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    if (loading) {
        return (
            <div className="loading">
                <div className="spinner"></div>
                <p>{t('Загрузка данных...')}</p>
                {attempt > 1 && <p className="retry-info">{t('Сервер не отвечает.')} {t('Попытка')} {attempt} {t('из')} {MAX_RETRIES}</p>}
            </div>
        );
    }

    if (error) {
        return (
            <div className="error-box">
                <h3>{t('Не удалось загрузить данные')}</h3>
                <p>{getErrorMessage(error, t)}</p>
                <button className="btn-primary" onClick={() => dispatch({ type: 'RETRY_LOAD' })}>{t('Повторить')}</button>
            </div>
        );
    }

    return (
        <>
            {filtersSlot && createPortal(
                <section className="sidebar-filters" aria-labelledby="sidebar-blood-types">
                    <h2 id="sidebar-blood-types">{t('Группа крови')}</h2>
                    <div className="sidebar-filter-grid">
                        <button type="button" className="sidebar-filter-button sidebar-filter-all" aria-pressed={filterType === 'all'} onClick={() => setFilterType('all')}>
                            <span>{t('Все группы')}</span>
                            <span>{donors.length}</span>
                        </button>
                        {bloodTypes.map((type) => (
                            <button key={type} type="button" className="sidebar-filter-button" aria-pressed={filterType === type} onClick={() => setFilterType(type)}>
                                <span>{type}</span>
                                <span>{bloodTypeCounts.get(type) ?? 0}</span>
                            </button>
                        ))}
                    </div>
                </section>,
                filtersSlot
            )}
            <div className="donor-page">
                <div className="stats top-stats">
                    <div className="stat-card">
                        <div className="stat-value">{donors.length}</div>
                        <div className="stat-label">{t('Всего доноров')}</div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-value">{filteredDonors.length}</div>
                        <div className="stat-label">{t('Показано')}</div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-value">{bloodTypeCounts.size}</div>
                        <div className="stat-label">{t('Групп крови')}</div>
                    </div>
                </div>

                <div className="right-panel">
                    <div className="filter-bar">
                        <input
                            type="text"
                            placeholder={t('Поиск по ФИО...')}
                            className="search-input"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                        <select value={filterType} onChange={(e) => setFilterType(e.target.value)}>
                            <option value="all">{t('Все группы')}</option>
                            {bloodTypes.map((type) => <option key={type} value={type}>{t(bloodTypeLabels[type])}</option>)}
                        </select>
                        <button className="btn-export" onClick={exportToCSV}>{t('В CSV')}</button>
                        {(isAdmin || !donors.some((donor) => donor.userId === currentUser?.id)) && <button className="btn-primary btn-add" onClick={openAddModal}>{t('+ Добавить')}</button>}
                    </div>

                    {filteredDonors.length === 0 ? (
                        <div className="empty-state">{t('Доноров не найдено')}</div>
                    ) : (
                        <ul className="donor-list">
                            {filteredDonors.map((donor) => (
                                <li key={donor.id} className={`donor-item ${donor.pending ? 'pending' : ''}`}>
                                    <div className="donor-info">
                                        <div className="donor-name">
                                            {donor.pending ? donor.fullName : <Link className="donor-link" to={`/catalog/${donor.id}`}>{donor.fullName}</Link>}
                                            {donor.pending && <span className="saving-badge">{t('Сохранение...')}</span>}
                                        </div>
                                        <div className="donor-details">
                                            <span className="blood-badge">{donor.bloodType}</span>
                                            <span>{donor.phone}</span>
                                            {donor.email && <span>{donor.email}</span>}
                                            {donor.registrationDate && <span>{t('Дата записи')}: {donor.registrationDate}</span>}
                                        </div>
                                    </div>
                                    <div className="donor-actions">
                                        {canEdit(donor) && <button className="btn-edit" disabled={donor.pending} onClick={() => handleEdit(donor)}>{t('Изменить')}</button>}
                                        {canEdit(donor) && <button className="btn-delete" disabled={donor.pending} onClick={() => handleDelete(donor.id)}>{t('Удалить')}</button>}
                                        {isAdmin && !donor.userId && !donor.pending && <select aria-label={t('Привязать аккаунт')} value="" onChange={(e) => linkAccount(donor, e.target.value)}><option value="">{t('Привязать аккаунт')}</option>{accounts.map((user) => <option key={user.id} value={user.id}>{user.name} ({user.email})</option>)}</select>}
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </div>

            {isModalOpen && (
                <div className="modal-overlay" onClick={closeModal}>
                    <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                        <button className="modal-close" onClick={closeModal}>{t('Закрыть')}</button>
                        <h3>{t(editingId ? 'Редактировать донора' : 'Добавить донора')}</h3>
                        <form onSubmit={handleSubmit}>
                            <div className="modal-form-grid">
                                <input name="fullName" type="text" placeholder={t('ФИО')} value={form.fullName} onChange={handleChange} />
                                <select name="bloodType" value={form.bloodType} onChange={handleChange}>
                                    {bloodTypes.map((type) => <option key={type} value={type}>{t(bloodTypeLabels[type])}</option>)}
                                </select>
                                <input name="phone" type="text" placeholder={t('Телефон')} value={form.phone} onChange={handleChange} />
                                <input name="email" type="email" placeholder="Email" value={form.email} onChange={handleChange} />
                                <input 
                                    name="registrationDate" 
                                    type="date" 
                                    value={form.registrationDate} 
                                    onChange={handleChange} 
                                    title={t('Дата регистрации')}
                                />
                            </div>
                            {!editingId && <div className="initial-donation-fields">
                                <h4>{t('Запись на сдачу крови')}</h4>
                                <p>{t('Укажите центр и объём, если планируете сдачу')}</p>
                                <input type="number" min="200" max="650" value={initialVolume} onChange={(event) => setInitialVolume(event.target.value)} placeholder={t('Объём, мл')} aria-label={t('Объём, мл')} />
                                <select value={initialCenter} onChange={(event) => setInitialCenter(event.target.value)} aria-label={t('Центр переливания')}>
                                    <option value="">{t('Выберите центр')}</option>
                                    {centers.map((center) => <option key={center} value={center}>{center}</option>)}
                                </select>
                                <label>{t('Планируемая дата')}<input type="date" value={initialDate} onChange={(event) => setInitialDate(event.target.value)} required={Boolean(initialVolume || initialCenter)} /></label>
                            </div>}
                            <div className="modal-actions">
                                <button type="submit" className="btn-primary">
                                    {t(editingId ? 'Сохранить' : 'Добавить')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <Toast toast={toast} onClose={closeToast} />
        </>
    );
}

export default DonorList;
