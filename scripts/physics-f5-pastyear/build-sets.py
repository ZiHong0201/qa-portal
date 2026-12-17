"""Pick 100 past-year K1 questions per Form 5 chapter (newest papers first), write 5 sets of 20 as JSON
and draw one picture per question (diagrams + picture options labelled A-D).

    py build-sets.py <raw.json> <existing.json> <out json> <picture dir> [form: 4 or 5, default 5]

Form 4 sets go to Form 4 and Form 5 (SPM covers both), like the 2026 trial F4 chapter sets.
"""
import os, re, sys, json, difflib, collections
from PIL import Image, ImageDraw, ImageFont

RAW, EXISTING, OUT, PICDIR = sys.argv[1:5]
FORM = int(sys.argv[5]) if len(sys.argv) > 5 else 5
GRADES = ['Form 5'] if FORM == 5 else ['Form 4', 'Form 5']
os.makedirs(PICDIR, exist_ok=True)
PER_CHAPTER, PER_SET = 100, 20

CHAPTER_NAMES_F4 = {1: 'Measurement', 2: 'Force and Motion I', 3: 'Gravitation', 4: 'Heat', 5: 'Waves',
                    6: 'Light and Optics'}
CHAPTER_NAMES = {1: 'Force and Motion II', 2: 'Pressure', 3: 'Electricity', 4: 'Electromagnetism',
                 5: 'Electronics', 6: 'Nuclear Physics', 7: 'Quantum Physics'}
SUBTOPICS_F4 = {
    'F4C1.1': 'Physical Quantities', 'F4C1.2': 'Scientific Investigation', 'F4C2.1': 'Linear Motion',
    'F4C2.2': 'Linear Motion Graphs', 'F4C2.3': 'Free Fall Motion', 'F4C2.4': 'Inertia', 'F4C2.5': 'Momentum',
    'F4C2.6': 'Force', 'F4C2.7': 'Impulse and Impulsive Force', 'F4C2.8': 'Weight',
    'F4C3.1': "Newton's Universal Law of Gravitation", 'F4C3.2': "Kepler's Laws", 'F4C3.3': 'Man-made Satellites',
    'F4C4.1': 'Thermal Equilibrium', 'F4C4.2': 'Specific Heat Capacity', 'F4C4.3': 'Specific Latent Heat',
    'F4C4.4': 'Gas Laws', 'F4C5.1': 'Fundamentals of Waves', 'F4C5.2': 'Damping and Resonance',
    'F4C5.3': 'Reflection of Waves', 'F4C5.4': 'Refraction of Waves', 'F4C5.5': 'Diffraction of Waves',
    'F4C5.6': 'Interference of Waves', 'F4C5.7': 'Electromagnetic Waves', 'F4C6.1': 'Refraction of Light',
    'F4C6.2': 'Total Internal Reflection', 'F4C6.3': 'Image Formation by Lenses', 'F4C6.4': 'Thin Lens Formula',
    'F4C6.5': 'Optical Instruments', 'F4C6.6': 'Image Formation by Spherical Mirrors'}
SUBTOPICS = {
    'F5C1.1': 'Resultant Force', 'F5C1.2': 'Resolution of Forces', 'F5C1.3': 'Forces in Equilibrium',
    'F5C1.4': 'Elasticity', 'F5C2.1': 'Pressure in Liquids', 'F5C2.2': 'Atmospheric Pressure',
    'F5C2.3': 'Gas Pressure', 'F5C2.4': "Pascal's Principle", 'F5C2.5': "Archimedes' Principle",
    'F5C2.6': "Bernoulli's Principle", 'F5C3.1': 'Current and Potential Difference', 'F5C3.2': 'Resistance',
    'F5C3.3': 'E.m.f. and Internal Resistance', 'F5C3.4': 'Electrical Energy and Power',
    'F5C4.1': 'Force on a Current-carrying Conductor', 'F5C4.2': 'Electromagnetic Induction',
    'F5C4.3': 'Transformer', 'F5C5.1': 'Electron', 'F5C5.2': 'Semiconductor Diode', 'F5C5.3': 'Transistor',
    'F5C6.1': 'Radioactive Decay', 'F5C6.2': 'Nuclear Energy', 'F5C7.1': 'Quantum Theory of Light',
    'F5C7.2': 'Photoelectric Effect', 'F5C7.3': "Einstein's Photoelectric Theory"}
