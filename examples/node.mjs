// node examples/node.mjs drawings/cat.txt
import { readFileSync } from 'node:fs';
const regex = new RegExp(readFileSync(new URL('../regex.txt', import.meta.url), 'utf8'), 's');
for (const file of process.argv.slice(2)) {
  const groups = readFileSync(file, 'utf8').trimEnd().match(regex)?.groups ?? {};
  console.log(file, Object.keys(groups).find(name => groups[name] !== undefined) ?? 'no match');
}
