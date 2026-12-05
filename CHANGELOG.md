# Changelog

## 0.1.1

- Signed numbers are now bidi-isolated in `'auto'` mode. In right-to-left text, the minus of «-5» otherwise displays on the far side of the digits («5-»). Found by rendering the uyghur-ui Lab demo in Chromium.
- Fixed a doc comment example: the locative of ئۆي is ئۆيدە.

## 0.1.0

First release.
- ICU message formatting with a `noun` argument type and suffix words on any argument.
- Uyghur lists (ۋە، ياكى).
- Number words and ordinals.
- Suffixes on numbers and Latin-script values.
- Bidi isolation.
- `createIntl` catalogs that are checked at start-up.
