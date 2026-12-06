import { test } from "node:test";
import assert from "node:assert/strict";
import { lintText } from "../../tools/lint-v14.mjs";

test("lint-v14 ловит устаревшие API", () => {
  const bad = [
    "const d = this.actor.data.data;",
    "getData() { return {}; }",
    "html.find('.x').click(f);",
    "Actors.registerSheet('only-war', S);",
    "new Dialog({ title: 'x' });",
    "ChatMessage.create({ rollMode });",
    "CONFIG.ActiveEffect.legacyTransferral = false;",
    "effect.changes.push(c);",
    "actor.update({ 'system.-=foo': null });",
    "game.i18n.format('OW.X', {});",
    "canvas.templates.createTemplate();",
    "CONFIG.statusEffects.push(s);",
    "await loadTemplates([]);",
    "mergeObject(a, b);",
    "eval(code);"
  ];
  for (const line of bad) assert.equal(lintText(line).length > 0, true, line);
});

test("lint-v14 не ругается на правильный v14-код", () => {
  const good = [
    "Object.assign(CONFIG.Actor.dataModels, ACTOR_MODELS);",
    "await foundry.applications.handlebars.loadTemplates([]);",
    "foundry.utils.mergeObject(a, b);",
    "await roll.toMessage(data, { messageMode });",
    "effect.system.changes = [];",
    "game.i18n.localize('OW.X', { version });",
    "// getData() в комментарии допустим",
    "html.find('.x'); // lint-v14-allow: сторонний модуль"
  ];
  for (const line of good) assert.deepEqual(lintText(line), [], line);
});
