/**
 * Uyghur number words. Ordinal endings and the number words' suffix forms were
 * checked against the Uyghur Wikipedia word list: بىرىنچى 1381، ئالتىنچى 107
 * (ئالتەنچى 0)، ئىككىگە 132، مىڭغا 67، بەشكە 7، ئەللىككە 6.
 */

const ONES = ['نۆل', 'بىر', 'ئىككى', 'ئۈچ', 'تۆت', 'بەش', 'ئالتە', 'يەتتە', 'سەككىز', 'توققۇز'];
const TENS = ['', 'ئون', 'يىگىرمە', 'ئوتتۇز', 'قىرىق', 'ئەللىك', 'ئاتمىش', 'يەتمىش', 'سەكسەن', 'توقسان'];
const LIMIT = 1_000_000_000_000_000n;
// Short scale, largest first: 10^12, 10^9, 10^6, 10^3.
const SCALES = [
  [1_000_000_000_000n, 'تىرىليون'],
  [1_000_000_000n, 'مىليارد'],
  [1_000_000n, 'مىليون'],
  [1_000n, 'مىڭ'],
];

function toBigInt(value, name) {
  if (typeof value === 'bigint') return value;
  if (typeof value === 'number' && Number.isSafeInteger(value)) return BigInt(value);
  if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) return BigInt(value.trim());
  throw new TypeError(`${name} needs a whole number (a safe integer, a bigint or a string of digits).`);
}

/** 1–999 as words. `explicitOne` writes بىر يۈز rather than يۈز. */
function below1000(n, explicitOne) {
  const words = [];
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  if (hundreds) words.push(...(hundreds === 1 && !explicitOne ? [] : [ONES[hundreds]]), 'يۈز');
  if (rest >= 10) words.push(TENS[Math.floor(rest / 10)]);
  if (rest % 10) words.push(ONES[rest % 10]);
  return words;
}

function integerWords(n, explicitOne) {
  if (n === 0n) return [ONES[0]];
  const words = [];
  let rest = n;
  for (const [size, name] of SCALES) {
    if (rest < size) continue;
    const count = rest / size;
    rest %= size;
    // يۈز and مىڭ stand alone for one hundred / one thousand; larger scales always take بىر.
    const countWords = count === 1n && name === 'مىڭ' && !explicitOne ? [] : integerWords(count, explicitOne);
    words.push(...countWords, name);
  }
  if (rest > 0n) words.push(...below1000(Number(rest), explicitOne));
  return words;
}

/**
 * A number in words: 2026 → ئىككى مىڭ يىگىرمە ئالتە.
 * Decimals are read as a fraction: 2.5 → ئىككى پۈتۈن ئوندىن بەش.
 *
 * @param {number|bigint|string} value
 * @param {{ explicitOne?: boolean }} [options] explicitOne: بىر يۈز، بىر مىڭ (as on cheques)
 */
export function spellNumber(value, { explicitOne = false } = {}) {
  let text = typeof value === 'number' ? numberToPlainString(value) : String(value).trim();
  if (typeof value === 'bigint') text = value.toString();
  const match = /^(-)?(\d+)(?:\.(\d+))?$/.exec(text);
  if (!match) throw new TypeError(`spellNumber needs a finite number, got ${JSON.stringify(String(value))}.`);
  const [, minus, whole, fraction] = match;
  if (BigInt(whole) >= LIMIT) throw new RangeError('spellNumber supports numbers below one thousand trillion (10^15).');
  const words = integerWords(BigInt(whole), explicitOne);
  const digits = fraction?.replace(/0+$/, '');
  if (digits) {
    const denominator = integerWords(10n ** BigInt(digits.length), false);
    words.push('پۈتۈن', ...denominator.slice(0, -1), `${denominator.at(-1)}دىن`, ...integerWords(BigInt(digits), explicitOne));
  }
  return (minus && (BigInt(whole) !== 0n || digits) ? 'مىنۇس ' : '') + words.join(' ');
}

function numberToPlainString(value) {
  if (!Number.isFinite(value)) throw new TypeError('spellNumber needs a finite number.');
  // Avoid exponent notation (1e21, 1e-7) by going through a fixed-point string.
  const text = String(value);
  if (!/e/i.test(text)) return text;
  return value.toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: 20 });
}

/** The ordinal ending ‑ىنچى/‑نچى added to a word; a final ا/ە becomes ى (ئالتە → ئالتىنچى). */
function ordinalWord(word) {
  if (/[اە]$/.test(word)) return `${word.slice(0, -1)}ىنچى`;
  if (/[ىوۇۆۈې]$/.test(word)) return `${word}نچى`;
  return `${word}ىنچى`;
}

/**
 * A whole number as an ordinal in words: 1 → بىرىنچى، 21 → يىگىرمە بىرىنچى.
 * @param {number|bigint|string} value
 */
export function spellOrdinal(value, options) {
  const n = toBigInt(value, 'spellOrdinal');
  if (n < 1n) throw new RangeError('spellOrdinal needs a number of 1 or more.');
  const words = spellNumber(n, options).split(' ');
  words[words.length - 1] = ordinalWord(words.at(-1));
  return words.join(' ');
}

/**
 * A whole number as an ordinal in digits, the usual written form: 5 → 5-
 * (5-سىنىپ "fifth grade", 3-ئاي "the third month").
 */
export function ordinal(value) {
  const n = toBigInt(value, 'ordinal');
  if (n < 1n) throw new RangeError('ordinal needs a number of 1 or more.');
  return `${n}-`;
}

/** The last word a number is read with: 2026 → ئالتە, 1000 → مىڭ, 2.5 → بەش. Used to choose its suffixes. */
export function lastNumberWord(value) {
  return spellNumber(value).split(' ').at(-1).replace(/دىن$/, '');
}
