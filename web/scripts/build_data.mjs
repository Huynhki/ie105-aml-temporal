// Builds web/data/*.json from results/ CSVs and the report .tex.
// Usage (from repo root): node web/scripts/build_data.mjs "../IE105_BaoCao_HuynhTanKiet_24520900.tex"
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const texPath = path.resolve(process.argv[2] || '../IE105_BaoCao_HuynhTanKiet_24520900.tex');
const texDir = path.dirname(texPath);
const R2 = path.join(ROOT, 'results/reports_v2');
const R31 = path.join(ROOT, 'results/reports_v31');
const OUT = path.join(ROOT, 'web/data');
const TEXNAME = path.basename(texPath);
fs.mkdirSync(OUT, { recursive: true });

// ---------------------------------------------------------------- basics
const T975 = { 1: 12.7062047, 2: 4.3026527, 3: 3.1824463, 4: 2.7764451, 5: 2.5705818, 6: 2.4469119, 7: 2.3646243, 8: 2.3060041, 9: 2.2621572 };
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
function stat(arr) {
  const a = arr.filter(x => x != null && !Number.isNaN(x));
  const n = a.length;
  if (!n) return { mean: null, sd: null, ci95: null, n: 0 };
  if (n === 1) return { mean: a[0], sd: null, ci95: null, n };
  const m = mean(a);
  const s = Math.sqrt(a.reduce((q, x) => q + (x - m) ** 2, 0) / (n - 1));
  const t = T975[n - 1];
  if (!t) throw new Error('no t quantile for n=' + n);
  return { mean: m, sd: s, ci95: t * s / Math.sqrt(n), n };
}
function readCsv(file) {
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(l => l.length);
  const split = l => { const o = []; let c = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { o.push(c); c = ''; } else c += ch; } o.push(c); return o; };
  const h = split(lines[0]);
  return lines.slice(1).map(l => {
    const v = split(l); const o = {};
    h.forEach((k, i) => {
      const x = v[i];
      if (x === undefined || x === '' || /^nan$/i.test(x)) o[k] = null;
      else if (x === 'True') o[k] = true; else if (x === 'False') o[k] = false;
      else if (x !== '' && !isNaN(Number(x)) && /^-?[\d.eE+-]+$/.test(x)) o[k] = Number(x); else o[k] = x;
    });
    return o;
  });
}
const groupBy = (rows, f) => { const m = new Map(); for (const r of rows) { const k = f(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r); } return m; };
const uniq = a => [...new Set(a)];
const col = (rows, k) => rows.map(r => r[k]);
const csv2 = n => readCsv(path.join(R2, n));
const csv31 = n => readCsv(path.join(R31, n));
const S = (rows, k) => stat(col(rows, k));

// ---------------------------------------------------------------- tex helpers
let tex = fs.readFileSync(texPath, 'utf8').replace(/\r\n/g, '\n').replace(/(?<!\\)%.*$/gm, '');
const body = tex.slice(tex.indexOf('\\begin{document}'));

function arg(s, i) {
  let d = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === '\\') { j++; continue; }
    if (s[j] === '{') d++;
    else if (s[j] === '}') { d--; if (d === 0) return [s.slice(i + 1, j), j + 1]; }
  }
  throw new Error('unbalanced braces');
}
function unwrap(s, names) {
  const re = new RegExp('\\\\(?:' + names.join('|') + ')(?![a-zA-Z])\\s*\\{', 'g');
  let out = '', last = 0, m;
  while ((m = re.exec(s))) {
    const bi = m.index + m[0].length - 1;
    const [c, e] = arg(s, bi);
    out += s.slice(last, m.index) + unwrap(c, names);
    last = e; re.lastIndex = e;
  }
  return out + s.slice(last);
}
function flattenMakecell(s) {
  const re = /\\makecell(\[[^\]]*\])?\s*\{/g;
  let out = '', last = 0, m;
  while ((m = re.exec(s))) {
    const bi = m.index + m[0].length - 1;
    const [c, e] = arg(s, bi);
    out += s.slice(last, m.index) + c.replace(/\\\\/g, ' ');
    last = e; re.lastIndex = e;
  }
  return out + s.slice(last);
}

// section / table / figure numbers
const REF = {}; const SECTITLE = {};
{
  const re = /\\appendix\b|\\(section|subsection)(\*?)\{|\\label\{([^}]+)\}/g;
  let sec = 0, sub = 0, app = false, letter = -1, cur = '', curTitle = '', tabN = 0, figN = 0, tabA = 0, figA = 0, m;
  while ((m = re.exec(body))) {
    if (m[0] === '\\appendix') { app = true; continue; }
    if (m[1]) {
      const [title] = arg(body, m.index + m[0].length - 1);
      if (m[2]) continue;
      if (m[1] === 'section') {
        sub = 0;
        if (app) { letter++; tabA = 0; figA = 0; cur = String.fromCharCode(65 + letter); } else { sec++; cur = String(sec); }
      } else { sub++; cur = app ? String.fromCharCode(65 + letter) + '.' + sub : sec + '.' + sub; }
      curTitle = title;
      continue;
    }
    const k = m[3];
    if (/^(sec|app):/.test(k)) { REF[k] = cur; SECTITLE[k] = curTitle; }
    else if (k.startsWith('tab:')) REF[k] = app ? String.fromCharCode(65 + letter) + '.' + (++tabA) : String(++tabN);
    else if (k.startsWith('fig:')) REF[k] = app ? String.fromCharCode(65 + letter) + '.' + (++figA) : String(++figN);
  }
}
const REPO = (tex.match(/\\newcommand\{\\repolink\}\{\\href\{([^}]+)\}/) || [])[1];
const BIB = {};
for (const m of tex.matchAll(/\\bibitem\[\{([^}]*)\}\(([^)]*)\)\]\{([^}]+)\}\s*([\s\S]*?)(?=\n\s*\n|\\end\{thebibliography\})/g)) BIB[m[3]] = { name: m[1], year: m[2], raw: m[4] };

