# Gagayu Lexicon · Word Lens

Gagayu English Lab 0.0.6 · original teaching annotations · [CC BY 4.0](../../CONTENT_LICENSE.md). The IPA used to annotate Word Atlas entries retains [Word Atlas contributors' credit](../../THIRD_PARTY_NOTICES.md). Original annotations were prepared with AI assistance and checked by software. No claim of individual human review.

- `lessons.tsv` contains original supplemental cards in this order — headword, US IPA, part of speech, Chinese sense, English gloss, example, translation, collocation and translation. The forms for go, do and work also appear in the project's tense scenarios.
- `contractions.tsv` groups original US English cards by spelling. Each row pairs the spelling and IPA with a full form, Chinese sense, example, translation, phrase and translation. The two rows for each of *he’s*, *she’s* and *it’s* distinguish *is* and *has*. The examples in `src/practice.js` contrast the roles of the speaker, recipient or owner. The report lists the 30 basic forms reviewed in this release. That sample does not measure dictionary completeness.
- `readings.tsv` labels parallel readings in source order. The optional last field provides an additional original reading. Source IPA is retained. A label describes context and cannot instruct the browser voice to pronounce an isolated homograph a particular way.
- `lens.tsv` contains mode, spelling, surface IPA and optional morpheme meanings. A vertical bar delimits segments. Spaces and hyphens belong to the spelling column. IPA in each chunk comes from the full expression. In phonics ∅ marks a silent letter. In syllables, spelling is a visual anchor for the corresponding sound, not a hyphenation instruction.
- `word_lens.py` validates annotations, compares candidate pronunciations with pinned CMUdict and rejects ambiguous letter alignments. Syllable estimates use onset and stress evidence. Suffix estimates need a related stem with compatible pronunciation. Phrase estimates require aligned spelling and IPA tokens. Homographs without context stay whole. The build reads no site bundles.
- The default source for each built-in field is its Atlas ID or original lesson key. The per-word JSON report records exceptions and evidence. Local packs remain on device and identify additional senses, readings, examples and collocations separately. Neither quality report incorporates local packs.

Report totals count normalized headwords. Multiword cards are a separate category. Category estimates exclude words without sufficient evidence, even when an IPA field is present. The union of visible modes is smaller than the sum of their counts. Structural checks cannot establish that every pronunciation or boundary is pedagogically correct.

## 0.0.6 teaching additions

Adapted from the Gagayu English Lab 0.0.5 interactive test edition (Gagayu, 2026, MIT code and CC BY 4.0 teaching material). The test edition used the same pinned Word Atlas and CMUdict revisions. The project retains the released cards on normalized spelling collisions.

- `supplement.tsv` adds 62 lessons, with the topic after the part of speech. `insights.tsv` contains the headword, teaching focus, optional partner and usage note.
- `phrases.tsv` references a Word Atlas record ID, zero-based collocation index, example source ID, zero-based example index and component IPA. Two examples credited to Gagayu live in the compiler. The component IPA represents individual pronunciations and may differ from connected speech.
- `guides.tsv` uses the first three columns of `lens.tsv`. These estimates include syllables matched from other cards with the same letters and phones. Each must reconstruct the entire spelling, stress and phone sequence. Spaces separate words before tokenization to preserve boundaries such as *pirate ship*.
- `contexts.tsv` lists spelling, IPA, cue sentence, segmented spelling and segmented IPA. Each reading is checked against its own transcription. `wholeOnly` in JSON means no single shared segmentation, and includes the separately counted contextual readings.
