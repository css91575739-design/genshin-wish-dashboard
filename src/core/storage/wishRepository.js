const STORAGE_KEY = 'genshin_wish_dashboard_v1';

const DEFAULT_STATE = {
    wishes: {
        character: [],
        weapon: [],
        standard: [],
    },
    weaponLossOffset: 0,
    manualRadianceIds: [], // 플레이어가 수동 지정한 조기 별빛포착 5성 식별자 목록
    lastUpdated: null,
};

export function loadDashboardData() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return structuredClone(DEFAULT_STATE);
        const parsed = JSON.parse(raw);
        return {
            ...structuredClone(DEFAULT_STATE),
            ...parsed,
        };
    } catch (err) {
        console.error('로컬 데이터 로드 실패:', err);
        return structuredClone(DEFAULT_STATE);
    }
}

export function saveDashboardData(state) {
    try {
        const payload = {
            ...state,
            lastUpdated: new Date().toISOString(),
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
        return payload;
    } catch (err) {
        console.error('로컬 데이터 저장 실패:', err);
        return state;
    }
}

export function resetDashboardData() {
    localStorage.removeItem(STORAGE_KEY);
    return structuredClone(DEFAULT_STATE);
}