let leftovers = new Set();
const SUB = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉' };
function math(a) {
  return a.replace(/\\\{/g, '\u0002').replace(/\\\}/g, '\u0003').replace(/\\in\b/g, '∈').replace(/\\times\b/g, '×')
    .replace(/\\(?:le|leq)\b/g, '≤').replace(/\\(?:ge|geq)\b/g, '≥').replace(/\\mathrm\{([^}]*)\}/g, '$1')
    .replace(/_(\d)/g, (m, d) => SUB[d]).replace(/_\{([^}]*)\}/g, '$1').replace(/\^\{([^}]*)\}/g, '^$1');
}
function clean(s) {
  if (s == null) return s;
  s = s.replace(/\{\[\}/g, '[').replace(/\{\]\}/g, ']');
  s = flattenMakecell(s);
  s = s.replace(/\\\\\[[^\]]*\]/g, ' ').replace(/\\newline/g, '\u0001');
  s = s.replace(/\\(citet|citep|citealp|cite)\{([^}]+)\}/g, (m, c, keys) => {
    const parts = keys.split(',').map(k => BIB[k.trim()]);
    if (c === 'citet') return parts.map(b => `${b.name} (${b.year})`).join('; ');
    return '(' + parts.map(b => `${b.name}, ${b.year}`).join('; ') + ')';
  });
  s = s.replace(/\\ref\{([^}]+)\}/g, (m, k) => { if (!(k in REF)) throw new Error('unknown ref ' + k); return REF[k]; });
  s = s.replace(/\\repolink/g, REPO);
  s = s.replace(/\\href\{[^}]*\}\{([^}]*)\}/g, '$1');
  s = s.replace(/\$([^$]*)\$/g, (m, a) => math(a));
  s = unwrap(s, ['textbf', 'textit', 'emph', 'code', 'texttt', 'path', 'seqsplit', 'url', 'small', 'textsc', 'canDien', 'mbox']);
  s = s.replace(/\\\{/g, '\u0002').replace(/\\\}/g, '\u0003')
    .replace(/\\&/g, '&').replace(/\\%/g, '%').replace(/\\_/g, '_').replace(/\\#/g, '#').replace(/\\ldots\b/g, '…')
    .replace(/``/g, '“').replace(/''/g, '”').replace(/---/g, '—').replace(/--/g, '–').replace(/~/g, ' ')
    .replace(/\\\\/g, ' ').replace(/\\[ ,;!]/g, ' ').replace(/\\allowbreak\b/g, '');
  s = s.replace(/\\[a-zA-Z]+\*?/g, m => { leftovers.add(m); return ''; });
  s = s.replace(/[{}]/g, '').replace(/\u0002/g, '{').replace(/\u0003/g, '}');
  s = s.replace(/[ \t\r\n]+/g, ' ').trim().replace(/ ?\u0001 ?/g, '\n');
  return s;
}
const paras = s => s.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean).map(clean).filter(Boolean);

function region(startLabel, endRe) {
  const i = body.indexOf(`\\label{${startLabel}}`);
  if (i < 0) throw new Error('no label ' + startLabel);
  const rest = body.slice(i);
  const m = rest.slice(1).search(endRe);
  return m < 0 ? rest : rest.slice(0, m + 1);
}
function items(seg) {
  const a = seg.indexOf('\\begin{itemize}'), b = seg.indexOf('\\end{itemize}', a);
  if (a < 0) return [];
  return seg.slice(a + 15, b).split(/\\item\b/).slice(1).map(x => x.trim()).filter(Boolean);
}
function titleBody(raw) {
  const m = raw.match(/^\\textbf\{/);
  if (!m) return { title: null, body: clean(raw), text: clean(raw) };
  const [t, e] = arg(raw, 7);
  return { title: clean(t).replace(/[.:]$/, ''), body: clean(raw.slice(e)), text: clean(raw) };
}

// tables
function extractTable(label) {
  const li = body.indexOf(`\\label{${label}}`);
  if (li < 0) throw new Error('no table ' + label);
  const lt = body.lastIndexOf('\\begin{longtable}', li), tb = body.lastIndexOf('\\begin{table}', li);
  const isLong = lt > tb;
  // caption
  const ci = body.lastIndexOf('\\caption', li);
  let p = ci + 8; if (body[p] === '[') p = body.indexOf(']', p) + 1;
  const [capRaw] = arg(body, p);
  let seg, headerRaw, bodyRaw;
  if (isLong) {
    const end = body.indexOf('\\end{longtable}', li);
    seg = body.slice(lt + 17, end);
    const [, e1] = arg(seg, 0); seg = seg.slice(e1);
    seg = seg.replace(/\\caption(\[[^\]]*\])?\s*\{/, m => m); // keep, removed below
    const cs = seg.indexOf('\\caption'); let q = cs + 8; if (seg[q] === '[') q = seg.indexOf(']', q) + 1;
    const [, ce] = arg(seg, q);
    seg = seg.slice(0, cs) + seg.slice(ce).replace(/^\s*\\label\{[^}]*\}\s*\\\\/, '');
    const fh = seg.indexOf('\\endfirsthead');
    headerRaw = seg.slice(0, fh);
    const ends = [...seg.matchAll(/\\end(?:lastfoot|foot|head)\b/g)];
    bodyRaw = seg.slice(ends[ends.length - 1].index + ends[ends.length - 1][0].length);
  } else {
    const mm = body.slice(li).match(/\\begin\{(tabularx|tabular)\}/);
    const st = li + mm.index + mm[0].length;
    const end = body.indexOf(`\\end{${mm[1]}}`, st);
    seg = body.slice(st, end);
    let e1 = arg(seg, 0)[1];
    if (mm[1] === 'tabularx') e1 = arg(seg, e1)[1];
    seg = seg.slice(e1);
    const mr = seg.indexOf('\\midrule');
    headerRaw = seg.slice(0, mr); bodyRaw = seg.slice(mr + 8);
  }
  const rowsOf = txt => {
    txt = flattenMakecell(txt).replace(/\\(toprule|midrule|bottomrule|hline)\b/g, '').replace(/\\addlinespace(\[[^\]]*\])?/g, '');
    return txt.split(/\\\\(?:\[[^\]]*\])?/).map(r => r.trim()).filter(Boolean).map(r =>
      r.replace(/\\&/g, '\u0004').split('&').map(c => clean(c.replace(/\u0004/g, '\\&'))));
  };
  const header = rowsOf(headerRaw)[0] || [];
  const rows = rowsOf(bodyRaw).filter(r => !(r.length === 1 && /tiếp theo/.test(r[0])));
  const cols = Math.max(header.length, ...rows.map(r => r.length));
  rows.forEach(r => { if (r.length !== cols && r.length !== 1) throw new Error(`${label}: row width ${r.length} != ${cols}: ${r[0]}`); });
  return { label, number: REF[label], caption: clean(capRaw), captionRaw: capRaw, header, rows };
}
const tabSrc = t => `Bảng ${t.number} (${t.label})`;
const U = s => s.replace(/−/g, '-').replace(/^\+/, '');
const num = s => { if (s == null) return null; const m = U(s).replace(/,/g, '').match(/-?\d+(?:\.\d+)?/); return m ? Number(m[0]) : null; };
const pm = s => { const m = U(s).split('±'); return { mean: num(m[0]), ci95: m[1] ? num(m[1]) : null }; };
function ciOf(s) {
  const m = U(s).match(/(-?\d+(?:\.\d+)?)?\s*\[\s*(-?\d+(?:\.\d+)?);\s*(-?\d+(?:\.\d+)?)\s*\]/);
  if (!m) return null;
  const lo = Number(m[2]), hi = Number(m[3]);
  return { value: m[1] != null ? Number(m[1]) : null, lo, hi, excludes_zero: lo > 0 || hi < 0 };
}
const statusKey = s => /^Không ủng hộ/.test(s) ? 'unsupported' : /^Ủng hộ phần|^Ủng hộ một phần/.test(s) ? 'partial' : /^Ủng hộ/.test(s) ? 'supported' : /^Quan sát/.test(s) ? 'observed' : 'other';

// notebook output text
function nbText(file) {
  const nb = JSON.parse(fs.readFileSync(file, 'utf8'));
  const outs = [];
  for (const c of nb.cells) for (const o of c.outputs || []) {
    const t = o.text || (o.data && o.data['text/plain']);
    if (t) outs.push(Array.isArray(t) ? t.join('') : t);
  }
  return outs.join('\n');
}

const tables = {};
const getT = l => (tables[l] ||= extractTable(l));

