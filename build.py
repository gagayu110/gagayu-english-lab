"""Build the Web and offline editions from pinned sources and original lessons."""
import base64
import word_lens as lens
import hashlib
import json
import re
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC = ROOT / 'src'
DATA = ROOT / 'data' / 'word-atlas'
OUT = ROOT / 'dist'
SITE = OUT / 'web'
REF = '2f241394246f03099dbc74b2a416ffb47ecfffea'
SHA256 = {
    'word-atlas.json': 'c892cccac179b3812693282b84f9f0c4653b224f302a111cd2f980e091c91ca5',
    'CONTENT_LICENSE.md': '88046514d7ccea55d7cd7c02ca493fcc5f6bf0a071068f985f24ea67698e51bc',
}
TOPICS = dict(daily='日常', society='社会', thinking='思维', nature='自然', work='工作',
              health='健康', education='学习', emotion='情感', science='科学', travel='旅行',
              economy='经济', arts='艺术', technology='科技', government='政府', city='城市',
              environment='环境', history='历史', sport='运动', media='媒体')
NOTICE = f"""/* Word Atlas contributors — CC BY 4.0 https://creativecommons.org/licenses/by/4.0/
Source: https://github.com/designfuchen/word-atlas/tree/{REF}/data
Changes: selected and reordered fields, localized topics, formatted IPA,
grouped A1 entries and separated the index from the details. */
"""
MODULES = ['scenarios', 'speech', 'tense-engine', 'tenses', 'word-lens', 'lexicon',
           'comparisons', 'atlas', 'discoveries', 'practice', 'updates', 'app']
RELEASE = json.loads((SRC / 'release.json').read_text(encoding='utf-8'))
VERSION = RELEASE['version']
BASICS = ("I you he she it we they me him her us them my your his its our their "
          "mine yours hers ours theirs I'm you're he's she's it's we're they're").split()


def read(name):
    return (SRC / name).read_text(encoding='utf-8')


def compact(value):
    text = json.dumps(value, ensure_ascii=False, separators=(',', ':'))
    return text.replace('<', r'\u003c').replace('\u2028', r'\u2028').replace('\u2029', r'\u2029')


def unique(items):
    return list(dict.fromkeys(items))


def verified_atlas():
    for name, expected in SHA256.items():
        raw = (DATA / name).read_bytes()
        if hashlib.sha256(raw).hexdigest() != expected:
            raise ValueError(f'Unreviewed change in {name}. Verify provenance and license first.')
        if name == 'word-atlas.json':
            rows = json.loads(raw)
    if len(rows) != 7298:
        raise ValueError('Unexpected dataset size')
    return rows


def split_rows(rows):
    words, details, seen = [], [], set()
    for i, row in enumerate(rows):
        key = unicodedata.normalize('NFKC', row['w']).strip().lower()
        if not key or key in seen or not re.fullmatch('[a-zA-Z0-9_-]+', row['id']):
            raise ValueError(f'Invalid or duplicate word at row {i}')
        seen.add(key)
        senses = [[s['pos'], s['zh'], s['en']] for s in row['senses']]
        examples = [[e['en'], e['zh']] for e in row['ex']]
        pairs = [re.split(r'[｜|]', pair, maxsplit=1) for pair in row['col']]
        if not (senses and examples and pairs and row['us']) or any(
                len(p) != 2 or not all(p) for p in examples + pairs):
            raise ValueError(f'Incomplete record at row {i}')
        related = unique(re.sub(r'\s*\([^)]*\)\s*$', '', x).strip() for x in row.get('fam', []))
        words.append(dict(w=row['w'], ipa=row['us'].strip('/'), alt=[], coll=[],
                          cn='；'.join(unique(s[1].strip() for s in senses if s[1])),
                          pos=' / '.join(unique(s[0].strip() for s in senses if s[0])),
                          topic=TOPICS[row['topic']], cefr=row['cefr'], ai=i,
                          starter=row['cefr'] == 'A1', atlasId=row['id'], complete=True))
        details.append([senses, examples, pairs, related, row.get('tip', ''),
                        row['uk'].strip('/'), row.get('syn', []), row.get('ant', [])])
    return words, details


