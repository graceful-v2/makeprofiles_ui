const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const Module=require('node:module');
const source=fs.readFileSync('src/app/features/career/editor-options.ts','utf8');
const compiled=ts.transpile(source,{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020});
const mod=new Module(__filename,module);
mod._compile(compiled,__filename);
test('themes and qualification suggestions are available',()=>{
  assert.equal(mod.exports.palettes.length,4);
  assert.ok(mod.exports.hints.department.includes('B.Tech'));
});
test('role suggestions vary by role',()=>{
  assert.ok(mod.exports.technical('Data Analyst').includes('SQL'));
  assert.ok(mod.exports.technical('Frontend Developer').includes('Angular'));
});

