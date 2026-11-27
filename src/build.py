import base64, pathlib, urllib.parse

ROOT = pathlib.Path(__file__).resolve().parent
BADGES = ROOT / 'assets/badges'
FONT = base64.b64encode((ROOT / 'assets/bricolage-grotesque-latin-wght-normal.woff2').read_bytes()).decode()

INK, GREEN, DEEP = '#f4f7ef', '#b8e86b', '#0f2b24'
TOP, LEFT, RIGHT, EDGE, HOLE = '#245444', '#1a4236', '#143529', '#86bca6', '#0a1f1a'
C = 0.8660254

# ---------- isometric cabinet ----------
O = (250, 215)                 # screen position of the cabinet's back corner at floor level
W, D = 300, 170                # width along x, depth along y
DH, GAP = 70, 10               # drawer height and spacing
H = 3 * DH + 4 * GAP
PULL = 84


def P(x, y, z):
    return (O[0] + (x - y) * C, O[1] + (x + y) * 0.5 - z + H)


def poly(pts, fill, stroke=EDGE, width=1.3):
    s = ' '.join(f'{a:.1f},{b:.1f}' for a, b in (P(*p) for p in pts))
    return f'<polygon points="{s}" fill="{fill}" stroke="{stroke}" stroke-width="{width}" stroke-linejoin="round"/>'


def front(y, z0, label, active):
    fill, slot = (GREEN, DEEP) if active else (LEFT, HOLE)
    x0, x1 = 12, W - 12
    face = (poly([(x0, y, z0), (x1, y, z0), (x1, y, z0 + DH), (x0, y, z0 + DH)], fill)
            + poly([(x0 + 100, y, z0 + 15), (x1 - 100, y, z0 + 15), (x1 - 100, y, z0 + 25), (x0 + 100, y, z0 + 25)], slot, slot))
    if active:                 # only the open drawer is labelled, so no label is ever half hidden
        px, py = P(W / 2, y, z0 + 41)
        face += (f'<text text-anchor="middle" transform="matrix({C},0.5,0,1,{px:.1f},{py:.1f})" font-size="23" '
                 f'font-weight="700" fill="{DEEP}">{label}</text>')
    return face


LABELS = ['Factoriet', 'The registry', 'Community']


def zof(i):                    # drawer 0 is the top one
    return GAP + (2 - i) * (DH + GAP)


def cabinet(open_i):
    out = [
        poly([(0, D, 0), (W, D, 0), (W, D, H), (0, D, H)], RIGHT),
        poly([(W, 0, 0), (W, D, 0), (W, D, H), (W, 0, H)], RIGHT),
        poly([(0, 0, H), (W, 0, H), (W, D, H), (0, D, H)], TOP),
    ]
    for k in range(7):         # vent slits on the side
        y = 34 + k * 17
        (ax, ay), (bx, by) = P(W, y, H - 46), P(W, y, H - 20)
        out.append(f'<line x1="{ax:.1f}" y1="{ay:.1f}" x2="{bx:.1f}" y2="{by:.1f}" stroke="{EDGE}" stroke-width="2"/>')
    for i in (2, 1, 0):
        z = zof(i)
        if i == open_i:
            continue
        out.append(f'<g class="drawer" data-i="{i}">{front(D, z, LABELS[i], False)}</g>')
    i, z = open_i, zof(open_i)
    x0, x1, y0, y1 = 12, W - 12, D, D + PULL
    tray = [poly([(x0, y0, z), (x1, y0, z), (x1, y0, z + DH), (x0, y0, z + DH)], HOLE, HOLE),
            poly([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], HOLE),
            poly([(x0, y0, z), (x0, y1, z), (x0, y1, z + DH - 14), (x0, y0, z + DH - 14)], LEFT)]
    for k, yy in enumerate(range(D + 20, D + PULL - 6, 20)):   # upright cards filed in the drawer
        fill = GREEN if k == 1 else INK
        tray.append(poly([(x0 + 14, yy, z + 8), (x1 - 14, yy, z + 8), (x1 - 14, yy, z + DH - 6), (x0 + 14, yy, z + DH - 6)], fill, DEEP))
        tab = x0 + 28 + k * 56
        tray.append(poly([(tab, yy, z + DH - 6), (tab + 44, yy, z + DH - 6), (tab + 44, yy, z + DH + 6), (tab, yy, z + DH + 6)], fill, DEEP))
    tray.append(poly([(x1, y0, z), (x1, y1, z), (x1, y1, z + DH - 14), (x1, y0, z + DH - 14)], RIGHT))
    tray.append(front(y1, z, LABELS[i], True))
    out.append(f'<g class="drawer" data-i="{i}">{"".join(tray)}</g>')
    return ''.join(out)


