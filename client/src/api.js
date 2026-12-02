import axios from 'axios';


const DONORS_URL = '/donors';
const LOGIN_URL = '/auth/login';
const MONGO_STATS_URL = '/mongo/donors/stats';
const MONGO_DONORS_URL = '/mongo/donors';


const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL,
    timeout: 5000 
});


api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});


api.interceptors.response.use(
    (response) => response,
    (error) => {
        const isLogin = error.config?.url === LOGIN_URL;
        if (!error.config?.signal?.aborted && error.response?.status === 401 && !isLogin) {
            localStorage.removeItem('token');
            window.dispatchEvent(new Event('logout'));
        }
        return Promise.reject(error);
    }
);


const fromServer = (d) => ({
    id: d._id ?? d.id,
    fullName: d.fullName,
    bloodType: d.bloodType,
    phone: d.phone,
    email: d.email || '',
    registrationDate: d.registrationDate || '',
    userId: d.userId ?? null,
    donations: d.donations || []
});

const toServer = (d) => ({
    fullName: d.fullName,
    bloodType: d.bloodType,
    phone: d.phone,
    email: d.email || null,
    registrationDate: d.registrationDate || null,
    ...(d.initialDonation ? { initialDonation: d.initialDonation } : {})
});


export async function login(email, password) {
    const res = await api.post(LOGIN_URL, { email, password });
    localStorage.setItem('token', res.data.token);
    return res.data.token;
}

export function logout() {
    localStorage.removeItem('token');
}


export async function checkSession(signal) {
    const res = await api.get('/auth/me', { signal });
    return res.data;
}

export async function fetchDonor(id, signal) {
    const res = await api.get(`${DONORS_URL}/${encodeURIComponent(id)}`, { signal });
    return fromServer(res.data);
}

export async function fetchDonors(signal) {
    const res = await api.get(DONORS_URL, { signal });
    return res.data.map(fromServer);
}


export async function addDonor(donor) {
    const res = await api.post(DONORS_URL, toServer(donor));
    return fromServer(res.data);
}


export async function updateDonor(id, donor) {
    const res = await api.put(`${DONORS_URL}/${id}`, toServer(donor));
    return fromServer(res.data);
}


export function deleteDonor(id) {
    return api.delete(`${DONORS_URL}/${id}`);
}


export async function fetchMongoStats(signal) {
    const res = await api.get(MONGO_STATS_URL, { signal });
    return res.data;
}


export async function fetchMongoDonors(signal) {
    const res = await api.get(MONGO_DONORS_URL, { signal });
    return res.data;
}


export async function fetchTransfusionCenters() {
    const res = await api.get(`${MONGO_DONORS_URL}/centers`);
    return res.data;
}

export async function addMongoDonation(donorId, donation) {
    const res = await api.post(`${MONGO_DONORS_URL}/${donorId}/donations`, donation);
    return res.data;
}


export function getErrorMessage(err, t = (text) => text) {
    if (axios.isCancel(err)) return t('Запрос отменён');
    if (err.code === 'ECONNABORTED') return t('Сервер не ответил вовремя');
    if (!err.response) return t('Сервер недоступен. Проверьте, что он запущен');

    const { status, data } = err.response;
    if (status === 401) return t('Нужно войти в систему');
    if (status === 403) return t('Нет прав на это действие');
    if (status >= 500) return `${t('Ошибка сервера')} (${status})`;
    
    return data?.error ? t(data.error) : `${t('Ошибка')} ${status}`;
}

export async function fetchNotifications() {
    const res = await api.get('/notifications');
    return res.data;
}

export async function markNotificationRead(id) {
    const res = await api.patch(`/notifications/${encodeURIComponent(id)}/read`);
    return res.data;
}

export async function fetchUnlinkedAccounts() {
    const res = await api.get(`${MONGO_DONORS_URL}/accounts/unlinked`);
    return res.data;
}

export async function linkDonorAccount(id, userId) {
    const res = await api.patch(`${MONGO_DONORS_URL}/${encodeURIComponent(id)}/owner`, { userId });
    return fromServer(res.data);
}

export async function confirmDonation(donorId, donationId) {
    const res = await api.patch(`${MONGO_DONORS_URL}/${encodeURIComponent(donorId)}/donations/${encodeURIComponent(donationId)}`, { status: 'completed' });
    return res.data;
}

export async function register(email, password, name) {
    const res = await api.post('/auth/register', { email, password, name });
    return res.data;
}

export async function markAllNotificationsRead() {
    const res = await api.patch('/notifications/read-all');
    return res.data;
}

export async function fetchAdminOverview() {
    const res = await api.get('/admin/overview');
    return res.data;
}

export async function fetchDonationTrends(signal) {
    const res = await api.get(`${MONGO_DONORS_URL}/stats/trends`, { signal });
    return res.data;
}