if FORM == 4:
    CHAPTER_NAMES, SUBTOPICS = CHAPTER_NAMES_F4, SUBTOPICS_F4

# ------------------------------------------------------------------ markup -> plain unicode
SUP = dict(zip('0123456789+-−=()niax', '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁻⁼⁽⁾ⁿⁱᵃˣ'))
SUB = dict(zip('0123456789+-−=()aehijklmnoprstuvx', '₀₁₂₃₄₅₆₇₈₉₊₋₋₌₍₎ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ'))
GREEK = {'pi': 'π', 'theta': 'θ', 'times': '×', 'degree': '°', 'mu': 'μ', 'div': '÷', 'approx': '≈',
         'rho': 'ρ', 'lambda': 'λ', 'alpha': 'α', 'beta': 'β', 'gamma': 'γ', 'Omega': 'Ω', 'Delta': 'Δ',
         'rightarrow': '→', 'phi': 'φ', 'eta': 'η', 'epsilon': 'ε', 'sigma': 'σ', 'omega': 'ω', 'nu': 'ν',
         'cdot': '·', 'pm': '±', 'leq': '≤', 'geq': '≥', 'infty': '∞', 'quad': ' ', 'circ': '°', 'propto': '∝',
         'le': '≤', 'ge': '≥', 'ne': '≠', 'neq': '≠', 'to': '→', 'left': '', 'right': '', 'prime': '′'}


class Unknown(Exception):
    pass


def sup(t):
    t = t.strip()
    return ''.join(SUP[c] for c in t) if t and all(c in SUP for c in t) else '^(%s)' % t


def sub(t):
    t = t.strip()
    if t and all(c in SUB for c in t):
        return ''.join(SUB[c] for c in t)
    if t in ('1/2', '½'):
        return '½'
    return '_' + t if ' ' not in t else '_(%s)' % t


VULGAR = {('1', '2'): '½', ('1', '4'): '¼', ('3', '4'): '¾', ('1', '3'): '⅓', ('2', '3'): '⅔',
          ('1', '8'): '⅛', ('1', '5'): '⅕', ('1', '16'): '¹⁄₁₆'}
SIMPLE = re.compile(r'^[\w.,°²³¹⁰-⁹⁻₀-₉ₐ-ₜ√πλθμρΩΔ′]+$')


def wrap(t):
    t = t.strip()
    return t if SIMPLE.match(t) else '(%s)' % t


def math(s, i=0, stop=None):
    out = ''

    def group(i):
        if s[i] != '{':
            raise Unknown('group ' + s)
        t, i = math(s, i + 1, '}')
        return t, i + 1
    while i < len(s):
        c = s[i]
        if stop and c == stop:
            break
        if c == '\\':
            m = re.match(r'\\([a-zA-Z]+)', s[i:])
            if not m:
                out += s[i + 1]; i += 2; continue
            cmd = m.group(1); i += len(m.group(0))
            if cmd in ('frac', 'dfrac'):
                a, i = group(i); b, i = group(i)
                v = VULGAR.get((a.strip(), b.strip()))
                if v and not out.endswith(tuple('0123456789')):
                    out += v
                elif v:
                    out += ' ' + v
                else:
                    out += '%s/%s' % (wrap(a), wrap(b))
            elif cmd == 'sqrt':
                a, i = group(i)
                out += '√' + wrap(a)
            elif cmd in ('text', 'mathrm', 'mathbf'):
                a, i = group(i); out += a
            elif cmd == 'paren':
                a, i = group(i); out += '(%s)' % a
            elif cmd in GREEK:
                out += GREEK[cmd]
            else:
                raise Unknown('cmd ' + cmd)
        elif c in '^_':
            if s[i + 1] == '{':
                a, i = group(i + 1)
            else:
                a, i = s[i + 1], i + 2
            out += sup(a) if c == '^' else sub(a)
        elif c == '{':
            a, i = group(i); out += a
        else:
            out += '−' if c == '-' else c
            i += 1
    if stop:
        return out, i
    return out


