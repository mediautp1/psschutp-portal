// Starts Vitest. On Windows, VS Code can open terminals in "c:\..." (lower-case
// drive letter); Vitest then loads itself twice and every test fails with
// "Cannot read properties of undefined (reading 'config')". Starting it from the
// same folder spelled "C:\..." avoids that. On macOS/Linux this changes nothing.
import { spawnSync } from "node:child_process";
import path from "node:path";

const cwd = process.cwd().replace(/^[a-z]:/, (drive) => drive.toUpperCase());
const bin = path.join(cwd, "node_modules", "vitest", "vitest.mjs");
const result = spawnSync(process.execPath, [bin, ...process.argv.slice(2)], {
  cwd,
  stdio: "inherit",
});
process.exit(result.status ?? 1);
