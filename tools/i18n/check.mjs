// Kiểm bản dịch trước khi apply: vi phải là 1 literal JS hợp lệ, cùng loại nháy, giữ y nguyên ${...}, không còn chữ Hán.
import { parseExpressionAt } from 'acorn';
import { readFileSync, globSync } from 'node:fs';
const HAN = /[\u3400-\u9fff]/;
const exprs = (s, kind) => {
  if (kind !== 'tpl') return [];
  const n = parseExpressionAt(s, 0, { ecmaVersion: 'latest' });
  return n.expressions.map((e) => s.slice(e.start, e.end).replace(/[\u3400-\u9fff\uff00-\uffef\u3000-\u303f][^'"`]*/g, '?'));
};
const errs = [], han = [];
for (const f of globSync('tools/i18n/batches/b*.vi.json').sort()) {
  for (const x of JSON.parse(readFileSync(f, 'utf8'))) {
    const q = x.zh[0];
    try {
      if (x.vi[0] !== q || x.vi.at(-1) !== q) throw new Error('khác loại nháy');
      const n = parseExpressionAt(x.vi, 0, { ecmaVersion: 'latest' });
      if (n.end !== x.vi.length) throw new Error('literal không trọn');
      const kind = q === '`' ? 'tpl' : 'str';
      const a = JSON.stringify(exprs(x.zh, kind).length), b = JSON.stringify(exprs(x.vi, kind).length);
      if (a !== b) throw new Error(`số \${} lệch ${a} vs ${b}`);
    } catch (e) { errs.push({ f, zh: x.zh, vi: x.vi, e: e.message }); }
    if (HAN.test(x.vi)) han.push({ zh: x.zh, vi: x.vi });
  }
}
console.log('lỗi:', errs.length, ' còn chữ Hán:', han.length);
for (const e of errs.slice(0, 30)) console.log(JSON.stringify(e));
for (const e of han.slice(0, 30)) console.log('HAN', JSON.stringify(e));
