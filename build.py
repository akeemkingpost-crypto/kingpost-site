"""Turn the design's .dc.html pages into plain static pages for kingpost.llc."""
import html, json, re, sys, pathlib
import os as _os
R=_os.path.dirname(_os.path.abspath(__file__))

VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'}
RAW = {'textarea', 'script', 'style'}
HOLE = re.compile(r'\{\{\s*([^}]*?)\s*\}\}')
TAG = re.compile(r'<!--.*?-->|<(/?)([A-Za-z][A-Za-z0-9:-]*)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|\'[^\']*\'|[^\s>]+))?)*)\s*(/?)>', re.S)
ATTR = re.compile(r'([^\s=>/]+)(?:\s*=\s*("[^"]*"|\'[^\']*\'|[^\s>]+))?')


def parse(src):
    root = {'tag': '#root', 'attrs': [], 'kids': []}
    stack = [root]
    pos = 0
    while True:
        m = TAG.search(src, pos)
        text = src[pos:m.start() if m else len(src)]
        if text:
            stack[-1]['kids'].append(text)
        if not m:
            break
        pos = m.end()
        if m.group(0).startswith('<!--'):
            continue
        close, name, attrs, selfclose = m.groups()
        if close:
            while stack[-1]['tag'] != name:
                stack.pop()
            stack.pop()
            continue
        node = {'tag': name, 'attrs': [], 'kids': []}
        for am in ATTR.finditer(attrs):
            v = am.group(2)
            if v is not None and v[:1] in '"\'':
                v = v[1:-1]
            node['attrs'].append((am.group(1), v))
        stack[-1]['kids'].append(node)
        if name.lower() in RAW:
            end = src.index('</' + name, pos)
            if end > pos:
                node['kids'].append(src[pos:end])
            pos = src.index('>', end) + 1
            continue
        if name.lower() in VOID or selfclose:
            continue
        stack.append(node)
    return root


def lit(expr):
    if expr in ('true', 'false', 'null'):
        return expr
    if re.fullmatch(r'-?\d+(\.\d+)?', expr):
        return expr
    if expr[:1] in '"\'':
        return json.dumps(expr[1:-1])
    return None


CTR = [0]


def ref(expr, c):
    l = lit(expr)
    return l if l is not None else 'G(%s,%s)' % (c, json.dumps(expr))


def value(v, c):
    """Attribute value: whole hole -> raw, mixed -> string."""
    if v is None:
        return 'true'
    m = HOLE.fullmatch(v.strip())
    if m:
        return ref(m.group(1), c)
    return '+'.join(text(v, c)) or '""'


def text(t, c):
    out = []
    pos = 0
    for m in HOLE.finditer(t):
        if m.start() > pos:
            out.append(json.dumps(html.unescape(t[pos:m.start()])))
        out.append('S(%s)' % ref(m.group(1), c))
        pos = m.end()
    if pos < len(t):
        out.append(json.dumps(html.unescape(t[pos:])))
    return out


def link(v):
    if v and v.endswith('.dc.html'):
        name = v[:-8]
        return 'index.html' if name == 'Main' else name.lower() + '.html'
    return v


def emit(node, c, raw=False):
    if isinstance(node, str):
        if raw:
            return [json.dumps(node)]
        return text(node, c)
    tag = node['tag']
    attrs = dict(node['attrs'])
    if tag == 'sc-for':
        CTR[0] += 1
        cn = 'c%d' % CTR[0]
        kids = []
        for k in node['kids']:
            kids += emit(k, cn)
        return ['(%s||[]).map(function(x,i){var %s=P(%s,%s,x,i);return [%s];})' % (
            value(attrs['list'], c), cn, c, json.dumps(attrs.get('as', 'item')), ','.join(kids))]
    kids = []
    for k in node['kids']:
        kids += emit(k, c, raw=tag.lower() in RAW)
    kidjs = '[' + ','.join(kids) + ']'
    if tag == 'sc-if':
        return ['(%s?%s:null)' % (value(attrs['value'], c), kidjs)]
    props = []
    for k, v in node['attrs']:
        if k.startswith('hint-'):
            continue
        if k == 'href':
            v = link(v)
        props.append('%s:%s' % (json.dumps(k), value(v, c)))
    return ['H(%s,{%s},%s)' % (json.dumps(tag), ','.join(props), kidjs)]


