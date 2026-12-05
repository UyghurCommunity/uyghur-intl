import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createIntl, formatList, formatMessage, formatMessageDetailed, inflectValue, inflectValueDetailed,
  isolate, MessageSyntaxError, ordinal, parseMessage, spellNumber, spellOrdinal, FSI, PDI,
} from '../src/index.js';

const plain = { isolate: 'never' };
const december5 = new Date(Date.UTC(2026, 11, 5, 14, 30));

test('number words', () => {
  const expected = {
    0: 'نۆل', 7: 'يەتتە', 15: 'ئون بەش', 21: 'يىگىرمە بىر', 100: 'يۈز', 110: 'يۈز ئون',
    999: 'توققۇز يۈز توقسان توققۇز', 1000: 'مىڭ', 2026: 'ئىككى مىڭ يىگىرمە ئالتە', 100000: 'يۈز مىڭ',
    1000000: 'بىر مىليون', 2500000: 'ئىككى مىليون بەش يۈز مىڭ', '-5': 'مىنۇس بەش',
    2.5: 'ئىككى پۈتۈن ئوندىن بەش', 3.14: 'ئۈچ پۈتۈن يۈزدىن ئون تۆت',
  };
  for (const [n, words] of Object.entries(expected)) assert.equal(spellNumber(Number(n)), words, n);
  assert.equal(spellNumber(12345678901234n), 'ئون ئىككى تىرىليون ئۈچ يۈز قىرىق بەش مىليارد ئالتە يۈز يەتمىش سەككىز مىليون توققۇز يۈز بىر مىڭ ئىككى يۈز ئوتتۇز تۆت');
  assert.equal(spellNumber(1100, { explicitOne: true }), 'بىر مىڭ بىر يۈز');
  assert.throws(() => spellNumber(1e21), RangeError);
  assert.throws(() => spellNumber(NaN), TypeError);
});

test('ordinals, as attested in Uyghur Wikipedia', () => {
  // بىرىنچى 1381، ئىككىنچى 1784، ئالتىنچى 107 (ئالتەنچى 0)، يىگىرمىنچى 5
  assert.deepEqual([1, 2, 3, 6, 7, 9, 10, 20].map((n) => spellOrdinal(n)),
    ['بىرىنچى', 'ئىككىنچى', 'ئۈچىنچى', 'ئالتىنچى', 'يەتتىنچى', 'توققۇزىنچى', 'ئونىنچى', 'يىگىرمىنچى']);
  assert.equal(spellOrdinal(21), 'يىگىرمە بىرىنچى');
  assert.equal(ordinal(5), '5-');
  assert.throws(() => ordinal(0), RangeError);
});

test('values take the suffix of their last word', () => {
  const cases = [
    ['ئۆي', { case: 'locative' }, 'ئۆيدە'],
    ['مەكتەپ', { possessor: '3' }, 'مەكتىپى'],
    ['5-دېكابىر', { case: 'locative' }, '5-دېكابىردا'], // دېكابىردا 16 / دېكابىردە 0
    ['2026-يىل', { possessor: '3', case: 'locative' }, '2026-يىلىدا'],
    ['(قەشقەر)', { case: 'dative' }, '(قەشقەرگە)'],
    ['«ئانا تىل»', { case: 'accusative' }, '«ئانا تىلنى»'],
  ];
  for (const [value, options, expected] of cases) assert.equal(inflectValue(value, { ...options, ...plain }), expected, value);
});

test('numbers take the suffix of the word they are read with', () => {
  // ئىككىگە 132، مىڭغا 67، يۈزدىن 47، بەشكە 7
  assert.equal(inflectValue(2, { case: 'dative' }), '2 گە');
  assert.equal(inflectValue('1,000', { case: 'dative' }), '1,000 غا');
  assert.equal(inflectValue(100, { case: 'ablative' }), '100 دىن');
  assert.equal(inflectValue(5, { case: 'dative' }), '5 كە');
  assert.equal(inflectValue(2026, { case: 'dative' }), '2026 گە');
  assert.equal(inflectValue('٣', { case: 'dative' }), '٣ كە');
  assert.equal(inflectValue(100, { case: 'ablative', numberJoiner: '-' }), '100-دىن');
});

test('values in other scripts: isolated, back harmony by default, reported as uncertain', () => {
  const r = inflectValueDetailed('GitHub', { case: 'locative' });
  assert.equal(r.text, `${FSI}GitHub${PDI} دا`);
  assert.equal(r.uncertain.length, 1);
  assert.equal(inflectValue('GitHub', { case: 'locative', harmony: 'front', isolate: 'never' }), 'GitHub دە');
  assert.throws(() => inflectValue('GitHub', { possessor: '3' }), /possessive/);
  assert.equal(isolate('قەشقەر'), 'قەشقەر');
  // A signed number is isolated so its minus stays on the left of the digits in RTL text.
  assert.equal(isolate('-5'), `${FSI}-5${PDI}`);
  assert.equal(isolate('\u22125'), `${FSI}\u22125${PDI}`);
  assert.equal(isolate('5'), '5');
  assert.equal(isolate('2026-يىل'), '2026-يىل');
  assert.equal(formatMessage('ھاۋا {t} گرادۇس', { t: -5 }), `ھاۋا ${FSI}-5${PDI} گرادۇس`);
  assert.equal(formatMessage('{t, noun, ablative}', { t: -5 }), `${FSI}-5${PDI} تىن`);
  assert.equal(formatMessage('{t} گرادۇس', { t: 12 }), '12 گرادۇس');
  assert.equal(isolate('قەشقەر', 'always'), `${FSI}قەشقەر${PDI}`);
});

