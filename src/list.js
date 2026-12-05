import { inflectValueDetailed, isolate } from './inflect-value.js';

const CONJUNCTIONS = Object.freeze({ and: 'ۋە', or: 'ياكى' });

/**
 * Join items the Uyghur way: «ئالما، ئۈزۈم ۋە نەشپۈت». The built-in
 * Intl.ListFormat has no Uyghur data and falls back to English ("and").
 *
 * @param {Iterable<string|number>} items
 * @param {object} [options]
 * @param {'and'|'or'|'unit'} [options.type]  'unit' joins with commas only.
 * @param {string} [options.case]  a case suffix for the whole list. Uyghur puts it
 *   on the last item only: «ئالما ۋە ئۈزۈمنى».
 * @param {'auto'|'always'|'never'} [options.isolate]
 */
export function formatListDetailed(items, { type = 'and', isolate: isolateMode = 'auto', ...grammar } = {}) {
  const list = [...items].map(String);
  if (type !== 'unit' && !Object.hasOwn(CONJUNCTIONS, type)) throw new TypeError('type must be "and", "or" or "unit".');
  if (list.length === 0) return { text: '', uncertain: [] };
  const last = inflectValueDetailed(list.at(-1), { ...grammar, isolate: isolateMode });
  const rest = list.slice(0, -1).map((item) => isolate(item, isolateMode));
  if (rest.length === 0) return last;
  const text = type === 'unit'
    ? [...rest, last.text].join('، ')
    : `${rest.join('، ')} ${CONJUNCTIONS[type]} ${last.text}`;
  return { text, uncertain: last.uncertain };
}

export function formatList(items, options) {
  return formatListDetailed(items, options).text;
}
