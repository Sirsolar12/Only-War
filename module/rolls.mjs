/**
 * Shared dice helpers for Only War's d100 tests.
 *
 * Degrees of success/failure («Ступени успеха и провала», Only War Core Rulebook, гл. I):
 * a pass is worth 1 degree + 1 more per full 10 points by which the roll beat the target;
 * a failure mirrors that. Contested tests compare degrees, then the characteristic bonus,
 * then the lower raw roll.
 */

/**
 * @param {number} total     The d100 result
 * @param {number} target    The final target number (characteristic + modifiers)
 * @returns {number}         Positive = degrees of success, negative = degrees of failure
 */
export function degreeOfSuccess(total, target) {
  if ( total <= target ) return 1 + Math.floor((target - total) / 10);
  return -(1 + Math.floor((total - target) / 10));
}

/**
 * Roll 1d100 against a target and post the result to chat.
 * The default message mode comes from the user's chat setting, so `messageMode` is not passed.
 *
 * @param {number} target
 * @param {object} [options]
 * @param {object} [options.rollData]   Roll data for the formula (actor roll data)
 * @param {object} [options.speaker]    ChatMessage speaker
 * @param {string} [options.test]       Localized test name shown in the flavor, e.g. «Акробатика»
 * @returns {Promise<{roll: Roll, degrees: number}>}
 */
export async function rollD100Against(target, { rollData, speaker, test } = {}) {
  const roll = new Roll("1d100", rollData);
  await roll.evaluate();

  const degrees = degreeOfSuccess(roll.total, target);
  const resultKey = degrees >= 0 ? "ONLY_WAR.Roll.Success" : "ONLY_WAR.Roll.Failure";
  const result = game.i18n.localize(resultKey, { degrees: Math.abs(degrees) });
  const flavor = game.i18n.localize("ONLY_WAR.Roll.Summary", {
    test: test ?? "—",
    target,
    result
  });

  await roll.toMessage({ speaker, flavor });
  return { roll, degrees };
}
