import { ITEM_CATALOG } from './itemCatalog.js';

function buildStandardNameSet(targetType) {
    const names = new Set();
    ITEM_CATALOG.forEach((item) => {
        if (!item.isStandard || item.type !== targetType) return;
        const candidates = [item.ko, item.en, item.zh, item.ja, ...(item.aliases || [])];
        candidates.forEach((name) => {
            if (name) {
                names.add(String(name).trim());
            }
        });
    });
    return names;
}

export const STANDARD_5STAR_CHARACTERS = buildStandardNameSet('character');
export const STANDARD_5STAR_WEAPONS = buildStandardNameSet('weapon');

export function isStandard5Star(name, category) {
    if (!name) return false;
    const trimmed = String(name).trim();
    if (category === 'character') {
        return STANDARD_5STAR_CHARACTERS.has(trimmed);
    }
    if (category === 'weapon') {
        return STANDARD_5STAR_WEAPONS.has(trimmed);
    }
    return (
        STANDARD_5STAR_CHARACTERS.has(trimmed) ||
        STANDARD_5STAR_WEAPONS.has(trimmed)
    );
}