#!/usr/bin/env node
// Emit a CycloneDX 1.5 SBOM for a THP Gateway Linux release.
// Usage: node scripts/make-sbom.mjs <version> <output.json>
import fs from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';

const [version, out] = process.argv.slice(2);
if (!version || !out) {
  console.error('usage: make-sbom.mjs <version> <output.json>');
  process.exit(2);
}

const component = (name, compVersion, license, extra = {}) => ({
  type: 'library',
  name,
  version: compVersion,
  licenses: [{ license: { id: license } }],
  ...extra,
});

const sbom = {
  bomFormat: 'CycloneDX',
  specVersion: '1.5',
  serialNumber: `urn:uuid:${randomUUID()}`,
  version: 1,
  metadata: {
    timestamp: new Date().toISOString(),
    tools: [{ vendor: 'THP Gateway', name: 'scripts/make-sbom.mjs', version }],
    component: {
      type: 'application',
      name: 'THP Gateway',
      version,
      licenses: [{ license: { id: 'MIT' } }],
    },
  },
  components: [
    component('LocalMaxxer', '0.3.0', 'MIT', {
      description: 'Upstream project THP Gateway is a modified redistribution of (application, engine source, installer origin)',
      externalReferences: [{ type: 'vcs', url: 'https://github.com/LocalMaxxer/LocalMaxxer' }],
    }),
    component('lmx-engine', '0.3.0', 'MIT', {
      description: 'Rust + Vulkan inference engine built from engine/ (LocalMaxxer v0.3.0, unmodified)',
    }),
    component('Electron', '45.4.1', 'MIT', {
      description: 'Desktop runtime (prebuilt binary fetched from electron/electron release, SHA-256 pinned)',
      externalReferences: [{ type: 'vcs', url: 'https://github.com/electron/electron' }],
    }),
    component('stable-diffusion.cpp', '400a530', 'MIT', {
      description: 'Image backend bundle from leejet/stable-diffusion.cpp (Vulkan build, SHA-256 pinned)',
      externalReferences: [{ type: 'vcs', url: 'https://github.com/leejet/stable-diffusion.cpp' }],
    }),
    component('ggml', '400a530', 'MIT', {
      description: 'Tensor library shipped with stable-diffusion.cpp (libggml*.so)',
      externalReferences: [{ type: 'vcs', url: 'https://github.com/ggml-org/ggml' }],
    }),
    component('glslang', '16.6.0', 'Apache-2.0', {
      description: 'Build-time shader compiler (not shipped)',
      scope: 'excluded',
    }),
  ],
};

const json = JSON.stringify(sbom, null, 2) + '\n';
fs.writeFileSync(out, json);
const sha = createHash('sha256').update(json).digest('hex');
console.log(`SBOM: ${out} (sha256 ${sha})`);
