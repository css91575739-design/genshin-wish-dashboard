/**
 * 각 시행마다 성공 확률 p_i가 다른 독립 시행들의 합(K = sum X_i)에 대한
 * 정확한 포아송 이항분포 확률질량함수(PMF) 계산 (동적 계획법 합성곱)
 */
export function computePoissonBinomialPmf(probs = []) {
    const n = probs.length;
    const dp = new Array(n + 1).fill(0);
    dp[0] = 1.0;

    for (let i = 0; i < n; i++) {
        const p = Math.min(1, Math.max(0, probs[i]));
        for (let k = i + 1; k >= 1; k--) {
            dp[k] = dp[k] * (1.0 - p) + dp[k - 1] * p;
        }
        dp[0] *= 1.0 - p;
    }

    return dp;
}

/**
 * 포아송 이항분포 기반 반천장/픽업 승수 행운 백분위 평가
 */
export function evaluatePoissonBinomialLuck({
                                                probs = [],
                                                wins = 0,
                                                losses = 0,
                                            }) {
    const totalAttempts = probs.length;

    if (totalAttempts <= 0) {
        return {
            hasData: false,
            totalAttempts: 0,
            wins: 0,
            losses: 0,
            empiricalWinRate: 0,
            expectedWins: 0,
            expectedWinRate: 0,
            isLucky: true,
            percentile: 50.0,
            luckBarPercent: 50.0,
        };
    }

    const pmf = computePoissonBinomialPmf(probs);
    const expectedWins = probs.reduce((acc, p) => acc + p, 0);
    const expectedWinRate = expectedWins / totalAttempts;
    const empiricalWinRate = wins / totalAttempts;

    const safeWins = Math.min(totalAttempts, Math.max(0, Math.round(wins)));
    const isLucky = safeWins >= expectedWins - 1e-9;

    // 이산분포 편향 방지를 위한 Mid-P 백분위 산출
    let rawTailProb = 0;
    if (isLucky) {
        for (let k = safeWins + 1; k <= totalAttempts; k++) {
            rawTailProb += pmf[k];
        }
        rawTailProb += 0.5 * pmf[safeWins];
    } else {
        for (let k = 0; k < safeWins; k++) {
            rawTailProb += pmf[k];
        }
        rawTailProb += 0.5 * pmf[safeWins];
    }

    const percentile = Math.min(50.0, Math.max(0.1, rawTailProb * 100));
    const luckBarPercent = isLucky ? 100 - percentile : percentile;

    return {
        hasData: true,
        totalAttempts,
        wins: safeWins,
        losses,
        empiricalWinRate,
        expectedWins,
        expectedWinRate,
        isLucky,
        percentile,
        luckBarPercent,
    };
}