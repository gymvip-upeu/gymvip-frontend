import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'espree';

const codeExtensions = ['.js', '.jsx', '.mjs'];
const layers = new Set(['app', 'domain', 'data', 'presentation', 'di', 'shared']);
const permitted = {
  domain: new Set(['domain', 'shared']),
  shared: new Set(['shared']),
  data: new Set(['data', 'domain', 'shared']),
  presentation: new Set(['presentation', 'domain', 'shared']),
  di: new Set(['di', 'data', 'domain', 'shared']),
  app: layers,
};
const platform = new Set(['window', 'document', 'navigator', 'localStorage', 'sessionStorage', 'fetch', 'XMLHttpRequest', 'FormData', 'Blob', 'URLSearchParams', 'Notification']);
function traverse(node, visit, parent = null) {
  if (!node || typeof node !== 'object') return;
  if (typeof node.type === 'string') visit(node, parent);
  for (const [key, value] of Object.entries(node)) {
    if (['loc', 'range', 'tokens', 'comments'].includes(key)) continue;
    if (Array.isArray(value)) value.forEach(child => traverse(child, visit, node));
    else if (value && typeof value === 'object') traverse(value, visit, node);
  }
}
export function inspectDependencies(input) {
  const files = new Map([...input].map(([name, source]) => [name.replaceAll('\\', '/'), source]));
  const violations = [], unresolved = [];
  for (const [file, source] of files) {
    const layer = file.split('/')[0];
    const add = (rule, node, detail) => violations.push({ file, line: node.loc?.start.line ?? 1, rule, detail });
    if (!layers.has(layer) && file !== 'main.jsx') add('root-layout', {}, 'El módulo debe pertenecer a una capa');
    const ast = parse(source, { ecmaVersion: 'latest', sourceType: 'module', ecmaFeatures: { jsx: true }, loc: true, range: true });
    traverse(ast, (node, parent) => {
      let target;
      if (['ImportDeclaration', 'ExportNamedDeclaration', 'ExportAllDeclaration'].includes(node.type)) target = node.source?.value;
      if (node.type === 'ImportExpression') {
        target = node.source?.value;
        if (typeof target !== 'string') add('dynamic-import', node, 'Import dinámico no resoluble estáticamente');
      }
      if (node.type === 'CallExpression' && node.callee?.name === 'require') {
        target = node.arguments[0]?.value;
        if (typeof target !== 'string') add('dynamic-import', node, 'require no resoluble');
      }
      if (typeof target === 'string') {
        if (target.startsWith('.') || target.startsWith('@/')) {
          const base = target.startsWith('@/') ? target.slice(2) : path.posix.normalize(path.posix.join(path.posix.dirname(file), target));
          const resolved = [base, ...codeExtensions.map(ext => base + ext), ...codeExtensions.map(ext => base + '/index' + ext)].find(name => files.has(name));
          // Assets are resolved by Vite; code imports must always resolve here.
          if (!resolved && (!path.posix.extname(base) || codeExtensions.includes(path.posix.extname(base)))) unresolved.push({ file, target });
          const destination = (resolved || base).split('/')[0];
          if (file !== 'main.jsx' && !permitted[layer]?.has(destination)) add('layer-import', node, `${layer} → ${destination}: ${target}`);
        } else if (['domain', 'shared'].includes(layer)) add('domain-package', node, `Dependencia externa ${target}`);
        else if (layer === 'data' && /^(react(?:-dom)?(?:\/|$)|@mui\/)/.test(target)) add('data-ui-package', node, target);
      }
      if (['domain', 'shared'].includes(layer)) {
        if (node.type === 'Identifier' && platform.has(node.name) && !(parent?.type === 'Property' && parent.key === node && !parent.computed) && !(parent?.type === 'MemberExpression' && parent.property === node && !parent.computed)) add('domain-platform', node, node.name);
        if (node.type === 'MemberExpression' && node.object?.name === 'globalThis' && platform.has(node.property?.name ?? node.property?.value)) add('domain-platform', node, 'globalThis platform');
        if (node.type === 'MetaProperty') add('domain-platform', node, 'import.meta');
      }
      if (layer === 'presentation' && node.type === 'Literal' && typeof node.value === 'string' && /\/api\/v1(?:\/|$)/.test(node.value)) add('presentation-endpoint', node, 'Ruta HTTP en presentación');
      if (layer === 'presentation' && node.type === 'TemplateElement' && /\/api\/v1\//.test(node.value.raw)) add('presentation-endpoint', node, 'Ruta HTTP en presentación');
      if (layer === 'presentation' && node.type === 'CallExpression' && ['fetch', 'httpClient', 'apiFetch'].includes(node.callee?.name)) add('presentation-transport', node, node.callee.name);
      if (layer === 'presentation' && node.type === 'Identifier' && ['localStorage', 'sessionStorage'].includes(node.name)) add('presentation-storage', node, 'El almacenamiento se inyecta mediante un puerto');
    });
  }
  return { files: files.size, violations, unresolved };
}
export function analyzeArchitecture(sourceRoot) {
  const files = new Map();
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const absolute = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(absolute);
      else if (codeExtensions.includes(path.extname(entry.name))) files.set(path.relative(sourceRoot, absolute).replaceAll('\\', '/'), fs.readFileSync(absolute, 'utf8'));
    }
  }
  walk(sourceRoot);
  return inspectDependencies(files);
}
