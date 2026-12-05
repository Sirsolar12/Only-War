/**
 * Длительные тесты.
 */

/**
 * Новый длительный тест.
 * @rule OW-CORE-EXTENDED
 * @param {number} goal      сколько ступеней успеха нужно набрать
 * @param {number} [interval=1] время одного теста (в единицах, которые задал ГМ или описание умения)
 */
export function startExtendedTest(goal, interval = 1) {
  return Object.freeze({ goal, interval, accumulated: 0, rolls: 0, elapsed: 0, done: goal <= 0 });
}

/**
 * Учесть очередной бросок: успех прибавляет свои ступени (D-021), провал ничего не отнимает — уходит только интервал.
 * Прошедшее время `elapsed` = `rolls` × интервал. Завершённая серия не меняется.
 * @rule OW-CORE-EXTENDED
 * @param {{goal: number, interval: number, accumulated: number, rolls: number, elapsed: number, done: boolean}} state
 * @param {{success: boolean, dos: number}} result
 */
export function advanceExtendedTest(state, result) {
  if (state.done) return state;
  const accumulated = state.accumulated + (result.success ? result.dos : 0);
  const rolls = state.rolls + 1;
  return Object.freeze({ ...state, accumulated, rolls, elapsed: rolls * state.interval, done: accumulated >= state.goal });
}
