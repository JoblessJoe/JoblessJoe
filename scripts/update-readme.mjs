// Rebuilds the open-source table in README.md from npm: top N packages by last-week downloads.
// Zero deps, Node 20+. Run: node scripts/update-readme.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const MAINTAINER = 'joblessjoe';
const TOP = 4;
const START = '<!-- plugins:start -->', END = '<!-- plugins:end -->';

// Short hand-written blurbs; packages not listed fall back to npm's description.
const OVERRIDES = {
  'localize-mcp': ['Claude Code plugin · MCP server', 'Hands the bulk reading — test logs, big files, web pages — to your local LLM, so Claude only gets the answer.'],
  'smart-compaction': ['dsh plugin', 'Lets the model compact its own context at a safe point, instead of being cut off mid-task.'],
  'dsh-vitals': ['dsh plugin', 'Live CPU, memory, temperature and GPU load, btop-style, inside the dsh web UI.'],
};
// Always shown after the npm rows (not on npm).
const FIXED = `| **[kitchenowl&#8209;extension](https://github.com/JoblessJoe/kitchenowl-extension)** <br><sub>Firefox add-on</sub><br>[![Firefox](https://img.shields.io/badge/Firefox-add--on-ff7139)](https://addons.mozilla.org/firefox/addon/kitchenowl-unofficial/) | One click saves the recipe you're looking at into your self-hosted KitchenOwl. |`;

const get = async (url) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
};

const short = (d = '') => {
  const s = d.replace(/^[^:]{0,30}:\s*/, ''); // drop "dsh plugin:" style prefix
  const first = s.split(/(?<=\.)\s/)[0];
  return first.length > 160 ? first.slice(0, 157) + '…' : first;
};

const { objects } = await get(`https://registry.npmjs.org/-/v1/search?text=maintainer:${MAINTAINER}&size=100`);
const pkgs = objects.map((o) => o.package);
const dl = await get(`https://api.npmjs.org/downloads/point/last-week/${pkgs.map((p) => p.name).join(',')}`);
const count = (n) => (pkgs.length === 1 ? dl.downloads : dl[n]?.downloads) ?? 0;

const rows = pkgs
  .sort((a, b) => count(b.name) - count(a.name))
  .slice(0, TOP)
  .map((p) => {
    const repo = (p.links?.repository || p.links?.npm).replace(/^git\+/, '').replace(/\.git$/, '');
    const [kind, text] = OVERRIDES[p.name] ?? [/DeepSeek Harness|\bdsh\b/.test(p.description) ? 'dsh plugin' : 'npm package', short(p.description)];
    const name = p.name.replaceAll('-', '&#8209;');
    const badge = `[![npm](https://img.shields.io/npm/dw/${p.name}?label=npm&color=38cabb)](https://www.npmjs.com/package/${p.name})`;
    return `| **[${name}](${repo})** <br><sub>${kind}</sub><br>${badge} | ${text.replaceAll('|', '\\|')} |`;
  });

const table = ['| Project | What it does |', '|---|---|', ...rows, FIXED].join('\n');
const readme = readFileSync('README.md', 'utf8');
const re = new RegExp(`${START}[\\s\\S]*?${END}`);
if (!re.test(readme)) throw new Error('markers missing in README.md');
writeFileSync('README.md', readme.replace(re, `${START}\n${table}\n${END}`));
console.log(rows.length, 'plugins:', pkgs.slice(0, TOP).map((p) => `${p.name}=${count(p.name)}`).join(' '));
