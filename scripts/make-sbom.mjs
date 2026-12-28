#!/usr/bin/env node
// Emit a CycloneDX 1.5 SBOM for a THP Gateway Linux release.
//
// Usage: node scripts/make-sbom.mjs <version> <out.json> <stageDir> <Cargo.lock> <electronVersion> <chromiumVersion>
//
// The SBOM is generated from what is actually packaged:
//   - every file in the staged tree, with its SHA-256 and size;
//   - every crate in engine/Cargo.lock (name, version, checksum);
//   - the pinned third-party bundles (Electron/Chromium, stable-diffusion.cpp,
//     ggml and the libraries whose licence notices are shipped in resources/sd).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const [version, out, stageDir, lockPath, electronVersion, chromiumVersion] = process.argv.slice(2);
if (!version || !out || !stageDir || !lockPath) {
  console.error('usage: make-sbom.mjs <version> <out.json> <stageDir> <Cargo.lock> <electronVersion> <chromiumVersion>');
  process.exit(2);
}

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

function walk(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const files = walk(stageDir).sort();
if (files.length === 0) {
  console.error(`No files found in ${stageDir}`);
  process.exit(1);
}

// Rust crates from the engine lockfile (the only compiled dependency graph).
const lock = fs.readFileSync(lockPath, 'utf8');
const crates = [];
for (const block of lock.split('[[package]]').slice(1)) {
  const name = /^name = "([^"]+)"/m.exec(block)?.[1];
  const ver = /^version = "([^"]+)"/m.exec(block)?.[1];
  const checksum = /^checksum = "([^"]+)"/m.exec(block)?.[1];
  const source = /^source = "([^"]+)"/m.exec(block)?.[1] ?? '';
  if (!name || !ver) continue;
  crates.push({
    type: 'library',
    name,
    version: ver,
    ...(name === 'lmx-engine' ? { licenses: [{ license: { id: 'MIT' } }] } : {}),
    ...(checksum ? { hashes: [{ alg: 'SHA-256', content: checksum }] } : {}),
    ...(source ? { externalReferences: [{ type: 'vcs', url: source.replace(/^git\+/, '') }] } : {}),
    properties: [{ name: 'thp:source', value: 'engine/Cargo.lock' }],
  });
}

const sdDir = path.join(stageDir, 'resources/sd');
const sdEntries = fs.existsSync(sdDir) ? fs.readdirSync(sdDir).sort() : [];
const sdNotices = sdEntries.filter((f) => f.endsWith('.txt'));
const sdLibs = sdEntries.filter((f) => /\.so(\.|$)/.test(f));

const components = [
  {
    type: 'application',
    name: 'THP Gateway',
    version,
    licenses: [{ license: { id: 'MIT' } }],
    properties: [{ name: 'thp:upstream', value: 'modified redistribution of LocalMaxxer 0.3.0 (MIT, Copyright (c) 2026 LocalMaxxer)' }],
    externalReferences: [{ type: 'vcs', url: 'https://github.com/MrTHP/THP-Gateway' }],
  },
  {
    type: 'application',
    name: 'LocalMaxxer',
    version: '0.3.0',
    licenses: [{ license: { id: 'MIT' } }],
    properties: [{ name: 'thp:role', value: 'upstream project whose application, engine and installer THP Gateway is derived from' }],
    externalReferences: [{ type: 'vcs', url: 'https://github.com/LocalMaxxer/LocalMaxxer' }],
  },
  ...crates,
  {
    type: 'framework',
    name: 'Electron',
    version: electronVersion || 'unknown',
    licenses: [{ license: { id: 'MIT' } }],
    properties: [{ name: 'thp:source', value: 'electron/electron prebuilt release, SHA-256 pinned in scripts/package-linux.sh' }],
    externalReferences: [{ type: 'vcs', url: 'https://github.com/electron/electron' }],
  },
  {
    type: 'framework',
    name: 'Chromium',
    version: chromiumVersion || 'unknown',
    licenses: [{ license: { id: 'BSD-3-Clause' } }],
    properties: [
      { name: 'thp:source', value: 'bundled inside the Electron runtime; full licence text shipped as LICENSES.chromium.html' },
      { name: 'thp:detected', value: 'read from the packaged thp-gateway binary at build time' },
    ],
  },
  {
    type: 'library',
    name: 'stable-diffusion.cpp',
    version: '400a530',
    licenses: [{ license: { id: 'MIT' } }],
    properties: [{ name: 'thp:source', value: `leejet/stable-diffusion.cpp release master-1352-400a530 (${sdLibs.length} shared libraries packaged)` }],
    externalReferences: [{ type: 'vcs', url: 'https://github.com/leejet/stable-diffusion.cpp' }],
  },
  {
    type: 'library',
    name: 'ggml',
    version: '400a530',
    licenses: [{ license: { id: 'MIT' } }],
    properties: [{ name: 'thp:source', value: 'ggml libraries bundled by stable-diffusion.cpp' }],
    externalReferences: [{ type: 'vcs', url: 'https://github.com/ggml-org/ggml' }],
  },
  ...sdNotices.map((f) => {
    const buf = fs.readFileSync(path.join(sdDir, f));
    const isMit = f === 'stable-diffusion.cpp.txt' || f === 'ggml.txt';
    return {
      type: 'file',
      name: `resources/sd/${f}`,
      description: isMit ? 'MIT licence text' : 'third-party licence text (see the shipped file)',
      hashes: [{ alg: 'SHA-256', content: sha256(buf) }],
      ...(isMit ? { licenses: [{ license: { id: 'MIT' } }] } : {}),
    };
  }),
  ...files.map((abs) => {
    const rel = path.relative(stageDir, abs).split(path.sep).join('/');
    const stat = fs.statSync(abs);
    return {
      type: 'file',
      name: rel,
      hashes: [{ alg: 'SHA-256', content: sha256(fs.readFileSync(abs)) }],
      properties: [{ name: 'thp:bytes', value: String(stat.size) }],
    };
  }),
];

const sbom = {
  bomFormat: 'CycloneDX',
  specVersion: '1.5',
  serialNumber: `urn:uuid:${crypto.randomUUID()}`,
  version: 1,
  metadata: {
    timestamp: new Date().toISOString(),
    tools: [{ vendor: 'THP Gateway', name: 'scripts/make-sbom.mjs', version }],
    component: { type: 'application', name: 'THP Gateway', version },
  },
  components,
};

const json = JSON.stringify(sbom, null, 2) + '\n';
fs.writeFileSync(out, json);
console.log(`SBOM: ${out} (${components.length} components: ${files.length} packaged files, ${crates.length} crates; sha256 ${sha256(json)})`);
