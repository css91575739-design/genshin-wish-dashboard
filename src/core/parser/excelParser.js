import * as XLSX from 'xlsx';
import { isStandard5Star } from '../constants/standardPool.js';

const SHEET_MAP = {
    character: 'Character Event',
    weapon: 'Weapon Event',
    standard: 'Standard',
};

/**
 * 페이몬 모에 엑셀(.xlsx) ArrayBuffer를 파싱하여 배너별 표준 기원 배열로 반환
 */
export function parsePaimonMoeExcel(arrayBuffer) {
    const workbook = XLSX.read(arrayBuffer, { type: 'array' });
    const result = {
        character: [],
        weapon: [],
        standard: [],
    };

    for (const [category, sheetName] of Object.entries(SHEET_MAP)) {
        const sheet = workbook.Sheets[sheetName];
        if (!sheet) continue;

        const rawRows = XLSX.utils.sheet_to_json(sheet);
        result[category] = normalizeWishRows(rawRows, category);
    }

    return result;
}

/**
 * 시트 행 데이터를 시간순(오래된 순 -> 최신 순)으로 정렬하고 스택/픽뚫 여부를 계산
 */
export function normalizeWishRows(rows, category) {
    // 엑셀 원본이 시간순 정렬되어 있으나, 안전을 위해 index를 보조 키로 유지하며 시간순 정렬
    const mapped = rows
        .map((row, idx) => {
            const rarity = Number(row['⭐'] ?? row['Rarity'] ?? row['Rank'] ?? 3);
            const name = String(row['Name'] ?? '').trim();
            const time = String(row['Time'] ?? '').trim();
            const type = String(row['Type'] ?? '').trim();
            const banner = String(row['Banner'] ?? '').trim();
            const rollNum = Number(row['#Roll'] ?? idx + 1);
            const rawPity = Number(row['Pity'] ?? 0);

            return {
                originalIndex: idx,
                category,
                type,
                name,
                time,
                rarity,
                pity: rawPity,
                rollNum,
                banner,
            };
        })
        .filter((item) => item.name && item.time);

    // 시간 오름차순 정렬 (동일 타임스탬프인 10연차는 originalIndex 순서 유지)
    mapped.sort((a, b) => {
        const timeDiff = new Date(a.time).getTime() - new Date(b.time).getTime();
        return timeDiff !== 0 ? timeDiff : a.originalIndex - b.originalIndex;
    });

    // 5성/4성 스택 재검증 및 픽업 여부 태깅
    let pity5 = 0;
    let pity4 = 0;

    return mapped.map((item, idx) => {
        pity5 += 1;
        pity4 += 1;

        const computedPity = item.pity > 0 ? item.pity : (item.rarity === 5 ? pity5 : item.rarity === 4 ? pity4 : 1);
        const isStandard = item.rarity === 5 ? isStandard5Star(item.name, category) : false;

        if (item.rarity === 5) {
            pity5 = 0;
        } else if (item.rarity === 4) {
            pity4 = 0;
        }

        return {
            // 중복 제거용 고유 식별 키
            uid: `${category}|${item.time}|${item.name}|${item.rarity}|${item.rollNum || idx}`,
            category,
            type: item.type,
            name: item.name,
            time: item.time,
            rarity: item.rarity,
            pity: computedPity,
            rollNum: item.rollNum || idx + 1,
            banner: item.banner,
            isStandard,
            isFeatured: item.rarity === 5 ? !isStandard : false,
        };
    });
}