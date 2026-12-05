# @uyghurcommunity/intl

Uyghur message formatting for apps. Inserted values take the right suffix,
lists are joined the Uyghur way, and numbers can be written as words.

```sh
npm install @uyghurcommunity/intl
```

```js
import { formatMessage } from '@uyghurcommunity/intl';

formatMessage('{folder, noun, dative} ساقلاندى', { folder: 'ھۆججەتلەر' });
// ھۆججەتلەرگە ساقلاندى
formatMessage('{folder, noun, dative} ساقلاندى', { folder: 'رەسىملەر' });
// رەسىملەرگە ساقلاندى
formatMessage('{city, noun, locative} {n} كىشى ياشايدۇ', { city: 'قەشقەر', n: 1234567 });
// قەشقەردە 1,234,567 كىشى ياشايدۇ
formatMessage('{items, list} سېتىۋېلىندى', { items: ['ئالما', 'ئۈزۈم', 'نەشپۈت'] });
// ئالما، ئۈزۈم ۋە نەشپۈت سېتىۋېلىندى
```

## Why

A Uyghur sentence cannot leave a value bare and glue on a fixed suffix: the
suffix of «{folder}» depends on the folder's name: ھۆججەتلەرگە but
ئارخىپلارغا, مەكتەپكە but تاغقا. English-style message templates can't
express that. The platform's `Intl.ListFormat` has no Uyghur data either, and
returns «ئالما, ئۈزۈم, and نەشپۈت».

This package uses the standard ICU message syntax, which translation tools already
understand, and adds a `noun` argument type. The suffix rules come from
[@uyghurcommunity/grammar](https://github.com/UyghurCommunity/uyghur-grammar).

## Messages

All ICU basics work: `{name}`, `{n, number}`, `{n, number, integer|percent}`,
`{d, date|time, short|medium|long|full}`, `plural` and `selectordinal` (with `=N`,
`offset:` and `#`), `select`, and apostrophe quoting (`'{'` for a literal brace,
`''` for an apostrophe).

Uyghur additions:

| Argument | Example value | Result |
| --- | --- | --- |
| `{x, noun, dative}` | ئۆي | ئۆيگە |
| `{x, noun, plural 1pl dative}` | كىتاب | كىتابلىرىمىزغا |
| `{x, list}` / `{x, list, or}` | [ئالما، ئۈزۈم] | ئالما ۋە ئۈزۈم / ئالما ياكى ئۈزۈم |
| `{n, spellout}` | 2026 | ئىككى مىڭ يىگىرمە ئالتە |
| `{n, ordinal}` / `{n, ordinal, words}` | 6 | 6- / ئالتىنچى |

Any argument's style can end with suffix words:
- `plural`;
- a possessor: `1sg` `2sg` `2sg-formal` `3` `1pl` `2pl`;
- a case: `genitive` `accusative` `dative` `locative` `ablative` `similitude` `equative`;
- `back` or `front` to force harmony.

For example, `{n, spellout, dative}` gives ئىككى مىڭ يىگىرمە ئالتىگە.

### How values take a suffix

The suffix joins the value's last word:

- **A Uyghur word** is inflected by the grammar rules: قەشقەر → قەشقەرگە, 5-دېكابىر → 5-دېكابىردا.
- **Digits** take the suffix of the word they are read with, after a space:
  100 is read يۈز, so 100 دىن; 2026 ends in ئالتە, so 2026 گە. Set `numberJoiner: '-'` for 100-دىن.
- **A word in another script** (GitHub, Dropbox) doesn't show its
  pronunciation. It gets a plural or case suffix after a space, in back harmony,
  and the choice is reported as uncertain. Possessives on such words are refused;
  write the possessive in the message instead.

Values containing left-to-right letters, and signed numbers, are wrapped in Unicode
isolates (FSI…PDI). A Latin name then doesn't reorder the sentence around it, and
−5 keeps its minus on the left instead of displaying as 5−. Set `isolate: 'never'`
to turn this off, or `'always'` to isolate every value.

## A catalog

```js
import { createIntl } from '@uyghurcommunity/intl';

const intl = createIntl({
  messages: {
    saved: '{folder, noun, dative} ساقلاندى',
    unread: '{n, plural, =0 {يېڭى ئۇچۇر يوق} other {# يېڭى ئۇچۇر}}',
  },
  timeZone: 'Asia/Urumqi',
  onUncertain: ({ id, argument, note }) => console.warn(id, argument, note),
});

intl.t('saved', { folder: 'ھۆججەتلەر' }); // ھۆججەتلەرگە ساقلاندى
intl.t('unread', { n: 0 });               // يېڭى ئۇچۇر يوق
```

Every message is parsed when the catalog is created, so a syntax error fails at
start-up with the message id and position.

## Other functions

| Function | Example |
| --- | --- |
| `formatList(items, { type, case })` | `formatList(['قەشقەر', 'خوتەن'], { type: 'or', case: 'dative' })` → قەشقەر ياكى خوتەنگە |
| `inflectValue(value, options)` | `inflectValue('2026-يىل', { possessor: '3', case: 'locative' })` → 2026-يىلىدا |
| `spellNumber(n, { explicitOne })` | `spellNumber(2.5)` → ئىككى پۈتۈن ئوندىن بەش |
| `spellOrdinal(n)` | `spellOrdinal(21)` → يىگىرمە بىرىنچى |
| `ordinal(n)` | `ordinal(5)` → 5- |
| `formatMessageDetailed`, `formatListDetailed`, `inflectValueDetailed` | also return `uncertain` |

Numbers and dates use the platform's `Intl` with the `ug` locale, which
supports them well: «5-دېكابىر، 2026», «3 سائەتتىن كېيىن».

## Accuracy and review

- `npm run validate` checks the number words, ordinals and month names against
  the Uyghur Wikipedia word list (a development dependency only). All 150
  attested choices match. For example, ئالتىنچى 107 / ئالتەنچى 0 and دېكابىردا 16 / دېكابىردە 0.
- For nouns, accuracy is that of
  [@uyghurcommunity/grammar](https://github.com/UyghurCommunity/uyghur-grammar#accuracy).
- **Not yet reviewed by a native-speaker linguist.** The least certain choices are:
  - the space between digits and their suffix (100 دىن);
  - يۈز and مىڭ without بىر (use `explicitOne` for بىر يۈز);
  - مىنۇس for negative numbers;
  - suffixes on Latin-script words.

  Corrections are welcome as issues.

## License

MIT
