import { copyFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
mkdirSync(resolve(root, "dist/sidepanel"), { recursive: true });
copyFileSync(resolve(root, "manifest.json"), resolve(root, "dist/manifest.json"));
copyFileSync(
  resolve(root, "src/sidepanel/index.html"),
  resolve(root, "dist/sidepanel/index.html"),
);
console.log("[cvae-extension] Built unpacked Chrome MV3 extension in apps/extension/dist");
