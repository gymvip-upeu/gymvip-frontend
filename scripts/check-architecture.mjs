import { analyzeArchitecture } from './architecture-boundaries.mjs';
import { fileURLToPath } from 'node:url';

const report = analyzeArchitecture(fileURLToPath(new URL('../src', import.meta.url)));
console.log(JSON.stringify(report, null, 2));
if (report.violations.length || report.unresolved.length) process.exitCode = 1;