def contractions():
    # Keep the expansion and its own example together, including both uses of ’s.
    cards = {}
    for name, ipa, full, meaning, ex, ec, phrase, translation in lens.table('contractions'):
        w = cards.setdefault(name, dict(w=name, ipa=ipa, pos='缩写', source='gagayu',
            topic='日常', complete=True, alt=[], ex=ex, ec=ec, senses=[], examples=[],
            coll=[], expansions=[]))
        if (full in w['expansions'] or w['ipa'] != ipa or not all((full, meaning, ex, ec, phrase, translation))
                or not ex.lower().startswith(name.lower() + ' ')):
            raise ValueError('Check contraction ' + name)
        w['expansions'].append(full)
        w['senses'].append(dict(pos='缩写', zh=meaning, en='short for ' + full, source='gagayu'))
        w['examples'].append(dict(en=ex, zh=ec))
        w['coll'].append([phrase, translation])
    for w in cards.values():
        w['cn'] = '；'.join(s['zh'] for s in w['senses'])
        w['definition'] = ' • '.join(s['en'] for s in w['senses'])
    return list(cards.values())


def add_lessons(words, details):
    """Use the pinned pair and example indices, without copying upstream texts into a second file."""
    index = {w['atlasId']: w for w in words if 'atlasId' in w}
    for name, ipa, pos, topic, zh, en, ex, ec, phrase, translation in lens.table('supplement'):
        words.append(dict(w=name, ipa=ipa, pos=pos, cn=zh, topic=topic, source='gagayu',
                          alt=[], complete=True, ex=ex, ec=ec, coll=[[phrase,translation]],
                          examples=[dict(en=ex,zh=ec)], definition=en,
                          senses=[dict(pos=pos,zh=zh,en=en,source='gagayu')]))
    local = [('Our public library is open on Sundays.', '这里的公共图书馆星期天也开放。'),
             ('Can I use my library card here?', '我可以在这里用借书证吗？')]
    for origin, pair, source, example, ipa in lens.table('phrases'):
        parent = index[origin]
        name, zh = details[parent['ai']][2][int(pair)]
        examples = local if source == 'gagayu' else details[index[source]['ai']][1]
        ex, ec = examples[int(example)]
        words.append(dict(w=name, ipa=ipa, pos='搭配', cn=zh, topic=parent['topic'], alt=[],
                          complete=True, source='atlas-pair', pairFrom=[origin,source],
                          ex=ex, ec=ec, coll=[], examples=[dict(en=ex,zh=ec)],
                          senses=[dict(pos='搭配',zh=zh,en='',source='atlas-pair')],
                          related=name.split(), partsIPA=True))
    by_name = {w['w']:w for w in words}
    for name, kind, partner, tip in lens.table('insights'):
        card = by_name[name]
        card.update(lensType=kind, tip=tip)
        if partner in by_name:
            card.setdefault('related', []).append(partner)


