#!/usr/bin/env node
// Verify an SNU Hunt completion code offline.
// Usage: node tools/verify_hunt_code.mjs SNUH-ABC123-1234ABCD
// The checksum algorithm matches src/hunt/code.ts. Keep both copies in sync.
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** FNV-1a 32-bit rendered as 8 upper-case hex digits. */
export function huntChecksum(payload) {
  let h = 0x811c9dc5;
  for (let i = 0; i < payload.length; i += 1) {
    h ^= payload.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).toUpperCase().padStart(8, '0');
}

/** A code is derived from the seed and route, but stays checkable offline. */
export function makeHuntCode(seed, routeKey, prefix = 'SNUH') {
  const routeHash = huntChecksum(`${seed}|${routeKey}`).slice(0, 6);
  const body = `${String(prefix).toUpperCase()}-${routeHash}`;
  return `${body}-${huntChecksum(body)}`;
}

export function verifyHuntCode(code, prefix = 'SNUH') {
  const match = /^([A-Z0-9]+)-([0-9A-F]{6})-([0-9A-F]{8})$/.exec(String(code ?? '').trim().toUpperCase());
  if (!match) return false;
  if (match[1] !== String(prefix).toUpperCase()) return false;
  return match[3] === huntChecksum(`${match[1]}-${match[2]}`);
}

function cli() {
  const code = process.argv[2];
  if (!code) {
    console.error('Usage: node tools/verify_hunt_code.mjs <completion code>');
    process.exit(2);
  }
  let prefix = 'SNUH';
  try {
    const rewards = JSON.parse(readFileSync(resolve(ROOT, 'data/hunt/rewards.json'), 'utf8'));
    prefix = rewards?.realWorld?.codePrefix || prefix;
  } catch {
    // Defaults are fine for offline verification.
  }
  const ok = verifyHuntCode(code, prefix);
  console.log(ok ? 'VALID hunt completion code.' : 'INVALID hunt completion code.');
  process.exit(ok ? 0 : 1);
}

const invoked = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invoked) cli();
