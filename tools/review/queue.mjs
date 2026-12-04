#!/usr/bin/env node
/**
 * Очередь независимых ревью (.agents/REVIEW_QUEUE.md).
 *
 *   node tools/review/queue.mjs next            — первая открытая задача, которую ещё никто не взял (для проверяющего)
 *   node tools/review/queue.mjs claim Q-002     — взять задачу: заглушка отчёта → коммит → push в ТЕКУЩУЮ ветку
 *   node tools/review/queue.mjs status          — по каждой открытой задаче: в каких ветках arena/* есть отчёт (для аналитика)
 *
 * Очередь читается из ветки аналитика (origin/<ANALYST_BRANCH>), а не из рабочей копии,
 * поэтому проверяющий в любой ветке видит актуальную очередь.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';

const ANALYST_BRANCH = 'arena/921d72fd-only-war';
const QUEUE_PATH = '.agents/REVIEW_QUEUE.md';
const STUB_MARKER = '<!-- review-claim: в работе -->';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const tryGit = (...args) => { try { return git(...args); } catch { return null; } };

function fetchAnalyst() {
  git('fetch', '-q', 'origin', `refs/heads/${ANALYST_BRANCH}:refs/remotes/origin/${ANALYST_BRANCH}`);
  return `refs/remotes/origin/${ANALYST_BRANCH}`;
}

function parseQueue(text) {
  const tasks = [];
  const parts = text.split(/^## (?=Q-\d+)/m).slice(1);
  for (const part of parts) {
    const head = part.split('\n', 1)[0];
    const m = head.match(/^(Q-\d+)\s*·\s*(открыта|закрыта)/);
    if (!m) continue;
    const field = (name) => (part.match(new RegExp(`^- ${name}:\\s*\`?([^\`\\n]+)\`?`, 'm')) || [])[1]?.trim() ?? null;
    tasks.push({ id: m[1], open: m[2] === 'открыта', card: field('Карточка'), snapshot: field('Снимок'), report: field('Отчёт'), body: `## ${part}`.trimEnd() });
  }
  return tasks;
}

function readQueue() {
  const ref = fetchAnalyst();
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
      if (content !== null) found.get(p).push({ branch: b.branch, sha: b.sha.slice(0, 7), stub: content.includes(STUB_MARKER) });
    }
  }
  return found;
}

function currentBranch() { return git('rev-parse', '--abbrev-ref', 'HEAD'); }

const [cmd, arg] = process.argv.slice(2);
const tasks = readQueue();
const open = tasks.filter((t) => t.open);

if (cmd === 'next') {
  if (!open.length) { console.log('Открытых задач нет. Сообщи пользователю: «Очередь ревью пуста».'); process.exit(0); }
  const found = scanReports(open.map((t) => t.report));
  const free = open.find((t) => found.get(t.report).length === 0);
  if (!free) {
    console.log('Все открытые задачи уже взяты другими проверяющими:');
    for (const t of open) console.log(`  ${t.id}: ${found.get(t.report).map((f) => `${f.branch}@${f.sha}${f.stub ? ' (в работе)' : ''}`).join(', ')}`);
    console.log('Сообщи пользователю: «Свободных задач ревью нет».');
    process.exit(0);
  }
  console.log(`Свободная задача: ${free.id}. Сначала возьми её: node tools/review/queue.mjs claim ${free.id}\n`);
  console.log(free.body);
} else if (cmd === 'claim') {
  const t = open.find((x) => x.id === arg);
  if (!t) { console.error(`Нет открытой задачи ${arg}`); process.exit(1); }
  const found = scanReports([t.report]).get(t.report);
  if (found.length) { console.error(`Задачу ${t.id} уже взяли: ${found.map((f) => f.branch).join(', ')}. Запусти next ещё раз.`); process.exit(2); }
  const branch = currentBranch();
  if (branch === ANALYST_BRANCH) { console.error('Проверяющий не работает в ветке аналитика.'); process.exit(1); }
  if (!existsSync(dirname(t.report))) mkdirSync(dirname(t.report), { recursive: true });
  writeFileSync(t.report, `${STUB_MARKER}\n# ${t.id}: ревью в работе\n\nКарточка: \`${t.card}\`, снимок \`${t.snapshot}\`. Отчёт будет записан сюда.\n`);
  git('add', t.report);
  git('commit', '-q', '-m', `${t.id}: взята в работу`);
  git('push', '-q', 'origin', `HEAD:${branch}`);
  console.log(`Задача ${t.id} взята (ветка ${branch}). Выполни её; итоговый отчёт перезапиши в ${t.report} (без строки-метки) и запушь в ту же ветку.`);
} else if (cmd === 'status') {
  if (!open.length) { console.log('Открытых задач нет.'); process.exit(0); }
  const found = scanReports(open.map((t) => t.report));
  for (const t of open) {
    const f = found.get(t.report);
    const state = !f.length ? 'не взята' : f.map((x) => `${x.stub ? 'в работе' : 'ГОТОВ'} — ${x.branch}@${x.sha}`).join('; ');
    console.log(`${t.id} [${t.card}] снимок ${t.snapshot}\n  отчёт ${t.report}\n  ${state}`);
  }
} else {
  console.log('Использование: node tools/review/queue.mjs next | claim Q-NNN | status');
  process.exit(cmd ? 1 : 0);
}
