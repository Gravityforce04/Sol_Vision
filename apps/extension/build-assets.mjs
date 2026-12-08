import { copyFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
mkdirSync(resolve(root, "dist/popup"), { recursive: true });
copyFileSync(resolve(root, "manifest.json"), resolve(root, "dist/manifest.json"));
copyFileSync(
  resolve(root, "src/popup/index.html"),
  resolve(root, "dist/popup/index.html"),
);
console.log("[solvision-extension] Built unpacked Chrome MV3 popup extension in apps/extension/dist");
