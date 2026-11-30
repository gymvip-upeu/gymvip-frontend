import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { resolve, join, sep } from 'node:path';
import { verifyProductionArtifacts } from '../scripts/verify-production-artifacts.mjs';

test('production artifact guard rejects surviving source maps in nested assets', () => {
  const cache=resolve('node_modules/.cache');
  mkdirSync(cache,{recursive:true});
  const directory=mkdtempSync(join(cache,'artifact-policy-'));
  assert.ok(directory.startsWith(cache+sep));
  try {
    mkdirSync(join(directory,'assets'));
    writeFileSync(join(directory,'assets','app.js'),'console.log("published");');
    assert.doesNotThrow(()=>verifyProductionArtifacts(directory));
    writeFileSync(join(directory,'assets','app.js.map'),'{"sourcesContent":["private source"]}');
    assert.throws(()=>verifyProductionArtifacts(directory),/source map/i);
  } finally { rmSync(directory,{recursive:true,force:true}); }
});
