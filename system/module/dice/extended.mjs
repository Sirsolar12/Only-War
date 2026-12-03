/**
 * Длительные тесты.
 */

/**
 * Новый длительный тест.
 * @rule OW-CORE-EXTENDED
 * @param {number} goal сколько ступеней успеха нужно набрать
 */
export function startExtendedTest(goal) {
  return Object.freeze({ goal, accumulated: 0, rolls: 0, done: goal <= 0 });
}

/**
 * Учесть очередной бросок: успех прибавляет свои ступени (D-021), провал ничего не отнимает — уходит только интервал.
 * Итоговое время = `rolls` × интервал (интервал задаёт ГМ или описание умения).
 * @rule OW-CORE-EXTENDED
 * @param {{goal: number, accumulated: number, rolls: number, done: boolean}} state
 * @param {{success: boolean, dos: number}} result
 */
export function advanceExtendedTest(state, result) {
  if (state.done) return state;
  const accumulated = state.accumulated + (result.success ? result.dos : 0);
  return Object.freeze({ goal: state.goal, accumulated, rolls: state.rolls + 1, done: accumulated >= state.goal });
}