// ---------------------------------------------------------------- meta
const preregRaw = fs.readFileSync(path.join(ROOT, 'results/preregistration.json'));
const prereg = JSON.parse(preregRaw);
const shaFile = crypto.createHash('sha256').update(preregRaw).digest('hex');
const repro = items(region('app:repro', /\\section\b/)).map(clean);
const reproRaw = items(region('app:repro', /\\section\b/));
const libLine = repro.find(x => x.startsWith('Phiên bản thư viện'));
const libs = {};
for (const part of libLine.replace('Phiên bản thư viện:', '').split('.  ')[0].split(/;\s*/)) {
  const m = part.match(/^\s*([A-Za-z-]+) (\d+\.\d+\.\d+)(?:\s*\(([^)]*)\))?/);
  if (m) libs[m[1]] = m[3] ? `${m[2]} (${m[3]})` : m[2];
}
const cfgLine = repro.find(x => x.startsWith('Cấu hình Elliptic'));
const seedM = cfgLine.match(/(\d+) seed \((\d+)–(\d+)\)/);
const shaTex = (reproRaw.find(x => x.includes('SHA-256')).match(/\\seqsplit\{([0-9a-f]{64})\}/) || [])[1];
const absParas = (() => {
  const seg = body.slice(body.indexOf('\\section*{Tóm tắt}'));
  const end = seg.indexOf('\\begin{english}');
  return { vi: seg.slice(seg.indexOf('}', 10) + 1, end), rest: seg.slice(end) };
})();
const titleM = body.match(/17pt\}\{22pt\}\\selectfont ([\s\S]*?)\}\}/)[1];
const title = clean(titleM);
const fixAML = t => (t.charAt(0) + t.slice(1).toLowerCase()).replace(/\baml\b/g, 'AML').replace(/\belliptic\b/gi, 'Elliptic');
const nTx = absParas.vi.match(/([\d,]+) giao dịch Bitcoin, (\d+) mốc/);
const meta = {
  src: `${TEXNAME} (trang bìa, app:repro) + results/preregistration.json`,
  ci: 'none',
  title,
  title_display: fixAML(title),
  subtitle: clean(body.match(/\\textit\{(Nghiên cứu trường hợp[^}]*)\}/)[1]),
  author: clean(body.match(/selectfont (Huỳnh[^}]*)\} & \{\\fontsize\{12pt\}\{14pt\}\\selectfont (\d+)\}/)[1]),
  mssv: body.match(/selectfont (Huỳnh[^}]*)\} & \{\\fontsize\{12pt\}\{14pt\}\\selectfont (\d+)\}/)[2],
  advisor: clean(body.match(/Giảng viên hướng dẫn: & ([^\\]+)\\\\/)[1]),
  class: clean(body.match(/Lớp: & ([^\\\n]+)/)[1]),
  course: 'Nhập môn bảo đảm và an ninh thông tin (IE105)',
  university: 'Trường Đại học Công nghệ Thông tin, ĐHQG-HCM',
  date: clean(body.match(/\\textit\{(Thành phố Hồ Chí Minh[^}]*)\}/)[1]),
  repo_url: REPO,
  license: 'MIT',
  dataset: { name: 'Elliptic Data Set', n_transactions: Number(nTx[1].replace(/,/g, '')), n_timesteps: Number(nTx[2]), src: 'Tóm tắt' },
  reproducibility: {
    src: 'Phụ lục ' + REF['app:repro'] + ' (app:repro)',
    libraries: libs,
    seeds: { main: { n: Number(seedM[1]), from: Number(seedM[2]), to: Number(seedM[3]) }, extended_analyses: 'ba hoặc năm seed (v3.0: 5; v3.1, v3.2, v3.3: 3)', bootstrap_seeds: { pk_ap: 20261120, aml: 20261122 } },
    preregistration_sha256: shaTex,
    preregistration_sha256_file: shaFile,
    preregistration_sha256_match: shaTex === shaFile,
    items: repro,
    notebooks: [...new Set([...repro.join(' ').matchAll(/ie105[\w-]*\.ipynb/g)].map(m => m[0]))]
  },
  preregistration: prereg,
  experiment: { k: prereg.k, cost_ratios: prereg.cost_ratios, models: prereg.models, signals: prereg.signals, protocol: prereg.protocol, alarm_rule: prereg.alarm_rule },
  mougan2025: clean(BIB.mougan2025.raw),
  refs: REF
};
const dumpPath = path.join(texDir, 'dump/report.txt');

// ---------------------------------------------------------------- rq1
const resLong = csv2('results_long.csv');
const periods = ['35-42', '43-49', '35-49'];
const metrics = ['f1', 'prec', 'rec', 'pr_auc', 'p_at_k', 'r_at_k'];
const perModel = [];
for (const proto of ['P1', 'PV']) {
  for (const model of uniq(resLong.filter(r => r.protocol === proto).map(r => r.model))) {
    for (const period of periods) {
      const rows = resLong.filter(r => r.protocol === proto && r.model === model && r.period === period);
      const o = { protocol: proto, model, period, n_seeds: rows.length, base_rate: stat(col(rows, 'base_rate')).mean };
      for (const m of metrics) o[m] = stat(col(rows, m));
      perModel.push(o);
    }
  }
}
const p0 = csv2('p0.csv');
const rfP1 = resLong.filter(r => r.protocol === 'P1' && r.model === 'RF' && r.period === '35-49');
const rq1p = csv2('rq1_paired.csv');
const amlTxt = nbText(path.join(ROOT, 'notebooks/ie105_v3_3_amlworld.ipynb'));
const rq1 = {
  src: 'results/reports_v2/{p0,results_long,rq1_paired}.csv; Bảng 5 (tab:p0p1), Bảng 6 (tab:p1), Bảng 7 (tab:pv)',
  ci: 'seed95',
  note: 'CI95 theo seed: mean ± t(0.975, n-1)·sd/√n. Chỉ phản ánh phương sai giữa seed.',
  rf_p0_per_seed: p0.map(r => ({ seed: r.seed, f1: r.f1, prec: r.prec, rec: r.rec, pr_auc: r.pr_auc, src: 'results/reports_v2/p0.csv' })),
  rf_p1_per_seed: rfP1.map(r => ({ seed: r.seed, period: r.period, f1: r.f1, prec: r.prec, rec: r.rec, pr_auc: r.pr_auc, src: 'results/reports_v2/results_long.csv (P1, RF, 35-49)' })),
  rf_summary: {
    P0: { pr_auc: stat(col(p0, 'pr_auc')), f1: stat(col(p0, 'f1')), src: 'p0.csv' },
    P1: { pr_auc: stat(col(rfP1, 'pr_auc')), f1: stat(col(rfP1, 'f1')), src: 'results_long.csv' }
  },
  paired: rq1p.map(r => ({ ...r, src: 'results/reports_v2/rq1_paired.csv', ci: 'seed95' })),
  tex_p0p1: { ...getT('tab:p0p1'), src: tabSrc(getT('tab:p0p1')) },
  per_model: perModel.map(o => ({ ...o, src: `results/reports_v2/results_long.csv (${o.protocol === 'P1' ? 'Bảng ' + REF['tab:p1'] : 'Bảng ' + REF['tab:pv']})`, ci: 'seed95' })),
  tex_p1: { ...getT('tab:p1'), src: tabSrc(getT('tab:p1')) },
  tex_pv: { ...getT('tab:pv'), src: tabSrc(getT('tab:pv')) },
  bootstrap_pk: csv2('bootstrap_pk.csv').map(r => ({ ...r, src: 'results/reports_v2/bootstrap_pk.csv', ci: 'boot_ts' })),
  bootstrap_ap: csv2('bootstrap_ap.csv').map(r => ({ ...r, src: 'results/reports_v2/bootstrap_ap.csv', ci: 'boot_ts' })),
  bootstrap_pk_pairs: csv2('bootstrap_pk_pairs.csv').map(r => ({ ...r, src: 'results/reports_v2/bootstrap_pk_pairs.csv', ci: 'boot_ts' })),
  bootstrap_ap_pairs: csv2('bootstrap_ap_pairs.csv').map(r => ({ ...r, src: 'results/reports_v2/bootstrap_ap_pairs.csv', ci: 'boot_ts' })),
  paired_models: csv2('paired_models.csv').map(r => ({ ...r, src: 'results/reports_v2/paired_models.csv', ci: 'seed95' })),
  tex_boot43: { ...getT('tab:boot43'), src: tabSrc(getT('tab:boot43')), ci: 'boot_ts' },
  tex_pairs43: { ...getT('tab:pairs43'), src: tabSrc(getT('tab:pairs43')), ci: 'boot_ts' }
};

