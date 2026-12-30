#!/usr/bin/env node
// THP Gateway checks: syntax, catalogue integrity, licensing notices, guard
// rails and functional tests of the updater environment. No dependencies.
// Run with `node tests/run.mjs`. Engine behaviour is tested by `cargo test`
// (engine/src/tools.rs, engine/src/desktop.rs) and the UI by tests/ui-smoke.mjs.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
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
async function checkAsync(name, fn) {
  try {
    await fn();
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

// 4. Licensing: plain MIT LICENSE + LocalMaxxer attribution in NOTICE.
check('licence: plain MIT with LocalMaxxer copyright, origin in NOTICE', () => {
  const lic = read('LICENSE');
  assert(lic.startsWith('MIT License\n'), 'LICENSE must be the plain MIT text (GitHub needs it to detect MIT)');
  assert(!/THP Gateway is a modified/.test(lic), 'LICENSE must stay the bare MIT text; origin and modifications live in NOTICE.md');
  assert(lic.includes('Copyright (c) 2026 LocalMaxxer'), 'LICENSE must keep the LocalMaxxer copyright');
  assert(lic.includes('Copyright (c) 2026 MrTHP'), 'LICENSE must keep the THP copyright');
  assert(/Permission is hereby granted, free of charge/.test(lic), 'LICENSE must contain the MIT notice');
  const notice = read('NOTICE.md');
  assert(/modified redistribution of\s+\[LocalMaxxer\]/.test(notice), 'NOTICE.md must state the origin');
  for (const doc of ['README.md', 'README.fr.md', 'NOTICE.md']) {
    assert(read(doc).includes('LocalMaxxer'), `${doc} must credit LocalMaxxer`);
  }
  for (const c of ['Electron', 'Apache-2.0', 'qwen-research', 'lfm1.0', 'What THP Gateway changes', 'v0.4.0']) {
    assert(notice.includes(c), `NOTICE.md must cover ${c}`);
  }
});

// 5. Installer guard rails.
check('installer: signed only (no source-build path), no sandbox fallback, Linux only', () => {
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
  // No unsigned / from-source install path in the shipped installer.
  assert(!/FROM_SOURCE|build_from_source|THPG_SRC|THPG_BRANCH|cargo build|rustup|nodejs\.org/.test(inst), 'installer must not download or build source');
  assert(/scripts\/dev-install\.sh/.test(inst), 'installer should point developers to scripts/dev-install.sh');
  assert(!/(^|[;&|]\s*)(sh|bash)\s+[^\n]*dev-install\.sh/.test(inst), 'installer must never execute dev-install.sh');
  const dev = read('scripts/dev-install.sh');
  assert(/UNSIGNED|unsigned/.test(dev), 'dev-install.sh must be clearly marked unsigned');
  assert(/WARNING/.test(dev), 'dev-install.sh must warn it is a developer path');
  const uni = read('uninstall.sh');
  assert(!/LMX_INSTALL_DIR/.test(uni), 'uninstall.sh must use THPG_INSTALL_DIR');
  assert(/THPG_YES/.test(inst), 'installer must support non-interactive AppArmor consent (THPG_YES)');
  assert(/getenforce/.test(inst), 'installer must detect SELinux systems');
});

// 5b. Rebrand and uncensored defaults on the 0.4.0 base.
check('app: rebranded 0.4.0 base, uncensored tiers, French dictionary intact', () => {
  const pkg = JSON.parse(read('app/package.json'));
  assert(/^1\.7\./.test(pkg.version), 'version must be 1.7.x');
  const tiers = read('app/ui/js/tiers.js');
  assert(/unc-q8_k_xl/.test(tiers) && /unc-ud-iq1_s/.test(tiers) && /unc-q4_k_m/.test(tiers), 'tiers must default to the abliterated variants');
  const { VARIANTS } = require(path.join(root, 'app/dist/main/downloads.js'));
  const ids = new Set(VARIANTS.map((v) => `${v.model}/${v.id}`));
  for (const k of ['qwen4-35b-a3b/unc-iq2_xs', 'qwen4-35b-a3b/unc-q4_k_m', 'qwen4-35b-a3b/unc-q5_k_xl', 'qwen4-35b-a3b/unc-q8_k_xl', 'lfm2.5-8b-a1b/unc-q4_k_m', 'deepseek-v4.1-flash/unc-ud-iq1_s']) {
    assert(ids.has(k), `catalogue must keep ${k}`);
  }
  const main = read('app/dist/main/main.js');
  assert(read('app/ui/js/i18n.js').includes('locales/fr.js'), 'French runtime layer must stay wired');
  assert(!/LocalMaxxer|PC Maxxer/.test(main.replace(/LocalMaxxer\/LocalMaxxer\/releases\/download\/v0\.3\.0/g, '')), 'main process must be rebranded');
  const fr = JSON.parse(read('app/ui/locales/fr.json'));
  assert(Object.keys(fr).length > 1000, 'fr.json must keep the French dictionary');
  const eng = read('engine/Cargo.toml');
  assert(/version = "0\.4\.0"/.test(eng), 'engine must be tracked at 0.4.0');
});

// 6. Updater guard rails.
check('updater: Linux only, passes an allowlisted environment', () => {
  const up = read('app/dist/main/update.js');
  assert(!/win32|darwin|powershell|hdiutil|Setup\.exe/i.test(up), 'updater must not carry Windows/macOS branches');
  assert(/THPG_INSTALL_DIR/.test(up), 'updater must pass THPG_INSTALL_DIR to the installer');
  assert(!/LMX_NO_SUDO|LMX_INSTALL_DIR/.test(up), 'updater must not pass LMX_* variables');
  assert(/function installerEnv/.test(up), 'updater must build the installer environment from an allowlist');
  assert(!/\.\.\.process\.env/.test(up), 'updater must not forward the whole parent environment');
  assert(!/dev-install\.sh|FROM_SOURCE/.test(up), 'updater must never use the developer install path');
});

// 7. Agent permission defaults.
check('agent permissions: ask by default, bypass opt-in, PC mode does not force bypass', () => {
  const chat = read('app/ui/js/chat.js');
  assert(/permMode = store\.load\('permMode2', 'ask'\)/.test(chat), 'permission mode must default to ask (new storage key)');
  assert(!/store\.load\('permMode'/.test(chat), 'old permMode key (silent bypass for existing users) must not be read');
  assert(!/bypass: true/.test(chat), 'chat.js must not force bypass anywhere');
  assert(!/'bypass' : j\.perm|perm: kind === 'video' \? 'bypass'/.test(chat), 'jobs must not force bypass for video chats');
  const pc = read('app/dist/main/pcOverlay.js');
  assert(!/bypass: true/.test(pc), 'PC overlay must not force bypass');
  const main = read('engine/src/main.rs');
  assert(!/cfg\.bypass = true/.test(main), 'engine main.rs must not force bypass for PC mode');
  const tools = read('engine/src/tools.rs');
  assert(/pub fn always_sensitive/.test(tools) && /pub fn shell_exec/.test(tools), 'engine must keep shell/upload always-confirmed');
  assert(/You are THP Gateway/.test(tools) && !/You are LocalMaxxer/.test(tools), 'engine system prompt must be rebranded');
  const runtime = read('engine/src/runtime.rs');
  assert(/tools::always_sensitive\(call\)/.test(runtime), 'runtime must not let always-sensitive tools become always-allowed');
  assert(/tools::allow_key\(call\)/.test(runtime), 'runtime must key chat allowances by tool and action');
  assert(/tools::parse_approval/.test(runtime) && /crate::desktop::arm_approval/.test(runtime), 'PC approvals must be explicit, fingerprinted and armed in the engine');
  assert(!/agreed = o\.ok/.test(runtime), 'a free-text answer must never become a PC approval');
  const agent = read('app/ui/js/agent.js');
  assert(/s\.sticky !== false/.test(agent), 'ask UI must hide "Allow for this chat" for always-sensitive tools');
  assert(/THPG_APPROVED:\$\{fp\}/.test(agent), 'PC approve control must emit the fingerprinted approval token');
  const toolsSrc = read('engine/src/tools.rs');
  assert(/is_sensitive_web/.test(toolsSrc) && /allow_key/.test(toolsSrc), 'engine must treat sensitive browser actions as always-confirmed and key allowances by action');
  const desktop = read('engine/src/desktop.rs');
  assert(/take_approval/.test(desktop) && /needs_confirmation/.test(desktop), 'desktop act() must consume a fingerprinted approval for risky actions');
  assert(!/\[.*PC Maxxer|LocalMaxxer/.test(desktop) && !/PC Maxxer/.test(runtime), 'engine strings must be fully rebranded (no PC Maxxer)');
  const fr = JSON.parse(read('app/ui/locales/fr.json'));
  assert(fr['The AI edits and writes files without asking. Shell commands, file uploads, browser clicks/typing and risky PC actions still ask.'], 'fr.json must translate the new bypass description');
  assert(fr['Approve this action'], 'fr.json must translate the PC approve control');
});

// 8. Packaging: explicit file list, SBOM from staged tree + lockfile.
check('packaging: explicit file list matches app/, SBOM generated from staged files', () => {
  const pk = read('scripts/package-linux.sh');
  checkBash(path.join(root, 'scripts/package-linux.sh'));
  checkBash(path.join(root, 'scripts/dev-install.sh'));
  assert(/scripts\/app-files\.txt/.test(pk), 'packaging must read the explicit file list');
  assert(!/cp -R "\$ROOT\/app|cp -a "\$APP/.test(pk), 'packaging must not copy whole directories');
  assert(/grep -rIlE .*PRIVATE KEY/.test(pk), 'packaging must scan for secrets');
  assert(/make-sbom\.mjs" "\$version" "\$OUT\/SBOM\.cdx\.json" "\$stage" "\$ROOT\/engine\/Cargo\.lock"/.test(pk), 'SBOM must be generated from the staged tree and Cargo.lock');
  assert(/sha_of "\$[a-z_]+"\)" = "\$[A-Z_0-9]+"/.test(pk), 'downloads must be checksum-verified');
  const listed = read('scripts/app-files.txt').trim().split('\n').filter(Boolean).sort();
  const actual = walk(path.join(root, 'app')).map((f) => path.relative(path.join(root, 'app'), f).split(path.sep).join('/')).sort();
  assert(JSON.stringify(listed) === JSON.stringify(actual), 'scripts/app-files.txt must list exactly the files in app/');
});

// 9. Supply chain: workflow pins.
check('CI workflow pins actions by SHA and the Rust toolchain', () => {
  const wf = read('.github/workflows/release.yml');
  const uses = [...wf.matchAll(/uses:\s*([^\s#]+)/g)].map((m) => m[1]);
  assert(uses.length >= 3, 'workflow should use the expected actions');
  for (const u of uses) {
    assert(/@[0-9a-f]{40}$/.test(u), `action not pinned to a commit SHA: ${u}`);
  }
  assert(/cargo test --locked/.test(wf), 'CI must run the engine unit tests');
  assert(/ui-smoke\.mjs/.test(wf), 'CI must launch the UI');
  assert(/ubuntu-24\.04/.test(wf) && /ubuntu-22\.04/.test(wf), 'CI must cover both plain and AppArmor-restricted Ubuntu');
  const tc = read('rust-toolchain.toml');
  assert(/channel = "\d+\.\d+\.\d+"/.test(tc), 'rust-toolchain.toml must pin an exact Rust version');
});

// 10. Functional: updater environment allowlist.
await checkAsync('updater functional: installer gets an allowlisted env and never THPG_* overrides', async () => {
  const Module = require('node:module');
  const updatePath = path.join(root, 'app/dist/main/update.js');
  const fakeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'thpg-upd-'));
  const fakeExe = path.join(fakeDir, 'thp-gateway');
  fs.writeFileSync(fakeExe, '');
  let seen = null;
  const fakeElectron = { app: { isPackaged: true, getAppPath: () => path.join(root, 'app'), getVersion: () => JSON.parse(read('app/package.json')).version, quit() { } } };
  const origLoad = Module._load;
  const origExec = process.execPath;
  const origFetch = globalThis.fetch;
  const saved = { THPG_SIGSTORE_BUNDLE: process.env.THPG_SIGSTORE_BUNDLE, THPG_REPO: process.env.THPG_REPO, LMX_INSTALL_DIR: process.env.LMX_INSTALL_DIR };
  Module._load = function (request, parent, isMain) {
    if (request === 'electron') return fakeElectron;
    if (request === 'node:child_process') return { spawn: (cmd, args, opts) => { seen = { cmd, args, opts }; return { unref() { } }; } };
    return origLoad.apply(this, arguments);
  };
  try {
    process.env.THPG_SIGSTORE_BUNDLE = '/tmp/attacker.sigstore.json';
    process.env.THPG_REPO = 'evil/repo';
    process.env.LMX_INSTALL_DIR = '/tmp/attacker-dir';
    process.execPath = fakeExe;
    globalThis.fetch = async () => ({ ok: true, status: 200, body: { getReader: () => ({ read: async () => ({ done: true, value: undefined }) }) } });
    delete require.cache[require.resolve(updatePath)];
    const u = require(updatePath);
    const env = u.installerEnv('/install/root');
    assert(env.THPG_INSTALL_DIR === '/install/root', 'THPG_INSTALL_DIR must be set from the app');
    assert(env.THPG_NO_SUDO === '1', 'THPG_NO_SUDO must be 1');
    assert(!('THPG_SIGSTORE_BUNDLE' in env), 'THPG_SIGSTORE_BUNDLE must not be inherited');
    assert(!('THPG_REPO' in env), 'THPG_REPO must not be inherited');
    assert(!('LMX_INSTALL_DIR' in env), 'LMX_* must not be inherited');
    assert(!Object.values(env).includes('/tmp/attacker.sigstore.json'), 'attacker bundle path leaked into env');
    const res = await u.installUpdate({ newer: true, asset: { name: 'THP-Gateway-linux-x64.run', url: 'https://github.com/MrTHP/THP-Gateway/releases/download/v9/x.run', size: 0 } }, () => { });
    assert(res === null, `installUpdate should schedule the installer, got: ${res}`);
    assert(seen && /thp-gateway-update/.test(seen.args[2]), 'installer spawn not reached');
    assert(seen.opts.env.THPG_INSTALL_DIR === fakeDir, `installer env must point at the install root, got ${seen.opts.env.THPG_INSTALL_DIR}`);
    assert(!('THPG_SIGSTORE_BUNDLE' in seen.opts.env), 'spawned installer must not see THPG_SIGSTORE_BUNDLE');
    assert(!('LMX_INSTALL_DIR' in seen.opts.env), 'spawned installer must not see LMX_INSTALL_DIR');
  } finally {
    Module._load = origLoad;
    process.execPath = origExec;
    globalThis.fetch = origFetch;
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    delete require.cache[require.resolve(updatePath)];
  }
});

// 11. Documentation: Linux-only statement and hardware warnings.
check('documentation', () => {
  const en = read('README.md');
  const fr = read('README.fr.md');
  assert(/Linux only/i.test(en), 'README.md must say the app is Linux only for now');
  assert(/Linux uniquement/i.test(fr), 'README.fr.md must say Linux uniquement');
  assert(/233/.test(en) && /233/.test(fr), 'READMEs must call out the 233 GB DeepSeek download');
  assert(/\.local\/share\/THP Gateway\/app/.test(en), 'README.md must document the install path');
  assert(/dev-install\.sh/.test(en) && /dev-install\.sh/.test(fr), 'READMEs must document the unsigned developer install path');
  assert(/Bazzite/.test(en) && /Bazzite/.test(fr), 'READMEs must state the tested Bazzite configuration');
});

let failed = 0;
for (const [ok, name] of results) {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
}
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
