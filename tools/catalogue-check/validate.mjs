// Validate src/questions.js against the official Kanton Zürich catalogue snapshot.
//
//   node tools/catalogue-check/validate.mjs          (npm run check:catalogue)
//
// Reads official-catalogue.json (produced by extract.py straight from the canton's
// own PDF) and compares EVERYTHING the test-taker reads in German: the question, all
// four options, their order, the correct answer, and the section/level. Comparison
// ignores case, spacing and punctuation only. Picture questions (flag / arms / map)
// carry no option text in the PDF, so there only the answer letter is compared.
// Exits non-zero on any difference that isn't listed in EXCEPTIONS.
//
// To confirm the snapshot itself is still the current official file:
//   node tools/catalogue-check/check-source.mjs --hash   (npm run check:catalogue:source)

import { ALL_QUESTIONS } from '../../src/questions.js';
import fs from 'node:fs';

const snap = JSON.parse(fs.readFileSync(new URL('./official-catalogue.json', import.meta.url), 'utf8'));
const CAT = snap.questions, m = snap._meta;

// Typos in the official PDF that we deliberately correct: [official text, our text].
// Both sides are pinned, so if the canton changes its wording, or ours drifts, the
// difference is reported again. Key: "<id>:q" or "<id>:<option a-d>".
const EXCEPTIONS = new Map([
  ['5:d', ["Der Bundesrat Entscheidungen mit Abstimmung.",
    "Der Bundesrat trifft Entscheidungen mit Abstimmung."]],
  ['129:a', ["eine Liste aller bisherigen Arbeitsstellen eines Arbeitsnehmers",
    "eine Liste aller bisherigen Arbeitsstellen eines Arbeitnehmers"]],
  ['129:b', ["eine vom Arbeitnehmer bewertete Leistung des Arbeitsgebers",
    "eine vom Arbeitnehmer bewertete Leistung des Arbeitgebers"]],
  ['136:q', ["Was gehört zum Schweizer Sozialversicherungs-Systems?",
    "Was gehört zum Schweizer Sozialversicherungs-System?"]],
  ['167:d', ["Wenn Arbeitnehmende finanzielle Schwierigkeiten in der Familie haben, diese jedoch nichts mit dem Betrieb zu tun hat.",
    "Wenn Arbeitnehmende finanzielle Schwierigkeiten in der Familie haben, diese jedoch nichts mit dem Betrieb zu tun haben."]],
  ['211:c', ["Arbeitenden bekamen 6 Wochen Ferien.",
    "Arbeitende bekamen 6 Wochen Ferien."]],
]);

const norm = s => (s || '').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const problems = [], used = new Set(), images = [];

const compare = (id, field, ours, official) => {
  if (norm(ours) === norm(official)) return;
  const key = `${id}:${field}`;
  const [off, fixed] = EXCEPTIONS.get(key) || [];
  if (off === official && norm(ours) === norm(fixed)) { used.add(key); return; }
  problems.push([`id${id} ${field === 'q' ? 'question' : 'option ' + field}`, ours, official]);
};

const byStem = new Map(CAT.map(c => [norm(c.question), c.n]));
if (ALL_QUESTIONS.length !== CAT.length)
  problems.push(['number of questions', String(ALL_QUESTIONS.length), String(CAT.length)]);

for (const c of CAT) {
  const q = ALL_QUESTIONS.find(x => x.id === c.n);
  if (!q) { problems.push([`catalogue no. ${c.n}`, '(missing)', c.question]); continue; }
  const elsewhere = byStem.get(norm(q.de));
  if (elsewhere && elsewhere !== c.n && norm(q.de) !== norm(c.question))
    problems.push([`id${q.id} position`, `no. ${q.id}`, `no. ${elsewhere} (catalogue renumbered?)`]);
  compare(q.id, 'q', q.de, c.question);
  if (q.a !== c.answer) problems.push([`id${q.id} CORRECT ANSWER`, 'abcd'[q.a], 'abcd'[c.answer]]);
  if (q.lvl !== c.level || parseInt(q.s, 10) !== c.section)
    problems.push([`id${q.id} section/level`, `${parseInt(q.s, 10)} ${q.lvl}`, `${c.section} ${c.level}`]);
  if (c.image) { images.push(q.id); continue; }
  for (let k = 0; k < 4; k++) compare(q.id, 'abcd'[k], q.opts[k]?.de, c.options[k]);
}
const stale = [...EXCEPTIONS.keys()].filter(k => !used.has(k));

console.log(`\nSource: ${m.source || 'official catalogue'}`);
console.log(`  ${m.source_url || m.source_pdf}`);
console.log(`  sha256 ${(m.sha256 || '?').slice(0, 16)}… · ${m.bytes ?? '?'} bytes · last-modified ${m.http_last_modified || '(n/a)'} · extracted ${m.extracted_at || '(n/a)'}`);
console.log(`\nFull catalogue check: ${ALL_QUESTIONS.length} questions vs ${CAT.length} in the official catalogue`);
console.log('  compared:       question, 4 options, order, correct answer, section/level');
console.log(`  image options:  ${images.length}  [${images.join(', ')}]  (answer letter only)`);
console.log(`  official typos: ${used.size}  [${[...used].join(', ')}]  (corrected on purpose)`);
if (stale.length) console.log(`  unused exceptions (remove them): ${stale.join(', ')}`);
console.log(`  DIFFERENCES:    ${problems.length}`);
for (const [what, ours, official] of problems)
  console.log(`\n   - ${what}\n       ours:      ${ours}\n       official:  ${official}`);
console.log(problems.length ? `\nFAIL - ${problems.length} difference(s) to resolve.\n`
                            : '\nPASS - questions, options and answers all match the official catalogue.\n');
process.exit(problems.length ? 1 : 0);