// ---------------------------------------------------------------- replay
const pts = csv2('per_timestep.csv');
const ptsOut = [];
for (const [k, rows] of groupBy(pts, r => `${r.protocol}|${r.model}|${r.t}`)) {
  const [protocol, model, t] = k.split('|');
  const nill = uniq(col(rows, 'n_ill'));
  const nI = nill[0];
  ptsOut.push({
    protocol, model, t: Number(t), n_ill: nI, n_ill_consistent: nill.length === 1, cap_p20: Math.min(1, nI / 20),
    p20: stat(col(rows, 'p_at_k')), f1: stat(col(rows, 'f1')), n_seeds: rows.length
  });
}
ptsOut.sort((a, b) => a.protocol.localeCompare(b.protocol) || a.model.localeCompare(b.model) || a.t - b.t);
const nIllPerT = {};
for (const r of ptsOut) nIllPerT[r.t] = r.n_ill;

const sig = csv2('signals.csv');
const ev = csv2('events.csv');
const det = csv2('detection.csv');
const seeds = uniq(col(sig, 'seed')).sort((a, b) => a - b);
const evBy = new Map(ev.map(r => [`${r.seed}|${r.t}`, r]));
const sigNames = prereg.signals;
const signalsOut = {};
const consistency = { detection_tau_vs_validation_max: [], detection_n_alarm_vs_replay: [] };
for (const name of sigNames) {
  const rows = sig.filter(r => r.signal === name);
  const val = (s, t) => rows.find(r => r.seed === s && r.t === t).value;
  const thr = {};
  for (const s of seeds) thr[s] = Math.max(...[30, 31, 32, 33, 34].map(t => val(s, t)));
  const series = [];
  for (let t = 30; t <= 49; t++) {
    const vals = seeds.map(s => val(s, t));
    const alarms = t >= 35 ? seeds.map(s => (val(s, t) > thr[s] ? 1 : 0)) : null;
    series.push({
      t, split: t <= 34 ? 'validation' : 'test', ...stat(vals),
      thr_mean: mean(seeds.map(s => thr[s])),
      frac_alarm: alarms ? mean(alarms) : null, alarms
    });
  }
  signalsOut[name] = { thr_by_seed: seeds.map(s => thr[s]), series };
  for (const d of det.filter(r => r.signal === name)) {
    consistency.detection_tau_vs_validation_max.push(Math.abs(d.tau - thr[d.seed]) < 1e-9);
    const nA = [...Array(15)].map((_, i) => 35 + i).filter(t => val(d.seed, t) > thr[d.seed]).length;
    consistency.detection_n_alarm_vs_replay.push(nA === d.n_alarm);
  }
}
const evRows = [];
for (let t = 35; t <= 49; t++) {
  const rs = ev.filter(r => r.t === t);
  evRows.push({
    t, n_seeds: rs.length, frac_valid: mean(rs.map(r => +r.valid)), frac_event: mean(rs.map(r => +r.event)),
    f1_t: stat(col(rs, 'f1_t')), n_ill: nIllPerT[t],
    valid: mean(rs.map(r => +r.valid)) > 0.5, event: mean(rs.map(r => +r.event)) > 0.5,
    seeds_agree: uniq(rs.map(r => `${r.valid}${r.event}`)).length === 1
  });
}
const replay = {
  src: 'results/reports_v2/{per_timestep,signals,events,detection,bootstrap_pk,bootstrap_ap}.csv',
  ci: 'seed95',
  note: 'Không có PR-AUC theo từng mốc và không có bootstrap theo từng mốc trong dữ liệu; chỉ có bootstrap theo giai đoạn (bootstrap_pk.csv, bootstrap_ap.csv). Không nội suy.',
  alarm_rule: 'Ngưỡng của từng seed = max giá trị tín hiệu của seed đó trên validation (mốc 30–34); báo động khi giá trị > ngưỡng, xét từ mốc 35.',
  per_timestep: ptsOut.map(o => ({ ...o, src: 'results/reports_v2/per_timestep.csv', ci: 'seed95' })),
  signal_names: sigNames,
  signals: Object.fromEntries(Object.entries(signalsOut).map(([k, v]) => [k, { ...v, src: 'results/reports_v2/signals.csv (ngưỡng theo quy tắc cố định trước, preregistration.json)', ci: 'seed95' }])),
  events: { src: 'results/reports_v2/events.csv', ci: 'none', per_timestep: evRows, valid_ts: evRows.filter(r => r.valid).map(r => r.t), event_ts: evRows.filter(r => r.event).map(r => r.t), normal_ts: evRows.filter(r => r.valid && !r.event).map(r => r.t) },
  illicit_per_t: { src: 'results/reports_v2/per_timestep.csv (n_ill); Bảng ' + REF['tab:A1'] + ' (tab:A1)', ci: 'none', values: Object.fromEntries(Object.entries(nIllPerT).map(([t, n]) => [t, n])) },
  tex_A1: { ...getT('tab:A1'), src: tabSrc(getT('tab:A1')) },
  bootstrap_period: {
    ci: 'boot_ts', src: 'results/reports_v2/bootstrap_pk.csv, bootstrap_ap.csv',
    pk: csv2('bootstrap_pk.csv').map(r => ({ ...r, src: 'results/reports_v2/bootstrap_pk.csv' })),
    ap: csv2('bootstrap_ap.csv').map(r => ({ ...r, src: 'results/reports_v2/bootstrap_ap.csv' }))
  },
  consistency: { tau_all_match: consistency.detection_tau_vs_validation_max.every(Boolean), n_alarm_all_match: consistency.detection_n_alarm_vs_replay.every(Boolean) }
};

