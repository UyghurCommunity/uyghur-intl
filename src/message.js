import { CASES, POSSESSORS } from '@uyghurcommunity/grammar';
import { inflectValueDetailed, isolate } from './inflect-value.js';
import { formatListDetailed } from './list.js';
import { ordinal, spellNumber, spellOrdinal } from './numbers.js';

/**
 * A small ICU MessageFormat implementation for Uyghur.
 *
 * Supported: {name}, {n, number[, integer|percent]}, {d, date|time[, short|medium|long|full]},
 * {n, plural, …}, {n, selectordinal, …} (with =N, offset: and #), {x, select, …},
 * and quoting with apostrophes, as in ICU. Uyghur additions:
 *   {x, noun, <suffixes>}            «{folder, noun, dative}» → «ھۆججەتلەرگە»
 *   {items, list[, and|or|unit]}      «ئالما، ئۈزۈم ۋە نەشپۈت»
 *   {n, spellout}                     2026 → «ئىككى مىڭ يىگىرمە ئالتە»
 *   {n, ordinal[, words]}             5 → «5-» or «بەشىنچى»
 * Any argument's style may end with suffix words — plural, a possessor
 * (1sg 2sg 2sg-formal 3 1pl 2pl), a case (genitive accusative dative locative
 * ablative similitude equative), or back/front to force harmony:
 *   «{when, date, long locative}» → «5-دېكابىر، 2026 دە».
 */

const SUFFIX_WORDS = new Set(['plural', 'back', 'front', ...POSSESSORS, ...CASES]);
const STYLED = new Set(['number', 'date', 'time', 'noun', 'list', 'spellout', 'ordinal']);
const CHOICE = new Set(['plural', 'selectordinal', 'select']);

class MessageSyntaxError extends SyntaxError {
  constructor(message, source, index) {
    super(`${message} at position ${index} in ${JSON.stringify(source)}`);
    this.name = 'MessageSyntaxError';
    this.index = index;
  }
}

