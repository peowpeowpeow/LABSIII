import { useState } from 'react';
import { login, register, getErrorMessage } from '../api';
import { useLanguage } from '../context/SettingsContext';
import '../App.css';

function LoginForm({ onLogin }) {
    const { t } = useLanguage();
    const [registering, setRegistering] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const handleSubmit = async (e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const email = String(form.get('email') || '').trim();
        const password = String(form.get('password') || '');
        const name = String(form.get('name') || '').trim();
        setLoading(true);
        setError(null);

        try {
            if (registering) await register(email, password, name);
            await login(email, password);
            onLogin();
        } catch (err) {
            setError(err);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="login-wrapper">
            <form key={registering ? 'register' : 'login'} className="login-card" onSubmit={handleSubmit} autoComplete="on">
                <h3>{t(registering ? 'Регистрация' : 'Вход в систему')}</h3>
                {registering && <input name="name" type="text" autoComplete="name" placeholder={t('Имя')} aria-label={t('Имя')} required />}
                
                <input
                    type="email"
                    name="email"
                    autoComplete="username"
                    placeholder="Email"
                    aria-label="Email"
                    required
                />
                <input
                    type="password"
                    name="password"
                    autoComplete={registering ? 'new-password' : 'current-password'}
                    placeholder={t('Пароль')}
                    aria-label={t('Пароль')}
                    required
                />

                {error && <div className="form-error">{error.response?.data?.error ? t(error.response.data.error) : getErrorMessage(error, t)}</div>}
                
                <button type="submit" className="btn-primary" disabled={loading}>
                    {t(loading ? 'Вход...' : registering ? 'Зарегистрироваться' : 'Войти')}
                </button>
                <button type="button" onClick={() => { setError(null); setRegistering((value) => !value); }}>
                    {t(registering ? 'Уже есть аккаунт? Войти' : 'Создать аккаунт')}
                </button>
            </form>
        </div>
    );
}

export default LoginForm;
