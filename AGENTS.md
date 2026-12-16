# Working in Gagayu English Lab · 协作约定

Read [PHILOSOPHY.md](PHILOSOPHY.md), [CONTRIBUTING.md](CONTRIBUTING.md) and the relevant issue before changing behavior. Start with the learner’s question. Discuss scope and confirm the acceptance criteria with a maintainer before developing a feature. Keep unrelated changes out of the patch.

先理解学习痛点，讨论并确认范围，再集中开发。保留简洁、通透、点击即用的学习界面。未经明确要求，不升级版本、不重构架构、不部署生产。

## Source map

| Path | Responsibility |
| --- | --- |
| `src/index.html`, `src/discovery.css` | HTML and styles embedded at build time. Keep one script marker and the licensing panel. |
| `src/app.js`, `src/lexicon.js` | Exploration, lookup, review, progress and deck navigation. |
| `src/practice.js`, `src/discoveries.js` | Contrast lessons and local notes. |
| `src/updates.js`, `src/release.json` | The current version’s learner notice. |
| `src/atlas.js`, `src/loader.js` | Local pack handling and asynchronous details with integrity checks. |
| `src/scenarios.js`, `src/tense-engine.js`, `src/tenses.js` | Scenario data, sentence rules and UI. |
| `src/speech.js`, `src/comparisons.js` | System voices and bilingual comparison cards. |
| `data/word-atlas/` | Reviewed, unchanged upstream files. See [notices](THIRD_PARTY_NOTICES.md). |
| `build.py` | Python standard library build. Writes the two-file site and standalone copy to ignored `dist/`. |

## Verify changes

1. Use [README setup](README.md#develop-and-test) and run `npm test`. For targeted logic checks, run `python3 build.py` then `node --test tests/core.test.cjs`. Report which checks ran.
2. Preserve `gagayu-english-lab6-progress` and `gagayu-lexicon-002`. Test imports and upgrades with synthetic data. Confirm the deck resumes after search, including when detail loading is delayed.
3. For UI changes, check keyboard focus, narrow screens, light and dark themes, and the offline file. For English corrections, give the context, variety and reason.
4. Preserve the two-file runtime, UTF-8, the local-first storage model, opt-in network audio and attribution. Never use imported strings as executable markup.
5. Preserve [MIT](LICENSE) for code and [CC BY 4.0](CONTENT_LICENSE.md) for original teaching material. Keep changes to pinned data separate. Verify redistribution rights, hashes, notices and changes before updating a pin. Stop public release if provenance or sensitive information is unresolved.

## Publication boundaries

Never commit production configuration, keys, hosts from operating notes, learner exports, browser profiles, tool caches, old site bundles or unreviewed resources. Review staged files and history with redaction enabled. Follow [SECURITY.md](SECURITY.md) for private reports. CI is test-only. Publication and production deployment are separate decisions.

禁止提交运维资料、凭据、真实学习数据及未经核实的资源。发现敏感信息或授权疑点时停止公开，私下报告。不得因代码合并、标签或自动化测试触发生产部署。
