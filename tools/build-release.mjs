import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DIST = path.join(ROOT, "dist");

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

const systemJsonPath = path.join(ROOT, "system.json");
const systemJson = JSON.parse(fs.readFileSync(systemJsonPath, "utf8"));
const tag = process.env.RELEASE_TAG || `v${systemJson.version}`;
const repo = process.env.GITHUB_REPOSITORY || "Sirsolar12/Only-War";

systemJson.manifest = `https://github.com/${repo}/releases/latest/download/system.json`;
systemJson.download = `https://github.com/${repo}/releases/download/${tag}/system.zip`;

const distManifestPath = path.join(DIST, "system.json");
fs.writeFileSync(distManifestPath, `${JSON.stringify(systemJson, null, 2)}\n`, "utf8");

const pyScript = `
import os, zipfile

root = ${JSON.stringify(ROOT)}
dist_manifest = ${JSON.stringify(distManifestPath)}
zip_path = ${JSON.stringify(path.join(DIST, "system.zip"))}

include_files = ["only-war.mjs", "README.md", "CHANGELOG.md", "LICENSE.txt"]
include_dirs = ["module", "styles", "lang", "templates", "packs", "assets"]

with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
    zf.write(dist_manifest, "system.json")
    for rel in include_files:
        full = os.path.join(root, rel)
        if os.path.isfile(full):
            zf.write(full, rel)
    for d in include_dirs:
        base = os.path.join(root, d)
        if not os.path.isdir(base):
            continue
        for dirpath, dirnames, filenames in os.walk(base):
            rel_dir = os.path.relpath(dirpath, root).replace(os.sep, "/")
            if rel_dir == "packs/_source" or rel_dir.startswith("packs/_source/"):
                dirnames[:] = []
                continue
            for fn in sorted(filenames):
                if fn in (".gitkeep", "LOCK", "LOG"):
                    continue
                full = os.path.join(dirpath, fn)
                arcname = f"{rel_dir}/{fn}"
                zf.write(full, arcname)
`;

execFileSync("python3", ["-c", pyScript], { stdio: "inherit" });
const sizeKb = (fs.statSync(path.join(DIST, "system.zip")).size / 1024).toFixed(1);
console.log(`Built release bundle: dist/system.json + dist/system.zip (${sizeKb} KB) for ${tag}`);