// ---------------------------------------------------------------- signals
const detOut = sigNames.map(name => {
  const rows = det.filter(r => r.signal === name);
  const fa = col(rows, 'first_alarm').filter(x => x != null).sort((a, b) => a - b);
  const med = fa.length ? (fa.length % 2 ? fa[(fa.length - 1) / 2] : (fa[fa.length / 2 - 1] + fa[fa.length / 2]) / 2) : null;
  return { signal: name, auroc: S(rows, 'auroc'), tpr: S(rows, 'tpr'), fpr: S(rows, 'fpr'), n_alarm: S(rows, 'n_alarm'), first_alarm_median: med, first_event: rows[0].first_event, n_seeds: rows.length, src: 'results/reports_v2/detection.csv; Bảng 10 (tab:signals)', ci: 'seed95' };
});
const bs19 = getT('tab:bootsignals');
const signals = {
  src: 'results/reports_v2/detection.csv; Bảng 10, 16, 19, 22, 23, 24',
  ci: 'seed95',
  detection_10seeds: { table: 'Bảng ' + REF['tab:signals'], ci: 'seed95', rows: detOut },
  tex_signals: { ...getT('tab:signals'), src: tabSrc(getT('tab:signals')), ci: 'seed95' },
  bootstrap_5seeds: {
    table: 'Bảng ' + REF['tab:bootsignals'], ci: 'boot_ts', src: tabSrc(bs19),
    rows: bs19.rows.map(r => ({ signal: r[0], auroc: ciOf(r[1]), tpr: ciOf(r[2]), fpr: ciOf(r[3]) })),
    note: 'FPR > 0: 4/6 tín hiệu ở Bảng 19 (5 seed, bootstrap); 5/6 ở Bảng 10 (10 seed, trung bình theo seed; ks_score FPR 0.013). Báo cáo không ghi "4/6" ở đâu; lưu cả hai nguồn.'
  },
  injected_performance: { ...getT('tab:injperf'), src: tabSrc(getT('tab:injperf')), ci: 'seed95' },
  injected_tpr: { ...getT('tab:injtpr'), src: tabSrc(getT('tab:injtpr')), ci: 'none', note: 'Tỷ lệ mốc từ T0 có báo động; cột none là mức báo động nền.' },
  autoencoder: { ...getT('tab:ae'), src: tabSrc(getT('tab:ae')), ci: 'seed95' },
  label_conditional: { ...getT('tab:labelcond'), src: tabSrc(getT('tab:labelcond')), ci: 'none' }
};
{
  const inj = signals.injected_performance;
  signals.injected_performance.parsed = inj.rows.map(r => ({
    drift: r[0], p20_before: num(r[1]), p20_after: pm(r[2]), drop: pm(r[3]), f1_after: pm(r[4]), p20_after_retrained: pm(r[5])
  }));
  const tpr = signals.injected_tpr;
  signals.injected_tpr.parsed = tpr.rows.map(r => ({ signal: r[0], none: num(r[1]), covariate: num(r[2]), concept: num(r[3]), prior: num(r[4]), fpr: num(r[5]) }));
  const ae = signals.autoencoder;
  signals.autoencoder.parsed = ae.rows.map(r => ({ method: r[0], p20_35_42: pm(r[1]), prauc_35_42: pm(r[2]), p20_43_49: pm(r[3]), prauc_43_49: pm(r[4]) }));
  const nbv30 = nbText(path.join(ROOT, 'notebooks/ie105_v3_0_drift_bootstrap.ipynb'));
  const il = nbv30.match(/illicit \(trước vs sau 43\)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/);
  const nl = nbv30.match(/licit cùng cỡ mẫu \(null, 100 lần\)\s+([\d.]+)/);
  const pp = nbv30.match(/\{'pre_to_post': ([\d.]+), 'train1_34_to_post': ([\d.]+), 'within_post_LOTO': ([\d.]+), 'within_pre_LOTO': ([\d.]+)\}/);
  signals.label_conditional.numbers = {
    src: 'notebooks/ie105_v3_0_drift_bootstrap.ipynb (output đã lưu); Bảng ' + REF['tab:labelcond'],
    illicit_mean_psi: Number(il[1]), illicit_median_psi: Number(il[2]), illicit_frac_psi_gt_025: Number(il[3]), illicit_mean_ks: Number(il[4]),
    null_licit_mean_psi: Number(nl[1]), ratio_illicit_to_null: Number(il[1]) / Number(nl[1]),
    pre_to_post_pr_auc: Number(pp[1]), train1_34_to_post_pr_auc: Number(pp[2]), within_post_loto_pr_auc: Number(pp[3]), within_pre_loto_pr_auc: Number(pp[4])
  };
}

// ---------------------------------------------------------------- budget
const pol = csv2('policies.csv');
const polRows = [];
for (const [k, rows] of groupBy(pol, r => `${r.model}|${r.policy}|${r.period}`)) {
  const [model, policy, period] = k.split('|');
  polRows.push({
    model, policy, period, n_seeds: rows.length,
    alerts_per_t: S(rows, 'alerts_per_t'), precision: S(rows, 'precision'), recall: S(rows, 'recall'),
    cost_r5: S(rows, 'cost_r5'), cost_r10: S(rows, 'cost_r10'), cost_r20: S(rows, 'cost_r20')
  });
}
const t18 = getT('tab:bootcost');
const polKey = { 'C0': 'C0', 'top-20': 'C1_k20', 'top-50': 'C1_k50' };
const bootRows = t18.rows.map(r => ({
  model: r[0], policy: polKey[r[1]], policy_label: r[1], period: '43-49',
  r5: ciOf(r[2]), r10: ciOf(r[3]), r20: ciOf(r[4])
}));
const noneBoot = {};
for (const m of t18.captionRaw.matchAll(/([\d.]+) \[([\d.]+); ([\d.]+)\] \(\$r\$ = (\d+)\)/g)) noneBoot['r' + m[4]] = { value: Number(m[1]), lo: Number(m[2]), hi: Number(m[3]) };
const budgetRows = polRows.map(o => {
  const b = bootRows.find(x => x.model === o.model && x.policy === o.policy && o.period === '43-49');
  return { ...o, has_bootstrap: !!b, bootstrap_vs_none: b ? { r5: b.r5, r10: b.r10, r20: b.r20, src: tabSrc(t18), ci: 'boot_ts' } : null, src: 'results/reports_v2/policies.csv', ci: 'seed95' };
});
const budget = {
  src: 'results/reports_v2/{policies,policies_paired}.csv; Bảng 11, 12, 18 (tab:cost43, tab:costvsc0, tab:bootcost); Phụ lục C.1, C.2, D.2',
  ci: 'seed95',
  k: prereg.k,
  r_values: prereg.cost_ratios,
  break_even: prereg.cost_ratios.map(r => ({ r, precision_threshold: 1 / r, note: 'Cảnh báo chỉ có lợi khi precision > 1/r' })),
  models: uniq(polRows.filter(r => r.model !== 'baseline').map(r => r.model)),
  policies: uniq(polRows.filter(r => r.model !== 'baseline').map(r => r.policy)),
  periods: ['35-42', '43-49', '35-49'],
  rows: budgetRows.filter(r => r.model !== 'baseline'),
  baselines: polRows.filter(r => r.model === 'baseline').map(r => ({ ...r, src: 'results/reports_v2/policies.csv', ci: 'seed95' })),
  bootstrap_vs_none: { src: tabSrc(t18), ci: 'boot_ts', period: '43-49', none_cost_bootstrap_mean: noneBoot, rows: bootRows, bootstrap_combos: bootRows.map(b => `${b.model}|${b.policy}`), note: 'Chỉ có cho 43–49 và cho LR, RF, XGB, MLPfix với C0, top-20, top-50; không có cho 35–42, MLP, top-10, C2.' },
  paired_vs_c0: csv2('policies_paired.csv').map(r => ({ ...r, src: 'results/reports_v2/policies_paired.csv', ci: 'seed95' })),
  tex_cost43: { ...getT('tab:cost43'), src: tabSrc(getT('tab:cost43')), ci: 'seed95' },
  tex_costvsc0: { ...getT('tab:costvsc0'), src: tabSrc(getT('tab:costvsc0')), ci: 'seed95' },
  tex_bootcost: { ...t18, src: tabSrc(t18), ci: 'boot_ts' },
  tex_bootf1: { ...getT('tab:bootf1'), src: tabSrc(getT('tab:bootf1')), ci: 'boot_ts' }
};

