"""Trace every past-year paper's builder calls and save each F5-chapter question as structured data.

    py extract.py <By Chapter/_build dir> <out.json> [form: 4 or 5, default 5]
"""
import os, sys, re, json, html, traceback

BUILD = sys.argv[1]
OUT = sys.argv[2]
sys.path.insert(0, BUILD)
import pylib  # noqa: E402

FORM = int(sys.argv[3]) if len(sys.argv) > 3 else 5
CHAPTERS = {'F%dC%d' % (FORM, i) for i in range(1, 8)}


def cell_texts(xml, cmap):
    """Rows of a table (list of strings per row) from tbl() row xml, using cpara/image records."""
    rows = []
    for r in xml:
        cells = re.split(r'<w:tc>', r)[1:]
        row = []
        for c in cells:
            parts = []
            for x, kind, val in cmap:
                if x and x in c:
                    parts.append((c.index(x), kind, val))
            parts.sort()
            row.append([(k, v) for _, k, v in parts])
        rows.append(row)
    return rows


def trace(folder):
    ns = pylib.load(folder)
    cls = ns['Paper']
    st = {'depth': 0, 'qn': 0}
    events = {}
    cmap = []          # (xml, 'text'|'img', value) for cpara / image results
    listfmt = {}

    def rec(ev):
        events.setdefault(st['qn'], []).append(ev)

    def wrap(name, make_ev):
        orig = getattr(cls, name, None)
        if orig is None:
            return

        def f(self, *a, **k):
            if st['depth'] == 0:
                ev = make_ev(self, *a, **k)
                if ev:
                    rec(ev)
            st['depth'] += 1
            try:
                return orig(self, *a, **k)
            finally:
                st['depth'] -= 1
        setattr(cls, name, f)

    def arg(a, k, i, name, default=None):
        return a[i] if len(a) > i else k.get(name, default)

    orig_stem = cls.stem

    def stem(self, *a, **k):
        st['qn'] = self.qn + 1
        rec(('stem', arg(a, k, 0, 'text')))
        st['depth'] += 1
        try:
            return orig_stem(self, *a, **k)
        finally:
            st['depth'] -= 1
    cls.stem = stem
    wrap('options', lambda s, *a, **k: ('opts', list(arg(a, k, 0, 'opts')), arg(a, k, 1, 'correct')))
    wrap('pic_options', lambda s, *a, **k: ('picopts', list(arg(a, k, 0, 'names')), arg(a, k, 1, 'correct'),
                                            arg(a, k, 3, 'labels')))
    wrap('combo', lambda s, *a, **k: ('combo', list(arg(a, k, 0, 'head')), [list(r) for r in arg(a, k, 1, 'rows')],
                                      arg(a, k, 2, 'correct'), arg(a, k, 4, 'pics', False)))
    wrap('table_options', lambda s, *a, **k: ('combo', list(arg(a, k, 0, 'head')),
                                              [list(r) for r in arg(a, k, 1, 'rows')], arg(a, k, 2, 'correct'), False))
    wrap('statements', lambda s, *a, **k: ('stmts', list(arg(a, k, 0, 'items')), arg(a, k, 1, 'correct')))
    wrap('fig', lambda s, *a, **k: ('fig', arg(a, k, 0, 'name'), 'Diagram %s' % arg(a, k, 2, 'n')))
    wrap('tab', lambda s, *a, **k: ('fig', arg(a, k, 0, 'name'), 'Table %s' % arg(a, k, 2, 'n')))
    wrap('figure', lambda s, *a, **k: ('fig', arg(a, k, 0, 'name'), None))
    wrap('figs_row', lambda s, *a, **k: ('figsrow', [list(x) for x in arg(a, k, 0, 'items')]))
    wrap('text', lambda s, *a, **k: ('para', arg(a, k, 0, 't')))
    wrap('box', lambda s, *a, **k: ('para', arg(a, k, 0, 't')))
    wrap('note', lambda s, *a, **k: ('para', arg(a, k, 0, 'text')))
    wrap('answer_line', lambda s, *a, **k: ('ans', arg(a, k, 0, 'correct')))
    orig_image = cls.image

    def image(self, *a, **k):
        x = orig_image(self, *a, **k)
        name = arg(a, k, 0, 'name')
        cmap.append((x, 'img', name))
        if st['depth'] == 0 and not st.get('intbl'):
            rec(('img', name))
        return x
    cls.image = image
    orig_nl = cls.new_list

    def new_list(self, levels):
        n = orig_nl(self, levels)
        listfmt[n] = levels[0][0]
        return n
    cls.new_list = new_list

    g_para, g_cpara, g_tbl = ns['para'], ns['cpara'], ns['tbl']

    def para(text='', *a, **k):
        x = g_para(text, *a, **k)
        if st['depth'] == 0 and text:
            rec(('para', text, k.get('num')))
        cmap.append((x, 'text', text))
        return x

    def cpara(text, *a, **k):
        x = g_cpara(text, *a, **k)
        cmap.append((x, 'text', text))
        return x

    def tbl(rows, *a, **k):
        x = g_tbl(rows, *a, **k)
        if st['depth'] == 0:
            rec(('tbl', cell_texts(rows, cmap)))
        return x
    ns['para'], ns['cpara'], ns['tbl'] = para, cpara, tbl

    for m in ('heading', 'summary'):
        if hasattr(cls, m):
            setattr(cls, m, lambda self, *a, **k: None)
    ns['Doc'] = cls
    d = cls(True, pylib.shell_sect(ns), '')
    d.pb = set()
    d.nid, d.pic = 100, 0
    cwd = os.getcwd()
    os.chdir(os.path.dirname(ns['__file__']))
    try:
        ns['paper'](d)
    finally:
        os.chdir(cwd)
    figs = os.path.join(os.path.dirname(ns['__file__']), 'figs')
    return events, ns.get('WHY', {}), listfmt, figs


def main():
    out = []
    for folder in pylib.papers():
        tf = os.path.join(pylib.TAGS, folder + '.json')
        if not os.path.exists(tf):
            continue
        tags = json.load(open(tf, encoding='utf-8'))
        want = {int(k): v for k, v in tags.items() if v[:4] in CHAPTERS}
        if not want:
            continue
        try:
            events, why, listfmt, figs = trace(folder)
        except Exception:
            print('FAIL', folder, traceback.format_exc().splitlines()[-1])
            continue
        for qn, sub in sorted(want.items()):
            out.append({'paper': folder, 'label': pylib.label(folder), 'q': qn, 'sub': sub,
                        'events': events.get(qn, []), 'why': why.get(qn), 'figs': figs,
                        'listfmt': {str(k): v for k, v in listfmt.items()}})
        print(folder, len(want))
    json.dump(out, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False)
    print('total', len(out))


main()
