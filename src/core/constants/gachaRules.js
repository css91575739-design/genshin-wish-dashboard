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