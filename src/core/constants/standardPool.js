export const STANDARD_5STAR_CHARACTERS = new Set([
    // 한국어
    '진', '다이루크', '치치', '모나', '각청', '타이나리', '데히야', '유메미즈키 미즈키',
    // English
    'Jean', 'Diluc', 'Qiqi', 'Mona', 'Keqing', 'Tighnari', 'Dehya', 'Yumemizuki Mizuki',
    // 简体中文
    '琴', '迪卢克', '七七', '莫娜', '刻晴', '提纳里', '迪希雅', '梦见月瑞希',
    // 日本語
    'ジン', 'ディルック', '七七', 'モナ', '刻晴', 'ティナリ', 'ディシア', '夢見月瑞希',
]);

export const STANDARD_5STAR_WEAPONS = new Set([
    // 한국어
    '천공의 검', '매의 검', '늑대의 말로', '천공의 긍지', '천공의 마루', '화박연',
    '천공의 날개', '아모스의 활', '사풍원서', '천공의 두루마리',
    // English
    'Aquila Favonia', 'Skyward Blade', "Wolf's Gravestone", 'Skyward Pride',
    'Skyward Spine', 'Primordial Jade Winged-Spear', 'Skyward Harp', "Amos' Bow",
    'Lost Prayer to the Sacred Winds', 'Skyward Atlas',
    // 简体中文
    '风鹰剑', '天空之刃', '狼的末路', '天空之傲', '天空之脊', '和璞鸢',
    '天空之翼', '阿莫斯之弓', '四风原典', '天空之卷',
    // 日本語
    '風鷹剣', '天空の刃', '狼の末路', '天空の傲', '天空の脊', '和璞鳶',
    '天空の翼', 'アモスの弓', '四風原典', '天空の巻',
]);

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