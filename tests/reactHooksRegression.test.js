import test from 'node:test';
import assert from 'node:assert/strict';
import { ESLint } from 'eslint';

test('CI rechaza hooks anidados y condicionales, y admite efectos hermanos', async () => {
  const lint = new ESLint();
  const nested = "import React, { useEffect } from 'react'; export default function Panel() { useEffect(() => { useEffect(() => {}, []); }, []); return <div />; }";
  const conditional = "import React, { useEffect } from 'react'; export default function Panel({ enabled }) { if (enabled) useEffect(() => {}, []); return <div />; }";
  const siblings = "import React, { useEffect } from 'react'; export default function Panel() { useEffect(() => {}, []); useEffect(() => {}, []); return <div />; }";
  for (const code of [nested, conditional]) {
    const [result] = await lint.lintText(code, { filePath: 'src/pages/finance/HooksRegressionFixture.jsx' });
    assert.ok(result.messages.some(message => message.ruleId === 'react-hooks/rules-of-hooks'));
  }
  const [valid] = await lint.lintText(siblings, { filePath: 'src/pages/finance/HooksRegressionFixture.jsx' });
  assert.equal(valid.errorCount, 0);
});
