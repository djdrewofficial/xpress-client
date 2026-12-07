/**
 * Resolve TypeScript path alias `@/*` → `src/*` and bare `.ts` siblings for node:test.
 * Usage: node --experimental-strip-types --import ./scripts/alias-loader.mjs --test …
 */
import { register } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

register('./alias-loader.mjs', import.meta.url);

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function preferTs(fileUrl) {
  const filePath = fileURLToPath(fileUrl);
  if (fs.existsSync(filePath)) return fileUrl;
  if (!filePath.endsWith('.ts') && fs.existsSync(`${filePath}.ts`)) {
    return pathToFileURL(`${filePath}.ts`).href;
  }
  return fileUrl;
}

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('@/')) {
    return nextResolve(preferTs(pathToFileURL(path.join(root, 'src', specifier.slice(2))).href), context);
  }
  if (
    (specifier.startsWith('./') || specifier.startsWith('../')) &&
    context.parentURL?.startsWith('file:') &&
    !path.extname(specifier)
  ) {
    const abs = pathToFileURL(path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier)).href;
    const withTs = preferTs(abs);
    if (withTs !== abs) return nextResolve(withTs, context);
  }
  return nextResolve(specifier, context);
}
