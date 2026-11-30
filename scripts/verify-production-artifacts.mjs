import { readdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Run after Vite/Sentry finish. A map left behind must fail the publication.
export function verifyProductionArtifacts(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) verifyProductionArtifacts(path);
    else if (entry.name.endsWith('.map')) throw new Error(`Public source map found: ${path}`);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  verifyProductionArtifacts(resolve('dist'));
  console.log('Production artifacts verified: no public source maps.');
}
