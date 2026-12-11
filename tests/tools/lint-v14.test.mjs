import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { lintText, lintTemplate, CORE_HELPERS, systemHelpers } from "../../tools/lint-v14.mjs";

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

test("lint-v14: шаблон с несуществующим в v14 помощником — ошибка (прогон 1 п. 6)", () => {
  assert.deepEqual(lintTemplate('<span>{{join a.locations ", "}}</span>').map((p) => p.helper), ["join"]);
  assert.deepEqual(lintTemplate('<option {{selected (eq pair.id ../system.class)}}>').map((p) => p.helper),
    ["selected"], "eq — в перечне ядра §5, selected — нет");
  assert.deepEqual(lintTemplate('{{checked (contains ../system.locations pair.id)}}').map((p) => p.helper), ["contains"]);
  assert.deepEqual(lintTemplate('{{localize (concat "OW.X." a.zone ".label")}}').map((p) => p.helper), [], "concat — в ядре");
  assert.deepEqual(lintTemplate('{{selectOptions classChoices selected=system.class localize=true}}').map((p) => p.helper),
    [], "selectOptions — в ядре");
  assert.deepEqual(lintTemplate("{{w.name}} {{a}} {{system.x}} {{@last}} {{/each}}").map((p) => p.helper),
    [], "пути контекста и закрывающие блоки — не помощники");
  assert.deepEqual(lintTemplate('{{owIsLimb h.zone}}', new Set([...CORE_HELPERS, "owIsLimb"])).map((p) => p.helper),
    [], "помощник системы — с переданным набором");
});

test("lint-v14: текущие шаблоны системы — без ошибок помощников (прогон 1 п. 6)", () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
  const allowed = new Set([...CORE_HELPERS,
    ...systemHelpers(readFileSync(join(root, "system", "only-war.mjs"), "utf8"))]);
  const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    return e.isDirectory() ? walk(p) : (p.endsWith(".hbs") ? [p] : []);
  });
  const findings = walk(join(root, "system", "templates"))
    .flatMap((f) => lintTemplate(readFileSync(f, "utf8"), allowed).map((x) => `${f}:${x.helper}`));
  assert.deepEqual(findings, [], "все помощники шаблонов — ядро v14 или система");
});

test("lint-v14: triple-stash и блок без аргументов — помощники (Q-257-3)", () => {
  assert.deepEqual(lintTemplate("{{{unknown x}}}").map((p) => p.helper), ["unknown"],
    "raw-output {{ { } }} — тот же runtime-сбой Missing helper, ловится");
  assert.deepEqual(lintTemplate("{{{join a \", \"}}}").map((p) => p.helper), ["join"]);
  assert.deepEqual(lintTemplate("{{#unknown}}x{{/unknown}}").map((p) => p.helper), ["unknown"],
    "стратегия: блок без аргументов — помощник, если имя не блочная форма ядра");
  assert.deepEqual(lintTemplate("{{#if}}x{{/if}}{{#each}}y{{/each}}{{#unless}}z{{/unless}}{{#with}}w{{/with}}"),
    [], "if/unless/each/without... встроенные блочные формы ядра без аргументов — допустимы");
  assert.deepEqual(lintTemplate("{{#list}}x{{/list}}").map((p) => p.helper), ["list"],
    "путь-блок без точки считается помощником — в шаблонах среза не используется");
});

test("lint-v14: {{else if}} и явные безопасные формы — без находок (Q-257-4)", () => {
  assert.deepEqual(lintTemplate("{{#if a}}A{{else if b}}B{{/if}}").map((p) => p.helper), [],
    "валидная ветка else if (раньше — ложное срабатывание else)");
  assert.deepEqual(lintTemplate("{{#if a}}A{{else unless b}}B{{/if}}"), []);
  assert.deepEqual(lintTemplate("{{#each items}}A{{else each other}}B{{/each}}").map((p) => p.helper), []);
  assert.deepEqual(lintTemplate("{{#if a}}A{{else unknown x}}B{{/if}}").map((p) => p.helper), ["unknown"],
    "неизвестная ветка else — находка");
  assert.deepEqual(lintTemplate("{{this}}{{else}}{{@index}}{{@last}}{{@root.x}}{{../x}}"), [],
    "явные безопасные формы: this, else, @index, @last, @root.x, ../x");
});
