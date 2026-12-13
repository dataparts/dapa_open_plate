# Open Plate Naming Specification

## Purpose

Open Plate generates deterministic, human-readable, and machine-parsable filenames from user-facing filenames and structured metadata. Meaningful descriptive words are preserved in full without lossy abbreviation or consonant reduction.

This document is the authoritative naming contract for the repository (Spec Version 3.0). It overrides conflicting examples in older documentation and legacy tests.

## Canonical examples

Input:

`train ticket.pdf` (for 2026-12-18)

Output:

`ticket_train_ENG_2026_12_18.pdf`

Input:

`invoice acme.pdf` (for 2026-11-24)

Output:

`invoice_acme_ENG_2026_11_24.pdf`

## Output structure

`<category>_<clear_full_word_title>[_<creator_or_event>]_<LANG>_<YYYY_MM_DD>.<extension>`

Where:

- `<category>` is a documented category identifier, placed first:
  `ticket`, `invoice`, `report`, `audio`, `image`, `video`, `document`, `archive`, `other`.
- `<clear_full_word_title>` is composed of one or more meaningful title tokens preserved in full and joined by single underscores.
- `[<creator_or_event>]` is an optional descriptor for creators, performers, or events (e.g. `soundarya_sriram_margazhi_festival`).
- `<LANG>` is a 3-letter uppercase language code (e.g. `ENG`, `TAM`, `KOR`, `UND`) placed immediately before the date.
- `<YYYY_MM_DD>` is the logical date field in `YYYY_MM_DD` format.
- `<extension>` is preserved from the source file in lowercase (e.g. `pdf`, `mp3`, `csv`), preceded by a dot, or replaced with `.nakf` when missing.

No separate place, platform, or persona fields are included in generated names. A platform prefix such as `dapa_` is never added.

## Date field

The date field is a single logical date value represented as `YYYY_MM_DD`.

Examples:

- `2026-01-05` -> `2026_01_05`
- `2026-08-11` -> `2026_08_11`
- `2026-11-24` -> `2026_11_24`
- `2026-12-18` -> `2026_12_18`

This field is treated as one logical date field even though it contains underscores when rendered in the filename.

## Document and media categories

Category is determined reliably from:
1. User-provided structured input (`category`), if present and valid.
2. Filename tokens matched against documented category keywords (e.g. `ticket`, `boarding`, `invoice`, `receipt`, `statement`, `report`, `audio`, `song`, `photo`).
3. File extension mapped to media types (e.g. `.mp3` -> `audio`, `.jpg` -> `image`, `.mp4` -> `video`, `.zip` -> `archive`).
4. Fallback: `document` for typical document types or unknown files.

Categories list:
- `ticket`
- `invoice`
- `report`
- `audio`
- `image`
- `video`
- `document`
- `archive`
- `other`

## Language code

The language code is placed immediately before the date:
- Formatted as a 3-letter uppercase code (ISO 639-2/3), such as `ENG`, `TAM`, `KOR`, `SPA`, `FRA`, `DEU`.
- Default language when omitted: `ENG`.
- Undetermined or unprovided unknown language: `UND`.
- The engine does not guess language from person names, locations, or file extensions.

## Full-word preservation

Meaningful descriptive words are preserved in full:
- Ordinary descriptive words are not subjected to consonant reduction or shortening (e.g. `train` -> `train`, `ticket` -> `ticket`, `statement` -> `statement`, `report` -> `report`, `invoice` -> `invoice`).
- Brand names and common services retain their full spelling (e.g. `google`, `chrome`, `passwords`).

## Backward-compatible decoding

When decoding OpenPlate filenames:
- Filenames conforming to `<category>_<title>_<LANG>_<YYYY>_<MM>_<DD>.<ext>` are decoded into `category`, `title`, `creatorOrEvent`, `language`, `date`, and `extension`.
- For backward compatibility with legacy history records that used `<place>_<persona>[_<purpose>][_extras...]_<lang>_<date>.<ext>` or `<description>_<lang>_<date>.<ext>`, the decoder populates backward-compatible alias fields (`place`, `persona`, `purpose`, `extras`, `description`, `descriptionTokens`) so existing database records and history remain fully readable and valid.