def plain(text):
    if text is None:
        return ''
    out = ''
    for tok in re.split(r'(\$[^$]+\$|\*\*.+?\*\*|\*.+?\*|\^.+?\^|_\{.+?\})', str(text)):
        if not tok:
            continue
        if tok.startswith('$'):
            out += math(tok[1:-1])
        elif tok.startswith('**'):
            out += plain(tok[2:-2])
        elif tok.startswith('*') and len(tok) > 2:
            out += plain(tok[1:-1])
        elif tok.startswith('^') and len(tok) > 2:
            out += sup(plain(tok[1:-1]))
        elif tok.startswith('_{'):
            out += sub(plain(tok[2:-1]))
        else:
            out += tok
    if '$' in out:
        raise Unknown('dollar ' + out)
    return out.replace('\t', ' ').strip()


ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII']


def marker(fmt, k):
    return {'upperRoman': ROMAN[k], 'lowerRoman': ROMAN[k].lower(), 'upperLetter': 'ABCDEFGH'[k],
            'lowerLetter': 'abcdefgh'[k], 'decimal': str(k + 1)}.get(fmt) or ROMAN[k]


# ------------------------------------------------------------------ one question
def convert(q):
    blocks, pics, opts, answer, picopts = [], [], None, None, None
    counters = collections.Counter()
    for e in q['events']:
        kind = e[0]
        if kind == 'stem' or (kind == 'para' and not (len(e) > 2 and e[2])):
            t = plain(e[1])
            if re.fullmatch(r'(Diagram|Table|Rajah|Jadual)\s*\d+(\.\d+)?', t):
                continue
            blocks.append(t)
        elif kind == 'para':          # a numbered list paragraph (statements I, II, III...)
            num = str(e[2])
            fmt = q['listfmt'].get(num, 'upperRoman')
            k = counters[num]; counters[num] += 1
            line = '%s. %s' % (marker(fmt, k), plain(e[1]))
            if k and blocks:
                blocks[-1] += '\n' + line
            else:
                blocks.append(line)
        elif kind == 'stmts':
            blocks.append('\n'.join('%s. %s' % (ROMAN[k], plain(t)) for k, t in enumerate(e[1])))
            answer = e[2] or answer
        elif kind in ('fig', 'img'):
            pics.append((e[1], e[2] if kind == 'fig' else None))
        elif kind == 'tbl':
            rows = []
            for row in e[1]:
                cells = []
                for c in row:
                    if any(k == 'img' for k, _ in c):
                        raise Unknown('picture in table')
                    cells.append(' '.join(plain(v) for _, v in c if v).strip())
                if any(cells):
                    rows.append(' | '.join(cells))
            if len(rows) < 2:
                raise Unknown('table')
            blocks.append('\n'.join(rows))
        elif kind == 'opts':
            opts = [plain(o) for o in e[1]]; answer = e[2]
        elif kind == 'picopts':
            picopts = e[1]; answer = e[2]
            if e[3] and any(e[3]):
                raise Unknown('labelled picture options')
            opts = ['A', 'B', 'C', 'D'][:len(e[1])]
        elif kind == 'combo':
            if e[4]:
                raise Unknown('pictures in option table')
            head = [plain(h) for h in e[1]]
            opts = [' | '.join('%s: %s' % (h, plain(v)) for h, v in zip(head, row)) for row in e[2]]
            answer = e[3]
        elif kind == 'ans':
            answer = e[1] or answer
        else:
            raise Unknown(kind)
    if not opts or len(opts) != 4 or len(set(opts)) != 4 or not all(opts):
        raise Unknown('options %r' % (opts,))
    if answer not in ('A', 'B', 'C', 'D'):
        raise Unknown('answer %r' % answer)
    if not q.get('why'):
        raise Unknown('no working')
    if re.search(r'\bkey\b', q['why'], re.I):
        raise Unknown('disputed key')
    body = '\n\n'.join(b for b in blocks if b)
    if not body:
        raise Unknown('empty')
    return {'body': body, 'options': opts, 'answer': answer, 'why': plain(q['why']),
            'pics': pics, 'picopts': picopts}


