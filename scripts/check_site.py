"""Check built public files before release. Uses only Python's standard library."""
import argparse
import json
import struct
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse, unquote

class Page(HTMLParser):
    def __init__(self, text):
        super().__init__(); self.tags = []; self.ids = []; self.json = []; self.current = None
        self.feed(text)
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs); self.tags.append((tag, attrs))
        if 'id' in attrs: self.ids.append(attrs['id'])
        if tag == 'script' and attrs.get('type') == 'application/ld+json': self.current = ''
    def handle_data(self, data):
        if self.current is not None: self.current += data
    def handle_endtag(self, tag):
        if tag == 'script' and self.current is not None:
            self.json.append(json.loads(self.current)); self.current = None
    def meta(self, name):
        return next((a.get('content') for t,a in self.tags if t == 'meta' and (a.get('name') == name or a.get('property') == name)), None)

parser = argparse.ArgumentParser()
parser.add_argument('directory', type=Path)
parser.add_argument('--production', action='store_true')
args = parser.parse_args()
root = args.directory.resolve()
origin = 'https://siddhanttiwary.xyz'
html_files = list(root.rglob('*.html'))
assert html_files, 'No HTML generated'
for file in html_files:
    page = Page(file.read_text())
    assert len(page.ids) == len(set(page.ids)), f'Duplicate HTML IDs: {file}'
    assert sum(t == 'h1' for t,_ in page.tags) == 1, f'Expected one h1: {file}'
    canonical = [a['href'] for t,a in page.tags if t == 'link' and a.get('rel') == 'canonical']
    assert len(canonical) == 1 and canonical[0].startswith(origin + '/'), f'Invalid canonical: {file}'
    should_index = args.production and file.name != '404.html'
    assert ('noindex' not in page.meta('robots')) == should_index, f'Wrong indexing directive: {file}'
    assert page.meta('description') and page.meta('og:image') and page.meta('twitter:image:alt'), f'Missing share metadata: {file}'
    assert page.json and page.json[0].get('@graph'), f'Missing structured data: {file}'
    for node in page.json[0]['@graph']:
        assert node['@id'].startswith(origin + '/'), f'Noncanonical schema ID: {file}'
    scripts = [a.get('src','') for t,a in page.tags if t == 'script']
    assert sum('analytics.ahrefs.com/' in s for s in scripts) == int(args.production), f'Wrong Ahrefs count: {file}'
    assert not any('cloudflareinsights.com' in s for s in scripts), f'Cloudflare should be off by default: {file}'
    for tag, attrs in page.tags:
        for attr in ['href', 'src']:
            value = attrs.get(attr, '')
            if args.production and value:
                assert urlparse(value).hostname not in {'localhost', '127.0.0.1', '::1'}, f'Local-only URL published in {file}'
            if not value or value.startswith(('http:', 'https:', 'mailto:', 'data:')): continue
            url = urlparse(value)
            if url.path:
                target = root / unquote(url.path.lstrip('/'))
                if target.is_dir(): target /= 'index.html'
                assert target.exists(), f'Broken local resource {value} in {file}'
            if url.fragment:
                target_page = page if not url.path else Page(target.read_text())
                assert url.fragment in target_page.ids, f'Broken anchor {value} in {file}'
home = Page((root / 'index.html').read_text())
game = Page((root / 'bing-bong/index.html').read_text())
feed_project = Page((root / 'projects/the-feed/index.html').read_text())
assert game.meta('og:url') == origin + '/bing-bong/', 'Game canonical share URL changed'
assert 'board' in game.ids and 'equation-form' in game.ids, 'Game controls missing'
assert 'how-the-puzzle-works' in game.ids, 'Readable game explanation missing'
assert any(a.get('href') == '/bing-bong/' for t,a in home.tags if t == 'a'), 'Homepage game link missing'
game_image = origin + '/assets/bing-bong-share.png'
assert game.meta('og:image') == game_image and game.meta('twitter:image') == game_image, 'Game-specific social card missing'
assert any(node.get('@type') == 'VideoGame' and node.get('image') == game_image for node in game.json[0]['@graph']), 'Game schema/image missing'
assert any(a.get('href') == '/projects/the-feed/' for t,a in home.tags if t == 'a'), 'Homepage project explanation link missing'
assert feed_project.meta('og:url') == origin + '/projects/the-feed/', 'Project canonical share URL changed'
assert any(node.get('@type') == 'TechArticle' for node in feed_project.json[0]['@graph']), 'Project explanation schema missing'
assert any(a.get('href') == 'https://charsocial.siddhanttiwary.xyz/' for t,a in feed_project.tags if t == 'a'), 'Project live-app link missing'
for anchor in ['main','blogs','projects','about','experience','connect']:
    assert anchor in home.ids, f'Old anchor lost: {anchor}'
robots = (root/'robots.txt').read_text().strip()
if args.production:
    assert 'Allow: /' in robots and robots.endswith(origin+'/sitemap.xml'), 'Production robots rules changed'
else:
    assert robots == 'User-agent: *\nDisallow: /', 'Local builds must disallow crawling'
sitemap = ET.parse(root/'sitemap.xml')
locations = [el.text for el in sitemap.iter() if el.tag.endswith('loc')]
assert not any('404' in loc for loc in locations), '404 appeared in sitemap'
assert locations == [origin + '/', origin + '/bing-bong/', origin + '/projects/the-feed/'], f'Unexpected sitemap: {locations}'
for name in ['og-image.png', 'bing-bong-share.png']:
    png = (root/'assets'/name).read_bytes()
    assert png[:8] == b'\x89PNG\r\n\x1a\n' and struct.unpack('>II', png[16:24]) == (1200,630), f'Share card size incorrect: {name}'
for private in ['scripts', 'docs', 'README.md', 'Gemfile', 'Gemfile.lock', 'vendor', 'AGENTS.md',
                'src', 'external', 'node_modules', 'package.json', 'bun.lock', 'astro.config.ts', 'tsconfig.json',
                '_config.yml', 'index.md', '.git', '.env']:
    assert not (root/private).exists(), f'Private build material published: {private}'
assert (root/'CNAME').read_text().strip() == 'siddhanttiwary.xyz', 'Custom domain file lost'
assert (root/'.nojekyll').exists(), 'Static-host marker missing'
verification = '58f897f7c761689af4d58cfb63be349c'
assert (root/f'{verification}.txt').read_text().strip() == verification, 'IndexNow verification lost'
assert (root/'llms.txt').exists(), 'Identity index lost'
print(f'PASS: {len(html_files)} pages; canonical metadata, JSON-LD, anchors, assets, analytics, sitemap, share card and output hygiene')
