import { normalizeWishRows } from './excelParser.js';

/**
 * 기존 기원 목록과 신규 기원 목록을 병합하고 중복을 제거
 */
export function mergeWishRecords(existingRecords = [], incomingRecords = [], category) {
    const seenUids = new Set(existingRecords.map((item) => item.uid));
    const merged = [...existingRecords];
    let addedCount = 0;

    for (const record of incomingRecords) {
        if (!seenUids.has(record.uid)) {
            seenUids.add(record.uid);
            merged.push(record);
            addedCount += 1;
        }
    }

    // 병합 후 전체 시간순 정렬 및 Pity 일관성 재보정
    const normalized = normalizeWishRows(
        merged.map((m, i) => ({
            Type: m.type,
            Name: m.name,
            Time: m.time,
            '⭐': m.rarity,
            Pity: m.pity,
            '#Roll': i + 1,
            Banner: m.banner,
        })),
        category
    );

    return {
        records: normalized,
        addedCount,
        duplicateCount: incomingRecords.length - addedCount,
    };
}