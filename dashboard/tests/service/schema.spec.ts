import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { isContractProcedure } from '@orpc/contract';
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { contract } from '@/service/contract';
import { DASHBOARD, fixtureRoot } from '../helpers/fixtures';

/**
 * The exporter's Pydantic models and the page's Zod schemas are two copies of one contract. Every
 * file the exporter wrote must match exactly one route and pass that route's schema; a field one
 * side added or dropped turns this red. Failures name the file and the field path, never a value.
 */
const ROOTS = {
  export: join(DASHBOARD, 'public/data'),
  'fixture a': fixtureRoot('a'),
  'fixture b': fixtureRoot('b')
};

interface Route {
  name: string;
  pattern: RegExp;
  /** Undefined when the route declares no output, which is itself a problem. */
  schema: z.ZodType | undefined;
}

const routes: Route[] = Object.entries(contract)
  .filter(([, procedure]) => isContractProcedure(procedure))
  .map(([name, procedure]) => ({
    name,
    schema: procedure['~orpc'].outputSchema,
    pattern: new RegExp(
      `^${String(procedure['~orpc'].route.path)
        .replace(/\{\w+\}/g, '[^/]+')
        .replaceAll('.', '\\.')}$`
    )
  }));

/** Every JSON file under a folder. */
const jsonFiles = (directory: string): string[] =>
  readdirSync(directory, { recursive: true, encoding: 'utf8' })
    .map(name => join(directory, name))
    .filter(path => path.endsWith('.json'));

/** What is wrong with one file: no route, several routes, no schema, or the schema's issues by field path. */
function problemsOf(root: string, path: string): string[] {
  const url = `/data/${relative(root, path).replaceAll('\\', '/')}`;
  const matching = routes.filter(route => route.pattern.test(url));
  if (matching.length !== 1) {
    return [`${url}: matches ${matching.length} routes`];
  }
  const schema = matching[0].schema;
  if (!schema) {
    return [`${url}: the route declares no output schema`];
  }
  const result = schema.safeParse(JSON.parse(readFileSync(path, 'utf8')));
  return (result.error?.issues ?? []).map(issue => `${url}: ${issue.path.map(String).join('.')} ${issue.message}`);
}

describe('every exported file matches the contract', () => {
  it.each(Object.entries(ROOTS))('%s', (_, root) => {
    const files = jsonFiles(root);
    expect(files.length).toBeGreaterThan(0);
    expect(files.flatMap(path => problemsOf(root, path))).toEqual([]);
  });

  it('reads every route the fixtures cover, so no schema is left untested', () => {
    const urls = jsonFiles(ROOTS['fixture a']).map(
      path => `/data/${relative(ROOTS['fixture a'], path).replaceAll('\\', '/')}`
    );
    const untested = routes.filter(route => !urls.some(url => route.pattern.test(url))).map(route => route.name);
    // The fixtures hold no recorded trace, and the gateway's two routes are not exported files.
    expect(untested).toEqual(['trace', 'session', 'decide']);
  });
});
