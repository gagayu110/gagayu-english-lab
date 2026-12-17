"""Offline Word Lens compiler. Never create a transcription from spelling."""
from collections import Counter, defaultdict
from functools import lru_cache
import hashlib
from pathlib import Path
import re
import unicodedata

DATA = Path(__file__).parent / 'data'
CMU_REF = '74790861f652b15e4ac49015a90074ad62a27690'
CMU_FILES = {
    'cmudict.dict': '81917843c7f44ce2b094ac63873c2c7a4cf802040792c455ba3ca406891c3d22',
    'LICENSE': 'bd4ce8e44170a5f9f481310ca85c51de3c4f851a65e679b40e603b143bd3542a',
}
KINDS = ('sy', 'mo', 'ph', 'ch')
STRESS = 'ˈˌ'
VOWELS = 'ɑæeɛəɚɝɜɪiʊuʌɔao'
TOKEN = re.compile(r'tʃ|dʒ|aɪ|aʊ|eɪ|oʊ|ɔɪ|.ː?')
# ARPAbet comparison only. Keep the spelling, duration and stress of the source IPA.
PHONES = dict(zip(
    'AA AE AH AO AW AY B CH D DH EH ER EY F G HH IH IY JH K L M N NG OW OY P R S SH T TH UH UW V W Y Z ZH'.split(),
    'ɑ æ ʌ ɔ aʊ aɪ b tʃ d ð e ɝ eɪ f ɡ h ɪ i dʒ k l m n ŋ oʊ ɔɪ p r s ʃ t θ ʊ u v w j z ʒ'.split()))
# A closed list of grapheme/phone possibilities. An alignment must consume both
# streams in order. Multi-letter groups are atomic, with no general letter deletion.
GRAPHEMES = {
    'a':'æ eɪ ɑ ɔ ə ɪ', 'e':'e i ə ɪ ɚ', 'i':'ɪ aɪ i ə', 'o':'ɑ oʊ ə ʌ ɔ ʊ u',
    'u':'ʌ u ʊ ə ɪ ju', 'y':'j i ɪ aɪ', 'ai':'eɪ e', 'ay':'eɪ', 'au':'ɔ ɑ',
    'aw':'ɔ ɑ', 'ee':'i', 'ea':'i e eɪ', 'ei':'eɪ i', 'ey':'i eɪ', 'ie':'i aɪ',
    'igh':'aɪ', 'oa':'oʊ', 'oo':'u ʊ', 'oi':'ɔɪ', 'oy':'ɔɪ', 'ow':'oʊ aʊ', 'ou':'aʊ ʌ u ə',
    'ew':'u ju', 'ue':'u', 'ui':'u ɪ', 'ur':'ɝ ɚ', 'er':'ɝ ɚ', 'ir':'ɝ ɚ', 'or':'ɝ ɚ',
    'ar':'ɚ', 'air':'er', 'ear':'ɝ', 'eigh':'eɪ',
    'c':'k s', 'g':'ɡ dʒ', 'j':'dʒ', 'q':'k', 'x':'ks ɡz', 's':'s z', 'z':'z',
    'n':'n ŋ', 't':'t ʃ', 'd':'d', 'ch':'tʃ k ʃ', 'tch':'tʃ', 'sh':'ʃ', 'th':'θ ð',
    'ck':'k', 'ph':'f', 'ng':'ŋ', 'kn':'n', 'wr':'r', 'wh':'w', 'qu':'kw', 'dge':'dʒ',
    'ge':'dʒ', 'ce':'s', 'gh':'f', 'ti':'ʃ', 'ci':'ʃ', 'si':'ʒ ʃ', 'le':'əl',
}
for char in 'bfhklmprvw':
    GRAPHEMES[char] = char
for char in 'bcdfgklmnprstz':
    GRAPHEMES[char * 2] = GRAPHEMES[char]
ONSETS = set('b d f ɡ h j k l m n p r s t v w z θ ð ʃ ʒ tʃ dʒ bl br dr fl fr ɡl ɡr kl kr pl pr tr '
             'sk sl sm sn sp st sw tw kw θr ʃr skr spl spr str skw'.split())


def key(s):
    return ' '.join(unicodedata.normalize('NFKC', s).lower().split())


def table(name):
    for line in (DATA / 'gagayu' / (name + '.tsv')).read_text(encoding='utf-8').splitlines():
        if line:
            yield line.split('\t')