def compile_words():
    rows = verified_atlas()
    words, details = split_rows(rows)
    for name, ipa, pos, zh, en, ex, ec, phrase, translation in lens.table('lessons'):
        words.append(dict(w=name, ipa=ipa, cn=zh, pos=pos, source='gagayu',
                          topic='日常', complete=True, alt=[], ex=ex, ec=ec,
                          senses=[dict(pos=pos, zh=zh, en=en, source='gagayu')],
                          examples=[dict(en=ex, zh=ec)], definition=en, coll=[[phrase, translation]]))
    words.extend(contractions())
    add_lessons(words, details)
    report, cmu_license = lens.compile_lens(words, details)
    missing = sorted(set(BASICS) - {w['w'] for w in words})
    if missing:
        raise ValueError('Missing core forms: ' + ', '.join(missing))
    sources = {
        'atlas': dict(name='Word Atlas contributors', revision=REF, license='CC BY 4.0',
                      status='pinned, AI-generated', url=f'https://github.com/designfuchen/word-atlas/tree/{REF}'),
        'gagayu': dict(name='Gagayu English Lab', revision=VERSION, license='CC BY 4.0',
                       status='authored, machine-checked', url='https://github.com/gagayu110/gagayu-english-lab'),
        'cmu': dict(name='CMUdict', revision=lens.CMU_REF, license='Carnegie Mellon University LICENSE',
                    status='pinned, pronunciation evidence', url=f'https://github.com/cmusphinx/cmudict/tree/{lens.CMU_REF}'),
        'local': dict(name='Local pack', license='private, not redistributed', status='unreviewed'),
    }
    report['contextCards'] = sum(bool(w.get('variants')) and all(
        v.get('parts') for v in w['variants']) for w in words)
    report.update(sources=sources, cmuNotice=cmu_license, hashes={'atlas':SHA256, 'cmu':lens.CMU_FILES},
                  atlas=len(rows), pairs=sum(w.get('partsIPA',False) for w in words), a1=sum(w.get('starter',False) for w in words),
                  senses=sum(len(r['senses']) for r in rows)+sum(len(w.get('senses', [])) for w in words),
                  collocations=sum(len(r['col']) for r in rows)+sum(len(w['coll']) for w in words),
                  basicForms=BASICS, expansions={w['w']:w['expansions'] for w in words if 'expansions' in w},
                  distinctCollocations=len({lens.key(c[0]) for d in details for c in d[2]} |
                                           {lens.key(c[0]) for w in words for c in w['coll']}),
                  version=VERSION, humanReviewed=0,
                  fieldPolicy={'default':'base and record', 'readings':'per variant source, labels by gagayu',
                               'annotated':'gagayu + base IPA, checked against whole',
                               'estimated':'gagayu rules + base IPA, CMU where matched, not human reviewed',
                               'cmuMatch':'zero-based candidate indices at pinned CMUdict revision'})
    return words, details, report, cmu_license


def summary(r):
    c, n = r['counts'], r['total']
    lines = [
        '# Gagayu Lexicon · v' + r['version'] + ' 词库质量报告', '',
        f"内置词头 **{n:,}** 个，含词光 {r['atlas']:,} 个、搭配卡 {r['pairs']:,} 个、自编补充 {n-r['atlas']-r['pairs']} 个。"
        f"共有 {r['senses']:,} 个义项、{r['collocations']:,} 条搭配记录，按英文去重后有 {r['distinctCollocations']:,} 个搭配。",
        f"中文释义 {r['chinese']:,} 条（{100*r['chinese']/n:.2f}%），美式音标 {r['ipa']:,} 条（{100*r['ipa']/n:.2f}%）。"
        "按字段是否存在统计，未逐条人工审校。", '',
        f"目标基础形式 {len(r['basicForms'])} 个均有独立词卡，其中 {len(r['expansions'])} 个缩写对应 "
        f"{sum(map(len, r['expansions'].values()))} 种完整表达。仅统计本次核对清单。", '',
        f"**可分切 {c['any']:,} 条（{r['coveragePct']['any']:.2f}%）**，另有 {r['contextCards']} 条可按语境对照，保留整词 {len(r['wholeOnly'])-r['contextCards']:,} 条。"
        f"词光原有词头覆盖 {c['atlasAny']:,} / {r['atlas']:,}，A1 覆盖 {c['a1Any']} / {r['a1']}。", '',
        '| 模式 | 可显示 | 专门标注 | 自动推算 | 占全部词头 |',
        '| --- | ---: | ---: | ---: | ---: |',
    ]
    for k,name in [('sy','音节'),('mo','构词'),('ph','自然拼读'),('ch','语块')]:
        lines.append(f"| {name} | {c[k]:,} | {c[k+'Annotated']:,} | {c[k+'Estimated']:,} | {r['coveragePct'][k]:.2f}% |")
    lines += [
        '', '同一词可有多种候选，界面仅显示一种分切。多读音对照单独统计。拼写、音素顺序和重音经程序检查，专门标注含 AI 辅助创作，自动推算已在界面注明。', '',
        '## 读音与回退', '',
        f"按现有证据分为单音节 {c['monosyllable']:,}、多音节 {c['polysyllable']:,}、短语及连字符语块 {c['phrase']}、未定 {c['unresolved']:,}。",
        f"CMUdict 词头匹配 {c['cmuHeadwords']:,} 个，读音与重音比对通过 {c['cmuAligned']:,} 个。"
        f"有多个 CMUdict 候选的词头 {sum(x['candidates']>1 for x in r['alternativeReadings'].values()):,} 个，"
        f"单列语境及读音的词头 {c['labelledReadings']} 个。候选包含同一词义的读音变体。", '',
        '| 未作统一分切的主要原因（含语境对照） | 条数 |', '| --- | ---: |',
    ]
    labels = {'pronunciation-or-stress-mismatch':'读音或重音尚未一致',
              'no-unique-grapheme-alignment':'缺少唯一的字母与音素对齐',
              'requires-context':'多读音需要语境', 'uncertain-boundary':'边界未定或无适用分切',
              'no-cmu-entry':'没有匹配的候选读音','special-spelling-or-IPA':'特殊拼写或音标',
              'phrase-alignment':'语块无法对齐'}
    lines.extend(f"| {labels[k]} | {v:,} |" for k,v in r['missingReasons'].items())
    lines += ['', '逐词明细见同批 lexicon-quality.json 的 wholeOnly、unresolved、alternativeReadings 与 provenance。统计不含个人导入及学习记录。', '',
              '## 数据与许可', '',
              '- [Word Atlas contributors](%s) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。选取并整理词条、读音、义项、分切和统计。' % r['sources']['atlas']['url'],
              '- [Gagayu English Lab](https://github.com/gagayu110/gagayu-english-lab) · 自编材料 CC BY 4.0，程序 MIT。',
              '- [Carnegie Mellon University · CMUdict](%s) · 发音与重音核对。完整条款如下。' % r['sources']['cmu']['url'],
              '', '~~~', r['cmuNotice'].strip(), '~~~', '']
    return '\n'.join(lines)


