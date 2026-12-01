import { BANNER_RULES } from '../constants/gachaRules.js';

/**
 * 현재 스택(currentPity) 상태에서 다음 1회(n = currentPity + 1) 뽑기 시 5성 출현 확률 반환
 */
export function getSinglePull5StarRate(category, currentPity) {
    const rule = BANNER_RULES[category] || BANNER_RULES.character;
    const nextPull = currentPity + 1;

    if (nextPull >= rule.hardPity5) return 1.0;
    if (nextPull < rule.softPityStart5) return rule.baseRate5;

    const rampSteps = rule.hardPity5 - rule.softPityStart5 + 1;
    const slope = (1.0 - rule.baseRate5) / rampSteps;
    return Math.min(1.0, rule.baseRate5 + slope * (nextPull - rule.softPityStart5 + 1));
}

/**
 * 현재 스택(currentPity) 상태에서 향후 10회 이내에 5성이 최소 1개 이상 출현할 누적 확률 계산
 */
export function getNext10Pulls5StarRate(category, currentPity) {
    let survival = 1.0;
    for (let step = 0; step < 10; step++) {
        const p = getSinglePull5StarRate(category, currentPity + step);
        survival *= 1.0 - p;
    }
    return 1.0 - survival;
}

/**
 * 5성 1개 획득까지의 회차별 확률질량함수(PMF), 누적분포함수(CDF), 기댓값, 표준편차, 최빈도 산출
 */
export function compute5StarDistribution(category) {
    const rule = BANNER_RULES[category] || BANNER_RULES.character;
    const maxPull = rule.hardPity5;

    const pmf = new Array(maxPull + 1).fill(0);
    const cdf = new Array(maxPull + 1).fill(0);

    let survival = 1.0;
    let mean = 0;
    let mode = 1;
    let maxProb = 0;

    for (let n = 1; n <= maxPull; n++) {
        const p = getSinglePull5StarRate(category, n - 1);
        pmf[n] = survival * p;
        survival *= 1.0 - p;
        cdf[n] = cdf[n - 1] + pmf[n];

        mean += n * pmf[n];
        if (pmf[n] > maxProb) {
            maxProb = pmf[n];
            mode = n;
        }
    }

    let variance = 0;
    for (let n = 1; n <= maxPull; n++) {
        variance += Math.pow(n - mean, 2) * pmf[n];
    }

    return {
        pmf,
        cdf,
        mean,
        stdDev: Math.sqrt(variance),
        mode,
        overallRate: 1 / mean,
    };
}

/**
 * 목표 픽업 5성 1개 획득까지 필요한 이론적 평균 뽑기 수(mu) 및 표준편차(sigma) 산출
 */
export function computeTargetItemDistribution(category) {
    const baseDist = compute5StarDistribution(category);

    if (category === 'standard') {
        return {
            mean: baseDist.mean,
            stdDev: baseDist.stdDev,
            winRate: 1.0,
        };
    }

    const pWin = category === 'weapon' ? 0.375 : 0.55269;
    const expectedK = 2.0 - pWin;
    const varianceK = pWin * (1.0 - pWin);

    const targetMean = expectedK * baseDist.mean;
    const targetVariance =
        expectedK * Math.pow(baseDist.stdDev, 2) + varianceK * Math.pow(baseDist.mean, 2);

    return {
        mean: targetMean,
        stdDev: Math.sqrt(targetVariance),
        winRate: pWin,
    };
}