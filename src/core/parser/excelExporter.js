import * as XLSX from 'xlsx';
import { translateItemName } from '../../web/i18n/itemTranslator.js';

function normalizeItemType(rawType) {
    const val = String(rawType || '').trim().toLowerCase();
    if (val === '캐릭터' || val === 'character' || val === '角色' || val === 'キャラクター') {
        return 'Character';
    }
    return 'Weapon';
}

function buildBannerRows(wishList = [], defaultBannerCode = '') {
    let pity5 = 0;
    let pity4 = 0;

    return wishList.map((item, index) => {
        const rarity = Number(item?.rarity) || 3;
        pity5 += 1;
        pity4 += 1;

        let rollPity = 1;
        if (rarity === 5) {
            rollPity = Number.isFinite(Number(item?.pity)) && Number(item.pity) > 0
                ? Number(item.pity)
                : pity5;
            pity5 = 0;
            pity4 = 0;
        } else if (rarity === 4) {
            rollPity = Number.isFinite(Number(item?.pity)) && Number(item.pity) > 0
                ? Number(item.pity)
                : pity4;
            pity4 = 0;
        }

        return {
            Type: normalizeItemType(item?.itemType),
            Name: translateItemName(item?.name || '', 'en'),
            Time: item?.time || '',
            '⭐': rarity,
            Pity: rollPity,
            '#Roll': index + 1,
            Banner: item?.gachaType || defaultBannerCode,
        };
    });
}

function createWorksheetFromRows(rows) {
    const headers = ['Type', 'Name', 'Time', '⭐', 'Pity', '#Roll', 'Banner'];
    if (!rows.length) {
        return XLSX.utils.aoa_to_sheet([headers]);
    }
    const ws = XLSX.utils.json_to_sheet(rows, { header: headers });
    ws['!cols'] = [
        { wch: 12 }, // Type
        { wch: 32 }, // Name
        { wch: 22 }, // Time
        { wch: 6 },  // ⭐
        { wch: 8 },  // Pity
        { wch: 8 },  // #Roll
        { wch: 10 }, // Banner
    ];
    return ws;
}

export function exportWishesToExcel(wishes = {}) {
    const wb = XLSX.utils.book_new();

    const charRows = buildBannerRows(wishes.character || [], '301');
    const wepRows = buildBannerRows(wishes.weapon || [], '302');
    const stdRows = buildBannerRows(wishes.standard || [], '200');

    XLSX.utils.book_append_sheet(wb, createWorksheetFromRows(charRows), 'Character Event');
    XLSX.utils.book_append_sheet(wb, createWorksheetFromRows(wepRows), 'Weapon Event');
    XLSX.utils.book_append_sheet(wb, createWorksheetFromRows(stdRows), 'Standard');

    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const filename = `genshin_lucks_wish_history_${yyyy}-${mm}-${dd}.xlsx`;

    XLSX.writeFile(wb, filename);

    return {
        filename,
        totalCount: charRows.length + wepRows.length + stdRows.length,
    };
}