export const PRIMOGEMS_PER_WISH = 160;

// 5.0 업데이트 기준 시각 (별빛 포착 적용 기점)
export const RADIANCE_RELEASE_TIMESTAMP = new Date('2024-08-28T07:00:00+09:00').getTime();

export const BANNER_RULES = {
    character: {
        key: 'character',
        label: '캐릭터 이벤트',
        hardPity5: 90,
        softPityStart5: 74,
        baseRate5: 0.006,
        softPityStep5: 0.06,      // 74회차부터 매 회 +6.0%p
        hardPity4: 10,
        softPityStart4: 9,
        baseRate4: 0.051,
        softPityStep4: 0.51,
        baseFeaturedWinRate: 0.5, // 기본 반천장 확률 50%
        overallFeaturedRate: 0.55 // 별빛 포착 포함 장기 반천장 기대 승률 55%
    },
    weapon: {
        key: 'weapon',
        label: '무기 이벤트',
        hardPity5: 80,
        softPityStart5: 63,
        baseRate5: 0.007,
        softPityStep5: 0.07,      // 63회차부터 매 회 +7.0%p
        hardPity4: 10,
        softPityStart4: 9,
        baseRate4: 0.06,
        softPityStep4: 0.6,
        baseFeaturedWinRate: 0.75, // 픽업 무기군 확률 75% (단일 지정 무기는 37.5%)
        targetWeaponRate: 0.375
    },
    standard: {
        key: 'standard',
        label: '상시',
        hardPity5: 90,
        softPityStart5: 74,
        baseRate5: 0.006,
        softPityStep5: 0.06,
        hardPity4: 10,
        softPityStart4: 9,
        baseRate4: 0.051,
        softPityStep4: 0.51,
    },
};

// 별빛 포착 최신 가설(수치 B: 0~9스택) 발동 확률 테이블
export const RADIANCE_STACK_B_CONFIG = {
    initialStack: 3,
    minStack: 0,
    maxStack: 9,
    onLossDelta: 3,      // 반천장 픽뚫 시 +3스택
    onWinDelta: -2,      // 반천장 일반 픽업 시 -2스택
    resetOnRadiance: 3,  // 별빛 포착 발동 시 3스택으로 초기화
    rates: {
        0: 0.0,
        1: 0.0,
        2: 0.0,
        3: 0.0,
        4: 0.0,
        5: 0.0,
        6: 0.01,  // 1%
        7: 0.05,  // 5%
        8: 0.25,  // 25%
        9: 1.00,  // 100% 확정 발동
    },
};

// 원신 무기 기원 배너 회차 판별용 기준 시각 (KST 기준)
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const SPECIAL_WEAPON_PHASE_STARTS = [
    new Date('2020-09-28T07:00:00+09:00').getTime(), // 1.0-1
    new Date('2020-10-20T19:00:00+09:00').getTime(), // 1.0-2
    new Date('2020-11-11T07:00:00+09:00').getTime(), // 1.1-1
    new Date('2020-12-01T19:00:00+09:00').getTime(), // 1.1-2
    new Date('2020-12-23T07:00:00+09:00').getTime(), // 1.2-1
    new Date('2021-01-12T19:00:00+09:00').getTime(), // 1.2-2
    new Date('2021-02-03T07:00:00+09:00').getTime(), // 1.3-1
    new Date('2021-02-17T19:00:00+09:00').getTime(), // 1.3-2 (해등절 3배너)
    new Date('2021-03-02T19:00:00+09:00').getTime(), // 1.3-3
    new Date('2021-03-17T07:00:00+09:00').getTime(), // 1.4-1
    new Date('2021-04-06T19:00:00+09:00').getTime(), // 1.4-2
    new Date('2021-04-28T07:00:00+09:00').getTime(), // 1.5-1
    new Date('2021-05-18T19:00:00+09:00').getTime(), // 1.5-2
    new Date('2021-06-09T07:00:00+09:00').getTime(), // 1.6-1
    new Date('2021-06-29T19:00:00+09:00').getTime(), // 1.6-2
    new Date('2021-07-21T07:00:00+09:00').getTime(), // 2.0-1
    new Date('2021-08-10T19:00:00+09:00').getTime(), // 2.0-2
    new Date('2021-09-01T07:00:00+09:00').getTime(), // 2.1-1
    new Date('2021-09-21T19:00:00+09:00').getTime(), // 2.1-2
    new Date('2021-10-13T07:00:00+09:00').getTime(), // 2.2-1
    new Date('2021-11-02T19:00:00+09:00').getTime(), // 2.2-2
    new Date('2021-11-24T07:00:00+09:00').getTime(), // 2.3-1
    new Date('2021-12-14T19:00:00+09:00').getTime(), // 2.3-2
    new Date('2022-01-05T07:00:00+09:00').getTime(), // 2.4-1
    new Date('2022-01-25T19:00:00+09:00').getTime(), // 2.4-2
    new Date('2022-02-16T07:00:00+09:00').getTime(), // 2.5-1
    new Date('2022-03-08T19:00:00+09:00').getTime(), // 2.5-2
    new Date('2022-03-30T07:00:00+09:00').getTime(), // 2.6-1
    new Date('2022-04-19T19:00:00+09:00').getTime(), // 2.6-2 (연장 회차)
    new Date('2022-05-31T07:00:00+09:00').getTime(), // 2.7-1
    new Date('2022-06-21T19:00:00+09:00').getTime(), // 2.7-2
    new Date('2022-07-13T07:00:00+09:00').getTime(), // 2.8-1
    new Date('2022-08-02T19:00:00+09:00').getTime(), // 2.8-2
    new Date('2022-08-24T07:00:00+09:00').getTime(), // 3.0-1 (5주 단축 패치)
    new Date('2022-09-09T19:00:00+09:00').getTime(), // 3.0-2
    new Date('2022-09-28T07:00:00+09:00').getTime(), // 3.1-1
    new Date('2022-10-14T19:00:00+09:00').getTime(), // 3.1-2
    new Date('2022-11-02T07:00:00+09:00').getTime(), // 3.2-1
    new Date('2022-11-18T19:00:00+09:00').getTime(), // 3.2-2
];

// 3.3 버전 이후는 42일(전반 20.5일 + 후반 21.5일) 주기로 고정 운영
const REGULAR_CYCLE_ANCHOR_3_3 = new Date('2022-12-07T07:00:00+09:00').getTime();

/**
 * 뽑기 시각(문자열 또는 timestamp)으로부터 무기 기원 배너 회차 고유 키를 반환
 */
export function getWeaponBannerPhaseId(timeInput) {
    const ts = typeof timeInput === 'number' ? timeInput : new Date(timeInput).getTime();
    if (Number.isNaN(ts)) return '';

    if (ts >= REGULAR_CYCLE_ANCHOR_3_3) {
        const elapsedDays = (ts - REGULAR_CYCLE_ANCHOR_3_3) / MS_PER_DAY;
        const patchIndex = Math.floor(elapsedDays / 42);
        const dayInPatch = elapsedDays - patchIndex * 42;
        const phase = dayInPatch < 20.5 ? 1 : 2;
        return `reg_${patchIndex}_${phase}`;
    }

    let matchedIdx = 0;
    for (let i = 0; i < SPECIAL_WEAPON_PHASE_STARTS.length; i++) {
        if (ts >= SPECIAL_WEAPON_PHASE_STARTS[i]) {
            matchedIdx = i;
        } else {
            break;
        }
    }
    return `pre_${matchedIdx}`;
}