def cmu_index(needed):
    index = defaultdict(list)
    for name, expected in CMU_FILES.items():
        raw = (DATA / 'cmudict' / name).read_bytes()
        if hashlib.sha256(raw).hexdigest() != expected:
            raise ValueError('Unreviewed CMUdict data or terms: ' + name)
        if name == 'LICENSE':
            notice = raw.decode()
            continue
        for line in raw.decode().splitlines():
            word, *phones = line.partition('#')[0].split()
            word = re.sub(r'\(\d+\)$', '', word)
            if word in needed and phones not in index[word]:
                index[word].append(phones)
    return index, notice


def units(ipa):
    return [p for word in ipa.split() for p in TOKEN.findall(word.replace('.', '').replace('∅', ''))]


def vowel(phone):
    return phone[0] in VOWELS


def comparable(phones):
    # Compare primary stress on the vowel, even when the IPA mark precedes an onset.
    sounds, accents, stress = [], [], ''
    for phone in phones:
        if phone in STRESS:
            stress = phone
            continue
        sound = phone.rstrip('ː')
        if vowel(phone):
            accents.append(stress)
            stress = ''
        if sound == 'r' and sounds and sounds[-1] in ('ə', 'ɜ'):
            sounds[-1] = 'ɚ' if sounds[-1] == 'ə' else 'ɝ'
        else:
            sounds.append(sound)
    return ''.join(sounds), accents


def matches(tokens, candidate):
    phones = []
    for code in candidate:
        if code.endswith(('1','2')):
            phones.append('ˈ' if code[-1] == '1' else 'ˌ')
        phones.append({'AH0':'ə','ER0':'ɚ'}.get(code, PHONES[code.rstrip('012')]))
    a, stress = comparable(tokens)
    b, other = comparable(phones)
    if a != b or len(stress) != len(other):
        return False
    if len(stress) == 1 and not stress[0]:
        return True
    return stress == other and stress.count('ˈ') == 1


def align(word, tokens):
    """Return only a unique, complete, non-crossing path of graphemes to phones."""
    text = word.lower()
    sounds = [t for t in tokens if t not in STRESS]

    @lru_cache(None)
    def paths(i, j):
        if i == len(text) or j == len(sounds):
            return [()] if (i,j) == (len(text), len(sounds)) else []
        found = []
        for width in range(1, min(4, len(text)-i) + 1):
            group = text[i:i+width]
            choices = GRAPHEMES.get(group, '').split()
            for end in range(j+1, min(j+2, len(sounds))+1):
                if ''.join(t.rstrip('ː') for t in sounds[j:end]) not in choices:
                    continue
                for tail in paths(i+width, end):
                    found.append(((word[i:i+width], j, end),) + tail)
                    if len(found) == 2:
                        return found
        return found

    paths_found = paths(0, 0)
    return paths_found[0] if len(paths_found) == 1 else None


def syllables(groups, tokens):
    """Use explicit stress positions first. Reject uncertain clusters or a cut inside a group."""
    sounds, marks = [], {}
    for t in tokens:
        if t in STRESS:
            marks[len(sounds)] = t
        else:
            sounds.append(t)
    nuclei = [i for i,t in enumerate(sounds) if vowel(t)]
    if len(nuclei) < 2:
        return None
    starts = {j: i for i, (_,j,_) in enumerate(groups)}
    cuts = [0]
    for a, b in zip(nuclei, nuclei[1:]):
        forced = next((j for j in range(a+1,b+1) if j in marks), None)
        onset = lambda j: ''.join(sounds[j:b])
        if forced is not None:
            start = forced
            if start != b and onset(start) not in ONSETS:
                return None
        elif b == a+1:
            start = b
        else:
            start = next((j for j in range(a+1,b) if onset(j) in ONSETS), None)
            if start is None:
                return None
        if start not in starts:
            return None
        # Reject ambiguous doubled spellings and morpheme/cluster boundaries.
        g = groups[starts[start]][0].lower()
        if len(g) == 2 and g[0] == g[1] and not vowel(sounds[start]):
            return None
        cuts.append(start)
    cuts.append(len(sounds))
    starts[len(sounds)] = len(groups)
    parts = []
    for a,b in zip(cuts, cuts[1:]):
        text = ''.join(g[0] for g in groups[starts[a]:starts[b]])
        parts.append([text, marks.get(a, '') + ''.join(sounds[a:b])])
    return parts


