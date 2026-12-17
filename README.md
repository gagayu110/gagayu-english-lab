# Gagayu English Lab

**Make English Make Sense.**<br>
*Less UI. More English.*

[中文](#中文) · [Discussions](https://github.com/gagayu110/gagayu-english-lab/discussions) · [Report an issue](https://github.com/gagayu110/gagayu-english-lab/issues/new/choose) · [Try it locally](#try-it-locally) · [Contribute](CONTRIBUTING.md) · [Philosophy](PHILOSOPHY.md) · [Roadmap](ROADMAP.md)

A small English lab for people who learned another language first. Explore a word, hear it in context, change the tense and come back to it when you want. The interface pairs Chinese guidance with English examples. No account or daily streak required.

**Version 0.0.6 · Open-source edition · Founded by Gagayu**

Explore 10,227 entries in Gagayu Lexicon. The 7,298 Word Atlas entries (including 785 A1 words) retain their order. The index also contains 2,820 collocation cards and 109 original cards, including everyday expressions, pronouns and contractions. The older mixed dictionary, its ranking and its word splits remain excluded.

Select *teacher* to hear the whole word and see the two syllables. Select it again to restore the whole word. Compare *night* with *light* or *rain* with *train*. Try *ship*, *make* and *keep an eye on*. Automatic estimates are labelled. Unresolved words keep the whole pronunciation. Homograph readings depend on context and system speech may choose a different reading.

Type *I*, *me*, *she's* or *she has*. The card for *she's* lets you switch between examples of *she is* and *she has*. Selecting a single letter keeps example text out of the suggestions. For the built-in pronoun *I*, the speech engine receives *I.* when you play just the word. This helps voices that say “capital I”. Examples keep their original punctuation.

**What changed?** A short notice appears on the first visit to a release in each browser. Open the version number or **我的 → 本次更新** to revisit the examples. If site storage is unavailable, the notice may reappear.

## A two-minute experiment

1. In **探索 · Explore**, search for *drink*. Read one example and select the word to hear it.
2. Open **动词变化 · 16 种时态**. Choose *She* and *coffee*. Compare *She drinks coffee every day.* with *She is drinking coffee right now.* What changed about the time you pictured?
3. Look up *borrow*. Listen to both requests for an umbrella. Who receives it? Select **换个场景** and try asking for a charger. Save your explanation under **我的发现**. Try *I / me* and *your / you’re* next.
4. Star a word that still feels unfamiliar. You can find it under **复习 · Review** whenever you want.

The 16 cells combine four time perspectives with four aspects. They are a practice grid. Some generated combinations need more context to sound natural. The AI-generated Word Atlas material has not been individually proofread.

## Try it locally

From the repository root, use Python 3.10 or later. The build uses the standard library and the included, checksum-verified dataset.

```sh
python3 build.py
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist/web
```

Open [the local lab](http://127.0.0.1:8000/). For a single-file copy, open `dist/Gagayu-English-Lab-0.0.6.html` directly. Use the local server for predictable storage across reloads.

**Your learning data.** The browser stores progress and personal notes in localStorage and optional word packs in IndexedDB. A JSON backup includes progress and saved notes (v2), or just progress (v1) if there are no notes. Imported v1 files leave notes intact. Importing identical notes twice keeps one copy, while distinct texts remain separate. The optional word pack needs its own original file. Before moving devices or switching editions, export a backup from **我的 · Me**. Unmatched progress is retained for export and becomes visible again when the word is available. Keep the original export. Never attach it to an issue.

**Audio.** Speech uses your system or browser by default. Some voices may use network services. Enabling Word Atlas recordings requests the selected audio ID from `0xlei.tech`. No recorded audio is bundled. The default requests are 1.0× and 0.25×. System voices can limit the actual speed.

## Develop and test

For the browser suite, add Node.js 20+ and npm. The first install needs internet access.

```sh
npm ci --ignore-scripts
npx --no-install playwright install chromium --only-shell
npm test
```

For core checks without browser dependencies, run `python3 build.py` followed by `node --test tests/core.test.cjs`. The static site consists of an HTML page and a content-hashed detail script. The build also writes `dist/lexicon-quality.json` and `dist/lexicon-quality.md` outside the web directory. See [Word Lens data and checks](data/gagayu/README.md). Edit `src/` and rebuild. For each release, update the version in `package.json`, `package-lock.json` and [the learner notice](src/release.json) together. Write a short summary and specific examples in Chinese. The build checks that the package and notice versions agree. See the [project structure and working agreements](AGENTS.md).

## An Invitation to Build Together

Gagayu English Lab started with a simple question.

**Why does learning English have to be so complicated?**

As an English learner, I often found myself confused by pronunciation, grammar, word meanings, and cultural differences. Many learning tools felt disconnected and unnecessarily complex.

So I decided to build something different.

A place where English is simple, intuitive, connected, and joyful.

This project is not just about learning words or memorizing grammar. It is about understanding language and enjoying the process of discovery.

Whether you are a developer, teacher, native speaker, designer, or fellow English learner, you are welcome here.

Let's make English make sense, together.

**Less UI. More English.**

With curiosity and gratitude,<br>
Gagayu

---

## 中文

**让英语变得简单易懂。** 少一点界面，多一点英语。

Gagayu English Lab 是嘎嘎鱼为非英语母语学习者发起的英语实验室。你可以从一个词出发，听发音、看搭配、比较时态，再把仍有疑问的词留到下次。无需注册，也不用打卡。

**0.0.6** 的 Gagayu Lexicon 含 10,227 个词条，保留词光 7,298 条及 785 个 A1 词，另有 2,820 张搭配卡和 109 条自编词卡，包含基础词、短语和缩写。沿用原有学习进度。旧版混合数据、排名和分切不参与构建。

点一下 *teacher* 听整词并看音节，再点还原。看 *night* 和 *light* 中的 *igh* 如何对应 /aɪ/。试试 *ship* 的自然拼读和 *keep an eye on* 的语块。自动推算有标记。分切依据不足时保留整词，多音词请结合语境辨认，系统语音可能选择其他读音。

试试搜 *我*、*she* 或 *you’re*。输入 *she has*，点词卡上的 *she is* 切换例句，看看同一个缩写如何表示不同意思。每次更新后首次进入会看到简短的更新说明。点击顶部版本号或「我的 → 本次更新」可以再看一次。浏览器无法保存时，提示可能再次出现。

### 从一个问题开始

- **什么时候用 drinks，什么时候用 is drinking？** 在「探索」搜 *drink*，点「动词变化」，选 *She* 和 *coffee*。在总表切换一般现在时与现在进行时，听听 *every day* 和 *right now* 带来的变化。
- **同一把伞，为什么既能 borrow 又能 lend？** 搜 *borrow*，点两句请求，看看伞从谁手里到了谁手里。点「换个场景」，试着开口借充电器。也可以用 *I / me* 练习搬箱子，用 *your / you’re* 练习夸朋友。
- **下次从哪里接着学？** 点星标收藏，在「复习」里按自己的节奏继续。

时态表用四个时间视角和四种状态组织练习。程序能生成完整的句子，部分搭配仍需要具体语境。词光内容由 AI 生成，尚未逐条人工审校。发现不自然的表达时，一句带场景的纠正就很有帮助。

### 本地运行与隐私

在仓库根目录执行 [上方两条 Python 命令](#try-it-locally)，打开 [本机实验室](http://127.0.0.1:8000/)。也可以直接打开构建生成的单文件 HTML。需要运行测试时，按 [开发与测试](#develop-and-test) 安装浏览器依赖。

在词卡点「我的发现」，写下自己的理解。进度、收藏和已保存的笔记保存在当前浏览器。更换设备或浏览器前，请到「我的」导出记录与笔记。有笔记时导出 v2 备份，无笔记时沿用 v1。导入旧版记录保留已有笔记，同词同文去重，不同文字各自保留。本机扩展词库存入 IndexedDB，需要单独保留原文件。暂无词卡的记录可再次导出，恢复同名词条后重新显示，请保留原始备份。请勿把真实学习记录上传到公开讨论区。

默认通过浏览器或系统朗读，部分音色可能联网。只有主动开启词光在线发音并播放对应单词时，应用才会向 `0xlei.tech` 请求相应录音。本仓库不分发音频文件。

### 邀请你一起创造

Gagayu English Lab 源于一个简单的问题。

**为什么学习英语一定要那么复杂？**

作为一名英语学习者，我曾经被发音、语法、词义和文化差异所困扰，也发现许多学习工具过于复杂，知识之间相互割裂。

于是，我决定尝试创造一些不一样的东西。

一个简单、直观、知识相互连接、充满学习乐趣的英语实验室。

无论你是开发者、教师、英语母语者、设计师，还是和我一样的英语学习者，都欢迎加入。

让我们一起，让英语变得简单易懂。

带着好奇与感恩，<br>
嘎嘎鱼

## Community and licenses · 社区与许可

[贡献指南](CONTRIBUTING.md) · [产品理念](PHILOSOPHY.md) · [路线图](ROADMAP.md) · [变更记录](CHANGELOG.md) · [行为准则](CODE_OF_CONDUCT.md) · [安全报告](SECURITY.md)

| Material · 内容 | License · 许可 |
| --- | --- |
| Gagayu program code · 自有程序代码 | [MIT](LICENSE) |
| Original teaching materials by Gagayu · 嘎嘎鱼原创教学内容 | [CC BY 4.0](CONTENT_LICENSE.md) |
| CMUdict pronunciation evidence | [Full terms and disclaimer](data/cmudict/LICENSE) |
| Word Atlas data and adaptations · 词光数据及其改编 | [CC BY 4.0 with separate credit · 独立署名](THIRD_PARTY_NOTICES.md) |

[Word Atlas contributors](https://github.com/designfuchen/word-atlas/tree/2f241394246f03099dbc74b2a416ffb47ecfffea/data) — [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We selected fields, formatted IPA, translated topic labels and separated search from detail data. 本版选取词条字段、整理音标格式、翻译话题名称，并将检索索引与详情分开打包。