def page(src_path, title_fallback='Kingpost'):
    s = pathlib.Path(src_path).read_text()
    title = re.search(r'<title>(.*?)</title>', s, re.S).group(1)
    helmet = s[s.index('<helmet>') + 8:s.index('</helmet>')]
    tpl = s[s.index('</helmet>') + 9:s.index('</x-dc>')]
    script = s[s.index('data-dc-script'):]
    script = script[script.index('>') + 1:script.index('</script>')]
    return title, helmet, tpl, script


T = '/tmp/claude-tool-results/4fb5763a-38c3-50a2-a6dd-d0ca1e17e0d3/'
ASSETS = {
    '9f6727d6463f50a0a5ca81e864e01745': ('missed-call.mp4', R+'/media/missed-call-web.mp4'),
    '2654a184ab4af867b7a5da98e425a4f9': ('missed-call-poster.jpg', R+'/media/poster.jpg'),
    '0906307cee8586230a5b2dbc07595c3b': ('burger.mp4', R+'/media/burger-scrub.mp4'),
    'c275df3f64571a5bf4bf0288e746d648': ('burger-poster.webp', R+'/media/burger-poster.webp'),
    'f4a730e22ae699322e7e0e55df04528e': ('phone-site.mp4', R+'/media/hero.mp4'),
    '1ae4edfc927192e4d4a30d8a8e9714cc': ('phone-site-poster.jpg', R+'/media/hero-poster.jpg'),
    '4fba878a2a47e13d94c87e13f381491c': ('hand-open.webp', R+'/media/hand-open.webp'),
    '5c82c9b571d2a074dc8199099db9e97a': ('hand-mid.webp', R+'/media/hand-mid.webp'),
    '499994c02e963ebaa0f8433fb0614d4d': ('hand-closed.webp', R+'/media/hand-closed.webp'),
    'c464d6511340bccf46aea4dd5f880b02': ('textback-1.jpg', T + 'mcp-claude-artifacts-blob-1796936011387-wtv515-f4013bb0.jpg'),
    '8c9d1e3954311362bbead8101a3c4c1e': ('textback-2.jpg', T + 'mcp-claude-artifacts-blob-1796936009583-am7otc-f187832d.jpg'),
    'adb549bd2c8a18a7d09da448dd6d95a4': ('textback-3.jpg', T + 'mcp-claude-artifacts-blob-1796936010642-xt9hne-135b7c6d.jpg'),
    'e15c4ada57fa225e17fc6ba30b8c0ddb': ('textback-4.jpg', T + 'mcp-claude-artifacts-blob-1796936012079-4t2vmw-8a3c9185.jpg'),
}
FAVICON = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 132 84" fill="none" stroke="#1E3A52" stroke-width="9" '
           'stroke-linejoin="miter" stroke-linecap="square"><path d="M66 76 L33.6 40.4" stroke="#94622A" stroke-width="7" stroke-linecap="butt"/>'
           '<path d="M66 76 L98.4 40.4" stroke="#94622A" stroke-width="7" stroke-linecap="butt"/><path d="M6 76 L66 10 L126 76 Z"/>'
           '<path d="M66 14 L66 76" stroke-linecap="butt"/></svg>')
DESC = ('Affordable, done-for-you website design in Phoenix, AZ. Kingpost builds and runs websites, Google Business Profiles, quote follow-up and an AI receptionist for small businesses that run on phone calls.')


def blobs(s):
    s = re.sub(r'\.kp-s[1-6]\{background-image:url\(/_blob/[0-9a-f]+\);[^}]*\}', '', s)
    for i, (name, _) in ASSETS.items():
        s = s.replace('/_blob/' + i, 'assets/' + name)
    left = re.findall(r'/_blob/[0-9a-f]+', s)
    assert not left, left
    return s


