import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { SUPPORTED_LANGUAGES, TRANSLATIONS } from './translations.js';

const STORAGE_KEY = 'genshin_wish_dashboard_lang';

const LanguageContext = createContext({
    lang: 'ko',
    setLang: () => {},
    t: (key) => key,
});

function detectInitialLanguage() {
    try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved && TRANSLATIONS[saved]) return saved;

        const browserLang = (navigator.language || '').toLowerCase();
        if (browserLang.startsWith('ko')) return 'ko';
        if (browserLang.startsWith('ja')) return 'ja';
        if (browserLang.startsWith('zh')) return 'zh';
        return 'en';
    } catch {
        return 'ko';
    }
}

export function LanguageProvider({ children }) {
    const [lang, setLangState] = useState(detectInitialLanguage);

    const setLang = (nextLang) => {
        if (!TRANSLATIONS[nextLang]) return;
        setLangState(nextLang);
        try {
            window.localStorage.setItem(STORAGE_KEY, nextLang);
        } catch {
            // ignore storage quota errors
        }
    };

    useEffect(() => {
        document.documentElement.lang = lang;
    }, [lang]);

    const value = useMemo(() => {
        const dict = TRANSLATIONS[lang] || TRANSLATIONS.ko;
        const fallback = TRANSLATIONS.ko;

        const t = (key, params) => {
            const entry = dict[key] ?? fallback[key];
            if (typeof entry === 'function') {
                return entry(params || {});
            }
            return entry ?? key;
        };

        return { lang, setLang, t, languages: SUPPORTED_LANGUAGES };
    }, [lang]);

    return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
    return useContext(LanguageContext);
}