def main():
    if (VERSION != json.loads((ROOT / 'package.json').read_text())['version'] or
            not re.fullmatch(r'\d+\.\d+\.\d+', VERSION) or
            not isinstance(RELEASE.get('items'), list) or not RELEASE['items'] or
            not all(isinstance(s, str) and s.strip() for s in [RELEASE.get('summary'), *RELEASE['items']])):
        raise ValueError('Update src/release.json together with package.json')
    words, details, report, cmu_license = compile_words()
    template = read('index.html').replace('/* DISCOVERY */', read('discovery.css'))
    if template.count('<!-- SCRIPTS -->') != 1 or REF not in template or template.count('<!-- CMU LICENSE -->') != 1:
        raise ValueError('Missing script marker or source attribution')
    template = template.replace('<!-- CMU LICENSE -->', cmu_license).replace('BUILD_VERSION', VERSION)
    legal = '/*\n' + (ROOT / 'LICENSE').read_text(encoding='utf-8') + '*/\n'
    initial = (legal + NOTICE + 'window.Gagayu = {sources:' + compact(report['sources'])
               + ',release:' + compact(RELEASE) + '};\nGagayu.words=' + compact(words) + ';\n')
    detail = NOTICE + 'Gagayu.enrich(' + compact(details) + ');\n'
    blob = detail.encode()
    name = 'atlas-' + hashlib.sha256(blob).hexdigest()[:14] + '.js'
    sri = 'sha384-' + base64.b64encode(hashlib.sha384(blob).digest()).decode()
    loader = read('loader.js').replace('ATLAS_JS', name).replace('ATLAS_SRI', sri)
    scripts = [initial] + [read(m + '.js') for m in MODULES]

    def page(last):
        tags = '\n'.join('<script>\n' + block + '</script>' for block in [*scripts, last])
        return template.replace('<!-- SCRIPTS -->', tags).encode()

    SITE.mkdir(parents=True, exist_ok=True)
    (SITE / name).write_bytes(blob)
    (SITE / 'index.html').write_bytes(page(loader))
    (OUT / f'Gagayu-English-Lab-{VERSION}.html').write_bytes(page(detail))
    for f in SITE.glob('atlas-*.js'):
        if f.name != name and re.fullmatch('atlas-[0-9a-f]{14}.js', f.name) and f.read_bytes().startswith(NOTICE.encode()):
            f.unlink()
    (OUT / 'lexicon-quality.md').write_text(summary(report), encoding='utf-8')
    (OUT / 'lexicon-quality.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print('Word Lens:', report['coveragePct'], '· dist/lexicon-quality.json')
    print(f'{VERSION} · {len(words):,} words · dist/web/index.html + {name} · standalone HTML')


if __name__ == '__main__':
    main()
