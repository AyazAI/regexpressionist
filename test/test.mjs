// node test/test.mjs   scores the regex on all 12,000 test drawings
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
const NAMES = 'cat fish house tree star sun butterfly umbrella flower snowman bicycle smiley'.split(' ');
const regex = new RegExp(readFileSync(new URL('../regex.txt', import.meta.url), 'utf8'), 's');
// 65 bytes per drawing: the right answer, then 512 cells as bits
const data = gunzipSync(readFileSync(new URL('./doodles.bin.gz', import.meta.url)));
const right = new Array(12).fill(0), total = new Array(12).fill(0);
for (let i = 0; i < data.length; i += 65) {
  const rows = [];
  for (let r = 0; r < 16; r++) {
    let row = '';
    for (let c = 0; c < 32; c++) row += data[i + 1 + r * 4 + (c >> 3)] >> (7 - (c & 7)) & 1 ? '#' : '.';
    rows.push(row);
  }
  const groups = regex.exec(rows.join('\n'))?.groups;
  total[data[i]]++; if (groups?.[NAMES[data[i]]] !== undefined) right[data[i]]++;
}
NAMES.forEach((n, k) => console.log(n.padEnd(10), (100 * right[k] / total[k]).toFixed(1) + '%'));
const sum = a => a.reduce((x, y) => x + y);
console.log(`\n${sum(right)} of ${sum(total)} right: ${(100 * sum(right) / sum(total)).toFixed(1)}%`);
