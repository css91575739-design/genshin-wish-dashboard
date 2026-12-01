import { compute5StarDistribution, computeTargetItemDistribution } from './pmfCalculator.js';

function erf(x) {
    const sign = x >= 0 ? 1 : -1;
    const absX = Math.abs(x);
    const a1 = 0.254829592;
    const a2 = -0.284496736;
    const a3 = 1.421413741;
    const a4 = -1.453152027;
    const a5 = 1.061405429;
    const p = 0.3275911;

    const t = 1.0 / (1.0 + p * absX);
    const y =
        1.0 -
        (((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-absX * absX));
    return sign * y;
}

function normalCdf(z) {
    return 0.5 * (1.0 + erf(z / Math.SQRT2));
}

function normalPdf(x, mean, sd) {
    const coeff = 1.0 / (sd * Math.SQRT2 * Math.sqrt(Math.PI));
    const exponent = -0.5 * Math.pow((x - mean) / sd, 2);
    return coeff * Math.exp(exponent);
}

/**
 * mode: 'featured5' (픽업 5성 1개당) | 'all5' (전체 5성 1개당)
 */
export function evaluateNormalLuck(category, totalPulls, acquiredCount, mode = 'featured5') {
    const effectiveMode = category === 'standard' ? 'all5' : mode;
    const theory =
        effectiveMode === 'all5'
            ? compute5StarDistribution(category)
            : computeTargetItemDistribution(category);

    if (!totalPulls || !acquiredCount || acquiredCount <= 0) {
        const defaultCurve = buildCurvePoints(theory.mean, theory.stdDev);
        return {
            hasData: false,
            mode: effectiveMode,
            theoreticalMean: theory.mean,
            theoreticalStdDev: theory.stdDev,
            standardError: theory.stdDev,
            userAvgPulls: 0,
            zScore: 0,
            topPercentile: 50,
            isLucky: true,
            curvePoints: defaultCurve,
            userMarkerPoint: null,
        };
    }

    const userAvgPulls = totalPulls / acquiredCount;
    const standardError = theory.stdDev / Math.sqrt(acquiredCount);
    const zScore = (userAvgPulls - theory.mean) / standardError;

    const rawTopPct = normalCdf(zScore) * 100;
    const topPercentile = Math.min(99.9, Math.max(0.1, rawTopPct));
    const isLucky = userAvgPulls <= theory.mean;

    const curvePoints = buildCurvePoints(theory.mean, standardError);
    const userMarkerPoint = {
        x: Number(userAvgPulls.toFixed(2)),
        y: normalPdf(userAvgPulls, theory.mean, standardError),
    };

    return {
        hasData: true,
        mode: effectiveMode,
        theoreticalMean: theory.mean,
        theoreticalStdDev: theory.stdDev,
        standardError,
        userAvgPulls,
        zScore,
        topPercentile,
        isLucky,
        curvePoints,
        userMarkerPoint,
    };
}

function buildCurvePoints(mean, sd) {
    const minX = Math.max(1, Math.floor(mean - 3.5 * sd));
    const maxX = Math.ceil(mean + 3.5 * sd);
    const step = Math.max(1, (maxX - minX) / 80);

    const points = [];
    for (let x = minX; x <= maxX; x += step) {
        points.push({
            x: Number(x.toFixed(1)),
            y: normalPdf(x, mean, sd),
        });
    }
    return points;
}