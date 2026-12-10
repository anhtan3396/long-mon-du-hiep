// Áp bản dịch vào code: đọc strings.json (vị trí từng chuỗi, lấy từ source GỐC) + batches/b*.vi.json (zh → vi),
// thay từ cuối file lên đầu để vị trí không lệch. Chạy 1 lần trên source gốc (git checkout trước nếu cần chạy lại).
import { readFileSync, writeFileSync, globSync } from 'node:fs';

const S = JSON.parse(readFileSync('tools/i18n/strings.json', 'utf8'));
const map = new Map();
const hard = [];
for (const f of globSync('tools/i18n/batches/b*.vi.json').sort()) {
  for (const x of JSON.parse(readFileSync(f, 'utf8'))) {
    map.set(x.zh, x.vi);
    if (x.hard) hard.push({ zh: x.zh, vi: x.vi, note: x.hard });
  }
}
const byFile = new Map();
for (const x of S) {
  if (!byFile.has(x.file)) byFile.set(x.file, []);
  byFile.get(x.file).push(x);
}
let n = 0,
  miss = [];
for (const [file, xs] of byFile) {
  let src = readFileSync(file, 'utf8');
  for (const x of xs.sort((a, b) => b.start - a.start)) {
    if (src.slice(x.start, x.end) !== x.zh) throw new Error(`${file}@${x.start}: source đã đổi, chạy lại từ bản gốc`);
    const vi = map.get(x.zh);
    if (vi == null) {
      miss.push(x.zh);
      continue;
    }
    src = src.slice(0, x.start) + vi + src.slice(x.end);
    n++;
  }
  writeFileSync(file, src);
}
writeFileSync('tools/i18n/hard.json', JSON.stringify(hard, null, 1));
console.log('đã thay', n, 'chỗ; thiếu bản dịch', miss.length, '; câu khó', hard.length);
if (miss.length) console.log(miss.slice(0, 20));
