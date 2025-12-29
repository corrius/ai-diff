import fs from "node:fs";
import path from "node:path";

const root = path.resolve(".");
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const tauriConf = JSON.parse(
  fs.readFileSync(path.join(root, "src-tauri", "tauri.conf.json"), "utf8")
);
const cargoToml = fs.readFileSync(
  path.join(root, "src-tauri", "Cargo.toml"),
  "utf8"
);

const packageVersion = pkg.version;
const tauriVersion = tauriConf.version;
const cargoMatch = cargoToml.match(/^version\s*=\s*\"([^\"]+)\"/m);
const cargoVersion = cargoMatch ? cargoMatch[1] : null;

const mismatches = [];
if (packageVersion !== tauriVersion) {
  mismatches.push(`package.json (${packageVersion}) != tauri.conf.json (${tauriVersion})`);
}
if (cargoVersion && packageVersion !== cargoVersion) {
  mismatches.push(`package.json (${packageVersion}) != Cargo.toml (${cargoVersion})`);
}

if (mismatches.length > 0) {
  console.error("Version mismatch detected:");
  for (const line of mismatches) {
    console.error(`- ${line}`);
  }
  process.exit(1);
}

console.log(`Versions are aligned (${packageVersion}).`);
