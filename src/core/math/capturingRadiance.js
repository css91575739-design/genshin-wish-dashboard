import {
    RADIANCE_RELEASE_TIMESTAMP,
    RADIANCE_STACK_B_CONFIG,
    getWeaponBannerPhaseId,
} from '../constants/gachaRules.js';
import { getSinglePull5StarRate, getNext10Pulls5StarRate } from './pmfCalculator.js';

/**
 * 캐릭터 이벤트 기원: 수치 B(0~9스택) 및 수동 별포 연쇄 추적 + 회차별 반천장 확률 벡터 산출
 */
export function analyzeCharacterProbabilityState(
    allCharacterWishes = [],
    manualRadianceIds = []
) {
    const manualSet = new Set(manualRadianceIds.map(String));
    const star5List = allCharacterWishes.filter((w) => w.rarity === 5);

    let currentPity5 = 0;
    for (let i = allCharacterWishes.length - 1; i >= 0; i--) {
        if (allCharacterWishes[i].rarity === 5) break;
        currentPity5++;
    }

    let stackB = RADIANCE_STACK_B_CONFIG.initialStack; // 3스택 시작
    let isGuaranteed = false;
    let halfPityWins = 0;
    let halfPityLosses = 0;
    let confirmedRadianceCount = 0;
    let guaranteedWinsCount = 0;

    const halfPityProbs = [];
    const conflictItems = [];
    const validManualIds = [];

    const taggedStar5List = star5List.map((item, idx) => {
        const itemKey = String(item.uid || item.id || `${item.time}_${item.name}_${idx}`);
        const pullTime = new Date(item.time).getTime();
        const isAfter50 = !Number.isNaN(pullTime) && pullTime >= RADIANCE_RELEASE_TIMESTAMP;
        const stackBefore = stackB;

        if (isGuaranteed) {
            isGuaranteed = false;
            guaranteedWinsCount += 1;
            return {
                ...item,
                itemKey,
                pullOutcome: '확천',
                isAfter50,
                stackBefore,
                stackAfter: stackB,
                canToggleRadiance: false,
                isForcedRadiance: false,
                blockReason: '이전 픽뚫로 인한 확정천장(확천) 기록은 별빛포착으로 변경할 수 없습니다.',
            };
        }

        const trialRadianceRate = isAfter50 ? (RADIANCE_STACK_B_CONFIG.rates[stackBefore] ?? 0) : 0;
        const trialWinProb = !isAfter50
            ? 0.5
            : stackBefore >= 9
                ? 1.0
                : 0.5 + 0.5 * trialRadianceRate;
        halfPityProbs.push(trialWinProb);

        if (item.isFeatured) {
            halfPityWins += 1;

            if (!isAfter50) {
                return {
                    ...item,
                    itemKey,
                    pullOutcome: '반천',
                    isAfter50: false,
                    stackBefore,
                    stackAfter: stackB,
                    canToggleRadiance: false,
                    isForcedRadiance: false,
                    blockReason: '5.0 버전(2024-08-28) 이전 기록에는 별빛포착 시스템이 적용되지 않습니다.',
                };
            }

            if (stackBefore >= 9) {
                confirmedRadianceCount += 1;
                stackB = RADIANCE_STACK_B_CONFIG.resetOnRadiance;
                return {
                    ...item,
                    itemKey,
                    pullOutcome: '별포',
                    isAfter50: true,
                    stackBefore,
                    stackAfter: stackB,
                    canToggleRadiance: false,
                    isForcedRadiance: true,
                    blockReason: '당시 9스택 이상이므로 공식에 의해 100% 확정 발동된 별빛포착 기록입니다.',
                };
            }

            if (stackBefore >= 6 && stackBefore <= 8) {
                const isManual = manualSet.has(itemKey);
                if (isManual) {
                    validManualIds.push(itemKey);
                    confirmedRadianceCount += 1;
                    stackB = RADIANCE_STACK_B_CONFIG.resetOnRadiance;
                    return {
                        ...item,
                        itemKey,
                        pullOutcome: '별포',
                        isAfter50: true,
                        stackBefore,
                        stackAfter: stackB,
                        canToggleRadiance: true,
                        isForcedRadiance: false,
                        blockReason: '',
                    };
                }

                stackB = Math.max(
                    RADIANCE_STACK_B_CONFIG.minStack,
                    stackB + RADIANCE_STACK_B_CONFIG.onWinDelta
                );
                return {
                    ...item,
                    itemKey,
                    pullOutcome: '반천',
                    isAfter50: true,
                    stackBefore,
                    stackAfter: stackB,
                    canToggleRadiance: true,
                    isForcedRadiance: false,
                    blockReason: '',
                };
            }

            if (manualSet.has(itemKey)) {
                conflictItems.push({
                    itemKey,
                    name: item.name,
                    time: item.time,
                    stackBefore,
                });
            }

            stackB = Math.max(
                RADIANCE_STACK_B_CONFIG.minStack,
                stackB + RADIANCE_STACK_B_CONFIG.onWinDelta
            );
            return {
                ...item,
                itemKey,
                pullOutcome: '반천',
                isAfter50: true,
                stackBefore,
                stackAfter: stackB,
                canToggleRadiance: false,
                isForcedRadiance: false,
                blockReason: `당시 스택이 ${stackBefore}스택입니다. 별빛포착은 6~8스택 구간에서만 확률 발동하므로 수정할 수 없습니다.`,
            };
        }

        halfPityLosses += 1;
        isGuaranteed = true;
        if (isAfter50) {
            stackB = Math.min(
                RADIANCE_STACK_B_CONFIG.maxStack,
                stackB + RADIANCE_STACK_B_CONFIG.onLossDelta
            );
        }

        return {
            ...item,
            itemKey,
            pullOutcome: '픽뚫',
            isAfter50,
            stackBefore,
            stackAfter: stackB,
            canToggleRadiance: false,
            isForcedRadiance: false,
            blockReason: '픽뚫(상시 5성) 기록은 별빛포착으로 변경할 수 없습니다.',
        };
    });

    const nextPull5StarRate = getSinglePull5StarRate('character', currentPity5);
    const next10Pulls5StarRate = getNext10Pulls5StarRate('character', currentPity5);

    const radianceTriggerRate = isGuaranteed
        ? 0
        : (RADIANCE_STACK_B_CONFIG.rates[stackB] ?? 0);

    const nextFeaturedRate = isGuaranteed
        ? 1.0
        : stackB >= 9
            ? 1.0
            : 0.5 + 0.5 * radianceTriggerRate;

    const pureHalfPityWins = Math.max(0, halfPityWins - confirmedRadianceCount);
    const pureHalfPityAttempts = pureHalfPityWins + halfPityLosses;

    return {
        currentPity5,
        stackB,
        isGuaranteed,
        nextPull5StarRate,
        next10Pulls5StarRate,
        radianceTriggerRate,
        nextFeaturedRate,
        halfPityWins,
        halfPityLosses,
        totalHalfPityAttempts: halfPityWins + halfPityLosses,
        halfPityProbs,
        confirmedRadianceCount,
        guaranteedWinsCount,
        pureHalfPityWins,
        pureHalfPityAttempts,
        taggedStar5List,
        conflictItems,
        validManualIds,
    };
}

