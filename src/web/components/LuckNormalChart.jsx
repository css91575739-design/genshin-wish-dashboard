import React, { useEffect, useMemo, useRef } from 'react';
import {
    Chart as ChartJS,
    LinearScale,
    PointElement,
    LineElement,
    Filler,
    Tooltip,
    Legend,
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import { useLanguage } from '../i18n/LanguageContext.jsx';
import InfoTooltip from './InfoTooltip.jsx';

ChartJS.register(LinearScale, PointElement, LineElement, Filler, Tooltip, Legend);

export default function LuckNormalChart({
                                            category,
                                            chartMode,
                                            onToggleMode,
                                            luckData,
                                        }) {
    const { t } = useLanguage();
    const scrollContainerRef = useRef(null);

    const {
        hasData,
        mode,
        theoreticalMean,
        userAvgPulls,
        zScore,
        topPercentile,
        isLucky,
        curvePoints,
        userMarkerPoint,
    } = luckData;

    const isFeaturedMode = mode === 'featured5';
    const xAxisLabel = isFeaturedMode ? t('xAxisFeatured') : t('xAxisAll5');

    const detailTooltip = hasData
        ? t('chartDetailTooltip', {
            mean: theoreticalMean.toFixed(1),
            z: zScore >= 0 ? `+${zScore.toFixed(2)}` : zScore.toFixed(2),
        })
        : t('chartEmptyTooltip');

    useEffect(() => {
        const container = scrollContainerRef.current;
        if (!container) return;

        const timer = requestAnimationFrame(() => {
            const maxScroll = container.scrollWidth - container.clientWidth;
            if (maxScroll > 0) {
                container.scrollLeft = maxScroll / 2;
            }
        });

        return () => cancelAnimationFrame(timer);
    }, [category, chartMode, curvePoints]);

    const chartData = useMemo(() => {
        const maxDensity = Math.max(...curvePoints.map((pt) => pt.y), 0.001);
        const meanLinePoints = [
            { x: Number(theoreticalMean.toFixed(2)), y: 0 },
            { x: Number(theoreticalMean.toFixed(2)), y: maxDensity * 1.05 },
        ];

        const datasets = [
            {
                label: '__curve__',
                data: curvePoints,
                borderColor: '#60a5fa',
                backgroundColor: 'rgba(96, 165, 250, 0.16)',
                borderWidth: 2,
                pointRadius: 0,
                pointHoverRadius: 0,
                pointHitRadius: 0,
                fill: true,
                tension: 0.35,
            },
            {
                label: t('legendTheoryMean', { mean: theoreticalMean.toFixed(1) }),
                data: meanLinePoints,
                borderColor: '#94a3b8',
                borderWidth: 1.5,
                borderDash: [5, 5],
                pointRadius: 0,
                pointHoverRadius: 0,
                pointHitRadius: 0,
                fill: false,
            },
        ];

        if (hasData && userMarkerPoint) {
            datasets.push({
                label: t('legendUserMean', { avg: userAvgPulls.toFixed(1) }),
                data: [userMarkerPoint],
                borderColor: isLucky ? '#34d399' : '#fb7185',
                backgroundColor: isLucky ? '#34d399' : '#fb7185',
                pointRadius: 7,
                pointHoverRadius: 9,
                pointHitRadius: 14,
                showLine: false,
            });
        }

        return { datasets };
    }, [curvePoints, theoreticalMean, hasData, userMarkerPoint, userAvgPulls, isLucky, t]);

    const options = useMemo(
        () => ({
            responsive: true,
            maintainAspectRatio: false,
            parsing: false,
            interaction: {
                mode: 'nearest',
                intersect: true,
            },
            plugins: {
                legend: {
                    labels: {
                        color: '#e2e8f0',
                        font: { size: 12 },
                        boxWidth: 20,
                        filter: (legendItem) => legendItem.text !== '__curve__',
                    },
                },
                tooltip: {
                    backgroundColor: '#151824',
                    titleColor: '#f8fafc',
                    bodyColor: '#cbd5e1',
                    borderColor: '#323952',
                    borderWidth: 1,
                    filter: (tooltipItem) => tooltipItem.datasetIndex === 2,
                    callbacks: {
                        title: () => '',
                        label: (ctx) => t('tooltipUserMean', { avg: ctx.parsed.x.toFixed(1) }),
                    },
                },
            },
            scales: {
                x: {
                    type: 'linear',
                    title: {
                        display: true,
                        text: xAxisLabel,
                        color: '#cbd5e1',
                        font: { size: 11 },
                    },
                    ticks: { color: '#94a3b8', font: { size: 11 } },
                    grid: { color: 'rgba(148, 163, 184, 0.08)' },
                },
                y: {
                    display: false,
                    beginAtZero: true,
                },
            },
        }),
        [xAxisLabel, t]
    );

    return (
        <div className="rounded-2xl border border-[#2f354d] bg-[#1e2233] p-4 shadow-lg sm:p-5">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <div className="flex items-center gap-2">
                        <h3 className="break-keep text-base font-bold text-white sm:text-lg">
                            {t('chartTitle')}
                        </h3>
                        <InfoTooltip text={detailTooltip} align="left" />
                    </div>

                    {hasData && (
                        <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-sm font-semibold text-white">
              <span className={isLucky ? 'text-emerald-300' : 'text-rose-300'}>
                {isLucky
                    ? t('topPercentile', { pct: topPercentile.toFixed(1) })
                    : t('bottomPercentile', { pct: (100 - topPercentile).toFixed(1) })}
              </span>
                            <span className="text-slate-500">·</span>
                            <span>
                {t('chartAvgSummary', {
                    targetLabel: isFeaturedMode ? t('toggleFeatured5') : t('toggleAll5'),
                    avg: userAvgPulls.toFixed(1),
                })}
              </span>
                        </p>
                    )}
                </div>

                {/* 우상단 ON/OFF 토글 스위치 */}
                {category !== 'standard' && (
                    <div className="inline-flex w-fit items-center gap-2.5 self-start rounded-xl border border-[#323952] bg-[#151824] px-3 py-1.5 sm:self-auto">
            <span
                className={`text-xs font-bold transition ${
                    !isFeaturedMode ? 'text-sky-300' : 'text-slate-400'
                }`}
            >
              {t('toggleAll5')}
            </span>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={isFeaturedMode}
                            onClick={onToggleMode}
                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                                isFeaturedMode ? 'bg-[#4e7cff]' : 'bg-slate-600'
                            }`}
                        >
              <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                      isFeaturedMode ? 'translate-x-6' : 'translate-x-1'
                  }`}
              />
                        </button>
                        <span
                            className={`text-xs font-bold transition ${
                                isFeaturedMode ? 'text-emerald-300' : 'text-slate-400'
                            }`}
                        >
              {t('toggleFeatured5')}
            </span>
                    </div>
                )}
            </div>

            <div ref={scrollContainerRef} className="w-full overflow-x-auto pb-1">
                <div className="h-56 w-full min-w-[640px] sm:h-64 sm:min-w-0">
                    <Line data={chartData} options={options} />
                </div>
            </div>
        </div>
    );
}