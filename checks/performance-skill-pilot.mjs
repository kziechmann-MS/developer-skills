import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const [model, directory, ...extra] = process.argv.slice(2);
if (!model || model === 'auto' || !directory || extra.length) {
  throw new Error('Usage: node performance-skill-pilot.mjs <explicit-model> <new-output-directory>');
}

const read = async url => (await readFile(new URL(url, import.meta.url), 'utf8')).replace(/\r\n/g, '\n');
const sha256 = text => createHash('sha256').update(text).digest('hex');
const skill = await read('../web-performance-investigation/SKILL.md');
const casesSource = await read('./performance-skill-pilot-cases.json');
const { task, repetitions, cases } = JSON.parse(casesSource);
const effort = 'low';
const output = resolve(directory);
const cwd = join(output, 'empty');
await mkdir(output);
await mkdir(cwd);

const env = Object.fromEntries(Object.entries(process.env).filter(([name]) =>
  !/^(COPILOT_|GIT_|OTEL_)/i.test(name) || /^(COPILOT_CLI_DIST_DIR|COPILOT_GITHUB_TOKEN|GIT_SSL_CAINFO)$/i.test(name)));
Object.assign(env, {
  COPILOT_AUTO_UPDATE: 'false',
  COPILOT_HOME: join(output, 'copilot-home'),
  COPILOT_PLUGIN_DIR_ONLY: 'true',
  USE_TGREP: 'false',
});

const args = [
  '--model', model, '--reasoning-effort', effort, '--no-custom-instructions',
  '--disable-builtin-mcps', '--disable-client-telemetry', '--sync-session=off',
  '--no-ask-user', '--available-tools', 'no_tools_for_synthetic_eval',
  '--output-format', 'json', '--stream', 'off',
];

function run(prompt) {
  const result = spawnSync('copilot', [...args, '-p', prompt], {
    cwd, env, encoding: 'utf8', timeout: 120_000, maxBuffer: 2 * 1024 * 1024,
  });
  if (result.error || result.status !== 0) {
    return { error: result.error?.code ?? `CLI exit ${result.status}: ${result.stderr.trim()}` };
  }
  let events;
  try {
    events = result.stdout.split(/\r?\n/).filter(Boolean).map(line => JSON.parse(line));
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    return { error: 'Copilot did not emit valid JSONL.' };
  }
  const start = events.find(event => event.type === 'session.start')?.data;
  const submitted = events.filter(event => event.type === 'user.message');
  const calls = events.filter(event => event.type === 'model.call_start');
  const results = events.filter(event => event.type === 'model.call_final_result');
  const messages = events.filter(event => event.type === 'assistant.message').map(event => event.data);
  if (!events.some(event => event.type === 'result' && event.exitCode === 0) ||
      start?.selectedModel !== model || start.reasoningEffort !== effort ||
      submitted.length !== 1 || submitted[0].data.content !== prompt ||
      calls.length !== 1 || calls[0].data.model !== model ||
      results.length !== 1 || results[0].data.model !== model || results[0].data.isByok !== false ||
      messages.length !== 1 ||
      !messages[0].content?.trim() || messages[0].toolRequests?.length ||
      events.some(event => event.type.startsWith('tool.execution_'))) {
    return { error: 'Expected the original prompt, one successful pinned-model response, and no tool calls.' };
  }
  return { cliVersion: start.copilotVersion, answer: messages[0].content.trim() };
}

const smoke = run('Respond with only PILOT_OK.');
if (smoke.error || smoke.answer !== 'PILOT_OK') {
  throw new Error(`Pilot preflight failed: ${smoke.error ?? 'unexpected response'}`);
}
await writeFile(join(output, 'manifest.json'), JSON.stringify({
  model, effort, cliVersion: smoke.cliVersion, repetitions,
  skillSha256: sha256(skill), casesSha256: sha256(casesSource),
}, null, 2) + '\n', { flag: 'wx' });

let incomplete = false;
for (let repetition = 1; repetition <= repetitions; repetition++) {
  const reverse = repetition % 2 === 0;
  for (const { id, input } of reverse ? [...cases].reverse() : cases) {
    for (const arm of reverse ? ['skill', 'control'] : ['control', 'skill']) {
      const base = `${task}\n\n${input}`;
      const prompt = arm === 'skill' ? `Methodology (not evidence):\n\n${skill}\n\nTask:\n\n${base}` : base;
      const report = run(prompt);
      if (report.cliVersion && report.cliVersion !== smoke.cliVersion) {
        report.error = 'CLI version changed after preflight.';
      }
      if (report.error) incomplete = true;
      await appendFile(join(output, 'responses.jsonl'), JSON.stringify({ id, repetition, arm, ...report }) + '\n');
      console.error(`${id}/${repetition}/${arm}: ${report.error ? 'unscored' : 'answered'}`);
    }
  }
}
if (incomplete) process.exitCode = 1;
