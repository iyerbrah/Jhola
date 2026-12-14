import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * deploy/server/jhola-deploy against a fake server: a local git repo stands in for GitHub, a file stands
 * in for /api/health, and the build only writes markers. Checks the swap, the automatic rollback when a
 * release fails its health check, the manual rollback, and that a release is reused rather than rebuilt.
 */
const SCRIPT = path.resolve("deploy/server/jhola-deploy");
const git = (cwd: string, ...args: string[]) => execFileSync("git", args, { cwd, encoding: "utf8", env: { ...process.env, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" } }).trim();
const haveRsync = spawnSync("rsync", ["--version"]).status === 0;

function server() {
  const base = mkdtempSync(path.join(tmpdir(), "deploy-"));
  const origin = path.join(base, "origin");
  execFileSync("mkdir", ["-p", origin]);
  git(origin, "init", "-q", "-b", "main");
  const commit = (file: string, text: string) => {
    writeFileSync(path.join(origin, file), text);
    git(origin, "add", "-A");
    git(origin, "commit", "-qm", file);
    return git(origin, "rev-parse", "HEAD");
  };
  const root = path.join(base, "opt");
  const env = {
    ...process.env,
    JHOLA_DEPLOY_TEST: "1",
    JHOLA_ROOT: root,
    JHOLA_STATE: path.join(base, "state"),
    JHOLA_REPO: origin,
    // The build counts itself; a release with a BROKEN file builds but never passes its health check.
    JHOLA_BUILD: 'echo x >> "$JHOLA_ROOT/builds"; [ -f BROKEN ] || touch ok',
    JHOLA_HEALTHY: 'test -f "$JHOLA_ROOT/current/ok"',
  };
  const deploy = (arg: string) => spawnSync("bash", [SCRIPT, arg], { env, encoding: "utf8" });
  const current = () => path.basename(readlinkSync(path.join(root, "current")));
  const builds = () => (existsSync(path.join(root, "builds")) ? readFileSync(path.join(root, "builds"), "utf8").trim().split("\n").length : 0);
  return { commit, deploy, current, builds, root };
}

describe.skipIf(process.platform === "win32" || !haveRsync)("jhola-deploy", () => {
  it("builds each release in its own directory and switches to it", () => {
    const s = server();
    const a = s.commit("app.txt", "v1");
    const r = s.deploy(a);
    expect(r.status, r.stderr).toBe(0);
    expect(s.current()).toBe(a);
    expect(readFileSync(path.join(s.root, "releases", a, ".env.production"), "utf8")).toBe(`JHOLA_COMMIT=${a.slice(0, 7)}\n`);
  });

  it("swaps back when the new release fails its health check, and the deploy fails", () => {
    const s = server();
    const a = s.commit("app.txt", "v1");
    expect(s.deploy(a).status).toBe(0);
    const b = s.commit("BROKEN", "");
    const r = s.deploy(b);
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/didn't pass its health check/);
    expect(s.current()).toBe(a);
  });

  it("rolls back to the previous release on request, without building", () => {
    const s = server();
    const a = s.commit("app.txt", "v1");
    const b = s.commit("app.txt", "v2");
    s.deploy(a);
    s.deploy(b);
    expect(s.current()).toBe(b);
    const built = s.builds();
    const r = s.deploy("rollback");
    expect(r.status, r.stderr).toBe(0);
    expect(s.current()).toBe(a);
    expect(s.builds()).toBe(built);
  });

  it("reuses a release that's already built, and refuses commits not on main", () => {
    const s = server();
    const a = s.commit("app.txt", "v1");
    s.deploy(a);
    s.deploy(a);
    expect(s.builds()).toBe(1);
    expect(s.deploy("0".repeat(40)).status).toBe(1);
    expect(s.deploy("not-a-sha").status).toBe(2);
  });
});
