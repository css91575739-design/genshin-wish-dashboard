import React, { useState } from 'react';
import { fetchAllWishesFromUrl } from '../../core/parser/urlFetcher.js';
import * as excelParser from '../../core/parser/excelParser.js';
import { useLanguage } from '../i18n/LanguageContext.jsx';

const POWERSHELL_SCRIPT =
    'Set-ExecutionPolicy Bypass -Scope Process -Force; [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor 3072; iex "&{$((New-Object System.Net.WebClient).DownloadString(\'https://gist.github.com/MadeBaruna/1d75c1d37d19eca71591ec8a31178235/raw/getlink.ps1\'))} global"';

export default function ImportModal({ isOpen, onClose, onImportSuccess }) {
    const { t } = useLanguage();
    const [activeTab, setActiveTab] = useState('url');
    const [server, setServer] = useState('os_asia');
    const [showFaq, setShowFaq] = useState(false);
    const [copied, setCopied] = useState(false);
    const [gachaUrl, setGachaUrl] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [progress, setProgress] = useState(null);
    const [errorMsg, setErrorMsg] = useState('');

    if (!isOpen) return null;

    const faqItems = [
        { q: t('faq1Q'), a: t('faq1A') },
        { q: t('faq2Q'), a: t('faq2A') },
        { q: t('faq3Q'), a: t('faq3A') },
    ];

    const getLocalizedBannerLabel = (info) => {
        if (info?.category === 'character') return t('tabCharFull');
        if (info?.category === 'weapon') return t('tabWepFull');
        if (info?.category === 'standard') return t('tabStdFull');
        return info?.label || '';
    };

    const handleCopyScript = async () => {
        try {
            await navigator.clipboard.writeText(POWERSHELL_SCRIPT);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            setErrorMsg(t('modalCopyError'));
        }
    };

    const handleUrlSubmit = async (e) => {
        e.preventDefault();
        setErrorMsg('');
        setIsLoading(true);
        setProgress({ label: t('modalValidatingUrl'), page: 0, count: 0 });

        try {
            const fetchedData = await fetchAllWishesFromUrl(gachaUrl, (info) => {
                setProgress({
                    ...info,
                    label: getLocalizedBannerLabel(info),
                });
            });
            onImportSuccess(fetchedData, 'url');
            setGachaUrl('');
            onClose();
        } catch (err) {
            setErrorMsg(err.message || t('modalFetchError'));
        } finally {
            setIsLoading(false);
            setProgress(null);
        }
    };

    const handleExcelUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setErrorMsg('');
        setIsLoading(true);
        setProgress({ label: t('modalAnalyzingExcel'), page: 1, count: 0 });

        try {
            const parseFn =
                excelParser.parsePaimonExcelFile ||
                excelParser.parsePaimonExcel ||
                excelParser.parseExcelFile ||
                excelParser.parsePaimonMoeExcel ||
                excelParser.default ||
                Object.values(excelParser).find((fn) => typeof fn === 'function');

            if (!parseFn) {
                throw new Error('Excel parser function not found in excelParser.js');
            }

            const arrayBuffer = await file.arrayBuffer();
            const parsedData = await parseFn(arrayBuffer);
            const normalized = parsedData?.wishes ? parsedData.wishes : parsedData;
            onImportSuccess(normalized, 'excel');
            onClose();
        } catch (err) {
            setErrorMsg(err.message || t('modalExcelError'));
        } finally {
            setIsLoading(false);
            setProgress(null);
            e.target.value = '';
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
            <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#2f354d] bg-[#1e2233] p-6 text-slate-100 shadow-2xl">
                {/* 헤더 */}
                <div className="mb-5 flex items-center justify-between border-b border-[#2f354d] pb-4">
                    <div>
                        <h2 className="text-xl font-bold text-white">{t('modalTitle')}</h2>
                        <p className="mt-1 text-xs text-slate-400">{t('modalSubtitle')}</p>
                    </div>
                    <button
                        onClick={onClose}
                        disabled={isLoading}
                        className="rounded-lg px-3 py-1.5 text-sm text-slate-400 hover:bg-[#2a3047] hover:text-white disabled:opacity-50"
                    >
                        ✕
                    </button>
                </div>

                {/* 입력 방식 전환 탭 */}
                <div className="mb-6 flex gap-2 rounded-xl bg-[#151824] p-1">
                    <button
                        type="button"
                        onClick={() => {
                            setActiveTab('url');
                            setErrorMsg('');
                        }}
                        className={`flex-1 rounded-lg px-2 py-2 text-xs font-semibold transition sm:text-sm ${
                            activeTab === 'url'
                                ? 'bg-[#4e7cff] text-white shadow'
                                : 'text-slate-400 hover:text-slate-200'
                        }`}
                    >
                        {t('modalTabUrl')}
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setActiveTab('excel');
                            setErrorMsg('');
                        }}
                        className={`flex-1 rounded-lg px-2 py-2 text-xs font-semibold transition sm:text-sm ${
                            activeTab === 'excel'
                                ? 'bg-[#4e7cff] text-white shadow'
                                : 'text-slate-400 hover:text-slate-200'
                        }`}
                    >
                        {t('modalTabExcel')}
                    </button>
                </div>

                {activeTab === 'url' ? (
                    <form onSubmit={handleUrlSubmit} className="space-y-5">
                        {/* Step 1: 서버 선택 */}
                        <div className="flex items-start gap-3.5">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-slate-500 text-xs font-bold text-slate-200">
                                1
                            </span>
                            <div className="flex-1">
                                <label className="block text-sm font-medium text-slate-200">
                                    {t('modalStep1Server')}
                                </label>
                                <select
                                    value={server}
                                    onChange={(e) => setServer(e.target.value)}
                                    className="mt-2 w-full max-w-xs rounded-lg border border-[#323952] bg-[#151824] px-3 py-2 text-sm text-white focus:border-[#4e7cff] focus:outline-none"
                                >
                                    <option value="os_asia">Asia / TW / HK / MO</option>
                                    <option value="os_usa">America</option>
                                    <option value="os_euro">Europe</option>
                                </select>
                            </div>
                        </div>

                        {/* Step 2: FAQ 토글 */}
                        <div className="flex items-start gap-3.5">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-slate-500 text-xs font-bold text-slate-200">
                                2
                            </span>
                            <div className="flex-1">
                                <span className="block text-sm font-medium text-slate-200">
                                    {t('modalStep2Guide')}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setShowFaq((prev) => !prev)}
                                    className="mt-2 rounded-lg border border-[#3a425e] bg-[#252a3f] px-3.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-[#2f354f]"
                                >
                                    {showFaq ? t('modalFaqClose') : t('modalFaqOpen')}
                                </button>
                                {showFaq && (
                                    <div className="mt-3 space-y-3 rounded-xl border border-[#2f354d] bg-[#151824] p-4 text-xs leading-relaxed text-slate-300">
                                        {faqItems.map((item, idx) => (
                                            <div key={idx}>
                                                <p className="font-semibold text-[#7aa2ff]">Q. {item.q}</p>
                                                <p className="mt-1 text-slate-400">{item.a}</p>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Step 3 ~ 5: 인게임 안내 */}
                        <div className="space-y-3 text-sm text-slate-200">
                            <div className="flex items-center gap-3.5">
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-slate-500 text-xs font-bold">
                                    3
                                </span>
                                <span>{t('modalStep3')}</span>
                            </div>
                            <div className="flex items-center gap-3.5">
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-slate-500 text-xs font-bold">
                                    4
                                </span>
                                <span>{t('modalStep4')}</span>
                            </div>
                            <div className="flex items-center gap-3.5">
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-slate-500 text-xs font-bold">
                                    5
                                </span>
                                <span>
                                    {t('modalStep5Before')}
                                    <strong>{t('modalStep5Bold')}</strong>
                                    {t('modalStep5After')}
                                </span>
                            </div>
                        </div>

                        {/* Step 6: PowerShell 스크립트 복사 */}
                        <div className="flex items-start gap-3.5">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-slate-500 text-xs font-bold text-slate-200">
                                6
                            </span>
                            <div className="min-w-0 flex-1">
                                <p className="text-sm font-medium text-slate-200">
                                    {t('modalStep6Before')}
                                    <strong>{t('modalStep6Bold')}</strong>
                                    {t('modalStep6After')}
                                </p>
                                <div className="mt-2 flex items-center gap-2 rounded-xl border border-[#323952] bg-[#121520] p-3">
                                    <code className="block flex-1 overflow-x-auto whitespace-nowrap font-mono text-xs text-emerald-300">
                                        {POWERSHELL_SCRIPT}
                                    </code>
                                    <button
                                        type="button"
                                        onClick={handleCopyScript}
                                        className="shrink-0 rounded-lg bg-[#2a3149] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#384161]"
                                    >
                                        {copied ? t('modalCopiedBtn') : t('modalCopyBtn')}
                                    </button>
                                </div>
                                <p className="mt-1.5 text-xs text-slate-400">{t('modalStep6Hint')}</p>
                            </div>
                        </div>

                        {/* Step 7: URL 붙여넣기 & 제출 */}
                        <div className="flex items-start gap-3.5">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-slate-500 text-xs font-bold text-slate-200">
                                7
                            </span>
                            <div className="flex-1">
                                <label className="block text-sm font-medium text-slate-200">
                                    {t('modalStep7Label')}
                                </label>
                                <input
                                    type="text"
                                    value={gachaUrl}
                                    onChange={(e) => setGachaUrl(e.target.value)}
                                    disabled={isLoading}
                                    placeholder={t('modalUrlPlaceholder')}
                                    className="mt-2 w-full rounded-xl border border-[#323952] bg-[#151824] px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-[#4e7cff] focus:outline-none disabled:opacity-50"
                                />
                            </div>
                        </div>

                        {/* 진행률 표시 */}
                        {isLoading && progress && (
                            <div className="rounded-xl border border-[#3b4b7a] bg-[#1b243b] p-3.5 text-xs text-blue-200">
                                <div className="flex items-center justify-between font-semibold">
                                    <span>⏳ {t('modalProgressFetching', { label: progress.label })}</span>
                                    <span>
                                        {progress.page > 0
                                            ? t('modalProgressPage', { page: progress.page, count: progress.count })
                                            : ''}
                                    </span>
                                </div>
                            </div>
                        )}

                        {/* 에러 메시지 */}
                        {errorMsg && (
                            <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 p-3 text-xs text-rose-200">
                                ⚠️ {errorMsg}
                            </div>
                        )}

                        {/* 제출 / 취소 버튼 */}
                        <div className="flex items-center gap-3 pt-2">
                            <button
                                type="submit"
                                disabled={isLoading || !gachaUrl.trim()}
                                className="rounded-xl bg-[#499b72] px-6 py-2.5 text-sm font-bold text-white shadow hover:bg-[#3f8863] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {isLoading ? t('modalSubmittingBtn') : t('modalSubmitBtn')}
                            </button>
                            <button
                                type="button"
                                onClick={onClose}
                                disabled={isLoading}
                                className="rounded-xl bg-[#2a3047] px-5 py-2.5 text-sm font-semibold text-slate-300 hover:bg-[#353d59] disabled:opacity-50"
                            >
                                {t('modalCancelBtn')}
                            </button>
                        </div>
                    </form>
                ) : (
                    /* Paimon.moe 엑셀 파일 업로드 탭 (PC 및 모바일 공용) */
                    <div className="space-y-4">
                        <div className="rounded-xl border border-dashed border-[#3f486b] bg-[#151824] p-8 text-center">
                            <p className="text-sm font-semibold text-slate-200">{t('modalExcelTitle')}</p>
                            <p className="mt-1 text-xs text-slate-400">{t('modalExcelDesc')}</p>
                            <label className="mt-4 inline-block cursor-pointer rounded-xl bg-[#4e7cff] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#3d6be8]">
                                {isLoading ? t('modalExcelAnalyzingBtn') : t('modalExcelBtn')}
                                <input
                                    type="file"
                                    accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                                    onChange={handleExcelUpload}
                                    disabled={isLoading}
                                    className="hidden"
                                />
                            </label>
                        </div>

                        {errorMsg && (
                            <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 p-3 text-xs text-rose-200">
                                ⚠️ {errorMsg}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}