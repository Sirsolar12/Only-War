/**
 * Общие профили сценариев T-011/T-012 — из хранилища книги.
 * T-011: контракт карточки SPECIAL-COMRADES п. 0 / ORDERS п. 0 (`temporary` обязателен для
 * `giveOrder`). T-012: OW-COMBAT-TALENTS-MISC — данные для «Огневого натиска», «Несгораемого»,
 * «Неубиваемого», «Вкус пепла».
 */

// «Клипей» — Only War — Дополнения/Щит Человечества/03 Пламя битвы/12 Товарищи-сервиторы.md
// (с. 99–102): четыре состояния только с корпусом; ББ в приказах атаковать 40/55 [Ц8].
export const clypeus = (over = {}) => ({
  id: "K", type: "servitor", servitorKind: "clypeus", state: "healthy", temporary: false, ...over,
});

// Огрин-товарищ — Only War — Дополнения/Щит Человечества/03 Пламя битвы/10 Товарищи-огрины.md
// (с. 97–98): здоров / легко ранен / тяжело ранен / мёртв [Ц4].
export const ogryn = (over = {}) => ({ id: "O", type: "ogryn", state: "healthy", temporary: false, ...over });

// Ополченец-предатель — Only War — Книга правил/11 Противники и NPC/Хаос/Ополченец-предатель.md:
// ББ 35, Вын 35, БВ 3, 10 ран, гвардейская флак-броня 4 на всё.
export const CULTIST = {
  id: "cultist",
  ws: 35,
  t: 35,
  tb: 3,
  armour: [{ ap: 4, zones: ["head", "body", "rightArm", "leftArm", "rightLeg", "leftLeg"], type: "flak", quality: "common", layer: 0 }],
};

// Укрытие «мешки с песком» ОБ 8 и вход «В укрытие!» K 3 — фикстуры кейса 37 карточки
// (лазган ББ 0 → penCover 0).
export const bags = (wear = 0) => ({ main: { ap: 8, wear } });
export const IN_COVER = { takeCover: true, K: 3 };

// ── T-012 (OW-COMBAT-TALENTS-MISC) ──

// Огрин (Элита) — Only War — Книга правил/11 Противники и NPC/NPC/Огрин.md: ДБ 25, Лов 33
// (БЛ 3), СВ 25, Тов 25, Размер (Крупный) 5; «Потрошитель» 1/-/-6 (с. 357).
export const OGRYN_PC = { id: "ogrynPC", db: 25, ag: 33, wp: 25, t: 25, size: 5 };
// Дробовик «Потрошитель» — Only War — Книга правил/06 Арсенал/09 Стаб-оружие.md, с. 105:
// Основное 30 м, 1/-/-6, 1к10+8 У.
export const POTROSHITEL = { id: "Потрошитель", rof: { single: 1, semi: 0, full: 6 }, heavy: false, braced: false };
// Тяжелый стаббер — тот же файл, с. 106: Тяжелое, 100 м, -/-/8, 30 кг (требует установки).
export const HEAVY_STUBBER = { id: "Тяжелый стаббер", rof: { single: 0, semi: 0, full: 8 }, heavy: true, braced: false };
// Имперский гвардеец (Рядовой) — Only War — Книга правил/11 Противники и NPC/NPC/Имперский
// гвардеец.md: БЛ 3, Вын 35 (БВ 3), СВ 25, Лов 35.
export const GUARD_PC = { id: "guardsman", ag: 35, wp: 25, t: 25, tb: 3, toughnessBonus: 3 };
// Псайкер-отступник — Only War — Книга правил/11 Противники и NPC/Хаос/Псайкер-отступник.md:
// Лов 37, СВ 48; «Несгораемый» даёт `immune: ['fire']` (п. 2.1).
export const PSYKER = { id: "psy", ag: 37, wp: 48, immune: ["fire"] };
// Огнемёт — Only War — Книга правил/06 Арсенал/13 Зажигательное оружие.md, с. 46:
// Основное 20 м, 1/-/-, 1к10+4 Э, PEN 2, Распыляющее, Огненное.
export const FLAMER = {
  id: "Огнемёт", pen: 2, spray: true, range: 20,
  damage: { dice: { count: 1, sides: 10 }, flat: 4, type: "energy" },
};
