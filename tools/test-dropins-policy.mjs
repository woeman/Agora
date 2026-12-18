#!/usr/bin/env node
// Exercise the real drop-in CLI against isolated Git repositories. No app files are changed.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync, spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const validator = fileURLToPath(new URL('./dropins.mjs', import.meta.url));
const branch = 'chatgpt/mobile-sapphire-2026-12-14';
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'agora-dropins-policy-'));
const validTip = JSON.stringify([{kind: 'strategy', text: 'Keep some gold for your next recruit.'}]);
const config = {
  app: 'Agora policy fixture', repo: 'woeman/Agora',
  aiBranches: ['chatgpt/', 'grok/', 'gemini/'],
  implementationExceptions: [{
    branch, pullRequest: 156, requestedBy: 'Will',
    reason: 'Prepare the Sapphire UI and its policy resolution for final publishing approval.',
    files: ['app/ui.js', 'bestiary/text/tips/broken.json', 'incoming/not-a-slot/bonus.json',
      'bestiary/text/tips/README.md', 'bestiary/text/tips/manifest.json']
  }],
  slots: [{
    id: 'tips', kind: 'json', dir: 'bestiary/text/tips', ext: ['json'], maxKB: 60,
    ignore: ['manifest.json'],
    shape: {type: 'array', minItems: 1, maxItems: 60, items: {
      type: 'object', required: ['kind', 'text'], extra: false,
      props: {kind: {type: 'string', enum: ['strategy']}, text: {type: 'string', min: 20, max: 140}}
    }}
  }]
};
const cases = [
  {name: 'exact branch and file use the scoped exception', files: {'app/ui.js': 'export const ready = true;\n'}, status: 0, scoped: true},
  ...['chatgpt/another-batch', 'grok/mobile-sapphire-2026-12-14', 'gemini/mobile-sapphire-2026-12-14'].map(other => ({
    name: `listed code remains forbidden on ${other}`, branch: other,
    files: {'app/ui.js': 'export const ready = true;\n'}, status: 1
  })),
  {name: 'a lookalike branch does not inherit permission', branch: `${branch}-extra`, files: {'app/ui.js': '// not permitted\n'}, status: 1},
  {name: 'an unlisted file is rejected on the exception branch', files: {'app/other.js': '// not permitted\n'}, status: 1},
  {name: 'a filename prefix does not inherit permission', files: {'app/ui.js.extra': '// not permitted\n'}, status: 1},
  {name: 'a listed malformed JSON drop-in still fails', files: {'bestiary/text/tips/broken.json': '{broken'}, status: 1, message: /isn't valid JSON/},
  {name: 'a listed unknown incoming folder still fails', files: {'incoming/not-a-slot/bonus.json': validTip}, status: 1, message: /isn't a drop-in folder/},
  {name: 'a listed slot README remains protected', files: {'bestiary/text/tips/README.md': '# Protected\n'}, status: 1, message: /leave the folder READMEs/},
  {name: 'a listed ignored slot file remains protected', files: {'bestiary/text/tips/manifest.json': '[]'}, status: 1, message: /belongs to the app/},
  {name: 'a valid ordinary drop-in needs no exception', branch: 'grok/ordinary-tips', files: {'bestiary/text/tips/valid.json': validTip}, status: 0, message: /All 1 drop-in file passed/}
];

function write(root, name, contents) {
  const target = path.join(root, name);
  fs.mkdirSync(path.dirname(target), {recursive: true});
  fs.writeFileSync(target, contents);
}
function git(root, ...args) {
  return execFileSync('git', args, {cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']}).trim();
}
function commit(root, message) {
  git(root, 'add', '--all');
  git(root, '-c', 'user.name=Agora policy test', '-c', 'user.email=policy-test@example.invalid',
    '-c', 'commit.gpgsign=false', 'commit', '--quiet', '-m', message);
}

try {
  for (let i = 0; i < cases.length; i++) {
    const test = cases[i], root = path.join(temporary, String(i));
    fs.mkdirSync(root);
    git(root, 'init', '--quiet');
    write(root, 'dropins/slots.json', JSON.stringify(config));
    commit(root, 'Fixture base');
    const base = git(root, 'rev-parse', 'HEAD');
    for (const [name, contents] of Object.entries(test.files)) write(root, name, contents);
    commit(root, 'Fixture change');
    const reportPath = path.join(root, 'report.md');
    const env = {...process.env};
    delete env.GITHUB_STEP_SUMMARY;
    const result = spawnSync(process.execPath, [validator, 'check', '--base', base,
      '--branch', test.branch || branch, '--report', reportPath], {cwd: root, encoding: 'utf8', env});
    if (result.error) throw result.error;
    assert.equal(result.status, test.status, `${test.name}\n${result.stdout}\n${result.stderr}`);
    assert.ok(fs.existsSync(reportPath), `${test.name}: no report was written`);
    const report = fs.readFileSync(reportPath, 'utf8');
    if (test.message) assert.match(report, test.message, test.name);
    if (test.scoped) {
      assert.match(report, /(?:implementation|scoped) exception/i, 'The report must disclose the exception');
      assert.ok(report.includes(branch), 'The exception report must identify its branch');
      assert.ok(report.includes('app/ui.js'), 'The exception report must identify its allowed file');
      assert.doesNotMatch(report, /nothing to check/i, 'The workflow must update the old PR failure comment');
    }
    console.log(`PASS ${test.name}`);
  }
  // A pre-existing Unity project belongs to the desktop baseline. An
  // unlisted change to it must still fail, as must targeting main instead.
  {
    const root = path.join(temporary, 'desktop');
    fs.mkdirSync(root);
    git(root, 'init', '--quiet');
    const scoped = structuredClone(config);
    scoped.implementationExceptions[0].baseBranch = 'unity-port';
    write(root, 'dropins/slots.json', JSON.stringify(scoped));
    commit(root, 'Browser');
    git(root, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
    write(root, 'unity/existing.cs', 'class Old {}');
    commit(root, 'Desktop');
    git(root, 'update-ref', 'refs/remotes/origin/unity-port', 'HEAD');
    write(root, 'app/ui.js', 'export const art = true;');
    commit(root, 'Portrait');
    const compare = (target, event = 'pull_request') => {
      const env = {...process.env, GITHUB_EVENT_NAME: event, GITHUB_BASE_REF: target};
      delete env.GITHUB_STEP_SUMMARY;
      return spawnSync(process.execPath, [validator, 'check', '--base', 'origin/main', '--branch', branch],
        {cwd:root, env, encoding:'utf8'});
    };
    assert.equal(compare('unity-port').status, 0);
    assert.equal(compare('', 'push').status, 0);
    assert.equal(compare('main').status, 1);
    write(root, 'unity/existing.cs', 'class Changed {}');
    commit(root, 'Unlisted change');
    const rejected = compare('unity-port');
    assert.equal(rejected.status, 1);
    assert.match(rejected.stdout, /unity\/existing\.cs/);
    console.log('PASS desktop PR and push use the correct base and reject out-of-scope edits');
  }
  console.log(`\n${cases.length + 1} drop-in policy checks passed.`);
} finally {
  fs.rmSync(temporary, {recursive: true, force: true});
}
