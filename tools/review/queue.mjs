#!/usr/bin/env node
/**
 * Очереди задач для независимых сессий:
 *   .agents/REVIEW_QUEUE.md (задачи Q-NNN, проверяющие), с ключом --code — .agents/CODE_QUEUE.md (задачи C-NNN, исполнители кода; D-124),
 *   с ключом --test — .agents/TEST_QUEUE.md (задачи T-NNN, тестировщик сценариев; D-126).
 *
 *   node tools/review/queue.mjs [--code|--test] next [card|code] — первая открытая задача, которую ещё никто не взял;
 *                                                         фильтр card|code — по полю «Тип» (только для очереди ревью)
 *   node tools/review/queue.mjs [--code|--test] claim Q-002     — взять задачу: заглушка отчёта → коммит → push в ТЕКУЩУЮ ветку
 *   node tools/review/queue.mjs [--code|--test] status         — по каждой открытой задаче: в каких ветках arena/* есть отчёт (для аналитика)
 *
 * Задача с полем «Ждёт: C-001, Q-002, T-003» не выдаётся, пока перечисленные задачи (любой очереди) открыты.
 *
 * Очередь читается из ветки аналитика (origin/<ANALYST_BRANCH>), а не из рабочей копии,
 * поэтому проверяющий в любой ветке видит актуальную очередь.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';

const ANALYST_BRANCH = 'arena/921d72fd-only-war';
const argv = process.argv.slice(2);
const QUEUES = { Q: '.agents/REVIEW_QUEUE.md', C: '.agents/CODE_QUEUE.md', T: '.agents/TEST_QUEUE.md' };
const TEST = argv.includes('--test');
const CODE = !TEST && argv.includes('--code');
const PREFIX = TEST ? 'T' : CODE ? 'C' : 'Q';
const QUEUE_PATH = QUEUES[PREFIX];
const MODE_FLAG = TEST ? ' --test' : CODE ? ' --code' : '';
const STUB_MARKER = '<!-- review-claim: в работе -->';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const tryGit = (...args) => { try { return git(...args); } catch { return null; } };

function fetchAnalyst() {
  git('fetch', '-q', 'origin', `refs/heads/${ANALYST_BRANCH}:refs/remotes/origin/${ANALYST_BRANCH}`);
  return `refs/remotes/origin/${ANALYST_BRANCH}`;
}

function parseQueue(text, prefix = PREFIX) {
  const tasks = [];
  const parts = text.split(new RegExp(`^## (?=${prefix}-\\d+)`, 'm')).slice(1);
  for (const part of parts) {
    const head = part.split('\n', 1)[0];
    const m = head.match(new RegExp(`^(${prefix}-\\d+)\\s*·\\s*(открыта|закрыта)`));
    if (!m) continue;
    const field = (name) => (part.match(new RegExp(`^- ${name}:\\s*\`?([^\`\\n]+)\`?`, 'm')) || [])[1]?.trim() ?? null;
    const waits = (field('Ждёт') ?? '').split(/[,\s]+/).filter((x) => /^[CQT]-\d+$/.test(x));
    tasks.push({ id: m[1], open: m[2] === 'открыта', type: field('Тип') ?? '', card: field('Карточка'), snapshot: field('Снимок'), report: field('Отчёт'), waits, body: `## ${part}`.trimEnd() });
  }
  return tasks;
}

let otherOpen = [];
function readQueue() {
  const ref = fetchAnalyst();
  // «Ждёт:» может ссылаться на задачу другой очереди (C ждёт Q, T ждёт C и т. п.).
  for (const [prefix, path] of Object.entries(QUEUES)) {
    if (prefix === PREFIX) continue;
    const other = tryGit('show', `${ref}:${path}`);
    if (other) otherOpen.push(...parseQueue(other, prefix).filter((t) => t.open).map((t) => t.id));
  }
  return parseQueue(git('show', `${ref}:${QUEUE_PATH}`));
}

/** Сканирует ветки arena/* (кроме ветки аналитика): где лежит файл отчёта и заглушка ли это. */
function scanReports(paths) {
  const remote = git('ls-remote', 'origin', 'refs/heads/arena/*').split('\n').filter(Boolean)
    .map((l) => { const [sha, ref] = l.split(/\s+/); return { sha, branch: ref.replace('refs/heads/', '') }; })
    .filter((b) => b.branch !== ANALYST_BRANCH);
  const toFetch = remote.filter((b) => tryGit('rev-parse', `refs/review-scan/${b.branch}`) !== b.sha);
  if (toFetch.length) {
    tryGit('fetch', '-q', '--depth=1', 'origin', ...toFetch.map((b) => `+refs/heads/${b.branch}:refs/review-scan/${b.branch}`));
  }
  const found = new Map(paths.map((p) => [p, []]));
  for (const b of remote) {
    for (const p of paths) {
      const content = tryGit('show', `refs/review-scan/${b.branch}:${p}`);
      if (content !== null) found.get(p).push({ branch: b.branch, sha: b.sha.slice(0, 7), stub: content.includes(STUB_MARKER), calcOnly: TEST && !/^## Расхождения/m.test(content) });
    }
  }
  return found;
}

function currentBranch() { return git('rev-parse', '--abbrev-ref', 'HEAD'); }

const [cmd, arg] = argv.filter((a) => a !== '--code' && a !== '--test');
const tasks = readQueue();
const openIds = new Set([...tasks.filter((t) => t.open).map((t) => t.id), ...otherOpen]);
const ready = (t) => t.waits.every((w) => !openIds.has(w));
const kindOk = (t) => !arg || cmd !== 'next' || (arg === 'code' ? /ревью кода/.test(t.type) : arg === 'card' ? !/ревью кода/.test(t.type) : true);
if (cmd === 'next' && arg && !['card', 'code'].includes(arg)) { console.error('Фильтр next: card | code'); process.exit(1); }
const open = tasks.filter((t) => t.open && (cmd !== 'next' || (ready(t) && kindOk(t))));
const QNAME = TEST ? 'Очередь сценариев' : CODE ? 'Очередь кода' : 'Очередь ревью';

if (cmd === 'next') {
  if (!open.length) { console.log(`Открытых задач нет. Сообщи пользователю: «${QNAME} пуста».`); process.exit(0); }
  const found = scanReports(open.map((t) => t.report));
  const free = open.find((t) => found.get(t.report).length === 0);
  if (!free) {
    console.log('Все открытые задачи уже взяты другими сессиями:');
    for (const t of open) console.log(`  ${t.id}: ${found.get(t.report).map((f) => `${f.branch}@${f.sha}${f.stub ? ' (в работе)' : ''}`).join(', ')}`);
    console.log(`Сообщи пользователю: «${QNAME}: свободных задач нет».`);
    process.exit(0);
  }
  console.log(`Свободная задача: ${free.id}. Сначала возьми её: node ${process.argv[1]}${MODE_FLAG} claim ${free.id}\n`);
  console.log(free.body);
} else if (cmd === 'claim') {
  const t = open.find((x) => x.id === arg);
  if (!t) { console.error(`Нет открытой задачи ${arg}`); process.exit(1); }
  const found = scanReports([t.report]).get(t.report);
  if (found.length) { console.error(`Задачу ${t.id} уже взяли: ${found.map((f) => f.branch).join(', ')}. Запусти next ещё раз.`); process.exit(2); }
  const branch = currentBranch();
  if (branch === ANALYST_BRANCH) { console.error('Проверяющий / исполнитель не работает в ветке аналитика.'); process.exit(1); }
  if (!ready(t)) { console.error(`Задача ${t.id} ждёт ${t.waits.join(', ')}.`); process.exit(2); }
  if (!existsSync(dirname(t.report))) mkdirSync(dirname(t.report), { recursive: true });
  writeFileSync(t.report, `${STUB_MARKER}\n# ${t.id}: ${TEST ? 'сценарии' : CODE ? 'код' : 'ревью'} в работе\n\nКарточка: \`${t.card}\`, снимок \`${t.snapshot}\`. Отчёт будет записан сюда.\n`);
  git('add', t.report);
  git('commit', '-q', '-m', `${t.id}: взята в работу`);
  git('push', '-q', 'origin', `HEAD:${branch}`);
  console.log(`Задача ${t.id} взята (ветка ${branch}). Выполни её; итоговый отчёт перезапиши в ${t.report} (без строки-метки) и запушь в ту же ветку.`);
} else if (cmd === 'status') {
  if (!open.length) { console.log('Открытых задач нет.'); process.exit(0); }
  const found = scanReports(open.map((t) => t.report));
  for (const t of open) {
    const f = found.get(t.report);
    const state = !f.length ? 'не взята' : f.map((x) => `${x.stub ? 'в работе' : x.calcOnly ? 'в работе (только расчёт)' : 'ГОТОВ'} — ${x.branch}@${x.sha}`).join('; ');
    console.log(`${t.id} [${t.card}] снимок ${t.snapshot}${t.waits.some((w) => openIds.has(w)) ? ` (ждёт ${t.waits.filter((w) => openIds.has(w)).join(', ')})` : ''}\n  отчёт ${t.report}\n  ${state}`);
  }
} else {
  console.log('Использование: node tools/review/queue.mjs [--code|--test] next [card|code] | claim Q-NNN|C-NNN|T-NNN | status');
  process.exit(cmd ? 1 : 0);
}
