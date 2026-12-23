#!/usr/bin/env node
"use strict";

const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");
const { ROOT, MANIFEST_NAME, collectFiles, verifyManifest } = require("./make-manifest.cjs");

const ZIP_NAME = "echo-lighthouse-b3-01.zip";

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let index = 0; index < 256; index += 1) {
    let value = index;
    for (let bit = 0; bit < 8; bit += 1) {
      value = (value & 1) ? (0xedb88320 ^ (value >>> 1)) : (value >>> 1);
    }
    table[index] = value >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let index = 0; index < buffer.length; index += 1) {
    crc = CRC_TABLE[(crc ^ buffer[index]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

// Fixed timestamp for reproducible archives: 2026-12-23 00:00:00 (local DOS time).
const DOS_TIME = 0;
const DOS_DATE = ((2026 - 1980) << 9) | (12 << 5) | 23;

function localHeader(name, data, compressed, crc) {
  const nameBytes = Buffer.from(name, "utf8");
  const header = Buffer.alloc(30);
  header.writeUInt32LE(0x04034b50, 0);
  header.writeUInt16LE(20, 4);
  header.writeUInt16LE(0x0800, 6);
  header.writeUInt16LE(8, 8);
  header.writeUInt16LE(DOS_TIME, 10);
  header.writeUInt16LE(DOS_DATE, 12);
  header.writeUInt32LE(crc, 14);
  header.writeUInt32LE(compressed.length, 18);
  header.writeUInt32LE(data.length, 22);
  header.writeUInt16LE(nameBytes.length, 26);
  header.writeUInt16LE(0, 28);
  return Buffer.concat([header, nameBytes, compressed]);
}

function centralHeader(name, data, compressed, crc, localOffset) {
  const nameBytes = Buffer.from(name, "utf8");
  const header = Buffer.alloc(46);
  header.writeUInt32LE(0x02014b50, 0);
  header.writeUInt16LE(0x0314, 4);
  header.writeUInt16LE(20, 6);
  header.writeUInt16LE(0x0800, 8);
  header.writeUInt16LE(8, 10);
  header.writeUInt16LE(DOS_TIME, 12);
  header.writeUInt16LE(DOS_DATE, 14);
  header.writeUInt32LE(crc, 16);
  header.writeUInt32LE(compressed.length, 20);
  header.writeUInt32LE(data.length, 24);
  header.writeUInt16LE(nameBytes.length, 28);
  header.writeUInt16LE(0, 30);
  header.writeUInt16LE(0, 32);
  header.writeUInt16LE(0, 34);
  header.writeUInt16LE(0, 36);
  header.writeUInt32LE(0, 38);
  header.writeUInt32LE(localOffset, 42);
  return Buffer.concat([header, nameBytes]);
}

function createZip(root, outputPath) {
  const files = collectFiles(root, { includeEvidence: true, includeGit: true });
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  for (const relative of files) {
    const data = fs.readFileSync(path.join(root, relative));
    const compressed = zlib.deflateRawSync(data, { level: 9 });
    const checksum = crc32(data);
    const local = localHeader(relative, data, compressed, checksum);
    localParts.push(local);
    centralParts.push(centralHeader(relative, data, compressed, checksum, offset));
    offset += local.length;
  }
  const central = Buffer.concat(centralParts);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(central.length, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20);
  const archive = Buffer.concat(localParts.concat([central, end]));
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, archive);
  return {
    files: files.length,
    bytes: archive.length,
    sha256: crypto.createHash("sha256").update(archive).digest("hex")
  };
}

function main() {
  const check = verifyManifest(ROOT);
  if (check.problems.length) {
    console.error("Refusing to package: manifest.sha256 is stale. Run: npm run manifest");
    check.problems.forEach((problem) => console.error("  - " + problem));
    process.exitCode = 1;
    return;
  }
  if (!fs.existsSync(path.join(ROOT, MANIFEST_NAME))) {
    console.error("Refusing to package: manifest.sha256 is missing.");
    process.exitCode = 1;
    return;
  }
  const outputPath = path.join(ROOT, "release", ZIP_NAME);
  const result = createZip(ROOT, outputPath);
  console.log("Wrote release/" + ZIP_NAME);
  console.log("Files: " + result.files + ", bytes: " + result.bytes);
  console.log("SHA-256: " + result.sha256);
}

if (require.main === module) main();

module.exports = { createZip, crc32, ZIP_NAME };
