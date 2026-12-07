// CityScene 拆分用的成員相依分析（docs/refactoring/city-scene.md）：只讀檔，不改程式碼。
// 用法：node tools/analyze-city-scene.mjs [檔案] [類別名] > members.json
// 每個類別成員輸出 name、kind、start、end、lines、refs（成員本體內出現過的 this.X）。
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(path.resolve('web/package.json'));
const ts = require('typescript');
const file = process.argv[2] ?? 'web/src/city/CityScene.ts';
const className = process.argv[3] ?? 'CityScene';
const sf = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
const cls = sf.statements.find((n) => ts.isClassDeclaration(n) && n.name?.text === className);
if (!cls) throw new Error(`找不到類別 ${className}`);
const line = (pos) => sf.getLineAndCharacterOfPosition(pos).line + 1;
const members = cls.members.map((m) => {
  const refs = new Set();
  const visit = (n) => {
    if (ts.isPropertyAccessExpression(n) && n.expression.kind === ts.SyntaxKind.ThisKeyword) refs.add(n.name.text);
    n.forEachChild(visit);
  };
  visit(m);
  const start = line(m.getStart(sf));
  const end = line(m.end);
  return {
    name: m.name ? m.name.getText(sf) : 'constructor',
    kind: ts.SyntaxKind[m.kind],
    start,
    end,
    lines: end - start + 1,
    refs: [...refs],
  };
});
process.stdout.write(JSON.stringify(members, null, 1) + '\n');
