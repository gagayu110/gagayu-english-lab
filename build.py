"""Build the 0.0.3 static site and offline copy using only the pinned Word Atlas export."""
import base64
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
MODULES = ['scenarios', 'speech', 'tense-engine', 'tenses', 'lexicon', 'comparisons', 'atlas', 'app']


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


def main():
    words, details = split_rows(verified_atlas())
    template = read('index.html')
    if template.count('<!-- SCRIPTS -->') != 1 or REF not in template:
        raise ValueError('Missing script marker or source attribution')
    legal = '/*\n' + (ROOT / 'LICENSE').read_text(encoding='utf-8') + '*/\n'
    initial = legal + NOTICE + 'window.Gagayu = {};\nGagayu.words=' + compact(words) + ';\n'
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
    (OUT / 'Gagayu-English-Lab-0.0.3.html').write_bytes(page(detail))
    for f in SITE.glob('atlas-*.js'):
        if f.name != name and re.fullmatch('atlas-[0-9a-f]{14}.js', f.name) and f.read_bytes().startswith(NOTICE.encode()):
            f.unlink()
    print(f'0.0.3 · {len(words):,} words · dist/web/index.html + {name} · standalone HTML')


if __name__ == '__main__':
    main()
