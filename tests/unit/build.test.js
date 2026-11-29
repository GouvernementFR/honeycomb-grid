// scripts/build.mjs ne doit jamais suivre un lien symbolique (alerte CodeQL js/file-system-race, CWE-367) :
// une branche malveillante pourrait sinon lui faire écraser ou recopier un fichier hors du dépôt.
// Chaque test travaille sur une copie de src/ et scripts/ dans un dossier temporaire.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync, existsSync, readdirSync, renameSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REPO = fileURLToPath(new URL('../..', import.meta.url));
const SECRET = 'CONTENU-HORS-DEPOT';
const skip = process.platform === 'win32' ? 'liens symboliques non testés sous Windows' : false;

function sandbox(t) {
  const dir = mkdtempSync(join(tmpdir(), 'hc-build-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const repo = join(dir, 'depot');
  for (const sub of ['src', 'scripts']) cpSync(join(REPO, sub), join(repo, sub), { recursive: true });
  const outside = join(dir, 'hors-depot');
  mkdirSync(outside);
  const target = join(outside, 'cible.txt');
  writeFileSync(target, SECRET);
  const build = (...args) => spawnSync(process.execPath, [join(repo, 'scripts/build.mjs'), ...args], { encoding: 'utf8' });
  return { repo, outside, target, build };
}

test('génération normale dans un dossier neuf', { skip }, (t) => {
  const { repo, build } = sandbox(t);
  assert.equal(build().status, 0);
  assert.equal(build('--check').status, 0);
  assert.ok(existsSync(join(repo, 'dist/honeycomb-grid.standalone.js')));
});

test('un fichier généré remplacé par un lien n’est pas écrit à travers le lien', { skip }, (t) => {
  const { repo, target, build } = sandbox(t);
  assert.equal(build().status, 0);
  rmSync(join(repo, 'dist/honeycomb-grid.css'));
  symlinkSync(target, join(repo, 'dist/honeycomb-grid.css'));
  const r = build();
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /lien symbolique/);
  assert.equal(readFileSync(target, 'utf8'), SECRET);
});

test('une source remplacée par un lien n’est pas recopiée dans dist/', { skip }, (t) => {
  const { repo, target, build } = sandbox(t);
  rmSync(join(repo, 'src/honeycomb-grid.css'));
  symlinkSync(target, join(repo, 'src/honeycomb-grid.css'));
  for (const args of [[], ['--check']]) {
    const r = build(...args);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /lien symbolique/);
  }
  const copies = existsSync(join(repo, 'dist'))
    ? readdirSync(join(repo, 'dist')).filter((f) => readFileSync(join(repo, 'dist', f), 'utf8').includes(SECRET)) : [];
  assert.deepEqual(copies, []);
});

test('un dossier de sortie remplacé par un lien n’est pas utilisé', { skip }, (t) => {
  const { repo, outside, build } = sandbox(t);
  assert.equal(build().status, 0);
  renameSync(join(repo, 'docs'), join(repo, 'docs.vrai'));
  symlinkSync(outside, join(repo, 'docs'));
  const r = build();
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /lien symbolique/);
  assert.deepEqual(readdirSync(outside), ['cible.txt']);
});
