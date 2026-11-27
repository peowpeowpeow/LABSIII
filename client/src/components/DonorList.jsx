import { useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
    addDonor, updateDonor, deleteDonor, getErrorMessage
} from '../api';
import { useDonors, useDonorsDispatch, MAX_RETRIES } from '../context/DonorsContext';
import { useLanguage } from '../context/SettingsContext';
import Toast from './Toast';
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

function DonorList({ filtersSlot }) {
    const { visibleDonors: donors, loading, error, attempt } = useDonors();
    const dispatch = useDonorsDispatch();
    const { t } = useLanguage();

    const [form, setForm] = useState(emptyForm);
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
        const data = { ...form };
        const id = editingId;
        setForm(emptyForm);
        setEditingId(null);
        setIsModalOpen(false);

        if (id) handleUpdate(id, data);
        else handleAdd(data);
    };

    const openAddModal = () => {
        setEditingId(null);
        setForm(emptyForm);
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
                        <button className="btn-primary btn-add" onClick={openAddModal}>{t('+ Добавить')}</button>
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
                                        <button className="btn-edit" disabled={donor.pending} onClick={() => handleEdit(donor)}>{t('Изменить')}</button>
                                        <button className="btn-delete" disabled={donor.pending} onClick={() => handleDelete(donor.id)}>{t('Удалить')}</button>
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
