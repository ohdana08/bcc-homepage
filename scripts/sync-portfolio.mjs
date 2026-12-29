import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

// Edit the ordered cards in portfolio/index.html only. Preserve the surrounding menu.
function region(html, start, stop) {
  const parts = html.split(start);
  if (parts.length !== 2) throw Error('Expected one results container: ' + start);
  const end = parts[1].indexOf(stop);
  if (end < 0) throw Error('Missing results boundary: ' + stop);
  return { before: parts[0] + start, body: parts[1].slice(0, end), after: parts[1].slice(end) };
}

const menuRegion = html => region(html, '<div class="rn-row">', '</div></section>');
export function syncPortfolio(source, menu) {
  const { body } = region(source, '<div class="works-grid">', '</div></main>');
  const cards = body.match(/<a\s+class="rn-card"\s[^>]*>[\s\S]*?<\/a>/g);
  if (!cards || cards.join('').replace(/\s/g,'') !== body.replace(/\s/g,'')) {
    throw Error('Empty or malformed portfolio grid');
  }
  const links = new Set();
  for (const card of cards) {
    const href = card.split('>')[0].match(/\shref="([^"]+)"/)?.[1];
    if (!href || links.has(href) || !/<h3>\s*[^\s<]/.test(card) ||
        !/<(?:img|video)\b/.test(card) || card.indexOf('<a ', 1) !== -1) {
      throw Error('Invalid or duplicate portfolio card: ' + href);
    }
    links.add(href);
  }
  const { before, after } = menuRegion(menu);
  const result = before + body + after;
  if (menuRegion(result).body !== body) throw Error('Portfolio and menu differ');
  return { html: result, count: links.size };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = new URL('../institution-menu/index.html', import.meta.url);
  const source = readFileSync(new URL('../portfolio/index.html', import.meta.url), 'utf8');
  const { html, count } = syncPortfolio(source, readFileSync(file, 'utf8'));
  writeFileSync(file, html);
  if (readFileSync(file, 'utf8') !== html) throw Error('Menu write failed');
  console.log('Portfolio and institution menu synchronized:', count);
}
