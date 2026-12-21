import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import http from "node:http";
import net from "node:net";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import nextConfig from "../../next.config";

const DESTINATION = "https://mybransonvacation.com/";
const CONDO_HOSTS = ["branson-condo.com", "www.branson-condo.com"] as const;
const CONDO_HOST_PATTERNS = [
  "branson-condo\\.com",
  "www\\.branson-condo\\.com",
] as const;
const UNTOUCHED_HOSTS = [
  "mybransonvacation.com",
  "www.mybransonvacation.com",
  "mybransonapp.com",
  "www.mybransonapp.com",
  "localhost",
  "summers-vacations-site.vercel.app",
] as const;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

type RedirectRule = {
  source: string;
  destination: string;
  permanent?: boolean;
  statusCode?: number;
  has?: Array<{ type: string; value?: string }>;
};

async function loadRedirects(): Promise<RedirectRule[]> {
  assert.equal(typeof nextConfig.redirects, "function");
  return (await nextConfig.redirects!()) as RedirectRule[];
}

function hostValue(rule: RedirectRule): string | undefined {
  return rule.has?.find((item) => item.type === "host")?.value;
}

test("branson-condo hosts permanently 301 every path to the https vacation home", async () => {
  const redirects = await loadRedirects();
  const hostRules = redirects.filter((rule) => hostValue(rule));

  assert.equal(hostRules.length, CONDO_HOST_PATTERNS.length * 2);

  for (const host of CONDO_HOST_PATTERNS) {
    const rules = hostRules.filter((rule) => hostValue(rule) === host);
    assert.deepEqual(
      rules.map((rule) => rule.source).sort(),
      ["/", "/:path*"],
      host,
    );
    for (const rule of rules) {
      assert.equal(rule.destination, DESTINATION, `${host} ${rule.source}`);
      assert.equal(rule.statusCode, 301, `${host} ${rule.source}`);
      assert.equal(rule.permanent, undefined, `${host} ${rule.source}`);
      assert.match(rule.destination, /^https:\/\//);
    }
  }
});

test("vacation hosts and mybransonapp.com have no host redirect rules", async () => {
  const redirects = await loadRedirects();
  const redirectedHosts = redirects
    .map((rule) => hostValue(rule))
    .filter((value): value is string => Boolean(value));

  for (const host of UNTOUCHED_HOSTS) {
    assert.equal(
      redirectedHosts.some((pattern) => new RegExp(`^${pattern}$`).test(host)),
      false,
      host,
    );
  }

  assert.equal(
    redirects.some((rule) =>
      `${rule.source} ${rule.destination} ${hostValue(rule) ?? ""}`.includes(
        "mybransonapp",
      ),
    ),
    false,
  );

  const pathOnly = redirects.filter((rule) => !hostValue(rule));
  assert.equal(
    pathOnly.some((rule) => rule.source === "/doublecondo"),
    true,
  );
});

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        server.close();
        reject(new Error("Could not allocate a test port"));
        return;
      }
      const { port } = address;
      server.close((error) => (error ? reject(error) : resolve(port)));
    });
    server.on("error", reject);
  });
}

function request(
  port: number,
  host: string,
  pathname: string,
): Promise<{ status: number; location: string | undefined }> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port,
        path: pathname,
        method: "GET",
        headers: { Host: host },
      },
      (res) => {
        res.resume();
        resolve({
          status: res.statusCode ?? 0,
          location: res.headers.location,
        });
      },
    );
    req.on("error", reject);
    req.end();
  });
}

async function waitForServer(port: number, child: ChildProcess): Promise<void> {
  const started = Date.now();
  while (Date.now() - started < 30_000) {
    if (child.exitCode !== null) {
      throw new Error(`next start exited early with code ${child.exitCode}`);
    }
    try {
      await request(port, "localhost", "/");
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
  throw new Error("Timed out waiting for next start");
}

test(
  "live server 301s condo hosts and leaves vacation and app hosts alone",
  { skip: !existsSync(path.join(ROOT, ".next", "BUILD_ID")) },
  async () => {
    const port = await freePort();
    const child = spawn(
      process.execPath,
      [path.join(ROOT, "node_modules/next/dist/bin/next"), "start", "-p", String(port)],
      {
        cwd: ROOT,
        stdio: ["ignore", "pipe", "pipe"],
        env: { ...process.env, PORT: String(port) },
      },
    );

    try {
      await waitForServer(port, child);

      for (const host of CONDO_HOSTS) {
        for (const pathname of ["/", "/anything", "/condo/1"]) {
          const result = await request(port, host, pathname);
          assert.equal(result.status, 301, `${host}${pathname} status`);
          assert.equal(result.location, DESTINATION, `${host}${pathname} location`);
          assert.equal(
            (result.location ?? "").startsWith("http://"),
            false,
            `${host}${pathname} must not hop through http`,
          );
        }
      }

      for (const host of UNTOUCHED_HOSTS) {
        const home = await request(port, host, "/");
        assert.notEqual(home.status, 301, `${host}/ should not 301`);
        assert.notEqual(home.location, DESTINATION, `${host}/ location`);

        const nested = await request(port, host, "/anything");
        assert.notEqual(
          nested.location,
          DESTINATION,
          `${host}/anything should not use the condo redirect`,
        );
      }
    } finally {
      child.kill("SIGTERM");
      await new Promise((resolve) => child.once("exit", resolve));
    }
  },
);
