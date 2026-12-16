# Third-party notices · 第三方声明

[MIT](LICENSE) covers Gagayu's own program code and accompanying software documentation. It does not change the terms for dictionaries, teaching content, images, audio, fonts, identity or other third-party material. Gagayu's original teaching materials are [separately licensed under CC BY 4.0](CONTENT_LICENSE.md).

MIT 适用于嘎嘎鱼自有程序代码及其软件说明。词库、教学材料、图片、音频、字体、标识等不随代码统一改授 MIT。Gagayu 自有教学内容另按 [CC BY 4.0](CONTENT_LICENSE.md) 提供。

## Included · 已包含

**Word Atlas contributors — [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)**

- [Original dataset](https://github.com/designfuchen/word-atlas/blob/2f241394246f03099dbc74b2a416ffb47ecfffea/data/word-atlas.json) · [Upstream grant](https://github.com/designfuchen/word-atlas/blob/2f241394246f03099dbc74b2a416ffb47ecfffea/CONTENT_LICENSE.md) · [Local copy of the grant](data/word-atlas/CONTENT_LICENSE.md) · [Legal terms](https://creativecommons.org/licenses/by/4.0/legalcode)
- Revision `2f241394246f03099dbc74b2a416ffb47ecfffea`. The included [JSON](data/word-atlas/word-atlas.json) is unchanged. Its SHA-256 is `c892cccac179b3812693282b84f9f0c4653b224f302a111cd2f980e091c91ca5`.
- The build selects and reorders fields, formats IPA, translates topic labels, groups A1 entries and separates the word index from the example and collocation data. These adapted fields retain attribution and CC BY 4.0 terms in both outputs.
- 上游授权限于其有权授予的范围。原始文件未改动。构建时选取和重排字段、整理音标、翻译话题、标记 A1，并将检索索引与详情分开打包。词光数据由 AI 生成，未逐条人工审校，来源方不为本项目背书。
- [The upstream code license](data/word-atlas/LICENSE) is retained because the upstream content notice references it. No Word Atlas application code, font, artwork or sound file is bundled. 上游 MIT 文件对应上游程序代码，词库授权为 CC BY 4.0。

**CMU Pronouncing Dictionary · Carnegie Mellon University**

- [Source at 74790861f652b15e4ac49015a90074ad62a27690](https://github.com/cmusphinx/cmudict/tree/74790861f652b15e4ac49015a90074ad62a27690) · [original terms, conditions and disclaimer](data/cmudict/LICENSE). Unchanged cmudict.dict SHA-256 `81917843c7f44ce2b094ac63873c2c7a4cf802040792c455ba3ca406891c3d22`, LICENSE `bd4ce8e44170a5f9f481310ca85c51de3c4f851a65e679b40e603b143bd3542a`.
- A fresh pin is used to check phones, stress and alignments. Neither old site output nor legacy split tables are inputs. Our automatic segments are estimates. The full CMU notice accompanies both editions. 重新固定的原始数据仅用于发音核对与分切推算，不代表人工审校。
- ECDICT and Pyphen are excluded. The former combines multiple sources whose field-level redistribution terms were not verified. Print hyphenation does not establish pronunciation.

## Runtime and development · 运行与开发

- The site uses native browser APIs, system fonts and a simple inline SVG search icon. No separate third-party runtime library, font file, photo, illustration or audio binary is shipped. 网站使用系统字体、原生浏览器接口和内联搜索图标。
- Optional pronunciation playback requests a finished Word Atlas recording from `0xlei.tech` when the user enables it. The upstream grant covers finished recordings only to the extent available to the grantor. It conveys no voice-model or identity rights. 本项目不附带录音、合成模型或声音身份授权。
- Tests use [Playwright and playwright-core](https://github.com/microsoft/playwright/blob/v1.66.0/LICENSE) under Apache-2.0. [Chromium](https://chromium.googlesource.com/chromium/src/+/HEAD/LICENSE) and its components retain their own licenses. CI invokes [actions/checkout](https://github.com/actions/checkout/blob/v6.1.0/LICENSE) and [Gitleaks](https://github.com/gitleaks/gitleaks/blob/v8.30.1/LICENSE), both MIT. The environment installs these tools independently. Their code and browsers are excluded from this source tree and site. 测试和 CI 工具独立安装，保留各自许可。

## Excluded · 未收录

The 0.0.2 mixed dictionary and the merged production index are excluded. Their provenance is recorded here to prevent accidental reintroduction. 以下仅记录旧版来源，不随开源版分发其词条、排序、分切结果或旧版成品。

| Legacy source | Evidence and decision |
| --- | --- |
| [CMU Pronouncing Dictionary](https://github.com/cmusphinx/cmudict/blob/master/LICENSE) | Copyright (C) 1993–2015 Carnegie Mellon University. The legacy page retained the notice, conditions and disclaimer. Preserve the complete notice with any future reuse. 旧版已有完整声明，仅使用上方重新核验的上游版本，不使用旧音标表。 |
| [TextBlob spelling corpus](https://github.com/sloria/TextBlob/blob/dev/src/textblob/en/en-spelling.txt) | Its header mentions Norvig, Gutenberg, Wiktionary and BNC. [TextBlob's code license](https://github.com/sloria/TextBlob/blob/dev/LICENSE) alone does not establish provenance for this selection and ranking. 无法核对旧版实际提取、筛选及再分发依据。 |
| [Pyphen en_US](https://github.com/Kozea/Pyphen/blob/main/pyphen/dictionaries/README_hyph_en_US.txt) | The dictionary notice credits László Németh and the TeX Users Group, with source-specific conditions. The exact legacy input was not preserved. 未使用旧分切表，也未复制断词模式文件。 |
| Legacy glosses and examples | 400 records carry only an earlier edition label. No source record was available. The open-source comparison examples were written separately. 400 条旧释义缺少可核查出处，开源版另写辨析示例。 |

Do not restore legacy data from a browser cache, site download or prior archive. Verify authorship, the precise input revision, permissions and attribution before reconsidering it. 不得从旧站点或缓存直接回填缺失词条。
