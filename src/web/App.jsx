import React, { useEffect, useMemo, useState } from 'react';
import {
    loadDashboardData,
    saveDashboardData,
    resetDashboardData,
} from '../../core/storage/wishRepository.js';
import * as deduplicator from '../../core/parser/deduplicator.js';
import {
    analyzeCharacterProbabilityState,
    analyzeWeaponProbabilityState,
} from '../../core/math/capturingRadiance.js';
import {
    compute5StarDistribution,
    getNext10Pulls5StarRate,
} from '../../core/math/pmfCalculator.js';
import { evaluateNormalLuck } from '../../core/math/normalDist.js';
import { evaluatePoissonBinomialLuck } from '../../core/math/meanReversion.js';
import { useLanguage } from '../i18n/LanguageContext.jsx';
import ImportModal from '../components/ImportModal.jsx';
import LuckNormalChart from '../components/LuckNormalChart.jsx';
import InfoTooltip from '../components/InfoTooltip.jsx';
import {
    CapturingRadianceCard,
    WeaponCalibrationCard,
    MeanReversionCard,
    Star5HistoryList,
} from '../components/AnalysisCards.jsx';

function mergeCategoryWishes(existing = [], incoming = [], category) {
    if (typeof deduplicator.mergeWishLists === 'function') {
        return deduplicator.mergeWishLists(existing, incoming, category);
    }
    if (typeof deduplicator.deduplicateWishes === 'function') {
        return deduplicator.deduplicateWishes([...existing, ...incoming]);
    }

    const map = new Map();
    [...existing, ...incoming].forEach((item, idx) => {
        const fallbackKey = `${item.time || ''}_${item.name || ''}_${item.rarity || ''}_${idx}`;
        const key = item.uid ? String(item.uid) : item.id ? String(item.id) : fallbackKey;
        if (!map.has(key)) {
            map.set(key, { ...item, uid: key, category });
        }
    });

    const sorted = Array.from(map.values()).sort((a, b) => {
        const tA = new Date(a.time).getTime();
        const tB = new Date(b.time).getTime();
        if (!Number.isNaN(tA) && !Number.isNaN(tB) && tA !== tB) return tA - tB;
        return String(a.id || a.uid || '').localeCompare(String(b.id || b.uid || ''));
    });

    let pity5 = 0;
    let pity4 = 0;
    return sorted.map((item) => {
        pity5 += 1;
        pity4 += 1;
        const rarity = Number(item.rarity);
        const updated = {
            ...item,
            pity: rarity === 5 ? pity5 : rarity === 4 ? pity4 : 1,
        };
        if (rarity === 5) pity5 = 0;
        if (rarity === 4) pity4 = 0;
        return updated;
    });
}

function normalizeLoadedState(raw) {
    return {
        wishes: {
            character: Array.isArray(raw?.wishes?.character) ? raw.wishes.character : [],
            weapon: Array.isArray(raw?.wishes?.weapon) ? raw.wishes.weapon : [],
            standard: Array.isArray(raw?.wishes?.standard) ? raw.wishes.standard : [],
        },
        weaponLossOffset: Number.isFinite(raw?.weaponLossOffset) ? raw.weaponLossOffset : 0,
        manualRadianceIds: Array.isArray(raw?.manualRadianceIds) ? raw.manualRadianceIds : [],
        manualWeaponOrbitIds: Array.isArray(raw?.manualWeaponOrbitIds)
            ? raw.manualWeaponOrbitIds
            : [],
        lastUpdated: raw?.lastUpdated || null,
    };
}

