// 题库检查：node tools/validate.mjs
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const KANJI = /[㐀-䶿一-鿿豈-﫿々〆ヶ]/;
const KANA = /[぀-ヿ]/;
const stripRuby = s => String(s).replace(/\{([^|{}]+)\|([^{}]+)\}/g, '');
let errors = 0, warnings = 0;
const err = (f, m) => { errors++; console.log(`✗ ${f}: ${m}`); };
const warn = (f, m) => { warnings++; console.log(`! ${f}: ${m}`); };
const read = f => JSON.parse(readFileSync(join(root, f), 'utf8'));

let index;
try { index = read('decks/index.json'); } catch (e) { err('decks/index.json', e.message); process.exit(1); }

const listed = new Set();
const ids = new Map();
let totalQ = 0;

for (const group of ['general', 'special']) {
  if (!Array.isArray(index[group])) { err('decks/index.json', `缺少 "${group}" 数组`); continue; }
  for (const f of index[group]) {
    listed.add(f);
    if (!existsSync(join(root, f))) { err('decks/index.json', `文件不存在：${f}`); continue; }
    let d;
    try { d = read(f); } catch (e) { err(f, `JSON 语法错误：${e.message}`); continue; }
    const id = d.id || f.replace(/^.*\/|\.json$/g, '');
    if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) err(f, `id "${id}" 只能用小写字母、数字、连字符`);
    if (ids.has(id)) err(f, `id "${id}" 与 ${ids.get(id)} 重复`); else ids.set(id, f);
    if (!d.title) err(f, '缺少 title');
    const vocab = d.vocab || [], qs = d.questions || [];
    if (!vocab.length && !qs.length) warn(f, '题库是空的');
    if (vocab.length && vocab.length < 4) warn(f, '单词少于 4 个，干扰项会从其他题库借用');

    const seenJp = new Set(), seenZh = new Set();
    vocab.forEach((v, i) => {
      const at = `vocab[${i}] ${v.jp ?? ''}`;
      if (!v.jp || !v.zh) return err(f, `${at} 缺少 jp 或 zh`);
      const pj = v.jp.replace(/\{([^|{}]+)\|[^{}]+\}/g, '$1');
      if (KANJI.test(pj) && !v.kana && !v.jp.includes('{')) err(f, `${at} 含汉字但没有 kana 读音`);
      if (v.kana && KANJI.test(v.kana)) err(f, `${at} kana 里不能有汉字`);
      if (seenJp.has(pj)) warn(f, `${at} 重复的单词`); seenJp.add(pj);
      if (seenZh.has(v.zh)) warn(f, `${at} 中文释义「${v.zh}」重复，可能导致两个正确选项`); seenZh.add(v.zh);
    });

    const seenQ = new Set();
    qs.forEach((q, i) => {
      const at = `questions[${i}]`;
      if (!q.q) return err(f, `${at} 缺少 q`);
      if (!Array.isArray(q.options) || q.options.length !== 4) err(f, `${at} 必须正好 4 个选项`);
      const opts = q.options || [];
      if (typeof q.answer === 'number') { if (q.answer < 0 || q.answer >= opts.length) err(f, `${at} answer 越界`); }
      else if (!opts.includes(q.answer)) err(f, `${at} answer 不在选项中`);
      if (new Set(opts).size !== opts.length) err(f, `${at} 有重复选项`);
      const key = q.id || q.q;
      if (seenQ.has(key)) warn(f, `${at} 重复的题目`); seenQ.add(key);
      const isJa = KANA.test(q.q) || opts.some(o => KANA.test(o));
      if (isJa) {
        for (const [name, t] of [['题干', q.q], ...opts.map((o, j) => [`选项${j + 1}`, o]), ['解析', q.explain || '']]) {
          const bare = stripRuby(t);
          if (name === '解析') { // 解析主要是中文，只检查「」里的日语
            for (const m of bare.matchAll(/「([^」]*)」/g)) if (KANJI.test(m[1]) && KANA.test(m[1])) warn(f, `${at} 解析中「${m[1]}」的汉字没有注音`);
          } else if (KANA.test(t) && KANJI.test(bare)) warn(f, `${at} ${name}有汉字没有 {漢字|かな} 注音：${t}`);
        }
      }
    });
    totalQ += vocab.length + qs.length;
  }
}

for (const g of ['general', 'special']) {
  const dir = join(root, 'decks', g);
  if (!existsSync(dir)) continue;
  for (const name of readdirSync(dir)) if (name.endsWith('.json') && !listed.has(`decks/${g}/${name}`)) warn(`decks/${g}/${name}`, '没有登记在 decks/index.json，App 里看不到');
}

console.log(`\n${ids.size} 个题库，${totalQ} 条内容 · ${errors} 个错误，${warnings} 个提醒`);
process.exit(errors ? 1 : 0);
