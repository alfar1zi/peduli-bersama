import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const packageJson = JSON.parse(readFileSync("package.json", "utf8")) as {
  scripts: Record<string, string>;
};

describe("scaffold scripts", () => {
  it("defines every verification command used by the team", () => {
    const required = [
      "lint",
      "typecheck",
      "test",
      "build",
      "e2e",
      "db:generate",
      "db:migrate",
      "seed",
      "secret-scan",
    ];

    for (const name of required) {
      expect(packageJson.scripts[name], name).toBeDefined();
    }
  });
});