def validate(word, ipa, kind, parts):
    if kind not in KINDS or len(parts) < 2 or any(not p[0].strip() or not p[1] for p in parts):
        return False
    if ''.join(p[0] for p in parts) != word or any('∅' in p[1] and
            (kind != 'ph' or p[1] != '∅') for p in parts):
        return False
    if [t for p in parts for t in units(p[1])] != units(ipa):
        return False
    if kind == 'ch':
        return ' '.join(p[1] for p in parts) == ipa and all(
            len(re.split(r'[\s-]+', p[0].strip(' -'))) == len(p[1].split()) for p in parts)
    if kind == 'mo':
        return all(len(p) == 3 and p[2] for p in parts)
    if kind == 'sy':
        return all((sum(map(vowel, units(p[1]))) == 1 or p[1] in ('fl','bl','tl','kl','pl','sl','vl','dl'))
                   and not any(t in p[1][1:] for t in STRESS) for p in parts)
    return True


def annotations(source='lens'):
    book = defaultdict(dict)
    for kind, spelling, ipa, *labels in table(source):
        fields = [s.split('|') for s in (spelling, ipa, *labels)]
        parts = [list(p) for p in zip(*fields, strict=True)]
        name = ''.join(fields[0])
        if kind in book[name]:
            raise ValueError('Duplicate annotation: ' + name)
        book[name][kind] = parts
    return book


def morphology(w, entries, related):
    """Require an attested related stem with the same surface pronunciation."""
    word, ipa = w['w'], w['ipa']
    for suffix, sound, hint in (
        ('ly', 'li', '……地'), ('ness', 'nəs', '性质或状态'), ('less', 'ləs', '没有'),
        ('ful', 'fəl', '具有……的'), ('ment', 'mənt', '行为或结果'), ('ship', 'ʃɪp', '关系或身份'),
        ('ing', 'ɪŋ', '动作或过程')):
        if not word.endswith(suffix) or not ipa.endswith(sound):
            continue
        root, base = word[:-len(suffix)], ipa[:-len(sound)]
        stem = entries.get(root)
        if (not stem or root not in related or root in ('hard','late','near','high','short','most','bare')
                or stem.get('variants') or stem['ipa'].lstrip('ˈ') != base.lstrip('ˈ')):
            continue
        if suffix == 'ly' and 'adv.' not in w['pos']:
            continue
        if suffix == 'ing' and 'v.' not in stem['pos']:
            continue
        return [[root, base, '词基'], [suffix, sound, hint]]


