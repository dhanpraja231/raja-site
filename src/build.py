import base64, html as html_lib, json, pathlib, urllib.parse

ROOT = pathlib.Path(__file__).resolve().parent
BADGES = ROOT / 'assets/badges'
FONT = base64.b64encode((ROOT / 'assets/bricolage-grotesque-latin-wght-normal.woff2').read_bytes()).decode()

INK, GREEN, DEEP = '#f4f7ef', '#b8e86b', '#0f2b24'


# ---------- portrait, made by portrait.py ----------
PORTRAIT = (ROOT / 'assets/portrait.json').read_text()
PORTRAIT_TEXT = html_lib.escape('\n'.join(json.loads(PORTRAIT)['text']))   # shown without JavaScript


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

APPJS = (ROOT / 'app.js').read_text()
FUNCSS = (ROOT / 'fun.css').read_text()

html = (ROOT / 'template.html').read_text()
for key, value in {'FONT': FONT, 'PORTRAIT_TEXT': PORTRAIT_TEXT, 'SUPPORTERS': SUP, 'FAVICON': FAVICON,
                   'PORTRAIT': PORTRAIT.replace('</', '<\\/'), 'FUNCSS': FUNCSS, 'APPJS': APPJS}.items():
    html = html.replace('{{' + key + '}}', value)
assert '{{' not in html
(ROOT.parent / 'index.html').write_text(html)
print(len(html))
