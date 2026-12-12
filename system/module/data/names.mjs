/**
 * Соответствие русских терминов из таблиц книги идентификаторам системы (`.agents/GLOSSARY.md`).
 * Нужно, чтобы читать сгенерированные таблицы (`./tables/*.mjs`) без ручного перенабора чисел.
 */

/**
 * Характеристики по названию в таблицах книги.
 * @internal терминология, не механика
 */
export const CHARACTERISTIC_BY_NAME = Object.freeze({
  "Ближний бой": "ws", "Дальний бой": "bs", "Сила": "s", "Выносливость": "t", "Ловкость": "ag",
  "Интеллект": "int", "Восприятие": "per", "Сила Воли": "wp", "Товарищество": "fel"
});

/**
 * Склонности по названию в таблицах книги. Склонности-характеристики совпадают с id характеристик.
 * @internal терминология, не механика
 */
export const APTITUDE_BY_NAME = Object.freeze({
  ...CHARACTERISTIC_BY_NAME,
  "Универсальная": "general", "Нападение": "offence", "Искусность": "finesse", "Защита": "defence",
  "Знания": "knowledge", "Полевые навыки": "fieldcraft", "Псайкерство": "psyker", "Общение": "social",
  "Лидерство": "leadership", "Техника": "tech"
});

/**
 * Умения по названию в Таблице 3-17 (без звёздочки специализированного умения).
 * @internal терминология, не механика
 */
export const SKILL_ID_BY_NAME = Object.freeze({
  "Акробатика": "acrobatics", "Атлетика": "athletics", "Бдительность": "awareness", "Безопасность": "security",
  "Выживание": "survival", "Допрос": "interrogation", "Запретное знание": "forbiddenLore", "Запугивание": "intimidate",
  "Командование": "command", "Ловкость рук": "sleightOfHand", "Логика": "logic", "Медика": "medicae",
  "Навигация": "navigate", "Обаяние": "charm", "Обман": "deceive", "Обыденное знание": "commonLore",
  "Парирование": "parry", "Проницательность": "scrutiny", "Психическое чутьё": "psyniscience", "Ремесло": "trade",
  "Сбор информации": "inquiry", "Скрытность": "stealth", "Технология": "techUse", "Торговля": "commerce",
  "Уклонение": "dodge", "Управление": "operate", "Учёное знание": "scholasticLore", "Язык": "linguistics"
});

/**
 * Первая колонка таблиц стоимости (3-14, 3-16, 3-18): «Количество склонностей».
 * @internal терминология, не механика
 */
export const APTITUDE_COUNT_BY_WORD = Object.freeze({ "Две": 2, "Одна": 1, "Ноль": 0 });

/**
 * Целое со знаком из ячейки таблицы: «+60», «-10», «+0», «100 ОО» → число; без числа → null.
 * @internal разбор строк таблиц
 */
export function parseNumber(cell) {
  const m = String(cell).replace(/\s+/g, "").match(/^([+-−]?\d+)/);
  return m ? Number(m[1].replace("−", "-")) : null;
}
