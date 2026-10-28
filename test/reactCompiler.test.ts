/**
 * React Compiler (`app.json` `experiments.reactCompiler`) compiles every component and hook in `src/`. A release build
 * silently leaves a function it can't compile unmemoized (babel-preset-expo: `panicThreshold: 'NONE'`), so this runs
 * the compiler as the app build does and fails on any function it skips — move the unsupported code (e.g. `finally`,
 * `?.` / `&&` inside `try`) to a plain function outside the component or hook.
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(import.meta.dirname, '..');
// The Babel and compiler copies the app build uses (dependencies of Metro / babel-preset-expo; @babel/core has no types).
const { transformSync } = createRequire(import.meta.url)('@babel/core') as {
  transformSync: (code: string, options: object) => unknown;
};

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) sourceFiles(p, out);
    else if (/\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) && !e.name.endsWith('.d.ts')) out.push(p);
  }
  return out;
}

interface CompilerEvent {
  readonly kind: string;
  readonly fnLoc?: { start?: { line?: number } } | null;
  readonly detail?: { reason?: string; options?: { reason?: string } };
}

describe('React Compiler', () => {
  it('compiles every component and hook in src/', { timeout: 120_000 }, () => {
    const skipped: string[] = [];
    let compiled = 0;
    for (const file of sourceFiles(path.join(ROOT, 'src'))) {
      const rel = path.relative(ROOT, file);
      transformSync(fs.readFileSync(file, 'utf8'), {
        filename: file,
        babelrc: false,
        configFile: false,
        parserOpts: { plugins: ['typescript', 'jsx'] },
        plugins: [
          [
            'babel-plugin-react-compiler',
            {
              target: '19',
              panicThreshold: 'none',
              logger: {
                logEvent(_file: string, event: CompilerEvent) {
                  if (event.kind === 'CompileSuccess') compiled++;
                  else if (event.kind === 'CompileError' || event.kind === 'PipelineError') {
                    const reason = event.detail?.reason ?? event.detail?.options?.reason ?? event.kind;
                    skipped.push(`${rel}:${event.fnLoc?.start?.line ?? '?'} ${reason.split('\n')[0]}`);
                  }
                },
              },
            },
          ],
        ],
      });
    }
    expect(skipped).toEqual([]);
    expect(compiled).toBeGreaterThan(250);
  });

  it('a subscription uses what useSyncExternalStore returns (the compiler memoizes on it)', () => {
    // A hook that subscribed and dropped the snapshot, then read the store through a plain function during render, was
    // compiled into a value worked out once: Advanced features' switches didn't move until the screen opened again.
    const dropped: string[] = [];
    for (const file of sourceFiles(path.join(ROOT, 'src'))) {
      fs.readFileSync(file, 'utf8')
        .split('\n')
        .forEach((line, i) => {
          if (/^\s*useSyncExternalStore\(/.test(line)) dropped.push(`${path.relative(ROOT, file)}:${i + 1}`);
        });
    }
    expect(dropped).toEqual([]);
  });
});
