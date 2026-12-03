// Runs every SQL test file in supabase/tests/ against the linked Supabase project.
// Each test file wraps itself in BEGIN ... ROLLBACK, so nothing is left behind.
// Usage: npm run test:db
import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import path from "node:path";

const dir = path.join("supabase", "tests");
const files = readdirSync(dir)
  .filter((f) => f.endsWith(".sql"))
  .sort();
let failed = 0;

for (const file of files) {
  process.stdout.write(`▶ ${file} ... `);
  try {
    const out = execFileSync(
      "npx",
      ["supabase", "db", "query", "--remote", "--yes", "-f", path.join(dir, file)],
      { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], shell: process.platform === "win32" },
    );
    const passed = /all tests passed/.test(out);
    console.log(passed ? "passed" : "no pass message (check output)");
    if (!passed) {
      failed++;
      console.log(out);
    }
  } catch (err) {
    failed++;
    console.log("FAILED");
    const e = /** @type {{ stdout?: string; stderr?: string }} */ (err);
    const text = `${e.stdout ?? ""}${e.stderr ?? ""}`;
    const match = text.match(/FAIL[^"]*/);
    console.log(match ? match[0] : text);
  }
}

process.exit(failed ? 1 : 0);