def compile_lens(words, details):
    entries = {key(w['w']): w for w in words}
    if len(entries) != len(words):
        raise ValueError('Conflicting headword in source data')
    cmu, notice = cmu_index(entries)
    manual = annotations()
    guides = annotations('guides')
    for name in guides:
        if key(name) not in entries or name in manual:
            raise ValueError('Unexpected guide: ' + name)
    readings = {k: row for k, *row in table('readings')}
    if not set(manual) <= {w['w'] for w in words} or not set(readings) <= entries.keys():
        raise ValueError('Orphan Word Lens record')
    for term, w in entries.items():
        if term in readings:
            a, b, *others = readings[term]
            ips = re.findall(r'/([^/]+)/', '/' + w['ipa'] + '/') + others
            if len(ips) != 2:
                raise ValueError('Review readings for ' + term)
            w['variants'] = [dict(ipa=p, cn=meaning, source=(
                'atlas' if 'ai' in w and i < 2-len(others) else 'gagayu'))
                for i, (p, meaning) in enumerate(zip(ips, [a,b]))]
            w['ipa'], w['alt'] = ips[0], ips[1:]
        if '/' in w['ipa']:
            raise ValueError('Unresolved IPA: ' + term)

    counts, reasons = Counter(), Counter()
    missing, ambiguous, sources, skipped = {}, {}, {}, {}
    for term, w in entries.items():
        name, ipa = w['w'], w['ipa']
        candidates = cmu.get(term, [])
        tokens = units(ipa)
        matched = [j for j,c in enumerate(candidates) if matches(tokens, c)]
        count = sum(map(vowel, tokens))
        phrase = ' ' in term or 'ch' in manual.get(name,{}) or 'ch' in guides.get(name,{})
        specified = manual.get(name, {})
        lens = dict(guides.get(name, {}), **specified)
        if w.get('partsIPA'):
            spelling, sounds = name.split(), ipa.split()
            lens['ch'] = [[s + (' ' if i+1<len(spelling) else ''), p]
                          for i,(s,p) in enumerate(zip(spelling,sounds,strict=True))]
        reason = None
        if candidates:
            counts['cmuHeadwords'] += 1
        if matched:
            counts['cmuAligned'] += 1
        if len(candidates) > 1 or w.get('variants'):
            ambiguous[name] = dict(candidates=len(candidates), matching=matched,
                                   readings=w.get('variants', []))
        if w.get('variants'):
            counts['labelledReadings'] += 1
            reason = 'requires-context'
        elif phrase:
            if name.count(' ') == ipa.count(' ') == 1 and 'ch' not in lens:
                left, right = name.split()
                a,b = ipa.split()
                lens['ch'] = [[left+' ',a],[right,b]]
            reason = 'phrase-alignment'
        elif not candidates:
            reason = 'no-cmu-entry'
        elif not matched:
            reason = 'pronunciation-or-stress-mismatch'
        elif not re.fullmatch('[A-Za-z]+',name) or '.' in ipa:
            reason = 'special-spelling-or-IPA'
        else:
            related = details[w['ai']][3] if 'ai' in w else []
            mo = morphology(w, entries, related)
            if mo and 'mo' not in lens:
                lens['mo'] = mo
            g = align(name,tokens)
            # A terminal e following a long vowel and one consonant. Keep it
            # visible as a silent letter only after the remaining phones align.
            if (not g and count == 1 and re.search(r'[aeiou][bdfklmnprstvz]e$',term)
                    and not any(t in STRESS for t in tokens)
                    and any(t in ('eɪ', 'aɪ', 'iː', 'oʊ', 'uː') for t in tokens)):
                core = align(name[:-1], tokens)
                if core and core[-1][0] == name[-2]:
                    result = [[s, ''.join(tokens[a:b])] for s,a,b in core]
                    lens.setdefault('ph', result + [[name[-1],'∅']])
            if g and count == 1 and len(g) >= 2 and not any(t in STRESS for t in tokens):
                lens.setdefault('ph', [[s, ''.join(tokens[a:b])] for s,a,b in g])
            if g and count > 1 and 'sy' not in lens:
                parts = syllables(g,tokens)
                # Use an attested affix/compound boundary only if both parts are
                # independently well-formed syllables with the same full IPA.
                if 'mo' in lens and count == 2 and not vowel(lens['mo'][1][1]):
                    proposed = [p[:2] for p in lens['mo']]
                    if validate(name,ipa,'sy',proposed):
                        parts = proposed
                if parts:
                    lens['sy'] = parts
            reason = 'uncertain-boundary' if g else 'no-unique-grapheme-alignment'
        if 'variants' in w and lens:
            raise ValueError('Unscoped annotation for ' + name)
        for mode,parts in lens.items():
            if not validate(name,ipa,mode,parts):
                raise ValueError('Invalid ' + mode + ' for ' + name)
            counts[mode] += 1
            counts[mode + ('Annotated' if mode in specified else 'Estimated')] += 1
        if lens:
            w['lens'] = lens
            w['estimated'] = [k for k in lens if k not in specified]
            counts['any'] += 1
            if 'ai' in w:
                counts['atlasAny'] += 1
            if w.get('starter'):
                counts['a1Any'] += 1
        else:
            missing[name] = reason
            reasons[reason] += 1
        if phrase:
            category = 'phrase'
        elif 'sy' in lens:
            category = 'polysyllable'
        elif 'ph' in lens or (matched and not w.get('variants')):
            category = 'monosyllable' if count == 1 else 'polysyllable'
        else:
            category = 'unresolved'
        counts[category] += 1
        if category == 'unresolved':
            skipped[name] = reason
        sources[name] = dict(record=w.get('atlasId') or term, base='atlas' if 'ai' in w else w['source'],
                             syllables=category, annotated=list(specified),
                             estimated=w.get('estimated', []), cmuMatch=matched)
    for name, ipa, cue, text, sound in table('contexts'):
        variants = entries[key(name)]['variants']
        reading = next(v for v in variants if v['ipa'] == ipa)
        parts = [list(p) for p in zip(text.split('|'), sound.split('|'), strict=True)]
        if not validate(name, ipa, 'ph', parts) or 'parts' in reading:
            raise ValueError('Invalid contextual reading: ' + name)
        reading.update(parts=parts, cue=cue)
    n = len(words)
    report = dict(total=n, chinese=sum(bool(re.search('[一-鿿]',w['cn'])) for w in words),
                  ipa=sum(bool(w['ipa']) for w in words), counts=dict(counts),
                  coveragePct={k:round(100*counts[k]/n,2) for k in (*KINDS,'any')},
                  missingReasons=dict(reasons), wholeOnly=missing, unresolved=skipped,
                  alternativeReadings=ambiguous, provenance=sources)
    return report,notice
