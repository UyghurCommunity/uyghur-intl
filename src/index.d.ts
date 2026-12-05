import type { Case, Harmony, Possessor } from '@uyghurcommunity/grammar';

export type IsolateMode = 'auto' | 'always' | 'never';

export interface SuffixOptions {
  plural?: boolean;
  possessor?: Possessor;
  case?: Case;
  /** Force the vowel-harmony class. */
  harmony?: Harmony;
  /** Force (true) or block (false) raising of the last ا/ە. */
  raise?: boolean;
}

export interface ValueOptions extends SuffixOptions {
  /** Between digits and their suffix. Default ' ' («100 دىن»). */
  numberJoiner?: string;
  /** Wrap values with left-to-right letters in Unicode isolates. Default 'auto'. */
  isolate?: IsolateMode;
}

export interface Detailed {
  text: string;
  /** Suffix choices that could not be made with confidence. */
  uncertain: string[];
}

export interface FormatOptions {
  isolate?: IsolateMode;
  numberJoiner?: string;
  /** Time zone for dates, e.g. 'Asia/Urumqi'. Defaults to the runtime's. */
  timeZone?: string;
}

export interface UncertainArgument {
  argument: string;
  note: string;
}

export type MessageValues = Record<string, unknown>;

export function formatMessage(message: string, values?: MessageValues, options?: FormatOptions): string;
export function formatMessageDetailed(message: string, values?: MessageValues, options?: FormatOptions): { text: string; uncertain: UncertainArgument[] };
export function parseMessage(message: string): unknown[];
export class MessageSyntaxError extends SyntaxError {
  /** Position in the message where parsing failed. */
  index: number;
}

export interface ListOptions extends ValueOptions {
  /** 'and' (ۋە), 'or' (ياكى) or 'unit' (commas only). Default 'and'. */
  type?: 'and' | 'or' | 'unit';
}
export function formatList(items: Iterable<string | number>, options?: ListOptions): string;
export function formatListDetailed(items: Iterable<string | number>, options?: ListOptions): Detailed;

export function inflectValue(value: string | number, options?: ValueOptions): string;
export function inflectValueDetailed(value: string | number, options?: ValueOptions): Detailed;
export function isolate(text: string, mode?: IsolateMode): string;
export const FSI: '⁨';
export const PDI: '⁩';

export function spellNumber(value: number | bigint | string, options?: { explicitOne?: boolean }): string;
export function spellOrdinal(value: number | bigint | string, options?: { explicitOne?: boolean }): string;
export function ordinal(value: number | bigint | string): string;

export interface IntlOptions extends FormatOptions {
  messages?: Record<string, string>;
  onUncertain?: (info: { id?: string; argument: string; note: string }) => void;
}
export interface UyghurIntl {
  t(id: string, values?: MessageValues): string;
  format(message: string, values?: MessageValues): string;
  has(id: string): boolean;
  list(items: Iterable<string | number>, options?: ListOptions): string;
  number(value: number | bigint, options?: Intl.NumberFormatOptions): string;
  date(value: Date | number, options?: Intl.DateTimeFormatOptions): string;
  inflect(value: string | number, options?: ValueOptions): string;
  spellNumber: typeof spellNumber;
  spellOrdinal: typeof spellOrdinal;
  ordinal: typeof ordinal;
}
export function createIntl(options?: IntlOptions): UyghurIntl;