/**
 * 무기 이벤트 기원 상태 분석:
 * - '픽뚫·궤도' (상시 5성): 궤도 스택 1 + 픽업군 확정. 같은 배너 내 다음 5성은 '확천', 배너 변경 시 궤도는 초기화되나 픽업군 확정은 이월되어 다음 5성은 무조건 이벤트 무기(반천/궤도 선택 가능).
 * - '궤도' (비지정 이벤트 무기): 궤도 스택 1. 같은 배너 내 다음 5성은 '확천', 배너 변경 시 궤도 스택 미이월로 일반 '반천' 복귀.
 * - '반천': 원하는 픽업 무기 획득 (클릭 시 '궤도'로 토글 가능)
 * - '확천': 이전 궤도 스택이 같은 배너 내에서 발동되어 지정 무기를 확정한 경우
 */
export function analyzeWeaponProbabilityState(
    allWeaponWishes = [],
    manualOrbitIds = [],
    fallbackOffset = 0
) {
    const manualOrbitSet = new Set((manualOrbitIds || []).map(String));
    const star5List = allWeaponWishes.filter((w) => w.rarity === 5);

    let currentPity5 = 0;
    for (let i = allWeaponWishes.length - 1; i >= 0; i--) {
        if (allWeaponWishes[i].rarity === 5) break;
        currentPity5++;
    }

    const nextPull5StarRate = getSinglePull5StarRate('weapon', currentPity5);
    const next10Pulls5StarRate = getNext10Pulls5StarRate('weapon', currentPity5);

    // 상태 변수
    let fatePointActive = false;          // 현재 배너 내 궤도 스택 1 보유 여부
    let fatePointPhaseId = '';            // 궤도 스택이 쌓인 배너 회차 ID
    let featuredPoolGuaranteed = false;   // 상시 픽뚫로 인한 픽업군(75%->100%) 확정 이월 여부

    let rawFeaturedWeapons = 0;
    let standardLosses = 0;
    let orbitCount = 0;
    let guaranteedCount = 0;
    let halfPityTargetWins = 0;
    let halfPityAttempts = 0;

    const attemptProbs = [];
    const validManualOrbitIds = [];

    const taggedStar5List = star5List.map((item, idx) => {
        const itemKey = String(item.uid || item.id || `${item.time}_${item.name}_${idx}`);
        const phaseId = getWeaponBannerPhaseId(item.time);

        // 배너가 변경되었는지 확인 (둘 다 유효한 회차 ID가 있고 서로 다르면 배너 변경)
        if (fatePointActive && fatePointPhaseId && phaseId && fatePointPhaseId !== phaseId) {
            // 배너가 바뀌면 궤도 스택은 0으로 초기화됨 (단, featuredPoolGuaranteed는 이월 유지!)
            fatePointActive = false;
            fatePointPhaseId = '';
        }

        // 1. 같은 배너 내에서 궤도 스택이 살아있는 경우 -> 무조건 지정 목표 무기('확천')
        if (fatePointActive) {
            fatePointActive = false;
            fatePointPhaseId = '';
            featuredPoolGuaranteed = false;
            guaranteedCount += 1;
            if (item.isFeatured) rawFeaturedWeapons += 1;

            return {
                ...item,
                itemKey,
                phaseId,
                pullOutcome: '확천',
                canToggleOrbit: false,
                blockReason: '같은 배너의 이전 궤도 스택으로 지정 무기가 확정된 기록은 수정할 수 없습니다.',
            };
        }

        // 2. 배너가 바뀌어 궤도는 초기화되었으나, 직전 상시 픽뚫로 픽업군 확정이 이월된 경우 (이벤트 무기 A/B 중 50% 확률)
        if (featuredPoolGuaranteed) {
            // 예외 방어: 기록 누락 등으로 상시가 또 찍힌 경우
            if (item.isStandard) {
                standardLosses += 1;
                halfPityAttempts += 1;
                attemptProbs.push(0.375);
                fatePointActive = true;
                fatePointPhaseId = phaseId;
                featuredPoolGuaranteed = true;

                return {
                    ...item,
                    itemKey,
                    phaseId,
                    pullOutcome: '픽뚫·궤도',
                    canToggleOrbit: false,
                    blockReason: '상시 픽뚫 기록은 자동으로 픽뚫·궤도로 분류되며 수동 전환할 수 없습니다.',
                };
            }

            rawFeaturedWeapons += 1;
            const canToggle = Boolean(item.isFeatured);
            const isManualOrbit = canToggle && manualOrbitSet.has(itemKey);

            // 픽업군 확정 상태에서 이벤트 무기를 뽑았으므로 기존 픽업군 확정 이월은 소모됨
            featuredPoolGuaranteed = false;

            if (isManualOrbit) {
                validManualOrbitIds.push(itemKey);
                orbitCount += 1;
                halfPityAttempts += 1;
                attemptProbs.push(0.5); // 픽업군 확정 상태에서의 목표 확률 50%
                fatePointActive = true;
                fatePointPhaseId = phaseId;

                return {
                    ...item,
                    itemKey,
                    phaseId,
                    pullOutcome: '궤도',
                    canToggleOrbit: true,
                    fromCarriedGuarantee: true,
                    blockReason: '',
                };
            }

            halfPityTargetWins += 1;
            halfPityAttempts += 1;
            attemptProbs.push(0.5); // 픽업군 확정 상태에서의 목표 확률 50%

            return {
                ...item,
                itemKey,
                phaseId,
                pullOutcome: '반천',
                canToggleOrbit: canToggle,
                fromCarriedGuarantee: true,
                blockReason: canToggle
                    ? ''
                    : '원하는 픽업 무기가 아닌 경우에만 궤도로 전환할 수 있습니다.',
            };
        }

        // 3. 일반 반천장 구간 (목표 37.5% / 비지정 픽업 37.5% / 상시 25%)
        if (item.isStandard) {
            standardLosses += 1;
            halfPityAttempts += 1;
            attemptProbs.push(0.375);
            fatePointActive = true;
            fatePointPhaseId = phaseId;
            featuredPoolGuaranteed = true;

            return {
                ...item,
                itemKey,
                phaseId,
                pullOutcome: '픽뚫·궤도',
                canToggleOrbit: false,
                blockReason: '상시 픽뚫 기록은 자동으로 픽뚫·궤도로 분류되며 수동 전환할 수 없습니다.',
            };
        }

        if (item.isFeatured) rawFeaturedWeapons += 1;

        const canToggle = Boolean(item.isFeatured);
        const isManualOrbit = canToggle && manualOrbitSet.has(itemKey);

        if (isManualOrbit) {
            validManualOrbitIds.push(itemKey);
            orbitCount += 1;
            halfPityAttempts += 1;
            attemptProbs.push(0.375);
            fatePointActive = true;
            fatePointPhaseId = phaseId;

            return {
                ...item,
                itemKey,
                phaseId,
                pullOutcome: '궤도',
                canToggleOrbit: true,
                blockReason: '',
            };
        }

        halfPityTargetWins += 1;
        halfPityAttempts += 1;
        attemptProbs.push(0.375);

        return {
            ...item,
            itemKey,
            phaseId,
            pullOutcome: '반천',
            canToggleOrbit: canToggle,
            blockReason: canToggle
                ? ''
                : '원하는 픽업 무기가 아닌 경우에만 궤도로 전환할 수 있습니다.',
        };
    });

    // 수동 궤도 토글 기록이 없으면 기존 fallbackOffset 반영
    const hasManualOrbitRecords = validManualOrbitIds.length > 0;
    const effectiveOffset = hasManualOrbitRecords
        ? orbitCount
        : Math.max(0, Math.min(rawFeaturedWeapons, fallbackOffset));

    const adjustedHalfPityTargetWins = hasManualOrbitRecords
        ? halfPityTargetWins
        : Math.max(0, halfPityTargetWins - effectiveOffset);

    const totalLosses = standardLosses + effectiveOffset;
    const targetWins = Math.max(0, rawFeaturedWeapons - effectiveOffset);

    // 현재 시점(Date.now()) 기준으로 마지막 5성 이후 배너가 바뀌었는지 판별
    const currentPhaseId = getWeaponBannerPhaseId(Date.now());
    const isSameCurrentBanner =
        fatePointActive &&
        (!fatePointPhaseId || !currentPhaseId || fatePointPhaseId === currentPhaseId);

    const isTargetWeaponGuaranteed = isSameCurrentBanner;
    const isFeaturedPoolGuaranteed = isTargetWeaponGuaranteed || featuredPoolGuaranteed;
    const isFeaturedWeaponGuaranteed = isFeaturedPoolGuaranteed;
    const nextTargetWeaponRate = isTargetWeaponGuaranteed
        ? 1.0
        : isFeaturedPoolGuaranteed
            ? 0.5
            : 0.375;

    return {
        currentPity5,
        nextPull5StarRate,
        next10Pulls5StarRate,
        isTargetWeaponGuaranteed,
        isFeaturedPoolGuaranteed,
        isFeaturedWeaponGuaranteed,
        nextTargetWeaponRate,
        rawFeaturedWeapons,
        standardLosses,
        orbitCount: effectiveOffset,
        guaranteedCount,
        targetWins,
        totalLosses,
        halfPityTargetWins: adjustedHalfPityTargetWins,
        halfPityAttempts,
        totalAttempts: halfPityAttempts,
        attemptProbs,
        taggedStar5List,
        validManualOrbitIds,
    };
}