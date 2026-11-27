import { createContext, useContext, useEffect, useMemo, useReducer } from 'react';
import { fetchDonors } from '../api';
import { withRetry } from '../utils/retry';
import { useLanguage } from './SettingsContext';

const DonorsState = createContext(null);
const DonorsDispatch = createContext(null);
export const MAX_RETRIES = 3;

const initial = {
    donors: [],
    pending: {},
    loading: true,
    error: null,
    attempt: 1,
    loadVersion: 0
};

function donorsReducer(state, action) {
    switch (action.type) {
        case 'LOAD_ATTEMPT':
            return { ...state, attempt: action.attempt };
        case 'LOAD_SUCCEEDED':
            return { ...state, donors: action.donors, loading: false, error: null };
        case 'LOAD_FAILED':
            return { ...state, loading: false, error: action.error };
        case 'RETRY_LOAD':
            return { ...state, loading: true, error: null, attempt: 1, loadVersion: state.loadVersion + 1 };
        case 'CHANGE_STARTED':
            return { ...state, pending: { ...state.pending, [action.id]: action.preview } };
        case 'CHANGE_FAILED': {
            const pending = { ...state.pending };
            delete pending[action.id];
            return { ...state, pending };
        }
        case 'CHANGE_SAVED': {
            const pending = { ...state.pending };
            delete pending[action.id];
            const donors = state.donors.filter((donor) => donor.id !== action.id);
            return { ...state, donors: action.donor ? [...donors, action.donor] : donors, pending };
        }
        default:
            return state;
    }
}

export function DonorsProvider({ children }) {
    const [state, dispatch] = useReducer(donorsReducer, initial);
    const { t } = useLanguage();
    const { donors, pending, loading, error } = state;
    const visibleDonors = useMemo(() => donors
        .map((donor) => Object.hasOwn(pending, donor.id) ? pending[donor.id] : donor)
        .filter(Boolean)
        .concat(Object.values(pending).filter((donor) => donor?.id.startsWith('pending-'))),
    [donors, pending]);
    const context = useMemo(() => ({ ...state, visibleDonors }), [state, visibleDonors]);

    useEffect(() => {
        document.title = loading || error
            ? t('Платформа донорства крови')
            : `${t('Доноров')}: ${visibleDonors.length}`;
    }, [loading, error, visibleDonors.length, t]);

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        withRetry(() => fetchDonors(signal), {
            retries: MAX_RETRIES,
            delay: 1000,
            signal,
            onAttempt: (attempt) => dispatch({ type: 'LOAD_ATTEMPT', attempt })
        })
            .then((donors) => {
                if (!signal.aborted) dispatch({ type: 'LOAD_SUCCEEDED', donors });
            })
            .catch((error) => {
                if (!signal.aborted) dispatch({ type: 'LOAD_FAILED', error });
            });
        return () => controller.abort();
    }, [state.loadVersion]);

    return (
        <DonorsDispatch.Provider value={dispatch}>
            <DonorsState.Provider value={context}>{children}</DonorsState.Provider>
        </DonorsDispatch.Provider>
    );
}

export const useDonors = () => useContext(DonorsState);
export const useDonorsDispatch = () => useContext(DonorsDispatch);
