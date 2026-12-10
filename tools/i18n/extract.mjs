// Gom mọi chuỗi có chữ Hán trong js/ (string literal + template literal) ra tools/i18n/strings.json.
// Mỗi mục: { id, file, start, end, kind: str|tpl, prop (tên key nếu là giá trị của 1 property), zh (nguyên văn, kèm dấu nháy) }
// Chạy trên source gốc (chưa dịch). Sau khi apply thì source đã là tiếng Việt, không chạy lại nữa.
import { parse } from 'acorn';
import { ancestor } from 'acorn-walk';
import { readFileSync, writeFileSync, globSync } from 'node:fs';

const HAN = /[\u3400-\u9fff\u3000-\u303f\uff00-\uffef]/;
const files = globSync('js/**/*.js').sort();
const out = [];
for (const f of files) {
  const src = readFileSync(f, 'utf8');
  const ast = parse(src, { ecmaVersion: 'latest', sourceType: 'module' });
  const push = (n, kind, anc) => {
    const p = anc[anc.length - 2];
    const prop = p && p.type === 'Property' && p.value === n ? (p.key.name ?? p.key.value) : null;
    out.push({ file: f, start: n.start, end: n.end, kind, prop, zh: src.slice(n.start, n.end) });
  };
  ancestor(ast, {
    Literal(n, _s, anc) {
      if (typeof n.value === 'string' && HAN.test(n.value)) push(n, 'str', anc);
    },
    TemplateLiteral(n, _s, anc) {
      if (HAN.test(src.slice(n.start, n.end))) push(n, 'tpl', anc);
    },
  });
}
// chỉ giữ chuỗi ngoài cùng (template lồng nhau / chuỗi nằm trong template)
const keep = out.filter(
  (a) =>
    !out.some(
      (b) => b !== a && b.file === a.file && b.start <= a.start && b.end >= a.end && (b.start < a.start || b.end > a.end),
    ),
);
keep.forEach((x, i) => (x.id = i));
writeFileSync('tools/i18n/strings.json', JSON.stringify(keep, null, 1));
console.log('chuỗi:', keep.length, 'khác nhau:', new Set(keep.map((x) => x.zh)).size);
