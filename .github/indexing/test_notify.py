import unittest
from email.message import Message
from unittest.mock import patch
from urllib.robotparser import RobotFileParser
import json
import notify as n


class Checks(unittest.TestCase):
    def test_sitemap(self):
        self.assertEqual(n.pages(b'<urlset><url><loc>https://bccconsulting.kr/</loc></url></urlset>'), {'':'index.html'})
        for bad in ('https://elsewhere.com/',n.BASE+'../',n.BASE+'?private',n.BASE+'api/secret.json'):
            with self.assertRaises(ValueError):
                n.pages(f'<urlset><url><loc>{bad}</loc></url></urlset>')

    def test_rules(self):
        h = Message()
        r = RobotFileParser()
        r.parse(['User-agent: *','Disallow: /closed/'])
        self.assertTrue(n.public(n.BASE,b'<html>',h,r))
        self.assertFalse(n.public(n.BASE+'closed/',b'<html>',h,r))
        for tag in (b'<meta content="noindex" name="robots">',b'<link href="/other" rel="canonical">'):
            self.assertFalse(n.public(n.BASE,tag,h,r))
        h['X-Robots-Tag']='noindex'
        self.assertFalse(n.public(n.BASE,b'<html>',h,r))

    @patch('notify.fetch')
    def test_submission(self, fetch):
        def serve(url, data=None):
            if data:
                self.assertEqual(url,n.ENDPOINT)
                self.assertEqual(json.loads(data)['urlList'],[n.BASE+'busan-ai-education/'])
                return 202, Message(), b''
            path = url.removeprefix(n.BASE)
            if path.endswith('/'):
                path += 'index.html'
            return 200,Message(),n.Path(path).read_bytes()
        fetch.side_effect = serve
        with patch('sys.argv',['notify','--paths','busan-ai-education/','--send']):
            n.main()
            self.assertEqual(fetch.call_count,5)
            fetch.reset_mock()
            fetch.side_effect=lambda u:(200,Message(),b'stale') if u.endswith('/') else serve(u)
            with self.assertRaises(ValueError):
                n.main()
            self.assertEqual(fetch.call_count,4)

    def test_diff(self):
        with patch('notify.subprocess.check_output',side_effect=[b'ai-automation-education/index.html\x00README.md\x00',n.Path('sitemap.xml').read_bytes()]):
            self.assertEqual(n.changed('a'*40,n.pages(n.Path('sitemap.xml').read_bytes())),{'ai-automation-education/'})

if __name__ == '__main__':
    unittest.main()
