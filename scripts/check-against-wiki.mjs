#!/usr/bin/env node
/**
 * Check the number words, ordinals and month suffixes against the Uyghur
 * Wikipedia word list (@uyghurcommunity/spell-lexicon-wiki, CC BY-SA 4.0, a
 * development dependency only). A form is checked when it or a rival occurs at
 * least MIN times; it passes when no rival occurs more often.
 *
 * Usage: npm run validate
 */
import { loadWikiWordList } from '@uyghurcommunity/spell-lexicon-wiki';
import { inflectNoun } from '@uyghurcommunity/grammar';
import { spellNumber, spellOrdinal } from '../src/index.js';

const MIN = 5;
const { frequencies } = await loadWikiWordList();
const count = (w) => frequencies.get(w) ?? 0;
const VOICING = { 'غا': 'قا', 'قا': 'غا', 'گە': 'كە', 'كە': 'گە', 'دا': 'تا', 'تا': 'دا', 'دە': 'تە', 'تە': 'دە', 'دىن': 'تىن', 'تىن': 'دىن' };
const HARMONY = { 'غا': 'گە', 'گە': 'غا', 'قا': 'كە', 'كە': 'قا', 'دا': 'دە', 'دە': 'دا', 'تا': 'تە', 'تە': 'تا' };

let checked = 0, passed = 0;
const failures = [];
function check(label, chosen, rivals) {
  const best = Math.max(0, ...rivals.map(count));
  if (Math.max(count(chosen), best) < MIN) return;
  checked++;
  if (count(chosen) >= best) passed++;
  else failures.push(`${label}: ${chosen} ${count(chosen)} < ${rivals.sort((a, b) => count(b) - count(a))[0]} ${best}`);
}

const numbers = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 1000, 1e6, 1e9];
for (const n of numbers) {
  const word = spellNumber(n).split(' ').at(-1);
  for (const c of ['dative', 'locative', 'ablative']) {
    const r = inflectNoun(word, { case: c });
    const suffix = r.parts.at(-1);
    const stem = r.parts.slice(0, -1).join('');
    check(`${n} ${c}`, r.form, [VOICING[suffix], HARMONY[suffix]].filter(Boolean).map((s) => stem + s));
  }
}
for (let n = 1; n <= 100; n++) {
  const word = spellOrdinal(n).split(' ').at(-1);
  const base = spellNumber(n).split(' ').at(-1);
  check(`ordinal ${n}`, word, [`${base}ىنچى`, `${base}نچى`, `${base}ىنچى`.replace(/[اە]ىنچى$/, 'ەنچى')].filter((w) => w !== word));
}
const months = [...Array(12)].map((_, i) => new Intl.DateTimeFormat('ug', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, i, 15))));
for (const m of months) {
  for (const c of ['locative', 'ablative', 'dative', 'genitive']) {
    const r = inflectNoun(m, { case: c });
    const suffix = r.parts.at(-1);
    check(`${m} ${c}`, r.form, [VOICING[suffix], HARMONY[suffix]].filter(Boolean).map((s) => m + s));
  }
}

console.log(`${passed} of ${checked} attested choices match the corpus.`);
if (failures.length) { console.log(failures.join('\n')); process.exitCode = 1; }
