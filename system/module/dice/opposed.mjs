/**
 * Состязательные тесты.
 */

/**
 * Сравнить результаты двух сторон состязательного теста.
 * Порядок: успех бьёт провал → больше ступеней → больше бонус характеристики → меньший бросок → переброс (D-021).
 * Оба провалились — исход выбирает ГМ (ничего / переброс). Ступени победителя — его собственные, не разница (FAQ).
 * Против толпы вызывать отдельно для каждого противника с тем же результатом инициатора.
 * Психосилы сравниваются по своему правилу (не здесь).
 * @rule OW-CORE-OPPOSED
 * @param {{success: boolean, dos: number, bonus: number, roll: number}} a
 * @param {{success: boolean, dos: number, bonus: number, roll: number}} b
 * @returns {{winner: "a"|"b", outcome: "win", dos: number} | {winner: null, outcome: "bothFailed"|"reroll"}}
 */
export function resolveOpposed(a, b) {
  const win = side => ({ winner: side, outcome: "win", dos: (side === "a" ? a : b).dos });
  if (a.success !== b.success) return win(a.success ? "a" : "b");
  if (!a.success) return { winner: null, outcome: "bothFailed" };
  if (a.dos !== b.dos) return win(a.dos > b.dos ? "a" : "b");
  if (a.bonus !== b.bonus) return win(a.bonus > b.bonus ? "a" : "b");
  if (a.roll !== b.roll) return win(a.roll < b.roll ? "a" : "b");
  return { winner: null, outcome: "reroll" };
}