// ---------------------------------------------------------------- retrain
const t13 = getT('tab:rolling'), t14 = getT('tab:rollboot'), t15 = getT('tab:rollpairs'), tD1 = getT('tab:D1');
const modeOf = s => /cố định/i.test(s) ? 'fixed' : 'D' + s.match(/D\s*=\s*(\d)/)[1];
const modelOf = s => s.replace(/\s*\(.*\)/, '');
const perf = csv31('performance_summary.csv');
const perfRows = perf.map(r => ({
  scenario: r.scenario, schedule: r.schedule, period: r.period,
  p_at_k: { mean: r.p_at_k, sd: r.p_at_k_sd, ci95: r.p_at_k_ci }, r_at_k: { mean: r.r_at_k, sd: r.r_at_k_sd, ci95: r.r_at_k_ci },
  n_retrain: { mean: r.n_retrain, sd: r.n_retrain_sd, ci95: r.n_retrain_ci }, src: 'results/reports_v31/performance_summary.csv', ci: 'seed95'
}));
const benefit = [];
for (const sc of uniq(col(perf, 'scenario'))) {
  const g = s => perf.find(r => r.scenario === sc && r.schedule === s && r.period === '43-49');
  const never = g('never').p_at_k, every1 = g('every1').p_at_k;
  for (const s of ['every3', 'trig_outcome', 'trig_psi', 'every1']) {
    const v = g(s);
    const f = (v.p_at_k - never) / (every1 - never);
    benefit.push({ scenario: sc, schedule: s, p_at_k: v.p_at_k, never_p_at_k: never, every1_p_at_k: every1, n_retrain: v.n_retrain, benefit_fraction: f, benefit_pct: Math.round(f * 100), src: 'results/reports_v31/performance_summary.csv (43-49)', ci: 'seed95', formula: '(p@20 lịch − p@20 never) / (p@20 every1 − p@20 never)' });
  }
}
const schedSeg = region('sec:schedules', /\\subsection\b/);
const lagParas = schedSeg.split(/\n\s*\n/).filter(p => /ba mốc/.test(p) && !/\\begin\{/.test(p)).map(clean);
const costSum = csv31('cost_summary.csv').map(r => {
  const m = r.period.match(/cost_r(\d+)_c(\d+)/);
  return { scenario: r.scenario, schedule: r.schedule, r: Number(m[1]), c: Number(m[2]), cost: { mean: r.cost, sd: r.cost_sd, ci95: r.cost_ci }, src: 'results/reports_v31/cost_summary.csv', ci: 'seed95' };
});
const rollPt = csv2('rolling_per_timestep.csv');
const rollPtOut = [];
for (const [k, rows] of groupBy(rollPt, r => `${r.setting}|${r.t}`)) {
  const [setting, t] = k.split('|');
  rollPtOut.push({ setting, t: Number(t), n_ill: rows[0].n_ill, p20: stat(col(rows, 'p_at_k')), n_seeds: rows.length, src: 'results/reports_v2/rolling_per_timestep.csv (XGB, notebook v2.2, 5 seed)', ci: 'seed95' });
}
const retrain = {
  src: 'Bảng 13, 14, 15, D.1 (tex); results/reports_v31/*.csv',
  ci: 'seed95',
  rolling_4models: {
    table: 'Bảng ' + REF['tab:rolling'], src: tabSrc(t13), ci: 'seed95', n_seeds: 10,
    rows: t13.rows.map(r => ({ model: modelOf(r[0]), mode: modeOf(r[1]), p20_35_42: pm(r[2]), p20_43_49: pm(r[3]), r20_43_49: pm(r[4]) })),
    note: 'MLP (cố định = MLPfix): MLP cố định là MLPfix 30 epoch.'
  },
  rolling_bootstrap: {
    table: 'Bảng ' + REF['tab:rollboot'], src: tabSrc(t14), ci: 'boot_ts',
    rows: t14.rows.map(r => ({ model: r[0], fixed: ciOf(r[1]), D0: ciOf(r[2]), D2: ciOf(r[3]), D0_minus_fixed: ciOf(r[4]), D2_minus_fixed: ciOf(r[5]), D0_minus_D2: ciOf(r[6]) }))
  },
  rolling_model_pairs: {
    table: 'Bảng ' + REF['tab:rollpairs'], src: tabSrc(t15), ci: 'boot_ts',
    rows: t15.rows.map(r => ({ comparison: r[0], D0: ciOf(r[1]), D2: ciOf(r[2]) }))
  },
  per_timestep_40_49: {
    table: 'Bảng ' + REF['tab:D1'], src: tabSrc(tD1), ci: 'none', note: 'Trung bình mười seed, làm tròn 2 chữ số theo báo cáo; không có CI theo mốc.',
    t: tD1.header.slice(2).map(Number),
    rows: tD1.rows.map(r => ({ model: modelOf(r[0]), mode: modeOf(r[1]), values: r.slice(2).map(num) }))
  },
  xgb_per_timestep_v22: { src: 'results/reports_v2/rolling_per_timestep.csv', ci: 'seed95', note: 'XGBoost, notebook v2.2, 5 seed (fixed_PV, rolling_D0, rolling_D2), mốc 35–49.', rows: rollPtOut.sort((a, b) => a.setting.localeCompare(b.setting) || a.t - b.t) },
  xgb_bootstrap_v22: csv2('bootstrap_rolling.csv').map(r => ({ ...r, src: 'results/reports_v2/bootstrap_rolling.csv', ci: 'boot_ts' })),
  v31: {
    src: 'results/reports_v31/ (notebook v3.1, XGBoost, 3 seed)',
    performance_summary: perfRows,
    cost_summary: costSum,
    bootstrap_comparisons: csv31('bootstrap_comparisons.csv').map(r => ({ ...r, src: 'results/reports_v31/bootstrap_comparisons.csv', ci: 'boot_ts' })),
    retrain_counts: csv31('retrain_counts.csv').map(r => ({ ...r, src: 'results/reports_v31/retrain_counts.csv', ci: 'none' })),
    fit_time: csv31('fit_time.csv').map(r => ({ ...r, src: 'results/reports_v31/fit_time.csv', ci: 'none' })),
    benefit,
    lag_note: { src: `Mục ${REF['sec:schedules']} (sec:schedules)`, ci: 'none', paragraphs: lagParas },
    tex_schedules: { ...getT('tab:schedules'), src: tabSrc(getT('tab:schedules')), ci: 'seed95' },
    tex_schedcost: { ...getT('tab:schedcost'), src: tabSrc(getT('tab:schedcost')), ci: 'boot_ts' }
  }
};

// ---------------------------------------------------------------- aml
const tAml = getT('tab:aml');
const lastBlock = (re, txt) => { const all = [...txt.matchAll(re)]; return all[all.length - 1]; };
const dayBlock = lastBlock(/precision@100 theo ngày[^\n]*\n\s*day\s+([\d\s]+)\n[^\n]*\n((?:\s*\w+\s+[\d.\s]+\n)+)/g, amlTxt);
const dayCols = dayBlock[1].trim().split(/\s+/).map(Number);
const perDay = dayBlock[2].trim().split('\n').map(l => { const p = l.trim().split(/\s+/); return { setting: p[0], values: Object.fromEntries(dayCols.map((d, i) => [d, Number(p[i + 1])])) }; });
const bootBlock = lastBlock(/#####? ?Bootstrap #####\s*\n[^\n]*\n((?:\s*\S.*\n?)+?)(?=\n\n|$)/g, amlTxt) || lastBlock(/=== precision@100 \(bootstrap[^\n]*\n[^\n]*\n((?:\s*\S.*\n?)+?)(?=\n\n|$)/g, amlTxt);
const bootAml = bootBlock[1].trim().split('\n').map(l => {
  const m = l.trim().match(/^(.+?)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+(NaN|[\d.]+)$/);
  return { item: m[1], value: Number(m[2]), lo: Number(m[3]), hi: Number(m[4]), prob_gt0: m[5] === 'NaN' ? null : Number(m[5]), src: 'notebooks/ie105_v3_3_amlworld.ipynb (output), Mục ' + REF['sec:amlworld'], ci: 'boot_ts' };
});
const psiDay = lastBlock(/PSI theo ngày #####\s*\n\s*day\s+psi_mean\s+psi_n_gt_025\n((?:\s*\d+\s+[\d.]+\s+\d+\n)+)/g, amlTxt);
const rq1Aml = [...amlTxt.matchAll(/^\s*(P0_random|P1_temporal)\s+(LR|RF|XGB)\s+([\d.]+)(?: ± ([\d.]+))?\s+([\d.]+)(?: ± ([\d.]+))?\s+([\d.]+)(?: ± ([\d.]+))?\s*$/gm)]
  .filter((m, i, a) => a.findIndex(x => x[1] === m[1] && x[2] === m[2]) === i)
  .map(m => ({ protocol: m[1], model: m[2], pr_auc: { mean: Number(m[3]), ci95: m[4] ? Number(m[4]) : null }, f1: { mean: Number(m[5]), ci95: m[6] ? Number(m[6]) : null }, base_rate: Number(m[7]), src: 'notebooks/ie105_v3_3_amlworld.ipynb (RQ1 output); Mục ' + REF['sec:amlworld'], ci: 'seed95' }));
const aml = {
  src: `Bảng ${REF['tab:aml']} (tab:aml), Hình ${REF['fig:aml']}; notebook v3.3 (ie105_v3_3_amlworld.ipynb)`,
  ci: 'seed95',
  label: 'Thăm dò, dữ liệu tổng hợp (IBM AMLworld HI-Small); 3 seed; 8 bước kiểm tra 12–19',
  settings: { table: 'Bảng ' + REF['tab:aml'], src: tabSrc(tAml), ci: 'seed95', caption: tAml.caption, rows: tAml.rows.map(r => ({ setting: r[0], pr_auc: pm(r[1]), p_at_100: pm(r[2]), r_at_100: pm(r[3]), p_at_500: pm(r[4]) })) },
  random_vs_temporal: { src: 'notebook v3.3 (RQ1 output), Mục ' + REF['sec:amlworld'], ci: 'seed95', rows: rq1Aml, note: 'Không thấy chia ngẫu nhiên thổi phồng điểm ở AMLworld (khác với Elliptic).' },
  per_day_p100: { src: 'notebook v3.3 output "precision@100 theo ngày" (trung bình theo seed); Hình ' + REF['fig:aml'], ci: 'none', days: dayCols, rows: perDay },
  bootstrap_p100: { src: 'notebook v3.3 output (bootstrap 95% theo bước + seed), Mục ' + REF['sec:amlworld'], ci: 'boot_ts', rows: bootAml },
  psi_by_day: { src: 'notebook v3.3 output', ci: 'none', rows: psiDay[1].trim().split('\n').map(l => { const p = l.trim().split(/\s+/).map(Number); return { day: p[0], psi_mean: p[1], psi_n_gt_025: p[2] }; }) }
};

// ---------------------------------------------------------------- hypotheses
const tRq = getT('tab:rq'), tHyp = getT('tab:hypotheses');
const hypotheses = {
  src: `Bảng ${REF['tab:hypotheses']} (tab:hypotheses), Bảng ${REF['tab:rq']} (tab:rq)`,
  ci: 'none',
  scoreboard: tHyp.rows.map(r => {
    const i = r[0].indexOf(':');
    return { id: r[0].slice(0, i).trim(), statement: r[0].slice(i + 1).trim(), status: r[1], status_key: statusKey(r[1]), evidence: r[2], src: tabSrc(tHyp), ci: 'none' };
  }),
  questions: tRq.rows.map(r => ({
    rq: r[0], exploratory: /thăm dò/.test(r[0]), question: r[1], hypotheses_text: r[2],
    hypotheses: r[2].split('\n').map(h => { const m = h.match(/^(H\d):\s*(.*)$/); return m ? { id: m[1], text: m[2] } : { id: null, text: h }; }),
    src: tabSrc(tRq), ci: 'none'
  }))
};

// ---------------------------------------------------------------- governance
const sevKey = s => ({ 'Cao': 'high', 'Trung bình': 'medium', 'Thấp': 'low' })[s] || null;
const tMC = getT('tab:modelcard'), tRR = getT('tab:riskreg'), tFD = getT('tab:findings'), tVL = getT('tab:validation');
const governance = {
  src: `Bảng ${REF['tab:modelcard']}–${REF['tab:validation']}`,
  ci: 'none',
  model_card: { table: 'Bảng ' + REF['tab:modelcard'], src: tabSrc(tMC), ci: 'none', rows: tMC.rows.map(r => ({ item: r[0], content: r[1] })) },
  risk_register: { table: 'Bảng ' + REF['tab:riskreg'], src: tabSrc(tRR), ci: 'none', note: 'Bảng sổ rủi ro không có cột mức độ.', rows: tRR.rows.map(r => ({ id: r[0], risk: r[1], evidence: r[2], control: r[3], gap: r[4], severity: null })) },
  findings: { table: 'Bảng ' + REF['tab:findings'], src: tabSrc(tFD), ci: 'none', rows: tFD.rows.map(r => ({ id: r[0], finding: r[1], severity: r[2], severity_key: sevKey(r[2]), status: r[3], action: r[4] === '—' ? null : r[4] })) },
  validation: { table: 'Bảng ' + REF['tab:validation'], src: tabSrc(tVL), ci: 'none', rows: tVL.rows.map(r => ({ section: r[0], content: r[1], conclusion: r[2] })) }
};

// ---------------------------------------------------------------- text
const limSeg = region('sec:limits', /\\section\b/);
const scopeSeg = region('sec:scope', /\\subsection\b/);
const concSeg = region('sec:conclusion', /\\clearpage|\\begin\{thebibliography\}/);
const ci1 = concSeg.indexOf('\\textbf{Hướng phát triển');
const abs = absParas;
const absKeywords = abs.vi.match(/\\textbf\{Từ khóa:\}([^\n]*)/);
const text = {
  src: `Mục ${REF['sec:limits']} (sec:limits), Mục ${REF['sec:scope']} (sec:scope), Mục ${REF['sec:conclusion']} (sec:conclusion), Tóm tắt`,
  ci: 'none',
  abstract: {
    src: 'Tóm tắt', ci: 'none',
    paragraphs: paras(abs.vi.replace(/\\addcontentsline\{[^}]*\}\{[^}]*\}\{[^}]*\}/g, '')).filter(p => !p.startsWith('Từ khóa')),
    keywords: clean(absKeywords ? absKeywords[1] : ''),
    english: clean(abs.rest.match(/\\begin\{english\}([\s\S]*?)\\end\{english\}/)[1]),
    scope_note: clean(abs.rest.match(/\\textbf\{Phạm vi của báo cáo\.\}([\s\S]*?)(?=\\clearpage)/)[1])
  },
  contributions: { src: `Mục ${REF['sec:scope']} (sec:scope)`, ci: 'none', items: items(scopeSeg).map(x => ({ text: clean(x) })), scope: clean(scopeSeg.slice(scopeSeg.indexOf('\\end{itemize}') + 13).replace(/^\s*\\textbf\{Phạm vi\.\}/, '')) },
  limits: { src: `Mục ${REF['sec:limits']} (sec:limits)`, ci: 'none', items: items(limSeg).map(titleBody) },
  conclusion: { src: `Mục ${REF['sec:conclusion']} (sec:conclusion)`, ci: 'none', paragraphs: paras(concSeg.slice(concSeg.indexOf('}', concSeg.indexOf('\\label')) + 1, ci1)), future_work: items(concSeg.slice(ci1)).map(clean) },
  discussion_titles: [...region('sec:discussion', /\\section\b/).matchAll(/\\textbf\{([^}]+)\}/g)].map(m => clean(m[1]))
};
text.contributions.items = text.contributions.items.map((o, i) => ({ n: i + 1, ...o }));