export default function App() {
    const { lang, setLang, t, languages } = useLanguage();

    const [dashboardState, setDashboardState] = useState(() =>
        normalizeLoadedState(loadDashboardData())
    );
    const [activeTab, setActiveTab] = useState('character');
    const [chartMode, setChartMode] = useState('featured5');
    const [isImportOpen, setIsImportOpen] = useState(false);
    const [cardNotice, setCardNotice] = useState(null);

    useEffect(() => {
        if (!cardNotice) return;
        const timer = setTimeout(() => setCardNotice(null), 4500);
        return () => clearTimeout(timer);
    }, [cardNotice]);

    const TABS = useMemo(
        () => [
            { id: 'character', shortLabel: t('tabCharShort'), label: t('tabCharFull'), hardPity: 90 },
            { id: 'weapon', shortLabel: t('tabWepShort'), label: t('tabWepFull'), hardPity: 80 },
            { id: 'standard', shortLabel: t('tabStdShort'), label: t('tabStdFull'), hardPity: 90 },
        ],
        [t]
    );

    const {
        wishes,
        weaponLossOffset,
        manualRadianceIds,
        manualWeaponOrbitIds,
        lastUpdated,
    } = dashboardState;

    const handleImportSuccess = (importedData, sourceType) => {
        setDashboardState((prev) => {
            const nextWishes = {
                character: mergeCategoryWishes(
                    prev.wishes.character,
                    importedData?.character || [],
                    'character'
                ),
                weapon: mergeCategoryWishes(
                    prev.wishes.weapon,
                    importedData?.weapon || [],
                    'weapon'
                ),
                standard: mergeCategoryWishes(
                    prev.wishes.standard,
                    importedData?.standard || [],
                    'standard'
                ),
            };

            const recheckedChar = analyzeCharacterProbabilityState(
                nextWishes.character,
                prev.manualRadianceIds
            );
            const recheckedWep = analyzeWeaponProbabilityState(
                nextWishes.weapon,
                prev.manualWeaponOrbitIds,
                prev.weaponLossOffset
            );

            const saved = saveDashboardData({
                ...prev,
                wishes: nextWishes,
                manualRadianceIds: recheckedChar.validManualIds,
                manualWeaponOrbitIds: recheckedWep.validManualOrbitIds,
            });

            const addedChar = nextWishes.character.length - prev.wishes.character.length;
            const addedWep = nextWishes.weapon.length - prev.wishes.weapon.length;
            const addedStd = nextWishes.standard.length - prev.wishes.standard.length;
            const totalAdded = Math.max(0, addedChar) + Math.max(0, addedWep) + Math.max(0, addedStd);

            const sourceLabel = sourceType === 'url' ? t('sourceUrl') : t('sourceExcel');
            setCardNotice({
                itemKey: '__import__',
                type: 'success',
                placement: 'bottom',
                text: t('importSuccess', {
                    source: sourceLabel,
                    count: totalAdded.toLocaleString(),
                }),
            });

            return normalizeLoadedState(saved);
        });
    };

    const handleWeaponOffsetChange = (nextOffset) => {
        setDashboardState((prev) => {
            const saved = saveDashboardData({
                ...prev,
                weaponLossOffset: nextOffset,
                manualWeaponOrbitIds: [],
            });
            return normalizeLoadedState(saved);
        });
    };

    const handleSelectStar5Item = (item, targetEl) => {
        const rect = targetEl?.getBoundingClientRect?.();
        const placement = rect && rect.top < 140 ? 'bottom' : 'top';

        if (activeTab === 'weapon') {
            if (!item.canToggleOrbit) {
                setCardNotice({
                    itemKey: item.itemKey,
                    type: 'warning',
                    placement,
                    text: t('noticeEditBlocked', { reason: item.blockReason || '' }),
                });
                return;
            }

            setDashboardState((prev) => {
                const exists = prev.manualWeaponOrbitIds.includes(item.itemKey);
                const candidateIds = exists
                    ? prev.manualWeaponOrbitIds.filter((id) => id !== item.itemKey)
                    : [...prev.manualWeaponOrbitIds, item.itemKey];

                const simulated = analyzeWeaponProbabilityState(
                    prev.wishes.weapon,
                    candidateIds,
                    prev.weaponLossOffset
                );

                const saved = saveDashboardData({
                    ...prev,
                    manualWeaponOrbitIds: simulated.validManualOrbitIds,
                    weaponLossOffset: simulated.orbitCount,
                });

                // 방금 토글한 5성 바로 다음 5성이 같은 배너여서 '확천'으로 전환됐는지, 배너가 달라 미이월됐는지 확인
                let noticeText = exists
                    ? t('noticeOrbitUnset', { name: item.name })
                    : t('noticeOrbitSet', { name: item.name });

                if (!exists) {
                    const toggledIdx = simulated.taggedStar5List.findIndex(
                        (entry) => entry.itemKey === item.itemKey
                    );
                    const nextStar5 =
                        toggledIdx >= 0 ? simulated.taggedStar5List[toggledIdx + 1] : null;

                    if (nextStar5) {
                        if (nextStar5.pullOutcome === '확천') {
                            noticeText = t('noticeOrbitSetSameBanner', { name: item.name });
                        } else {
                            noticeText = t('noticeOrbitSetDiffBanner', { name: item.name });
                        }
                    }
                }

                setCardNotice({
                    itemKey: item.itemKey,
                    type: 'success',
                    placement,
                    text: noticeText,
                });

                return normalizeLoadedState(saved);
            });
            return;
        }

        if (!item.canToggleRadiance) {
            setCardNotice({
                itemKey: item.itemKey,
                type: 'warning',
                placement,
                text: t('noticeEditBlocked', { reason: item.blockReason || '' }),
            });
            return;
        }

        setDashboardState((prev) => {
            const exists = prev.manualRadianceIds.includes(item.itemKey);
            const candidateIds = exists
                ? prev.manualRadianceIds.filter((id) => id !== item.itemKey)
                : [...prev.manualRadianceIds, item.itemKey];

            const simulated = analyzeCharacterProbabilityState(prev.wishes.character, candidateIds);

            const saved = saveDashboardData({
                ...prev,
                manualRadianceIds: simulated.validManualIds,
            });

            if (simulated.conflictItems.length > 0) {
                const conflictNames = simulated.conflictItems
                    .map((c) => `${c.name}(${c.stackBefore})`)
                    .join(', ');
                setCardNotice({
                    itemKey: item.itemKey,
                    type: 'warning',
                    placement,
                    text: t('noticeRadianceConflict', { names: conflictNames }),
                });
            } else {
                setCardNotice({
                    itemKey: item.itemKey,
                    type: 'success',
                    placement,
                    text: exists
                        ? t('noticeRadianceUnset', { stack: item.stackBefore })
                        : t('noticeRadianceSet', { stack: item.stackBefore }),
                });
            }

            return normalizeLoadedState(saved);
        });
    };

    const handleResetAll = () => {
        const confirmed = window.confirm(t('resetConfirm'));
        if (!confirmed) return;
        const cleared = resetDashboardData();
        setDashboardState(normalizeLoadedState(cleared));
        setCardNotice({
            itemKey: '__reset__',
            type: 'success',
            placement: 'bottom',
            text: t('resetDone'),
        });
    };

    const analytics = useMemo(() => {
        const charWishes = wishes.character;
        const wepWishes = wishes.weapon;
        const stdWishes = wishes.standard;

        const charDist = compute5StarDistribution('character');
        const wepDist = compute5StarDistribution('weapon');
        const stdDist = compute5StarDistribution('standard');

        const charProbState = analyzeCharacterProbabilityState(charWishes, manualRadianceIds);
        const charStar5 = charWishes.filter((w) => w.rarity === 5);
        const charFeaturedCount = charStar5.filter((w) => w.isFeatured).length;
        const charAcquiredForChart = chartMode === 'all5' ? charStar5.length : charFeaturedCount;
        const charLuck = evaluateNormalLuck(
            'character',
            charWishes.length,
            charAcquiredForChart,
            chartMode
        );
        const charTargetTheoryLuck = evaluateNormalLuck(
            'character',
            charWishes.length,
            charFeaturedCount,
            'featured5'
        );
        const charReversion = evaluatePoissonBinomialLuck({
            probs: charProbState.halfPityProbs,
            wins: charProbState.halfPityWins,
            losses: charProbState.halfPityLosses,
        });

        const wepProbState = analyzeWeaponProbabilityState(
            wepWishes,
            manualWeaponOrbitIds,
            weaponLossOffset
        );
        const wepStar5 = wepWishes.filter((w) => w.rarity === 5);
        const wepAcquiredForChart = chartMode === 'all5' ? wepStar5.length : wepProbState.targetWins;
        const wepLuck = evaluateNormalLuck(
            'weapon',
            wepWishes.length,
            wepAcquiredForChart,
            chartMode
        );
        const wepTargetTheoryLuck = evaluateNormalLuck(
            'weapon',
            wepWishes.length,
            wepProbState.targetWins,
            'featured5'
        );
        const wepReversion = evaluatePoissonBinomialLuck({
            probs: wepProbState.attemptProbs,
            wins: wepProbState.halfPityTargetWins,
            losses: Math.max(0, wepProbState.halfPityAttempts - wepProbState.halfPityTargetWins),
        });

        const stdStar5 = stdWishes.filter((w) => w.rarity === 5);
        let stdCurrentPity = 0;
        for (let i = stdWishes.length - 1; i >= 0; i--) {
            if (stdWishes[i].rarity === 5) break;
            stdCurrentPity++;
        }
        const stdLuck = evaluateNormalLuck('standard', stdWishes.length, stdStar5.length, 'all5');
        const stdTaggedList = stdStar5.map((item, idx) => ({
            ...item,
            itemKey: String(item.uid || item.id || `${item.time}_${item.name}_${idx}`),
            pullOutcome: null,
            canToggleRadiance: false,
            canToggleOrbit: false,
            blockReason: '',
        }));

        return {
            character: {
                label: t('tabCharFull'),
                wishes: charWishes,
                totalPulls: charWishes.length,
                star5Count: charStar5.length,
                currentPity5: charProbState.currentPity5,
                hardPity5: 90,
                pityStatusLabel: charProbState.isGuaranteed
                    ? t('statusGuaranteed')
                    : charProbState.stackB >= 9
                        ? t('statusGuaranteedRadiance')
                        : t('statusFiftyFifty'),
                isGuaranteedStatus: charProbState.isGuaranteed,
                next10Pulls5StarRate: charProbState.next10Pulls5StarRate,
                avgPer5Star: charStar5.length > 0 ? charWishes.length / charStar5.length : 0,
                theory5StarMean: charDist.mean,
                targetCount: charFeaturedCount,
                avgPerTarget: charFeaturedCount > 0 ? charWishes.length / charFeaturedCount : 0,
                targetTheoryMean: charTargetTheoryLuck.theoreticalMean,
                luck: charLuck,
                reversion: charReversion,
                probState: charProbState,
                taggedStar5Items: charProbState.taggedStar5List,
            },
            weapon: {
                label: t('tabWepFull'),
                wishes: wepWishes,
                totalPulls: wepWishes.length,
                star5Count: wepStar5.length,
                currentPity5: wepProbState.currentPity5,
                hardPity5: 80,
                pityStatusLabel: wepProbState.isTargetWeaponGuaranteed
                    ? t('statusTargetGuaranteed')
                    : wepProbState.isFeaturedPoolGuaranteed
                        ? t('statusFeaturedGuaranteed')
                        : t('statusFiftyFifty'),
                isGuaranteedStatus: wepProbState.isFeaturedWeaponGuaranteed,
                next10Pulls5StarRate: wepProbState.next10Pulls5StarRate,
                avgPer5Star: wepStar5.length > 0 ? wepWishes.length / wepStar5.length : 0,
                theory5StarMean: wepDist.mean,
                targetCount: wepProbState.targetWins,
                avgPerTarget:
                    wepProbState.targetWins > 0 ? wepWishes.length / wepProbState.targetWins : 0,
                targetTheoryMean: wepTargetTheoryLuck.theoreticalMean,
                luck: wepLuck,
                reversion: wepReversion,
                probState: wepProbState,
                taggedStar5Items: wepProbState.taggedStar5List,
            },
            standard: {
                label: t('tabStdFull'),
                wishes: stdWishes,
                totalPulls: stdWishes.length,
                star5Count: stdStar5.length,
                currentPity5: stdCurrentPity,
                hardPity5: 90,
                pityStatusLabel: t('statusStandard'),
                isGuaranteedStatus: false,
                next10Pulls5StarRate: getNext10Pulls5StarRate('standard', stdCurrentPity),
                avgPer5Star: stdStar5.length > 0 ? stdWishes.length / stdStar5.length : 0,
                theory5StarMean: stdDist.mean,
                targetCount: stdStar5.length,
                avgPerTarget: stdStar5.length > 0 ? stdWishes.length / stdStar5.length : 0,
                targetTheoryMean: stdDist.mean,
                luck: stdLuck,
                taggedStar5Items: stdTaggedList,
                stdCharCount: stdStar5.filter((w) => w.itemType === '캐릭터').length,
                stdWepCount: stdStar5.filter((w) => w.itemType !== '캐릭터').length,
            },
        };
    }, [wishes, weaponLossOffset, manualRadianceIds, manualWeaponOrbitIds, chartMode, t]);

    const current = analytics[activeTab];
    const totalAllPulls =
        wishes.character.length + wishes.weapon.length + wishes.standard.length;

    return (
        <div className="min-h-screen bg-[#151824] text-slate-100">
            {/* 상단 네비게이션 헤더 */}
            <header className="sticky top-0 z-30 border-b border-[#2a3047] bg-[#191d2b]/95 backdrop-blur">
                <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2.5 px-4 py-3.5 sm:px-6 sm:py-4">
                    <div className="min-w-0">
                        <div className="flex items-center gap-2">
              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#4e7cff]/20 text-sm font-extrabold text-[#7aa2ff] sm:h-8 sm:w-8 sm:text-base">
                ✦
              </span>
                            <h1 className="break-keep text-base font-extrabold tracking-tight text-white sm:text-xl">
                                <span className="sm:hidden">{t('appTitleShort')}</span>
                                <span className="hidden sm:inline">{t('appTitleFull')}</span>
                            </h1>
                            <InfoTooltip
                                text={t('headerTotalTooltip', {
                                    totalPulls: totalAllPulls.toLocaleString(),
                                    primogems: (totalAllPulls * 160).toLocaleString(),
                                    updated: lastUpdated ? new Date(lastUpdated).toLocaleString(lang) : '',
                                })}
                                align="left"
                            />
                        </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                        {/* 언어 선택 드롭다운 */}
                        <select
                            aria-label="Language"
                            value={lang}
                            onChange={(e) => setLang(e.target.value)}
                            className="rounded-xl border border-[#323952] bg-[#22273a] px-2.5 py-2 text-xs font-semibold text-slate-200 outline-none hover:bg-[#2c324a] focus:border-[#4e7cff]"
                        >
                            {languages.map((item) => (
                                <option key={item.code} value={item.code} className="bg-[#1e2233] text-white">
                                    {item.label}
                                </option>
                            ))}
                        </select>

                        {totalAllPulls > 0 && (
                            <button
                                type="button"
                                onClick={handleResetAll}
                                className="whitespace-nowrap rounded-xl border border-[#323952] bg-[#22273a] px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-[#2c324a] hover:text-white"
                            >
                                {t('resetBtn')}
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => setIsImportOpen(true)}
                            className="whitespace-nowrap rounded-xl bg-[#4e7cff] px-3.5 py-2 text-xs font-bold text-white shadow-lg shadow-[#4e7cff]/25 hover:bg-[#3e6be8] sm:px-4 sm:text-sm"
                        >
                            {t('importBtn')}
                        </button>
                    </div>
                </div>
            </header>

            {/* 메인 콘텐츠 컨테이너 */}
            <main className="mx-auto max-w-6xl space-y-5 px-4 py-5 sm:space-y-6 sm:px-6 sm:py-6">
                {/* 배너 선택 탭 */}
                <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-[#2a3047] bg-[#1b1f2e] p-1.5 sm:gap-2">
                    {TABS.map((tab) => {
                        const tabInfo = analytics[tab.id];
                        const isSelected = activeTab === tab.id;
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setActiveTab(tab.id)}
                                className={`flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2 py-2.5 text-center transition sm:gap-2 sm:px-3 ${
                                    isSelected
                                        ? 'bg-[#4e7cff] text-white shadow'
                                        : 'text-slate-300 hover:bg-[#24293d] hover:text-white'
                                }`}
                            >
                                <span className="text-xs font-bold sm:hidden">{tab.shortLabel}</span>
                                <span className="hidden text-sm font-bold sm:inline">{tab.label}</span>
                                <span
                                    className={`rounded-md px-1.5 py-0.5 font-mono text-[11px] ${
                                        isSelected ? 'bg-black/25 text-white' : 'bg-[#151824] text-slate-300'
                                    }`}
                                >
                  {tabInfo.totalPulls.toLocaleString()}
                                    {t('pullUnit')}
                </span>
                            </button>
                        );
                    })}
                </div>

                {/* 상단 4대 핵심 KPI 카드 */}
                <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                    <div className="rounded-2xl border border-[#2f354d] bg-[#1e2233] p-4 shadow sm:p-5">
                        <div className="flex items-center gap-1.5">
                            <p className="break-keep text-sm font-semibold text-white sm:text-[15px]">
                                {t('kpiTotalPulls')}
                            </p>
                            <InfoTooltip
                                text={t('kpiPrimogemsTooltip', {
                                    primogems: (current.totalPulls * 160).toLocaleString(),
                                })}
                                align="left"
                            />
                        </div>
                        <p className="mt-2.5 text-xl font-extrabold text-white sm:text-2xl">
                            {current.totalPulls.toLocaleString()}{' '}
                            <span className="text-xs font-normal text-slate-300 sm:text-sm">
                {t('pullUnit')}
              </span>
                        </p>
                    </div>

                    <div className="rounded-2xl border border-[#2f354d] bg-[#1e2233] p-4 shadow sm:p-5">
                        <div className="flex items-center justify-between gap-1.5">
                            <div className="flex items-center gap-1.5">
                                <p className="break-keep text-sm font-semibold text-white sm:text-[15px]">
                                    {t('kpiCurrentPity')}
                                </p>
                                <InfoTooltip
                                    text={t('kpiNext10Tooltip', {
                                        rate: (current.next10Pulls5StarRate * 100).toFixed(2),
                                    })}
                                    align="right"
                                />
                            </div>
                            <span
                                className={`shrink-0 whitespace-nowrap rounded-md border px-1.5 py-0.5 text-[10px] font-bold sm:px-2 sm:text-[11px] ${
                                    current.isGuaranteedStatus
                                        ? 'border-indigo-400/40 bg-indigo-500/15 text-indigo-300'
                                        : 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300'
                                }`}
                            >
                {current.pityStatusLabel}
              </span>
                        </div>
                        <p className="mt-2.5 text-xl font-extrabold text-amber-300 sm:text-2xl">
                            {current.currentPity5}{' '}
                            <span className="text-xs font-normal text-slate-400 sm:text-sm">
                / {current.hardPity5}
              </span>
                        </p>
                    </div>

                    <div className="rounded-2xl border border-[#2f354d] bg-[#1e2233] p-4 shadow sm:p-5">
                        <div className="flex items-center gap-1.5">
                            <p className="break-keep text-sm font-semibold text-white sm:text-[15px]">
                                {t('kpiAvgPity')}
                            </p>
                            <InfoTooltip
                                text={t('kpiTheoryAvgTooltip', {
                                    mean: current.theory5StarMean.toFixed(1),
                                })}
                                align="left"
                            />
                        </div>
                        <p className="mt-2.5 text-xl font-extrabold text-white sm:text-2xl">
                            {current.star5Count > 0
                                ? `${current.avgPer5Star.toFixed(1)}${t('pullUnit')}`
                                : '-'}
                        </p>
                    </div>

                    <div className="rounded-2xl border border-[#2f354d] bg-[#1e2233] p-4 shadow sm:p-5">
                        <div className="flex items-center gap-1.5">
                            <p className="break-keep text-sm font-semibold text-white sm:text-[15px]">
                                {activeTab === 'standard' ? t('kpiStdRatio') : t('kpiFeaturedAvg')}
                            </p>
                            <InfoTooltip
                                text={
                                    activeTab === 'standard'
                                        ? t('kpiStdTooltip')
                                        : t('kpiFeaturedTooltip', {
                                            total5: current.star5Count,
                                            target: current.targetCount,
                                            mean: current.targetTheoryMean.toFixed(1),
                                        })
                                }
                                align="right"
                            />
                        </div>
                        {activeTab === 'standard' ? (
                            <p className="mt-2.5 text-base font-extrabold text-white sm:text-xl">
                                {t('stdRatioText', {
                                    chars: current.stdCharCount,
                                    weps: current.stdWepCount,
                                })}
                            </p>
                        ) : (
                            <p className="mt-2.5 text-xl font-extrabold text-emerald-300 sm:text-2xl">
                                {current.targetCount > 0
                                    ? `${current.avgPerTarget.toFixed(1)}${t('pullUnit')}`
                                    : '-'}
                            </p>
                        )}
                    </div>
                </section>

                {/* 평균 소모재화 정규분포 차트 */}
                <section>
                    <LuckNormalChart
                        category={activeTab}
                        chartMode={chartMode}
                        onToggleMode={() =>
                            setChartMode((prev) => (prev === 'featured5' ? 'all5' : 'featured5'))
                        }
                        luckData={current.luck}
                    />
                </section>

                {/* 배너별 심화 확률 & 누적승률 카드 */}
                {activeTab !== 'standard' && (
                    <section className="grid grid-cols-1 gap-5 sm:gap-6 lg:grid-cols-2">
                        {activeTab === 'character' ? (
                            <CapturingRadianceCard charState={current.probState} />
                        ) : (
                            <WeaponCalibrationCard
                                weaponState={current.probState}
                                weaponLossOffset={current.probState.orbitCount}
                                onChangeOffset={handleWeaponOffsetChange}
                            />
                        )}

                        <MeanReversionCard
                            category={activeTab}
                            reversionData={current.reversion}
                            pureHalfPityStats={
                                activeTab === 'character'
                                    ? {
                                        wins: current.probState.pureHalfPityWins,
                                        losses: current.probState.halfPityLosses,
                                        attempts: current.probState.pureHalfPityAttempts,
                                        radianceCount: current.probState.confirmedRadianceCount,
                                    }
                                    : null
                            }
                        />
                    </section>
                )}

                {/* 5성 획득 기록 */}
                <section>
                    <Star5HistoryList
                        taggedStar5Items={current.taggedStar5Items}
                        category={activeTab}
                        onSelectStar5Item={handleSelectStar5Item}
                        cardNotice={cardNotice}
                    />
                </section>
            </main>

            {/* 기원 기록 제출 모달 */}
            <ImportModal
                isOpen={isImportOpen}
                onClose={() => setIsImportOpen(false)}
                onImportSuccess={handleImportSuccess}
            />
        </div>
    );
}