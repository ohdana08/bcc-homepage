// The desktop audit engine follows redirects itself. Limit every hop, resolve
// once, pin each connection and never forward browser cookies or site secrets.
import { resolve4 } from 'node:dns/promises';
import { isIPv4, isIP } from 'node:net';
import { request } from 'node:https';
import { runWebAudit } from './engine/web/audit.mjs';

export function publicAddress(ip) {
  if (!isIPv4(ip)) return false;
  const [a,b,c] = ip.split('.').map(Number);
  return !(a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && (b === 168 || (b === 0 && [0,2].includes(c)) || (b === 88 && c === 99))) ||
    (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
    (a === 203 && b === 0 && c === 113));
}

export function publicPage(raw, domain) {
  if (typeof raw !== 'string' || !raw || raw.length > 1000 ||
      /[\s\\?#@]/.test(raw) || !/^https:\/\//i.test(raw)) throw Error('url');
  const url = new URL(raw);
  const host = url.hostname;
  if (url.protocol !== 'https:' || url.port || url.username || url.password ||
      isIP(host) || host.length > 253 || !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]+$/.test(host) ||
      /(^|\.)(localhost|internal|local|arpa|test|invalid|example|onion|home|lan)$/.test(host) ||
      (domain && host.replace(/^www\./,'') !== domain)) throw Error('host');
  return url;
}

function getPage(url, ip, signal) {
  return new Promise((resolve, reject) => {
    const req = request({
      hostname: ip, port: 443, servername: url.hostname, agent: false,
      method: 'GET', path: url.pathname, signal, maxHeaderSize: 16384,
      headers: { Host: url.hostname, 'User-Agent': 'BCC-GEO/1.0 (+https://bccconsulting.kr/geo-check/)',
        'Accept-Encoding':'identity', Accept: 'text/html,application/xhtml+xml,text/plain,text/markdown' }
    }, res => {
      res.on('error', reject);
      const headers = new Headers();
      for (const key of ['location','x-robots-tag','content-type','link','cf-mitigated']) {
        if (res.headers[key]) headers.set(key, res.headers[key]);
      }
      const status = res.statusCode;
      if (!Number.isInteger(status) || status < 200 || status > 599) {
        res.destroy(); reject(Error('status')); return;
      }
      if (status !== 200) {
        res.destroy();
        resolve(new Response(null,{status,headers}));
        return;
      }
      if (res.headers['content-encoding'] && res.headers['content-encoding'] !== 'identity') {
        res.destroy();
        reject(Error('encoding'));
        return;
      }
      const chunks = [];
      let bytes = 0;
      res.on('data', chunk => {
        bytes += chunk.length;
        if (bytes > 1024 * 1024) { res.destroy(); reject(Error('limit')); return; }
        chunks.push(chunk);
      });
      res.on('end', () => resolve(new Response(Buffer.concat(chunks), {status, headers})));
    });
    req.on('error', reject);
    req.end();
  });
}

export async function audit(raw, lookup = resolve4, get = getPage) {
  const target = publicPage(raw);
  const domain = target.hostname.replace(/^www\./,'');
  const cache = new Map();
  const deadline = AbortSignal.timeout(12000);
  let count = 0, readingPage = true;
  const fetchImpl = async (href, opts) => {
    const url = publicPage(href, domain);
    if (++count > 9) throw Error('redirect');
    if (!cache.has(url.hostname)) cache.set(url.hostname, lookup(url.hostname));
    const records = await cache.get(url.hostname);
    if (!records.length || !records.every(publicAddress)) throw Error('address');
    const signal = AbortSignal.any([opts.signal, deadline]);
    signal.throwIfAborted();
    const response = await get(url, records[0], signal);
    if (readingPage && response.status === 200) {
      if (!/^(text\/html|application\/xhtml\+xml)\b/i.test(response.headers.get('content-type') || '')) throw Error('html');
      readingPage = false;
    } else if (readingPage && (response.status < 300 || response.status >= 400 || !response.headers.get('location'))) {
      throw Error('status');
    }
    return response;
  };
  const r = await runWebAudit(target.href,{lang:'ko',fetchImpl});
  if (r.status !== 200 || r.truncated || !Number.isFinite(r.score)) throw Error('page');
  // Public report format shared with the BCC desktop studio. No raw body or headers.
  return { inputUrl:r.inputUrl, finalUrl:r.finalUrl, checkedAt:r.checkedAt,
    counts:r.counts, score:r.score, status:r.status,
    items:r.items.slice(0,90).map(({label,level,detail}) =>
      ({label:String(label).slice(0,180),level,detail:String(detail || '').slice(0,500)})) };
}