// ---------------------------------------------------------------- verification against dump
const verification = { tables: [], toc: [], leftovers: [...leftovers], consistency: replay.consistency };
if (fs.existsSync(dumpPath)) {
  const dump = fs.readFileSync(dumpPath, 'utf8').replace(/\r\n/g, '\n');
  const lines = dump.split('\n');
  const tok = s => (U2(s).match(/-?\d+(?:[.,]\d+)*/g) || []).map(x => x.replace(/,/g, ''));
  function U2(s) { return s.replace(/−/g, '-'); }
  for (const [label, t] of Object.entries(tables)) {
    const cap = (/^[A-Z]/.test(t.number) ? t.number : t.number) + '. ';
    const si = lines.findIndex(l => l.trim().startsWith(`Bảng ${cap}`) && !/\.\s*\.\s*\./.test(l));
    if (si < 0) { verification.tables.push({ label, number: t.number, ok: false, reason: 'caption not found in dump' }); continue; }
    let ei = lines.findIndex((l, i) => i > si && /^(Bảng|Hình) [A-F0-9.]+\. /.test(l.trim()) && !/\.\s*\.\s*\./.test(l));
    if (ei < 0 || ei - si > 400) ei = Math.min(lines.length, si + 400);
    const dumpTok = new Map();
    for (const x of tok(lines.slice(si + 1, ei).join(' '))) dumpTok.set(x, (dumpTok.get(x) || 0) + 1);
    const want = tok(t.rows.map(r => r.join(' ')).join(' ') + ' ' + t.header.join(' ')).map(x => x.replace(/^-/, '-'));
    const missing = [];
    for (const x of want) {
      const alts = [x, x.replace(/^-/, '')];
      const hit = alts.find(a => (dumpTok.get(a) || 0) > 0);
      if (hit) dumpTok.set(hit, dumpTok.get(hit) - 1); else missing.push(x);
    }
    verification.tables.push({ label, number: t.number, n_numbers: want.length, ok: missing.length === 0, missing: missing.slice(0, 10) });
  }
  for (const [k, n] of Object.entries(REF)) {
    if (!/^(sec|app):/.test(k)) continue;
    const title = clean(SECTITLE[k]).slice(0, 12);
    const re = new RegExp((/^[A-F]$/.test(n) ? '^\\s*Phụ lục ' : '^\\s*') + n.replace('.', '\\.') + '\\.? ' + title.replace(/[()?]/g, '.').replace(/[\\^$*+[\]{}|]/g, m => '\\' + m));
    verification.toc.push({ label: k, number: n, ok: lines.slice(0, 260).some(l => re.test(l)) || lines.slice(0, 260).some(l => l.trim().startsWith(n + ' ') && l.includes(title)) });
  }
} else verification.skipped = 'dump/report.txt not found';

