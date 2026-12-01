import { RADIANCE_RELEASE_TIMESTAMP, RADIANCE_STACK_B_CONFIG } from '../constants/gachaRules.js';
import { getSinglePull5StarRate, getNext10Pulls5StarRate } from './pmfCalculator.js';

function getWeaponBannerKey(item) {
    const raw =
        item?.bannerName ??
        item?.banner ??
        item?.poolName ??
        item?.gachaBanner ??
        item?.bannerTitle ??
        '';
    return String(raw).trim();
}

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
 * 무기 이벤트 기원:
 * - 태그: '반천' | '궤도' | '픽뚫' | '확천'
 * - '반천'으로 기록된 항목은 클릭하여 '궤도'(원하는 무기가 아닌 비지정 획득)로 전환 가능
 * - '픽뚫' 또는 '궤도' 다음 5성 무기는 확정 상태이나, '궤도' 직후 배너가 바뀌면 궤도 스택 미이월로 '반천' 처리
 * - 목표 무기 반천장 행운은 확천을 제외한 반천장 시도(반천+궤도+픽뚫) 중 반천장 목표 획득 수를 37.5%(75%×50%) 기준으로 평가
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

    let guaranteedFromLoss = false;
    let pendingOrbitBanner = null; // { active: true, bannerKey: string }
    let rawFeaturedWeapons = 0;
    let standardLosses = 0;
    let orbitCount = 0;
    let guaranteedCount = 0;
    let halfPityTargetWins = 0;
    let halfPityAttempts = 0;

    const validManualOrbitIds = [];

    const taggedStar5List = star5List.map((item, idx) => {
        const itemKey = String(item.uid || item.id || `${item.time}_${item.name}_${idx}`);
        const bannerKey = getWeaponBannerKey(item);

        // 1. 이전 픽뚫로 인한 확정 상태
        if (guaranteedFromLoss) {
            guaranteedFromLoss = false;
            pendingOrbitBanner = null;
            guaranteedCount += 1;
            if (item.isFeatured) rawFeaturedWeapons += 1;

            return {
                ...item,
                itemKey,
                pullOutcome: '확천',
                canToggleOrbit: false,
                blockReason: '이전 픽뚫로 인한 확정천장(확천) 무기 기록은 수정할 수 없습니다.',
            };
        }

        // 2. 이전 궤도(비지정 픽업) 다음 5성 무기: 배너가 같으면 확천, 배너가 바뀌면 궤도 스택 미이월로 반천
        if (pendingOrbitBanner?.active) {
            const prevBanner = pendingOrbitBanner.bannerKey;
            const isDifferentBanner =
                Boolean(prevBanner) && Boolean(bannerKey) && prevBanner !== bannerKey;
            pendingOrbitBanner = null;

            if (isDifferentBanner) {
                if (item.isStandard) {
                    standardLosses += 1;
                    halfPityAttempts += 1;
                    guaranteedFromLoss = true;
                    return {
                        ...item,
                        itemKey,
                        pullOutcome: '픽뚫',
                        canToggleOrbit: false,
                        blockReason: '이전 배너의 궤도 스택이 초기화되어 새 배너에서 반천장 진행 중 픽뚫이 발생했습니다.',
                    };
                }

                rawFeaturedWeapons += 1;
                const canToggle = Boolean(item.isFeatured);
                const isManualOrbit = canToggle && manualOrbitSet.has(itemKey);

                if (isManualOrbit) {
                    validManualOrbitIds.push(itemKey);
                    orbitCount += 1;
                    halfPityAttempts += 1;
                    pendingOrbitBanner = { active: true, bannerKey };
                    return {
                        ...item,
                        itemKey,
                        pullOutcome: '궤도',
                        canToggleOrbit: true,
                        blockReason: '',
                    };
                }

                halfPityTargetWins += 1;
                halfPityAttempts += 1;
                return {
                    ...item,
                    itemKey,
                    pullOutcome: '반천',
                    canToggleOrbit: canToggle,
                    blockReason: canToggle
                        ? ''
                        : '원하는 픽업 무기가 아닌 경우에만 궤도로 전환할 수 있습니다.',
                };
            }

            guaranteedCount += 1;
            if (item.isFeatured) rawFeaturedWeapons += 1;

            return {
                ...item,
                itemKey,
                pullOutcome: '확천',
                canToggleOrbit: false,
                blockReason: '이전 궤도 스택으로 확정 획득한 무기 기록은 수정할 수 없습니다.',
            };
        }

        // 3. 일반 반천장 구간
        if (item.isStandard) {
            standardLosses += 1;
            halfPityAttempts += 1;
            guaranteedFromLoss = true;

            return {
                ...item,
                itemKey,
                pullOutcome: '픽뚫',
                canToggleOrbit: false,
                blockReason: '상시 픽뚫 기록은 궤도로 변경할 수 없습니다.',
            };
        }

        if (item.isFeatured) rawFeaturedWeapons += 1;

        const canToggle = Boolean(item.isFeatured);
        const isManualOrbit = canToggle && manualOrbitSet.has(itemKey);

        if (isManualOrbit) {
            validManualOrbitIds.push(itemKey);
            orbitCount += 1;
            halfPityAttempts += 1;
            pendingOrbitBanner = { active: true, bannerKey };

            return {
                ...item,
                itemKey,
                pullOutcome: '궤도',
                canToggleOrbit: true,
                blockReason: '',
            };
        }

        halfPityTargetWins += 1;
        halfPityAttempts += 1;

        return {
            ...item,
            itemKey,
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

    const adjustedHalfPityAttempts = hasManualOrbitRecords
        ? halfPityAttempts
        : halfPityAttempts;

    const totalLosses = standardLosses + effectiveOffset;
    const targetWins = Math.max(0, rawFeaturedWeapons - effectiveOffset);

    const isFeaturedWeaponGuaranteed =
        guaranteedFromLoss || Boolean(pendingOrbitBanner?.active);
    const nextTargetWeaponRate = isFeaturedWeaponGuaranteed ? 0.5 : 0.375;

    const TARGET_WEAPON_BASE_RATE = 0.375;
    const attemptProbs = new Array(adjustedHalfPityAttempts).fill(TARGET_WEAPON_BASE_RATE);

    return {
        currentPity5,
        nextPull5StarRate,
        next10Pulls5StarRate,
        isFeaturedWeaponGuaranteed,
        nextTargetWeaponRate,
        rawFeaturedWeapons,
        standardLosses,
        orbitCount: effectiveOffset,
        guaranteedCount,
        targetWins,
        totalLosses,
        halfPityTargetWins: adjustedHalfPityTargetWins,
        halfPityAttempts: adjustedHalfPityAttempts,
        totalAttempts: adjustedHalfPityAttempts,
        attemptProbs,
        taggedStar5List,
        validManualOrbitIds,
    };
}