# ------------------------------------------------------------------ picture
FONT = ImageFont.truetype('C:/Windows/Fonts/timesbd.ttf', 30)
LFONT = ImageFont.truetype('C:/Windows/Fonts/timesbd.ttf', 34)


def load_img(path, maxw):
    im = Image.open(path)
    if im.mode in ('RGBA', 'LA', 'P'):
        im = im.convert('RGBA')
        bg = Image.new('RGBA', im.size, 'white'); bg.alpha_composite(im); im = bg
    im = im.convert('RGB')
    if im.width > maxw:
        im = im.resize((maxw, round(im.height * maxw / im.width)), Image.LANCZOS)
    return im


def draw_picture(q, c, out):
    figs = q['figs']
    parts = []                         # rows of (image) stacked
    W = 1100
    for name, cap in c['pics']:
        im = load_img(os.path.join(figs, name), W - 40)
        if cap:
            tw = FONT.getbbox(cap)[2]
            canvas = Image.new('RGB', (max(im.width, tw), im.height + 50), 'white')
            canvas.paste(im, ((canvas.width - im.width) // 2, 0))
            ImageDraw.Draw(canvas).text(((canvas.width - tw) // 2, im.height + 10), cap, fill='black', font=FONT)
            im = canvas
        parts.append(im)
    if c['picopts']:
        cellw = (W - 60) // 2
        ims = [load_img(os.path.join(figs, n), cellw - 60) for n in c['picopts']]
        rowh = [max(ims[0].height, ims[1].height), max(ims[2].height, ims[3].height)]
        grid = Image.new('RGB', (W - 40, rowh[0] + rowh[1] + 60), 'white')
        g = ImageDraw.Draw(grid)
        for k, im in enumerate(ims):
            x = (k % 2) * (cellw + 20)
            y = 0 if k < 2 else rowh[0] + 40
            g.text((x, y), 'ABCD'[k], fill='black', font=LFONT)
            grid.paste(im, (x + 50, y))
        parts.append(grid)
    if not parts:
        return False
    w = max(p.width for p in parts) + 40
    h = sum(p.height for p in parts) + 30 * (len(parts) + 1)
    page = Image.new('RGB', (w, h), 'white')
    y = 30
    for p in parts:
        page.paste(p, ((w - p.width) // 2, y)); y += p.height + 30
    page.convert('P', palette=Image.ADAPTIVE, colors=64).save(out, optimize=True)
    return True


# ------------------------------------------------------------------ selection
def year(p):
    return int(re.search(r'(\d{4})', p).group(1))


def order_key(q):
    # newest year first; in a year the real SPM paper first, then the trials
    return (-year(q['paper']), 0 if q['paper'].startswith('SPM') else 1, q['paper'], q['q'])


def norm(c):
    return re.sub(r'\W+', ' ', (c['body'] + ' ' + ' '.join(c['options'])).lower()).strip()


def main():
    raw = json.load(open(RAW, encoding='utf-8'))
    existing = []
    for r in json.load(open(EXISTING, encoding='utf-8')):
        e = {'body': r['body'] or '', 'options': (r['opts'] or '').split(' || ')}
        existing.append(norm(e))
    skipped = collections.Counter()
    chapters = collections.defaultdict(list)
    for q in raw:
        try:
            c = convert(q)
        except Unknown as ex:
            skipped[str(ex).split(' ')[0]] += 1
            continue
        c.update(paper=q['paper'], label=q['label'], q=q['q'], sub=q['sub'], src=q)
        chapters[int(q['sub'][3])].append(c)
    print('skipped', dict(skipped))

    def similar(a, pool):
        for b in pool:
            if abs(len(a) - len(b)) < 0.3 * max(len(a), 1) and difflib.SequenceMatcher(None, a, b).quick_ratio() > 0.85 \
                    and difflib.SequenceMatcher(None, a, b).ratio() > 0.85:
                return True
        return False

    sets_out = []
    for ch in sorted(chapters):
        cands = sorted(chapters[ch], key=order_key)
        # drop near-duplicates (the newest copy wins) and questions already in the portal
        uniq, seen = [], []
        for c in cands:
            n = norm(c)
            if similar(n, seen) or similar(n, existing):
                continue
            seen.append(n); uniq.append(c)
        recent = [c for c in uniq if year(c['paper']) >= 2021]
        pool = recent if len(recent) >= PER_CHAPTER else uniq
        # subtopic quotas in proportion to what the recent papers ask
        bysub = collections.defaultdict(list)
        for c in pool:
            bysub[c['sub']].append(c)
        total = len(pool)
        quota = {s: max(3, round(PER_CHAPTER * len(v) / total)) for s, v in bysub.items()}
        quota = {s: min(quota[s], len(bysub[s])) for s in quota}
        while sum(quota.values()) > PER_CHAPTER:
            s = max(quota, key=lambda s: quota[s]); quota[s] -= 1
        while sum(quota.values()) < PER_CHAPTER:
            s = max((s for s in quota if quota[s] < len(bysub[s])), key=lambda s: len(bysub[s]) - quota[s])
            quota[s] += 1
        chosen = []
        for s in sorted(bysub):
            chosen += bysub[s][:quota[s]]
        print('F%dC%d' % (FORM, ch), 'candidates', len(cands), 'unique', len(uniq), 'recent', len(recent),
              'quota', dict(sorted(quota.items())))
        # deal into 5 sets so each set covers the whole chapter, in subtopic order
        chosen.sort(key=lambda c: (c['sub'], order_key(c)))
        nsets = PER_CHAPTER // PER_SET
        groups = [chosen[k::nsets] for k in range(nsets)]
        for k, g in enumerate(groups):
            g.sort(key=lambda c: (c['sub'], order_key(c)))
            subs = sorted({c['sub'] for c in g})
            qs = []
            for i, c in enumerate(g):
                pic = None
                fn = 'f%dc%d-s%d-q%02d.png' % (FORM, ch, k + 1, i + 1)
                if draw_picture(c['src'], c, os.path.join(PICDIR, fn)):
                    pic = fn
                qs.append({'body': c['body'], 'options': c['options'], 'answer': c['answer'],
                           'explanation': '%s\n\nSource: %s, Paper 1 Q%d' % (c['why'], c['label'], c['q']),
                           'diagram': pic, 'subtopic': c['sub'], 'source': '%s Q%d' % (c['paper'], c['q'])})
            years = sorted({year(c['paper']) for c in g})
            sets_out.append({
                'grade': GRADES[0], 'grades': GRADES, 'chapter': ch,
                'title': 'Physics Form %d — Chapter %d: %s, Past Year Set %d' % (FORM, ch, CHAPTER_NAMES[ch], k + 1),
                'description': '20 SPM Paper 1 past-year questions (SPM and state trials, %s) on Chapter %d: %s, '
                               'covering %s.' % ('%d–%d' % (years[0], years[-1]) if len(years) > 1 else years[0],
                                                 ch, CHAPTER_NAMES[ch],
                                                 ', '.join('%s %s' % (s[3:], SUBTOPICS[s]) for s in subs)),
                'questions': qs})
    json.dump({'sets': sets_out}, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('sets', len(sets_out), 'questions', sum(len(s['questions']) for s in sets_out))


main()