/** Parse a message into nodes. Exported so tools can validate message catalogs. */
export function parseMessage(source) {
  if (typeof source !== 'string') throw new TypeError('A message must be a string.');
  let i = 0;
  const fail = (what) => { throw new MessageSyntaxError(what, source, i); };
  const skipSpace = () => { while (i < source.length && /\s/.test(source[i])) i++; };
  const readWord = () => {
    skipSpace();
    const start = i;
    while (i < source.length && !/[\s,{}#']/.test(source[i])) i++;
    return source.slice(start, i);
  };

  function parseNodes(inChoice, inPlural) {
    const nodes = [];
    let text = '';
    const flush = () => { if (text) { nodes.push({ type: 'text', value: text }); text = ''; } };
    while (i < source.length) {
      const ch = source[i];
      if (ch === "'") {
        const next = source[i + 1];
        if (next === "'") { text += "'"; i += 2; continue; }
        if (next === '{' || next === '}' || next === '|' || (inPlural && next === '#')) {
          i++;
          while (i < source.length) {
            if (source[i] === "'") {
              if (source[i + 1] === "'") { text += "'"; i += 2; continue; }
              i++;
              break;
            }
            text += source[i++];
          }
          continue;
        }
        text += ch; i++; continue;
      }
      if (ch === '{') { flush(); nodes.push(parseArgument()); continue; }
      if (ch === '}') {
        if (inChoice) break;
        fail('Unmatched "}"');
      }
      if (ch === '#' && inPlural) { flush(); nodes.push({ type: 'pound' }); i++; continue; }
      text += ch; i++;
    }
    flush();
    return nodes;
  }

  function parseArgument() {
    i++; // {
    const name = readWord();
    if (!name) fail('Expected an argument name');
    skipSpace();
    if (source[i] === '}') { i++; return { type: 'argument', name, format: 'none', style: '' }; }
    if (source[i] !== ',') fail(`Expected "," or "}" after "${name}"`);
    i++;
    const format = readWord();
    if (!STYLED.has(format) && !CHOICE.has(format)) fail(`Unknown argument type "${format}"`);
    skipSpace();
    if (CHOICE.has(format)) {
      if (source[i] !== ',') fail(`"${format}" needs options`);
      i++;
      return parseChoice(name, format);
    }
    let style = '';
    if (source[i] === ',') {
      i++;
      const start = i;
      while (i < source.length && source[i] !== '}') {
        if (source[i] === '{') fail('Unexpected "{" in an argument style');
        i++;
      }
      style = source.slice(start, i).trim();
    }
    if (source[i] !== '}') fail(`Expected "}" to close "${name}"`);
    i++;
    return { type: 'argument', name, format, style };
  }

  function parseChoice(name, format) {
    const options = new Map();
    let offset = 0;
    for (;;) {
      skipSpace();
      if (source[i] === '}') { i++; break; }
      if (i >= source.length) fail(`Unclosed "${name}"`);
      const key = readWord();
      if (/^offset(:|$)/.test(key)) {
        if (format === 'select') fail('"offset" is only allowed in plural');
        let value = key.slice('offset'.length);
        if (!value) { skipSpace(); if (source[i] !== ':') fail('Expected ":" after "offset"'); i++; }
        value = value ? value.slice(1) : '';
        if (!value) value = readWord();
        if (!/^\d+$/.test(value)) fail('"offset" needs a whole number');
        if (options.size) fail('"offset" must come before the choices');
        offset = Number(value);
        continue;
      }
      if (!key) fail('Expected a choice key');
      if (format !== 'select' && !/^(=\d+(\.\d+)?|zero|one|two|few|many|other)$/.test(key)) fail(`Invalid ${format} key "${key}"`);
      skipSpace();
      if (source[i] !== '{') fail(`Expected "{" after "${key}"`);
      i++;
      const message = parseNodes(true, format !== 'select');
      if (source[i] !== '}') fail(`Unclosed choice "${key}"`);
      i++;
      if (options.has(key)) fail(`Duplicate choice "${key}"`);
      options.set(key, message);
    }
    if (!options.has('other')) fail(`"${name}" needs an "other" choice`);
    return { type: 'choice', name, format, offset, options };
  }

  const nodes = parseNodes(false, false);
  if (i < source.length) fail('Unexpected text');
  return nodes;
}

/** Split a style into its format part and the suffix words at its end. */
function splitStyle(style) {
  const words = style.split(/\s+/).filter(Boolean);
  const grammar = {};
  const rest = [];
  for (const word of words) {
    if (!SUFFIX_WORDS.has(word)) { rest.push(word); continue; }
    if (word === 'plural') grammar.plural = true;
    else if (word === 'back' || word === 'front') grammar.harmony = word;
    else if (POSSESSORS.includes(word)) grammar.possessor = word;
    else grammar.case = word;
  }
  return { formatStyle: rest.join(' '), grammar };
}

const numberFormats = new Map();
const numberFormat = (style) => {
  if (!numberFormats.has(style)) {
    const options = { integer: { maximumFractionDigits: 0 }, percent: { style: 'percent' }, '': {} }[style];
    if (!options) throw new TypeError(`Unknown number style "${style}". Use integer or percent.`);
    numberFormats.set(style, new Intl.NumberFormat('ug', options));
  }
  return numberFormats.get(style);
};
const dateStyles = new Set(['short', 'medium', 'long', 'full']);

function toDate(value, name) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) throw new TypeError(`"${name}" is not a valid date.`);
  return date;
}

function toNumber(value, name) {
  const n = typeof value === 'bigint' ? Number(value) : Number(value);
  if (typeof value === 'string' && value.trim() === '' || Number.isNaN(n)) throw new TypeError(`"${name}" is not a number.`);
  return n;
}

function formatNodes(nodes, values, settings, state) {
  let out = '';
  for (const node of nodes) {
    if (node.type === 'text') { out += node.value; continue; }
    if (node.type === 'pound') { out += numberFormat('').format(state.pound); continue; }
    if (!Object.hasOwn(values, node.name)) throw new ReferenceError(`No value for "${node.name}".`);
    const value = values[node.name];
    if (node.type === 'choice') { out += formatChoice(node, value, values, settings, state); continue; }
    out += formatArgument(node, value, settings, state);
  }
  return out;
}

