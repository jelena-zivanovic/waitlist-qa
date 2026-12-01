#!/usr/bin/env node
/**
 * Seeded-defect eval
 * ------------------
 * A green test run only means something if the tests can fail. This eval plants
 * one known bug at a time in the app (see seeded-defects.json), runs the suite,
 * and records whether the suite caught it.
 *
 *   1. Baseline: run with no defect. Every test must pass, or the eval stops,
 *      because failures would not mean anything.
 *   2. For each seeded defect: start the app with SEEDED_DEFECT=<id>, run the
 *      suite, and count which tests failed.
 *   3. Write evals/results/latest.md and latest.json.
 *
 * Use it when tests are added or rewritten (including AI-written tests), or when
 * a prompt, agent or model that helps write tests changes: the detection rate
 * should not go down.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const resultsDir = join(root, 'evals', 'results');
const defects = JSON.parse(readFileSync(join(root, 'evals', 'seeded-defects.json'), 'utf8'));
const PROJECTS = ['setup', 'api', 'chromium'];

function runSuite(defectId) {
  const jsonFile = join(resultsDir, `run-${defectId || 'baseline'}.json`);
  if (existsSync(jsonFile)) rmSync(jsonFile);

  const run = spawnSync('npx', ['playwright', 'test', ...PROJECTS.flatMap((p) => ['--project', p]), '--reporter=json'], {
    cwd: root,
    stdio: ['ignore', 'ignore', 'pipe'], // server logs are expected to be noisy while a defect is active
    encoding: 'utf8',
    env: {
      ...process.env,
      EVAL_RUN: '1',
      SEEDED_DEFECT: defectId,
      PLAYWRIGHT_JSON_OUTPUT_NAME: jsonFile,
      BLOB_REPORT: '',
    },
  });

  if (!existsSync(jsonFile)) {
    console.error(run.stderr);
    throw new Error(`No results for ${defectId || 'baseline'}; did the app and database start?`);
  }
  const report = JSON.parse(readFileSync(jsonFile, 'utf8'));

  const failed = [];
  let total = 0;
  const walk = (suite, titles) => {
    for (const spec of suite.specs || []) {
      for (const t of spec.tests) {
        total += 1;
        const failedRun = t.results.some((r) => r.status === 'failed' || r.status === 'timedOut');
        if (failedRun) failed.push(`${[...titles, spec.title].filter(Boolean).join(' > ')} [${t.projectName}]`);
      }
    }
    for (const child of suite.suites || []) walk(child, [...titles, child.title]);
  };
  for (const suite of report.suites) walk(suite, []);
  rmSync(jsonFile);
  return { total, failed };
}

mkdirSync(resultsDir, { recursive: true });

console.log('Baseline run (no seeded defect)...');
const baseline = runSuite('');
if (baseline.failed.length) {
  console.error(`Baseline has ${baseline.failed.length} failing test(s). Fix these first:\n- ${baseline.failed.join('\n- ')}`);
  process.exit(1);
}
console.log(`  ${baseline.total} tests, all passing.\n`);

const rows = [];
for (const defect of defects) {
  process.stdout.write(`Seeded defect: ${defect.id} ... `);
  const { failed } = runSuite(defect.id);
  const caught = failed.length > 0;
  console.log(caught ? `CAUGHT by ${failed.length} test(s)` : 'MISSED');
  rows.push({ ...defect, caught, failingTests: failed });
}

const caughtCount = rows.filter((r) => r.caught).length;
const rate = Math.round((caughtCount / rows.length) * 100);
const generatedAt = new Date().toISOString();

writeFileSync(join(resultsDir, 'latest.json'), JSON.stringify({ generatedAt, baselineTests: baseline.total, detectionRate: rate, results: rows }, null, 2));

const md = [
  '# Seeded-defect eval results',
  '',
  `Generated: ${generatedAt}  `,
  `Baseline: ${baseline.total} tests, all passing  `,
  `**Detection rate: ${caughtCount} of ${rows.length} seeded defects caught (${rate}%)**`,
  '',
  '| Seeded defect | What it breaks | Caught? | Tests that failed |',
  '| --- | --- | --- | --- |',
  ...rows.map((r) => `| \`${r.id}\` | ${r.realWorldRisk} | ${r.caught ? 'Yes' : '**No**'} | ${r.failingTests.length} |`),
  '',
  '## Which tests caught each defect',
  '',
  ...rows.flatMap((r) => [
    `### \`${r.id}\``,
    r.description,
    '',
    ...(r.failingTests.length ? r.failingTests.map((t) => `- ${t}`) : ['- _No test failed. This is a gap in the suite._']),
    '',
  ]),
].join('\n');
writeFileSync(join(resultsDir, 'latest.md'), md);

console.log(`\nDetection rate: ${caughtCount}/${rows.length} (${rate}%). Details in evals/results/latest.md`);
process.exit(caughtCount === rows.length ? 0 : 1);
