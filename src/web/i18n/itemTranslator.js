import { ITEM_CATALOG } from '../../core/constants/itemCatalog.js';

export { ITEM_CATALOG as ITEM_NAME_GROUPS };

const LOOKUP_MAP = new Map();
ITEM_CATALOG.forEach((group) => {
    const keys = [group.ko, group.en, group.zh, group.ja, ...(group.aliases || [])];
    keys.forEach((alias) => {
        if (alias) {
            LOOKUP_MAP.set(alias.trim().toLowerCase(), group);
        }
    });
});

export function translateItemName(rawName, lang = 'ko') {
    if (!rawName) return '';
    const trimmed = String(rawName).trim();
    const matched = LOOKUP_MAP.get(trimmed.toLowerCase());
    if (!matched) return trimmed;
    return matched[lang] || matched.ko || trimmed;
}