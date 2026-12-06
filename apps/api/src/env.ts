import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/**
 * Loads `.env` and `.env.local` from the monorepo root into `process.env`
 * without overriding variables already set in the shell.
 */
export function loadRootEnv(): void {
  const candidates = [
    fileURLToPath(new URL("../../../.env.local", import.meta.url)),
    fileURLToPath(new URL("../../../.env", import.meta.url)),
  ];

  for (const filePath of candidates) {
    if (!existsSync(filePath)) continue;
    const raw = readFileSync(filePath, "utf-8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let value = trimmed.slice(eqIdx + 1).trim();
      // Strip inline comments only when not quoted
      if (
        !(value.startsWith('"') && value.endsWith('"')) &&
        !(value.startsWith("'") && value.endsWith("'"))
      ) {
        const hashIdx = value.indexOf(" #");
        if (hashIdx >= 0) value = value.slice(0, hashIdx).trim();
      } else {
        value = value.slice(1, -1);
      }
      if (process.env[key] === undefined && value.length > 0) {
        process.env[key] = value;
      }
    }
  }
}