def bounds():
    pts = [P(x, y, z) for x in (0, W) for y in (0, D + PULL) for z in (0, H + 8)]
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    return f'{min(xs) - 6:.0f} {min(ys) - 6:.0f} {max(xs) - min(xs) + 12:.0f} {max(ys) - min(ys) + 12:.0f}'


CABINETS = ''.join(f'<g class="state" data-state="{i}"{"" if i == 0 else " hidden"}>{cabinet(i)}</g>' for i in range(3))


# ---------- supporters ----------
def local(name):
    return 'data:image/svg+xml;base64,' + base64.b64encode((BADGES / name).read_bytes()).decode()


SUPPORTERS = [
    ('https://www.joinef.com/wp-content/themes/joinef2023/img/framework/logo-new.svg', 'w-wide', 'Entrepreneurs First', 'Founder in Residence', 'https://www.joinef.com/'),
    ('https://grayscale.vc/static/4aa2c6e09f5e11b47eadb498d40e88f0/07eb6/gv-white-transparent.png', 'w-mid', 'Grayscale SF Program', 'by Grayscale Ventures', 'https://grayscale.vc/'),
    ('https://cdn.prod.website-files.com/68c1084e137e63873a526f0f/694517628ca952cb8e6766a8_antler-webclip.jpg', 'h-mark', 'Google for Startups Immersion', 'Powered by Antler India', 'https://blog.google/intl/en-in/company-news/helping-founders-build-stronger-ai-products-introducing-google-for-startups-immersion/'),
    (local('google-cloud.svg'), 'h-mark', 'Google Cloud', 'Startup program', 'https://cloud.google.com/startup'),
    (local('aws.svg'), 'h-mark', 'AWS Activate', 'Startup program', 'https://aws.amazon.com/activate/'),
    (local('azure.svg'), 'h-mark', 'Microsoft for Startups', 'Startup program', 'https://www.microsoft.com/startups'),
    (local('anthropic.svg'), 'w-wide', 'Anthropic', 'Startup program', 'https://www.anthropic.com/'),
    (local('mintlify.svg'), 'w-mid', 'Mintlify', 'Startup program', 'https://www.mintlify.com/'),
]
SUP = '\n'.join(
    f'<li><a href="{href}"><span class="logo"><img class="{size}" src="{src}" alt=""></span>'
    f'<strong>{name}</strong><span>{role}</span></a></li>'
    for src, size, name, role, href in SUPPORTERS)

FAVICON = 'data:image/svg+xml,' + urllib.parse.quote(
    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="{GREEN}"/>'
    f'<text x="16" y="22" text-anchor="middle" font-family="Arial" font-size="16" font-weight="700" fill="{DEEP}">SR</text></svg>')

import json, math
CABDATA = json.dumps({'O': O, 'W': W, 'D': D, 'DH': DH, 'GAP': GAP, 'PULL': PULL, 'labels': LABELS,
                      'colors': {'ink': INK, 'green': GREEN, 'deep': DEEP, 'top': TOP, 'left': LEFT, 'right': RIGHT, 'edge': EDGE, 'hole': HOLE}})
APPJS = (ROOT / 'app.js').read_text()
FUNCSS = (ROOT / 'fun.css').read_text()

html = (ROOT / 'template.html').read_text()
for key, value in {'FONT': FONT, 'CABINETS': CABINETS, 'VIEWBOX': bounds(), 'SUPPORTERS': SUP, 'FAVICON': FAVICON,
                   'CABDATA': CABDATA, 'FUNCSS': FUNCSS, 'APPJS': APPJS}.items():
    html = html.replace('{{' + key + '}}', value)
assert '{{' not in html
(ROOT.parent / 'index.html').write_text(html)
print(len(html))
