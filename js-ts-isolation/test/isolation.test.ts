import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { findTarget } from "../src/find-target.ts";
import { runIsolated } from "../src/run-isolated.ts";

// A throwaway repo, so the tests don't depend on the student's code
const repo = mkdtempSync(path.join(tmpdir(), "isolation-"));
after(() => rmSync(repo, { recursive: true }));
const write = (file: string, content: string) => {
  mkdirSync(path.dirname(path.join(repo, file)), { recursive: true });
  writeFileSync(path.join(repo, file), content);
};
write("secret.txt", "top secret");
write("lld/app/src/add.ts", "export const add = (a: number, b: number): number => a + b;");
write("lld/app/index.ts", 'import { add } from "./src/add.ts"; console.log(add(2, 3));');
write("lld/plain/index.js", 'console.log("js");');
write("lld/empty/README.md", "");
symlinkSync(path.join(repo, "secret.txt"), path.join(repo, "lld/app/link.ts"));

async function run(probe?: string, timeoutMs = 10_000, project = "lld/app") {
  let output = "";
  const result = await runIsolated({ target: findTarget(repo, project), probe, timeoutMs, onOutput: (_, text) => (output += text) });
  return { ...result, output: output.trim() };
}
const attempt = (code: string) => `try { ${code}; console.log("ALLOWED") } catch (e) { console.log(e.code ?? e.cause?.code) }`;

describe("running code", { concurrency: 4 }, () => {
  it("runs TypeScript and JavaScript projects", async () => {
    const [ts, js] = await Promise.all([run(), run(undefined, 10_000, "lld/plain")]);
    assert.deepEqual([ts.output, ts.exitCode, js.output], ["5", 0, "js"]);
  });
  it("runs a probe against the project's code", async () => {
    assert.equal((await run('import { add } from "./src/add.ts"; const n: number = add(40, 2); console.log(n)')).output, "42");
  });
  it("reports the code's own failure", async () => {
    const { exitCode, stopped, output } = await run('throw new Error("boom")');
    assert.deepEqual([exitCode, stopped], [1, null]);
    assert.match(output, /boom/);
  });
  it("streams output while the code is still running", async () => {
    const arrivedMs: number[] = [];
    await runIsolated({
      target: findTarget(repo, "lld/app"),
      probe: 'console.log(1); setTimeout(() => console.log(2), 600)',
      timeoutMs: 10_000,
      onOutput: () => arrivedMs.push(performance.now()),
    });
    assert.equal(arrivedMs.length, 2);
    assert.ok(arrivedMs[1]! - arrivedMs[0]! > 400);
  });
});

describe("isolation", { concurrency: 4 }, () => {
  it("can't see files outside the code folder", async () => {
    const read = (file: string) => attempt(`(await import("node:fs")).readFileSync(${JSON.stringify(file)})`);
    const files = [path.join(repo, "secret.txt"), path.join(repo, "lld/app/link.ts"), "/etc/passwd", process.env.HOME!];
    for (const { output } of await Promise.all(files.map((file) => run(read(file))))) assert.equal(output, "ENOENT");
  });
  it("can't change the code", async () => {
    assert.equal((await run(attempt('(await import("node:fs")).writeFileSync("index.ts", "")'))).output, "EROFS");
  });
  it("can't reach the network, not even this machine", async () => {
    const server = createServer((socket) => socket.end()).listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));
    const { port } = server.address() as { port: number };
    const { output } = await run(attempt(`await fetch("http://127.0.0.1:${port}")`));
    server.close();
    assert.equal(output, "ECONNREFUSED");
  });
  it("gets none of the caller's environment, not even through /proc", async () => {
    process.env.ISOLATION_TEST_SECRET = "hunter2";
    const { output } = await run(`
      const fs = await import("node:fs");
      const all = [JSON.stringify(process.env)];
      for (const pid of fs.readdirSync("/proc").filter((n) => /^\\d+$/.test(n))) {
        try { all.push(fs.readFileSync("/proc/" + pid + "/environ", "utf8")) } catch {}
      }
      console.log(all.length > 1, /hunter2|DBUS|XDG/.test(all.join()));`);
    delete process.env.ISOLATION_TEST_SECRET;
    assert.equal(output, "true false");
  });
});

describe("limits", { concurrency: 4 }, () => {
  it("stops an endless loop", async () => {
    const { stopped, durationMs } = await run("while (true) {}", 700);
    assert.equal(stopped, "timeout");
    assert.ok(durationMs < 3_000);
  });
  it("stops code that prints without end", async () => {
    const { stopped, output } = await run('while (true) console.log("x".repeat(1000))');
    assert.equal(stopped, "too-much-output");
    assert.ok(output.length <= 200_000);
  });
  it("stops code that uses too much memory, on or off the JS heap", async () => {
    const heap = "const a = []; while (true) a.push(new Array(1e5).fill(1.5))";
    const buffers = "const a = []; while (true) a.push(Buffer.alloc(5e7, 1))";
    for (const { stopped } of await Promise.all([run(heap), run(buffers)])) assert.equal(stopped, "killed");
  });
  it("leaves nothing running, even when the runner itself is killed", async () => {
    const marker = `marker_${process.pid}`;
    const script = `
      import { findTarget } from ${JSON.stringify(path.resolve(import.meta.dirname, "../src/find-target.ts"))};
      import { runIsolated } from ${JSON.stringify(path.resolve(import.meta.dirname, "../src/run-isolated.ts"))};
      await runIsolated({ target: findTarget(${JSON.stringify(repo)}, "lld/app"), timeoutMs: 20000,
        probe: "setInterval(() => {}, 1000); console.log('${marker}')", onOutput: (_, t) => console.log(t) });`;
    const runner = spawn(process.execPath, ["--input-type=module", "-e", script], { stdio: ["ignore", "pipe", "inherit"] });
    await new Promise((resolve) => runner.stdout.once("data", resolve));
    const alive = async () => {
      const { readdirSync, readFileSync } = await import("node:fs");
      return readdirSync("/proc").filter((pid) => {
        try {
          return /^\d+$/.test(pid) && readFileSync(`/proc/${pid}/cmdline`, "utf8").includes(`console.log('${marker}')`);
        } catch {
          return false;
        }
      }).length;
    };
    assert.ok((await alive()) > 0);
    runner.kill("SIGKILL");
    await sleep(500);
    assert.equal(await alive(), 0);
  });
});

describe("what may be run", () => {
  it("accepts a folder or a file, and knows when there is no entry", () => {
    assert.equal(findTarget(repo, "lld/app").entry, "index.ts");
    assert.equal(findTarget(repo, "lld/app/src/add.ts").entry, "add.ts");
    assert.equal(findTarget(repo, "lld/empty").entry, null);
  });
  it("refuses everything else", () => {
    for (const bad of ["secret.txt", "lld/../secret.txt", "lld/app/link.ts", "/etc/passwd", "lld"]) {
      assert.throws(() => findTarget(repo, bad), /Only projects in/, bad);
    }
    assert.throws(() => findTarget(repo, "lld/nope"), /No such file/);
    assert.throws(() => findTarget(repo, "lld/empty/README.md"), /Not a JavaScript/);
  });
});