function formatChoice(node, value, values, settings, state) {
  let key = 'other';
  let pound = state.pound;
  if (node.format === 'select') {
    key = node.options.has(String(value)) ? String(value) : 'other';
  } else {
    const n = toNumber(value, node.name);
    pound = n - node.offset;
    if (node.options.has(`=${n}`)) key = `=${n}`;
    else {
      const rules = new Intl.PluralRules('ug', { type: node.format === 'selectordinal' ? 'ordinal' : 'cardinal' });
      const category = rules.select(pound);
      if (node.options.has(category)) key = category;
    }
  }
  return formatNodes(node.options.get(key), values, settings, { ...state, pound });
}

function formatArgument(node, value, settings, state) {
  const { formatStyle, grammar } = splitStyle(node.style);
  if (node.format === 'noun' && formatStyle) throw new TypeError(`Unknown suffix word "${formatStyle}" in {${node.name}, noun, …}.`);
  const options = { ...grammar, isolate: settings.isolate, numberJoiner: settings.numberJoiner };
  let detailed;
  switch (node.format) {
    case 'none':
    case 'noun': {
      const text = value instanceof Date ? new Intl.DateTimeFormat('ug', { dateStyle: 'medium', timeZone: settings.timeZone }).format(value)
        : typeof value === 'number' || typeof value === 'bigint' ? numberFormat('').format(value) : String(value);
      detailed = inflectValueDetailed(text, options);
      break;
    }
    case 'number':
      detailed = inflectValueDetailed(numberFormat(formatStyle).format(toNumber(value, node.name)), options);
      break;
    case 'date':
    case 'time': {
      const style = formatStyle || 'medium';
      if (!dateStyles.has(style)) throw new TypeError(`Unknown ${node.format} style "${style}". Use short, medium, long or full.`);
      const text = new Intl.DateTimeFormat('ug', { [`${node.format}Style`]: style, timeZone: settings.timeZone }).format(toDate(value, node.name));
      detailed = inflectValueDetailed(text, options);
      break;
    }
    case 'list':
      if (!value || typeof value[Symbol.iterator] !== 'function' || typeof value === 'string') throw new TypeError(`"${node.name}" must be a list.`);
      detailed = formatListDetailed(value, { ...options, type: formatStyle || 'and' });
      break;
    case 'spellout':
      if (formatStyle) throw new TypeError(`Unknown spellout style "${formatStyle}".`);
      detailed = inflectValueDetailed(spellNumber(value), options);
      break;
    case 'ordinal':
      if (formatStyle && formatStyle !== 'words' && formatStyle !== 'digits') throw new TypeError('ordinal style must be "digits" or "words".');
      if (formatStyle === 'words') detailed = inflectValueDetailed(spellOrdinal(value), options);
      else {
        if (Object.keys(grammar).length) throw new TypeError('Digit ordinals (5-) take their suffix in the message: write {n, ordinal}سىنىپقا.');
        detailed = { text: ordinal(value), uncertain: [] };
      }
      break;
    default:
      throw new TypeError(`Unknown argument type "${node.format}".`);
  }
  for (const note of detailed.uncertain) state.uncertain.push({ argument: node.name, note });
  return detailed.text;
}

const cache = new Map();
function compiled(message) {
  let nodes = cache.get(message);
  if (!nodes) {
    nodes = parseMessage(message);
    if (cache.size > 500) cache.clear();
    cache.set(message, nodes);
  }
  return nodes;
}

/**
 * Format a message and report any suffix choice that could not be made with confidence.
 *
 * @param {string} message
 * @param {Record<string, unknown>} [values]
 * @param {{ isolate?: 'auto'|'always'|'never', numberJoiner?: string, timeZone?: string }} [options]
 * @returns {{ text: string, uncertain: { argument: string, note: string }[] }}
 */
export function formatMessageDetailed(message, values = {}, { isolate: isolateMode = 'auto', numberJoiner = ' ', timeZone } = {}) {
  const state = { pound: 0, uncertain: [] };
  const text = formatNodes(compiled(message), values ?? {}, { isolate: isolateMode, numberJoiner, timeZone }, state);
  return { text, uncertain: state.uncertain };
}

/** Format a message: formatMessage('{folder, noun, dative} ساقلاندى', { folder: 'ھۆججەتلەر' }). */
export function formatMessage(message, values, options) {
  return formatMessageDetailed(message, values, options).text;
}

export { MessageSyntaxError, isolate };