test('lists are joined the Uyghur way', () => {
  assert.equal(formatList(['ئالما', 'ئۈزۈم', 'نەشپۈت']), 'ئالما، ئۈزۈم ۋە نەشپۈت');
  assert.equal(formatList(['قەشقەر', 'خوتەن'], { type: 'or', case: 'dative' }), 'قەشقەر ياكى خوتەنگە');
  assert.equal(formatList(['ئالما', 'ئۈزۈم'], { type: 'unit' }), 'ئالما، ئۈزۈم');
  assert.equal(formatList([]), '');
  assert.equal(formatList(['ئالما']), 'ئالما');
});

test('messages: noun suffixes, lists, numbers and dates', () => {
  const f = (m, v) => formatMessage(m, v, { ...plain, timeZone: 'UTC' });
  assert.equal(f('{folder, noun, dative} ساقلاندى', { folder: 'ھۆججەتلەر' }), 'ھۆججەتلەرگە ساقلاندى');
  assert.equal(f('{book, noun, plural 1pl dative}', { book: 'كىتاب' }), 'كىتابلىرىمىزغا');
  assert.equal(f('{city, noun, locative} {n} كىشى', { city: 'قەشقەر', n: 1234567 }), 'قەشقەردە 1,234,567 كىشى');
  assert.equal(f('{items, list} سېتىۋېلىندى', { items: ['ئالما', 'ئۈزۈم', 'نەشپۈت'] }), 'ئالما، ئۈزۈم ۋە نەشپۈت سېتىۋېلىندى');
  assert.equal(f('{items, list, or accusative} تاللاڭ', { items: ['قىزىل', 'كۆك'] }), 'قىزىل ياكى كۆكنى تاللاڭ');
  assert.equal(f('{n, spellout, dative} يەتتى', { n: 2026 }), 'ئىككى مىڭ يىگىرمە ئالتىگە يەتتى');
  assert.equal(f('{n, ordinal}سىنىپ، {n, ordinal, words} قېتىم', { n: 6 }), '6-سىنىپ، ئالتىنچى قېتىم');
  assert.equal(f('{p, number, percent}', { p: 0.25 }), '25%');
  // Dates come from the runtime's Intl data, which differs between ICU versions.
  for (const style of ['short', 'long']) {
    assert.equal(f(`{when, date, ${style}}`, { when: december5 }), new Intl.DateTimeFormat('ug', { dateStyle: style, timeZone: 'UTC' }).format(december5));
  }
  assert.equal(f('{n, noun, dative}', { n: 1000 }), '1,000 غا');
});

test('messages: plural, select, offset and quoting follow ICU', () => {
  const f = (m, v) => formatMessage(m, v, plain);
  const unread = '{n, plural, =0 {ئۇچۇر يوق} one {# ئۇچۇر} other {# ئۇچۇر}}';
  assert.equal(f(unread, { n: 0 }), 'ئۇچۇر يوق');
  assert.equal(f(unread, { n: 1200 }), '1,200 ئۇچۇر');
  const others = '{n, plural, offset:1 =0 {ھېچكىم} =1 {{name}} other {{name} ۋە يەنە # كىشى}}';
  assert.equal(f(others, { n: 1, name: 'ئەلى' }), 'ئەلى');
  assert.equal(f(others, { n: 3, name: 'ئەلى' }), 'ئەلى ۋە يەنە 2 كىشى');
  assert.equal(f('{g, select, a {A} other {B}}', { g: 'z' }), 'B');
  assert.equal(f("'{'ئات'}' ۋە it''s", {}), "{ئات} ۋە it's");
  assert.equal(f("{n, plural, other {'#' #}}", { n: 2 }), '# 2');
});

test('syntax errors and missing values are clear', () => {
  for (const bad of ['{a', '{a, plural, one {x}}', '{a, foo}', 'x }', '{a, plural, nine {x} other {y}}']) {
    assert.throws(() => parseMessage(bad), MessageSyntaxError, bad);
  }
  assert.throws(() => formatMessage('{a, noun, nominative}', { a: 'ئۆي' }), /nominative/);
  assert.throws(() => formatMessage('{b}', {}), ReferenceError);
  assert.throws(() => formatMessage('{n, ordinal, dative}', { n: 2 }), /Digit ordinals/);
  assert.throws(() => formatMessage('{d, date, long}', { d: 'not a date' }), /valid date/);
});

test('uncertain choices are reported with the argument name', () => {
  const r = formatMessageDetailed('{site, noun, locative}', { site: 'GitHub' });
  assert.equal(r.uncertain[0].argument, 'site');
});

test('createIntl checks the catalog up front and reports uncertainty', () => {
  assert.throws(() => createIntl({ messages: { bad: '{x' } }), /Message "bad"/);
  const notes = [];
  const intl = createIntl({ messages: { saved: '{folder, noun, dative} ساقلاندى' }, isolate: 'never', onUncertain: (n) => notes.push(n) });
  assert.equal(intl.t('saved', { folder: 'ھۆججەتلەر' }), 'ھۆججەتلەرگە ساقلاندى');
  assert.equal(intl.t('saved', { folder: 'Dropbox' }), 'Dropbox غا ساقلاندى');
  assert.deepEqual(notes.map((n) => [n.id, n.argument]), [['saved', 'folder']]);
  assert.throws(() => intl.t('missing'), ReferenceError);
  assert.equal(intl.has('saved'), true);
  assert.equal(intl.list(['ئالما', 'ئۈزۈم']), 'ئالما ۋە ئۈزۈم');
  assert.equal(intl.inflect('مەكتەپ', { possessor: '3' }), 'مەكتىپى');
});
