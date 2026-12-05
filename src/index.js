/**
 * @uyghurcommunity/intl — Uyghur message formatting.
 *
 *   formatMessage('{folder, noun, dative} ساقلاندى', { folder: 'ھۆججەتلەر' })
 *   // → 'ھۆججەتلەرگە ساقلاندى'
 *
 * Inserted values take the right suffix (vowel harmony, voicing, vowel raising,
 * via @uyghurcommunity/grammar), lists are joined the Uyghur way, and numbers
 * can be written as words. Numbers and dates are formatted by the platform's
 * Intl with the 'ug' locale.
 */
import { formatMessageDetailed, parseMessage } from './message.js';
import { formatList } from './list.js';
import { inflectValue } from './inflect-value.js';
import { ordinal, spellNumber, spellOrdinal } from './numbers.js';

export { formatMessage, formatMessageDetailed, parseMessage, MessageSyntaxError } from './message.js';
export { formatList, formatListDetailed } from './list.js';
export { inflectValue, inflectValueDetailed, isolate, FSI, PDI } from './inflect-value.js';
export { spellNumber, spellOrdinal, ordinal } from './numbers.js';

/**
 * A translator bound to a catalog of messages. Every message is parsed up
 * front, so a syntax error in the catalog fails at start-up, not when the
 * message is first shown.
 *
 * @param {{ messages?: Record<string, string>, isolate?: 'auto'|'always'|'never', numberJoiner?: string,
 *           timeZone?: string, onUncertain?: (info: { id?: string, argument: string, note: string }) => void }} [options]
 */
export function createIntl({ messages = {}, onUncertain, ...formatOptions } = {}) {
  for (const [id, message] of Object.entries(messages)) {
    try { parseMessage(message); } catch (error) { error.message = `Message "${id}": ${error.message}`; throw error; }
  }
  const report = (id, result) => {
    if (onUncertain) for (const item of result.uncertain) onUncertain({ id, ...item });
    return result.text;
  };
  return Object.freeze({
    /** Format the catalog message `id`. */
    t(id, values) {
      if (!Object.hasOwn(messages, id)) throw new ReferenceError(`No message "${id}".`);
      return report(id, formatMessageDetailed(messages[id], values, formatOptions));
    },
    /** Format a message that is not in the catalog. */
    format(message, values) {
      return report(undefined, formatMessageDetailed(message, values, formatOptions));
    },
    has: (id) => Object.hasOwn(messages, id),
    list: (items, options) => formatList(items, { isolate: formatOptions.isolate, ...options }),
    number: (value, options) => new Intl.NumberFormat('ug', options).format(value),
    date: (value, options) => new Intl.DateTimeFormat('ug', { timeZone: formatOptions.timeZone, ...options }).format(value),
    inflect: (value, options) => inflectValue(value, { isolate: formatOptions.isolate, numberJoiner: formatOptions.numberJoiner, ...options }),
    spellNumber,
    spellOrdinal,
    ordinal,
  });
}

