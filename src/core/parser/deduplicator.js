import { translateItemName } from '../../web/i18n/itemTranslator.js';
import { isStandard5Star } from '../constants/standardPool.js';

function normalizeTimestamp(rawTime) {
    return String(rawTime || '')
        .trim()
        .replace('T', ' ')
        .slice(0, 19);
}

/**
 * 한/영/중/일 아이템 이름을 모두 정규화 후보 집합으로 추출하여
 * URL(한글) 데이터와 Paimon.moe 엑셀(영문) 데이터 간 동일 아이템을 매칭
 */
function getCanonicalNameForms(rawName) {
    const base = String(rawName || '').trim();
    if (!base) return [''];

    const forms = new Set([base.toLowerCase()]);
    for (const lang of ['en', 'ko', 'ja', 'zh']) {
        try {
            const translated = translateItemName(base, lang);
            if (translated) {
                forms.add(String(translated).trim().toLowerCase());
            }
        } catch {
            // 번역 사전에 없는 항목은 원본 소문자 형태 유지
        }
    }
    return Array.from(forms);
}

/**
 * 동일 (카테고리, 시각, 희귀도) 버킷 내에서 아이템명 후보가 겹치는지 확인
 */
function isSameWishItem(existingEntry, incomingForms) {
    for (const form of incomingForms) {
        if (existingEntry.nameForms.has(form)) {
            return true;
        }
    }
    return false;
}

/**
 * 정렬 및 Pity 일관성 재계산
 */
function sortAndRecalculatePity(records, category) {
    const indexed = records.map((item, idx) => ({ item, idx }));

    indexed.sort((a, b) => {
        const tA = new Date(normalizeTimestamp(a.item.time)).getTime();
        const tB = new Date(normalizeTimestamp(b.item.time)).getTime();
        if (!Number.isNaN(tA) && !Number.isNaN(tB) && tA !== tB) {
            return tA - tB;
        }
        const idA = a.item.id ? String(a.item.id) : '';
        const idB = b.item.id ? String(b.item.id) : '';
        if (idA && idB && idA !== idB) {
            return idA.localeCompare(idB);
        }
        return a.idx - b.idx;
    });

    let pity5 = 0;
    let pity4 = 0;
    let hasSeen5 = false;
    let hasSeen4 = false;

    const timestampOccurrenceMap = new Map();

    return indexed.map(({ item }) => {
        pity5 += 1;
        pity4 += 1;

        const rarity = Number(item.rarity || 3);
        const normTime = normalizeTimestamp(item.time);
        const canonicalPrimary = getCanonicalNameForms(item.name)[0] || String(item.name || '').trim();

        const occKey = `${category}|${normTime}|${canonicalPrimary}|${rarity}`;
        const occIndex = (timestampOccurrenceMap.get(occKey) || 0) + 1;
        timestampOccurrenceMap.set(occKey, occIndex);

        // 첫 5성/4성 이전 기록이 잘린 엑셀 백업의 경우 원본 Pity 보존, 이후는 연속 계산
        let computedPity = 1;
        if (rarity === 5) {
            computedPity = !hasSeen5 && Number(item.pity) > pity5 ? Number(item.pity) : pity5;
            pity5 = 0;
            hasSeen5 = true;
        } else if (rarity === 4) {
            computedPity = !hasSeen4 && Number(item.pity) > pity4 ? Number(item.pity) : pity4;
            pity4 = 0;
            hasSeen4 = true;
        }

        const isStandard =
            rarity === 5
                ? typeof item.isStandard === 'boolean'
                    ? item.isStandard
                    : isStandard5Star(item.name, category)
                : false;

        const stableUid = item.id
            ? String(item.id)
            : `${category}|${normTime}|${canonicalPrimary}|${rarity}|${occIndex}`;

        return {
            ...item,
            uid: stableUid,
            category,
            time: normTime || item.time,
            rarity,
            pity: computedPity,
            isStandard,
            isFeatured: rarity === 5 ? !isStandard : false,
        };
    });
}

/**
 * 기존 기원 배열과 신규 기원 배열을 중복 없이 병합하여 정규화된 배열 반환 (App.jsx 직접 호출용)
 */
export function mergeWishLists(existingRecords = [], incomingRecords = [], category = 'character') {
    const seenApiIds = new Set();
    // 버킷 키: `${category}|${normTime}|${rarity}` -> Array<{ nameForms: Set<string>, used: boolean }>
    const existingBuckets = new Map();

    const merged = [];

    for (const item of existingRecords) {
        if (!item) continue;
        merged.push(item);

        if (item.id) {
            seenApiIds.add(String(item.id));
        }

        const normTime = normalizeTimestamp(item.time);
        const rarity = Number(item.rarity || 3);
        const bucketKey = `${category}|${normTime}|${rarity}`;
        const nameForms = new Set(getCanonicalNameForms(item.name));

        if (!existingBuckets.has(bucketKey)) {
            existingBuckets.set(bucketKey, []);
        }
        existingBuckets.get(bucketKey).push({ nameForms, used: false });
    }

    for (const item of incomingRecords) {
        if (!item) continue;

        // 1. 호요버스 공식 API 고유 ID가 이미 있으면 즉시 중복 제외
        if (item.id && seenApiIds.has(String(item.id))) {
            continue;
        }

        // 2. 동일 시각 + 동일 희귀도 + 동일 아이템(다국어 포함) 미사용 슬롯이 있으면 중복 제외
        //    (10연차 내 동일 아이템 N개는 N개까지만 중복 차감하고 초과분은 유지)
        const normTime = normalizeTimestamp(item.time);
        const rarity = Number(item.rarity || 3);
        const bucketKey = `${category}|${normTime}|${rarity}`;
        const candidates = existingBuckets.get(bucketKey);

        let isDuplicate = false;
        if (candidates && candidates.length > 0) {
            const incomingForms = getCanonicalNameForms(item.name);
            const matchedSlot = candidates.find(
                (slot) => !slot.used && isSameWishItem(slot, incomingForms)
            );
            if (matchedSlot) {
                matchedSlot.used = true;
                isDuplicate = true;
            }
        }

        if (isDuplicate) {
            continue;
        }

        if (item.id) {
            seenApiIds.add(String(item.id));
        }
        merged.push(item);
    }

    return sortAndRecalculatePity(merged, category);
}

export function deduplicateWishes(records = [], category = 'character') {
    return mergeWishLists([], records, category);
}

export function mergeWishRecords(existingRecords = [], incomingRecords = [], category = 'character') {
    const records = mergeWishLists(existingRecords, incomingRecords, category);
    const addedCount = Math.max(0, records.length - existingRecords.length);
    return {
        records,
        addedCount,
        duplicateCount: Math.max(0, incomingRecords.length - addedCount),
    };
}