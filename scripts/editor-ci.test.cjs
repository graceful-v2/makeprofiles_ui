const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const Module = require('node:module');
const source = fs.readFileSync('src/app/features/career/editor-options.ts', 'utf8');
const compiled = ts.transpile(source, { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 });
const mod = new Module(__filename, module);
mod._compile(compiled, __filename);
test('themes and qualification suggestions are available', () => {
  assert.equal(mod.exports.palettes.length, 4);
  assert.ok(mod.exports.hints.department.includes('B.Tech'));
});
test('role suggestions vary by role', () => {
  assert.ok(mod.exports.technical('Data Analyst').includes('SQL'));
  assert.ok(mod.exports.technical('Frontend Developer').includes('Angular'));
});

const layout = new Module(__filename, module);
layout._compile(
  ts.transpile(fs.readFileSync('src/app/features/career/page-layout.ts', 'utf8'), {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2020,
  }),
  __filename,
);
test('A4 insets preserve mixed print units and side overrides', () => {
  const insets = layout.exports.printInsets;
  assert.deepEqual(insets('@page{margin:0}'), [0, 0, 0, 0]);
  assert.deepEqual(insets('@page{margin:10px 20px 30px; margin-left: 12pt}'), [10, 20, 30, 16]);
  assert.deepEqual(
    insets('@page{margin-top:40px;margin-bottom:10mm;margin-left:20px;margin-right:20px}').map(Math.round),
    [40, 20, 38, 20],
  );
  assert.deepEqual(
    insets('@page {size:A4; margin:14mm } @media screen {body{padding:6%}}').map(Math.round),
    [53, 53, 53, 53],
  );
});
