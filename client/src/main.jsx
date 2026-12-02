import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { SettingsProvider } from './context/SettingsContext';
import './index.css';

try {
    localStorage.removeItem('savedEmail');
    localStorage.removeItem('savedPassword');
} catch {}

createRoot(document.getElementById('root')).render(
    <StrictMode>
        <BrowserRouter>
            <SettingsProvider>
                <App />
            </SettingsProvider>
        </BrowserRouter>
    </StrictMode>,
);
