"""Notify IndexNow only after the intended public HTML is live."""
import argparse
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import subprocess
import time
from urllib import request, robotparser
from urllib.error import HTTPError, URLError
from xml.etree import ElementTree as XML

HOST = 'bccconsulting.kr'
BASE = 'https://' + HOST + '/'
ENDPOINT = 'https://api.indexnow.org/indexnow'
START = {'busan-ai-education/', 'ai-automation-education/',
         'cases/hospital-admin-ai-education.html', 'cases/ai-work-instruction-verification.html'}


class NoRedirect(request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def fetch(url, data=None):
    headers = {'User-Agent': 'BCC-Publication-Check/1.0'}
    if data is not None:
        headers['Content-Type'] = 'application/json; charset=utf-8'
    with request.build_opener(NoRedirect).open(
            request.Request(url, data=data, headers=headers), timeout=15) as res:
        return res.status, res.headers, res.read()


def pages(xml):
    result = {}
    for node in XML.fromstring(xml).findall('{*}url'):
        url = node.findtext('{*}loc', '').strip()
        path = url.removeprefix(BASE)
        if not url.startswith(BASE) or not re.fullmatch(r'(?:[A-Za-z0-9_-]+/)*(?:[A-Za-z0-9_-]+\.html)?', path):
            raise ValueError('Unexpected sitemap URL')
        result[path] = path + ('index.html' if url.endswith('/') else '')
    return result


class Head(HTMLParser):
    def __init__(self):
        super().__init__()
        self.blocked = False
        self.canon = []

    def handle_starttag(self, tag, attrs):
        a = {k: v or '' for k, v in attrs}
        if tag == 'link' and 'canonical' in a.get('rel', '').lower().split():
            self.canon.append(a.get('href'))
        if tag == 'meta' and a.get('name','').lower() in ('robots','bingbot','googlebot','oai-searchbot'):
            self.blocked |= bool(re.search(r'\b(noindex|none)\b', a.get('content',''), re.I))


def public(url, html, headers, robots):
    head = Head()
    head.feed(html.decode('utf-8'))
    tags = ','.join(headers.get_all('X-Robots-Tag', []))
    return (not head.blocked and not re.search(r'\b(noindex|none)\b', tags, re.I)
            and (not head.canon or head.canon == [url])
            and all(robots.can_fetch(bot, url) for bot in ('bingbot','Googlebot','OAI-SearchBot')))


def changed(before, mapping):
    if not re.fullmatch('[0-9a-f]{40}', before) or before == '0'*40:
        raise ValueError('A valid previous commit is required')
    diff = subprocess.check_output(['git','diff','--name-only','-z',before,'HEAD']).decode().split('\0')
    prior = pages(subprocess.check_output(['git','show',before+':sitemap.xml']))
    targets = {p for p,f in mapping.items() if f in diff or p not in prior}
    if '.github/workflows/bcc-indexnow.yml' in diff and subprocess.run(
            ['git','cat-file','-e',before+':.github/workflows/bcc-indexnow.yml'],
            stderr=subprocess.DEVNULL).returncode:
        targets |= START
    return targets


def get(url):
    status, headers, body = fetch(url)
    if status != 200:
        raise ValueError('GET failed: ' + str(status))
    return headers, body


def verify(targets, mapping, key):
    if get(BASE+key+'.txt')[1].decode().strip() != key:
        raise ValueError('Key file not live')
    live = pages(get(BASE+'sitemap.xml')[1])
    robots = robotparser.RobotFileParser()
    robots.parse(get(BASE+'robots.txt')[1].decode().splitlines())
    for path in sorted(targets):
        if path not in live:
            raise ValueError('Missing from live sitemap: '+path)
        url = BASE + path
        headers, html = get(url)
        if html != Path(mapping[path]).read_bytes():
            raise ValueError('Production differs: '+path)
        if not public(url, html, headers, robots):
            raise ValueError('Check canonical or robots: '+path)
        print('Verified', url, flush=True)


def main():
    parser = argparse.ArgumentParser()
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument('--before')
    group.add_argument('--paths', nargs='+', help='Sitemap paths relative to domain root')
    parser.add_argument('--send', action='store_true')
    parser.add_argument('--attempts', type=int, default=1)
    args = parser.parse_args()
    mapping = pages(Path('sitemap.xml').read_bytes())
    targets = set(args.paths) if args.paths else changed(args.before, mapping)
    if not targets:
        print('No public page changes')
        return
    if not targets <= mapping.keys() or not 1 <= args.attempts <= 30:
        raise ValueError('Invalid targets or retry count')
    keyfile, = [p for p in Path('.').glob('*.txt') if re.fullmatch('[a-f0-9]{32}',p.stem)]
    key = keyfile.stem
    assert keyfile.read_text().strip() == key
    for i in range(args.attempts):
        try:
            verify(targets, mapping, key)
            break
        except (URLError, TimeoutError, ValueError) as err:
            if i+1 == args.attempts:
                raise
            print('Waiting for production:', err, flush=True)
            time.sleep(20)
    if args.send:
        payload = dict(host=HOST, key=key, keyLocation=BASE+key+'.txt',
                       urlList=[BASE+p for p in sorted(targets)])
        try:
            status, _, _ = fetch(ENDPOINT, json.dumps(payload).encode())
        except HTTPError as err:
            raise SystemExit('IndexNow HTTP '+str(err.code)) from None
        print('IndexNow HTTP',status,'URLs',len(targets))
        if status not in (200,202):
            raise SystemExit(1)


if __name__ == '__main__':
    main()
