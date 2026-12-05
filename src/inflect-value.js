import { inflectNoun } from '@uyghurcommunity/grammar';
import { lastNumberWord } from './numbers.js';

// Arabic-script letters, without the Arabic-Indic digits (U+0660–0669, U+06F0–06F9) and punctuation.
const ARABIC_LETTER = /[\u0621-\u064A\u066E-\u06D3\u06D5\u06E5\u06E6\u06EE\u06EF\u06FA-\u06FC\uFB50-\uFDFF\uFE70-\uFEFF]/;
const LTR_LETTER = /[A-Za-z\u00C0-\u024F\u0370-\u03FF\u0400-\u04FF]/;
const DIGIT = /[0-9٠-٩۰-۹]/;
// A sign directly before a digit: in right-to-left text, the bidi algorithm puts the
// minus of «-5» on the far side of the digits (it displays as «5-»), unless the number is isolated.
const SIGNED_NUMBER = /(^|[^0-9٠-٩۰-۹])[-+\u2212][0-9٠-٩۰-۹]/;
const CLOSING = /[)\]»"'”’]+$/;

/**
 * Split text into [head, lastWord, closing]: the last word is the trailing run
 * of Arabic-script letters, of digits (with grouping and decimal marks), or of
 * any other non-space characters.
 */
function splitTail(text) {
  const closing = CLOSING.exec(text)?.[0] ?? '';
  const body = text.slice(0, text.length - closing.length);
  let i = body.length;
  const last = body[i - 1] ?? '';
  if (ARABIC_LETTER.test(last)) {
    while (i > 0 && (ARABIC_LETTER.test(body[i - 1]) || body[i - 1] === '\u200C')) i--;
  } else if (DIGIT.test(last)) {
    while (i > 0 && (DIGIT.test(body[i - 1]) || (/[.,٬٫]/.test(body[i - 1]) && DIGIT.test(body[i - 2] ?? '')))) i--;
  } else {
    while (i > 0 && !/\s/.test(body[i - 1])) i--;
  }
  return [body.slice(0, i), body.slice(i), closing];
}

const toAsciiDigits = (text) => text
  .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
  .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06F0));

/** First Strong Isolate / Pop Directional Isolate. */
export const FSI = '⁨';
export const PDI = '⁩';

/**
 * Wrap text in Unicode bidi isolates when it would otherwise be reordered
 * inside a Uyghur sentence: text with left-to-right letters (a Latin name, a
 * URL), and signed numbers, whose minus sign would otherwise show on the
 * wrong side (-5 displayed as 5-).
 *
 * @param {string} text
 * @param {'auto'|'always'|'never'} [mode]
 */
export function isolate(text, mode = 'auto') {
  if (mode === 'never' || text === '') return text;
  if (mode === 'always' || LTR_LETTER.test(text) || SIGNED_NUMBER.test(text)) return `${FSI}${text}${PDI}`;
  return text;
}

/**
 * Add plural, possessive and case suffixes to a value that is inserted into a
 * sentence: a name, a file name, a number, a formatted date. The suffix joins
 * the value's last word.
 *
 * - A Uyghur last word is inflected by @uyghurcommunity/grammar: «ئۆي» → «ئۆيدە».
 * - Digits take the suffix of the word they are read with, after `numberJoiner`
 *   (a space by default): 100 is read يۈز, so «100 دىن»; 2026 ends in ئالتە, so «2026 گە».
 * - A last word in another script (a Latin product name, a code) does not show
 *   its harmony in spelling. It takes plural and case suffixes only, written
 *   after a space in back harmony, and the choice is reported as uncertain.
 *   Pass { harmony } when you know better. Possessives on such words are refused:
 *   write the possessive in the message instead.
 *
 * @param {string|number} value
 * @param {object} [options]  grammar options (plural, possessor, case, harmony, raise),
 *   plus `numberJoiner` (default ' ') and `isolate` ('auto' | 'always' | 'never').
 * @returns {{ text: string, uncertain: string[] }}
 */
export function inflectValueDetailed(value, { numberJoiner = ' ', isolate: isolateMode = 'auto', ...grammar } = {}) {
  const text = String(value).trimEnd();
  if (!grammar.plural && !grammar.possessor && !grammar.case) return { text: isolate(text, isolateMode), uncertain: [] };
  const [head, word, closing] = splitTail(text);
  if (!word) throw new TypeError(`Cannot add a suffix to ${JSON.stringify(text)}: it has no final word.`);

  if (ARABIC_LETTER.test(word[0])) {
    const r = inflectNoun(word, grammar);
    return { text: isolate(head + r.form + closing, isolateMode), uncertain: r.uncertain };
  }

  if (DIGIT.test(word[0])) {
    // Read the number as words to find the harmony and voicing of its suffixes.
    const digits = toAsciiDigits(word).replace(/[,٬]/g, '').replace('٫', '.');
    if (!/^\d+(\.\d+)?$/.test(digits)) throw new TypeError(`Cannot read ${JSON.stringify(word)} as a number.`);
    const r = inflectNoun(lastNumberWord(digits), grammar);
    const suffix = r.parts.slice(1).join('');
    return { text: `${isolate(head + word, isolateMode)}${numberJoiner}${suffix}${closing}`, uncertain: r.uncertain };
  }

  if (grammar.possessor) {
    throw new TypeError(`Cannot add a possessive suffix to ${JSON.stringify(word)}: its pronunciation is unknown. Write the possessive in the message instead.`);
  }
  // A stand-in stem ending in a voiced consonant (ر) and has the requested harmony gives the plain suffix forms.
  const back = (grammar.harmony ?? 'back') === 'back';
  const r = inflectNoun(back ? 'ئار' : 'ئەر', { plural: grammar.plural, case: grammar.case, harmony: back ? 'back' : 'front' });
  const suffix = r.parts.slice(1).join('');
  const uncertain = grammar.harmony ? [] : [`harmony: cannot tell from ${JSON.stringify(word)}; used back. Pass { harmony } to override`];
  return { text: `${isolate(head + word + closing, isolateMode)} ${suffix}`, uncertain };
}

/** Like inflectValueDetailed, returning only the text. */
export function inflectValue(value, options) {
  return inflectValueDetailed(value, options).text;
}