def head(title, helmet, page_name=''):
    return ('<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n'
            '<meta name="viewport" content="width=device-width, initial-scale=1">\n'
            '<title>%s</title>\n<meta name="description" content="%s">\n'
            '<link rel="icon" href="favicon.svg" type="image/svg+xml">\n'
            '%s'
            '<link rel="apple-touch-icon" href="apple-touch-icon.png">\n'
            '<meta property="og:type" content="website">\n<meta property="og:site_name" content="Kingpost">\n'
            '<meta property="og:title" content="%s">\n<meta property="og:description" content="%s">\n'
            '<meta property="og:url" content="https://kingpost.llc/%s">\n'
            '<meta property="og:image" content="https://kingpost.llc/og-kingpost.png">\n'
            '<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n'
            '<meta property="og:image:alt" content="Kingpost logo and name">\n'
            '<meta name="twitter:card" content="summary_large_image">\n'
            '<meta name="twitter:image" content="https://kingpost.llc/og-kingpost.png">\n'
            '%s\n%s</head>\n' % (title, html.escape(DESC), (('<link rel="canonical" href="https://kingpost.llc/">\n<script type="application/ld+json">' + open(R+'/static/ld.json').read().strip() + '</script>\n<script>document.documentElement.classList.add("kp-offers-js")</script>\n') if page_name == '' else '<link rel="canonical" href="https://kingpost.llc/' + page_name + '">\n'), html.escape(title), html.escape(DESC), page_name, blobs(helmet).strip(), (open(R+'/boot/boot.html').read() if page_name == '' else '')))


def static_body(tpl):
    tpl = re.sub(r'href="([A-Za-z]+)\.dc\.html"', lambda m: 'href="%s"' % link(m.group(1) + '.dc.html'), tpl)
    # the draft note is for Akeem, not visitors
    tpl = re.sub(r'<div[^>]*><strong>Draft\.</strong>.*?</div>\s*', '', tpl, flags=re.S)
    return blobs(tpl)


def rgbify(tpl):
    """Write inline-style hex colors the way the design runtime does (rgb(r, g, b)), so the dark-mode rules match."""
    def conv(m):
        h = m.group(1)
        if len(h) in (3, 4):
            h = ''.join(c * 2 for c in h)
        r, g, b = (int(h[i:i + 2], 16) for i in (0, 2, 4))
        if len(h) == 8:
            a = round(int(h[6:8], 16) / 255, 3)
            return 'rgba(%d, %d, %d, %s)' % (r, g, b, ('%g' % a))
        return 'rgb(%d, %d, %d)' % (r, g, b)
    def fix_style(m):
        return 'style="' + re.sub(r'#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b', conv, m.group(1)) + '"'
    return re.sub(r'style="([^"]*)"', fix_style, tpl)


def main():
    import shutil
    out = pathlib.Path(R+'/out')
    if out.exists():
        shutil.rmtree(out)
    (out / 'assets').mkdir(parents=True)
    for _, (name, src) in ASSETS.items():
        shutil.copy(src, out / 'assets' / name)
    (out / 'favicon.svg').write_text(FAVICON)
    shutil.copy(R+'/media/og-kingpost.png', out / 'og-kingpost.png')
    shutil.copy(R+'/media/apple-touch-icon.png', out / 'apple-touch-icon.png')
    shutil.copy(R+'/runtime.js', out / 'runtime.js')
    shutil.copy(R+'/site.js', out / 'site.js')
    for f in ('llms.txt', 'robots.txt', 'sitemap.xml'):
        shutil.copy(R+'/static/'+f, out / f)
    for name in ('Privacy', 'Terms'):
        title, helmet, tpl, _ = page(R+'/src/%s.dc.html' % name)
        assert '{{' not in tpl
        (out / (name.lower() + '.html')).write_text(head(title, helmet, name.lower() + '.html') + '<body>\n' + static_body(tpl).strip() + '\n</body>\n</html>\n')
    title, helmet, tpl, script = page(R+'/src/Main.dc.html')
    root = parse(rgbify(blobs(tpl)))
    kids = []
    for k in root['kids']:
        kids += emit(k, 'c0')
    app = ('var H=KP.h,G=KP.get,S=KP.str,P=KP.scope;\n'
           'function KP_TPL(c0){return [%s];}\n%s\n'
           'KP.mount(Component,KP_TPL,document.getElementById("app"));\n') % (','.join(kids), script.strip())
    (out / 'app.js').write_text(app)
    body = ('<body>\n' + open(R+'/boot/boot_body.html').read() + '<div id="app"><!--PRERENDER--></div>\n'
            '<script src="runtime.js"></script>\n<script src="app.js"></script>\n<script src="site.js"></script>\n</body>\n</html>\n')
    (out / 'index.html').write_text(head(title, helmet) + body)


if __name__ == '__main__':
    main()
