import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { SourceTextModule, SyntheticModule } from 'node:vm';
const { createTheme } = createRequire(import.meta.url)('@mui/material/styles');
test('vistas operativas heredan paleta, tipografía y accesibilidad del tema seleccionado', async () => {
 const module = new SourceTextModule(await readFile(new URL('../src/presentation/theme/operationalTheme.js', import.meta.url),'utf8'));
 await module.link(() => new SyntheticModule(['createTheme'],function(){ this.setExport('createTheme',createTheme); }));
 await module.evaluate();
 assert.equal(typeof module.namespace.operationalTheme,'function','debe extender el tema padre en vez de fijar una paleta');
 for(const mode of ['light','dark']){
  const parent=createTheme({palette:{mode,primary:{main:'#008DDA'},background:{default:'#0B1320',paper:'#142033'}},typography:{fontFamily:'system-ui'},components:{MuiPaper:{styleOverrides:{root:{border:'2px solid #CBD5E1'}}}}});
  const actual=module.namespace.operationalTheme(parent);
  assert.deepEqual(actual.palette,parent.palette);
  assert.equal(actual.typography.fontFamily,parent.typography.fontFamily);
  assert.deepEqual(actual.components.MuiPaper,parent.components.MuiPaper);
  assert.equal(actual.components.MuiButton.defaultProps.variant,'contained');
 }
});