// ---------------------------------------------------------------- write
const datasets = { meta, rq1, replay, signals, budget, retrain, aml, hypotheses, governance, text };
const rep = (k, v) => (typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 1e6) / 1e6 : v);
const ser = o => JSON.stringify(o, rep, 1);
for (const [k, v] of Object.entries(datasets)) fs.writeFileSync(path.join(OUT, k + '.json'), ser(v));
fs.writeFileSync(path.join(OUT, 'all.json'), JSON.stringify(datasets, rep));
fs.writeFileSync(path.join(OUT, '_extract_check.json'), ser(verification));

// ---------------------------------------------------------------- inject
const htmlPath = path.join(ROOT, 'docs/index.html');
let injected = 'docs/index.html not found, skipped';
if (fs.existsSync(htmlPath)) {
  const html = fs.readFileSync(htmlPath, 'utf8');
  const re = /(<!--DATA-->)[\s\S]*?(<!--\/?DATA-->)/;
  if (re.test(html)) {
    const json = JSON.stringify(datasets, rep).replace(/</g, '\\u003c');
    fs.writeFileSync(htmlPath, html.replace(re, (m, a, b) => `${a}<script id="app-data" type="application/json">${json}</script>${b}`));
    injected = 'injected into docs/index.html';
  } else injected = 'docs/index.html has no <!--DATA--> markers, skipped';
}

const bad = verification.tables.filter(t => !t.ok);
console.log('files:', fs.readdirSync(OUT).map(f => `${f} ${fs.statSync(path.join(OUT, f)).size}`).join(' | '));
console.log('tables extracted:', Object.keys(tables).length, '| dump mismatches:', bad.length, bad.map(b => `${b.label}:${(b.missing || [b.reason]).join(',')}`).join(' ; '));
console.log('toc mismatches:', verification.toc.filter(t => !t.ok).map(t => t.label + '=' + t.number).join(', ') || 'none');
console.log('leftover latex commands:', [...leftovers].join(' ') || 'none');
console.log('replay consistency:', JSON.stringify(replay.consistency));
console.log(injected);
