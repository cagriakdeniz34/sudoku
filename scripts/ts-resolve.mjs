// Node'un yerel TypeScript desteği uzantısız göreli importları ("./solver") çözemez.
// Bu kanca, script'lerin src/ altındaki motoru ek bağımlılık olmadan yüklemesini sağlar.
// Kullanım: node --import ./scripts/ts-resolve.mjs scripts/benchmark.ts
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

registerHooks({
  resolve(specifier, context, nextResolve) {
    const relative = specifier.startsWith('./') || specifier.startsWith('../');
    if (relative && context.parentURL && !/\.[cm]?[jt]sx?$/.test(specifier)) {
      for (const candidate of [`${specifier}.ts`, `${specifier}/index.ts`]) {
        const url = new URL(candidate, context.parentURL);
        if (existsSync(fileURLToPath(url))) return nextResolve(url.href, context);
      }
    }
    return nextResolve(specifier, context);
  },
});
