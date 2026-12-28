#!/usr/bin/env node
// THP Gateway checks: syntax, catalogue integrity, packaging guard rails and
// licensing notices. Run with `node tests/run.mjs` (no dependencies).
import { execFileSync, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const results = [];

function check(name, fn) {
  try {
    fn();
    results.push([true, name]);
  } catch (e) {
    results.push([false, `${name}: ${e.message}`]);
  }
}
function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}
function walk(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}
function checkCjs(file) {
  const r = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error((r.stderr || '').split('\n').find((l) => /Error/.test(l)) || r.stderr.slice(0, 200));
}
function checkEsm(file) {
  const r = spawnSync(process.execPath, ['--input-type=module', '--check'], { input: fs.readFileSync(file, 'utf8'), encoding: 'utf8' });
  if (r.status !== 0) throw new Error((r.stderr || '').split('\n').find((l) => /Error/.test(l)) || r.stderr.slice(0, 200));
}
function checkSh(file) {
  const r = spawnSync('sh', ['-n', file], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(r.stderr.slice(0, 200));
}
function checkBash(file) {
  const r = spawnSync('bash', ['-n', file], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(r.stderr.slice(0, 200));
}

// 1. Syntax of every shipped file.
for (const f of fs.readdirSync(path.join(root, 'app/dist/main')).filter((f) => f.endsWith('.js'))) {
  check(`main syntax: ${f}`, () => checkCjs(path.join(root, 'app/dist/main', f)));
}
for (const f of walk(path.join(root, 'app/ui')).filter((f) => f.endsWith('.js') || f.endsWith('.mjs'))) {
  check(`ui module syntax: ${path.relative(root, f)}`, () => checkEsm(f));
}

// 2. Package metadata.
check('app/package.json metadata', () => {
  const pkg = JSON.parse(read('app/package.json'));
  assert(pkg.name === 'thp-gateway', 'name must be thp-gateway');
  assert(/^\d+\.\d+\.\d+$/.test(pkg.version), 'version must be x.y.z');
  assert(pkg.license === 'MIT', 'licence must be MIT');
  assert(pkg.updateRepo === 'MrTHP/THP-Gateway', 'updateRepo must point at this repository');
  assert(pkg.main === 'dist/main/main.js', 'main entry');
});

// 3. Model catalogue integrity.
check('downloads catalogue integrity', () => {
  const { VARIANTS } = require(path.join(root, 'app/dist/main/downloads.js'));
  assert(Array.isArray(VARIANTS) && VARIANTS.length > 0, 'VARIANTS must not be empty');
  const seen = new Set();
  for (const v of VARIANTS) {
    assert(v.model && v.id && v.dir, `variant without model/id/dir: ${JSON.stringify(v).slice(0, 80)}`);
    const key = `${v.model}/${v.id}`;
    assert(!seen.has(key), `duplicate variant ${key}`);
    seen.add(key);
    assert(!/[\\/]|\.\./.test(String(v.id)) || /^vae\//.test(v.id), `variant id must be a folder name: ${v.id}`);
    for (const f of v.files ?? []) {
      assert(/^[0-9a-f]{64}$/.test(f.sha256), `bad sha256 for ${key}/${f.path}`);
      assert(Number.isInteger(f.bytes) && f.bytes > 0, `bad size for ${key}/${f.path}`);
    }
    if (/^unc-/.test(v.id)) assert(v.dir === v.id, `abliterated variant dir must equal id: ${key}`);
  }
});

// 4. Licensing: LocalMaxxer attribution must stay everywhere.
check('licence attribution (LocalMaxxer)', () => {
  const lic = read('LICENSE');
  assert(lic.includes('Copyright (c) 2026 LocalMaxxer'), 'LICENSE must keep the LocalMaxxer copyright');
  assert(/Permission is hereby granted, free of charge/.test(lic), 'LICENSE must contain the MIT notice');
  assert(/THP Gateway is a modified redistribution of LocalMaxxer/.test(lic), 'LICENSE must state the origin');
  for (const doc of ['README.md', 'README.fr.md', 'NOTICE.md']) {
    assert(read(doc).includes('LocalMaxxer'), `${doc} must credit LocalMaxxer`);
  }
  const notice = read('NOTICE.md');
  for (const c of ['stable-diffusion.cpp', 'ggml', 'Electron', 'Apache-2.0', 'qwen-research', 'lfm1.0']) {
    assert(notice.includes(c), `NOTICE.md must cover ${c}`);
  }
});

// 5. Installer guard rails.
check('installer: Linux-only, no sandbox fallback, no LMX_* env, signed releases only', () => {
  const inst = read('installer_head.sh');
  checkSh(path.join(root, 'installer_head.sh'));
  checkSh(path.join(root, 'uninstall.sh'));
  assert(!/install_macos|hdiutil|LocalMaxxer|localmaxxer|org\.localmaxxer/.test(inst), 'macOS / LocalMaxxer leftovers in installer');
  assert(!/\bLMX_[A-Z_]+\b/.test(inst), 'installer must not use LMX_* variables');
  assert(!/--ozone-platform=x11/.test(inst), 'launcher must not force X11/XWayland');
  const sandboxLines = inst.split('\n').filter((l) => /--no-sandbox/.test(l) && !/will not run with|never passes|refuses/.test(l) && !/^\s*#/.test(l));
  assert(sandboxLines.length === 0, `installer must never pass --no-sandbox: ${sandboxLines[0] ?? ''}`);
  assert(/verify-blob/.test(inst) && /verify_signature/.test(inst), 'installer must verify Sigstore signatures');
  assert(/certificate-oidc-issuer/.test(inst) && /token\.actions\.githubusercontent\.com/.test(inst), 'signature identity must be pinned to GitHub Actions');
  assert(/signature is missing or invalid/.test(inst), 'signature failures must abort (fail closed)');
  const uni = read('uninstall.sh');
  assert(!/LMX_INSTALL_DIR/.test(uni), 'uninstall.sh must use THPG_INSTALL_DIR');
});

// 6. Updater guard rails.
check('updater: Linux only', () => {
  const up = read('app/dist/main/update.js');
  assert(!/win32|darwin|powershell|hdiutil|Setup\.exe/i.test(up), 'updater must not carry Windows/macOS branches');
  assert(/THPG_INSTALL_DIR/.test(up), 'updater must pass THPG_INSTALL_DIR to the installer');
  assert(!/LMX_NO_SUDO|LMX_INSTALL_DIR/.test(up), 'updater must not pass LMX_* variables');
});

// 7. Packaging script guard rails.
check('packaging script', () => {
  const pk = read('scripts/package-linux.sh');
  checkBash(path.join(root, 'scripts/package-linux.sh'));
  assert(!/cp -a "\$APP\/\."/.test(pk), 'packaging must not copy an installed app directory');
  assert(/grep -rIlE .*PRIVATE KEY/.test(pk), 'packaging must scan for secrets');
  assert(/SBOM/.test(pk), 'packaging must produce an SBOM');
  assert(/sha_of "\$[a-z_]+"\)" = "\$[A-Z_0-9]+"/.test(pk), 'downloads must be checksum-verified');
});

// 8. Documentation: Linux-only statement and hardware warnings.
check('documentation', () => {
  const en = read('README.md');
  const fr = read('README.fr.md');
  assert(/Linux only/i.test(en), 'README.md must say the app is Linux only for now');
  assert(/Linux uniquement/i.test(fr), 'README.fr.md must say Linux uniquement');
  assert(/233/.test(en) && /233/.test(fr), 'READMEs must call out the 233 GB DeepSeek download');
  assert(/\.local\/share\/THP Gateway\/app/.test(en), 'README.md must document the install path');
});

let failed = 0;
for (const [ok, name] of results) {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
}
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
