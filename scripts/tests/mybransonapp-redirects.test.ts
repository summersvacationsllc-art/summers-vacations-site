import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import http from "node:http";
import net from "node:net";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import nextConfig from "../../next.config";

const APP_DESTINATION = "https://mybransonvacation.com/branson";
const CONDO_DESTINATION = "https://mybransonvacation.com";
const APP_HOSTS = ["mybransonapp.com", "www.mybransonapp.com"] as const;
const APP_HOST_PATTERNS = ["mybransonapp\\.com", "www\\.mybransonapp\\.com"] as const;
const CONDO_HOSTS = ["branson-condo.com", "www.branson-condo.com"] as const;
const CONDO_HOST_PATTERNS = [
  "branson-condo\\.com",
  "www\\.branson-condo\\.com",
] as const;
const SITE_HOSTS = [
  "mybransonvacation.com",
  "www.mybransonvacation.com",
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

function assertHostRules(
  redirects: RedirectRule[],
  hosts: readonly string[],
  destination: string,
) {
  for (const host of hosts) {
    const rules = redirects.filter((rule) => hostValue(rule) === host);
    assert.deepEqual(
      rules.map((rule) => rule.source).sort(),
      ["/", "/:path*"],
      host,
    );
    for (const rule of rules) {
      assert.equal(rule.destination, destination, `${host} ${rule.source}`);
      assert.equal(rule.statusCode, 301, `${host} ${rule.source}`);
      assert.equal(rule.permanent, undefined, `${host} ${rule.source}`);
      assert.match(rule.destination, /^https:\/\//);
    }
  }
}

test("mybransonapp hosts permanently 301 every path to the https Branson page", async () => {
  const redirects = await loadRedirects();
  assertHostRules(redirects, APP_HOST_PATTERNS, APP_DESTINATION);
});

test("branson-condo hosts permanently 301 every path to the https vacation home", async () => {
  const redirects = await loadRedirects();
  assertHostRules(redirects, CONDO_HOST_PATTERNS, CONDO_DESTINATION);
});

test("legacy host rules cover both print domains and no other hosts", async () => {
  const redirects = await loadRedirects();
  const hostRules = redirects.filter((rule) => hostValue(rule));
  assert.equal(
    hostRules.length,
    (APP_HOST_PATTERNS.length + CONDO_HOST_PATTERNS.length) * 2,
  );
});

test("primary vacation hosts and preview-style hosts have no host redirect rules", async () => {
  const redirects = await loadRedirects();
  const redirectedHosts = redirects
    .map((rule) => hostValue(rule))
    .filter((value): value is string => Boolean(value));

  for (const host of SITE_HOSTS) {
    assert.equal(
      redirectedHosts.some((pattern) => new RegExp(`^${pattern}$`).test(host)),
      false,
      host,
    );
  }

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

function normalizeLocation(location: string | undefined): string | undefined {
  if (!location) return location;
  // Next.js emits a trailing slash when the destination is the site origin.
  return location === "https://mybransonvacation.com/"
    ? "https://mybransonvacation.com"
    : location;
}

async function assertLiveRedirects(
  port: number,
  hosts: readonly string[],
  paths: readonly string[],
  destination: string,
) {
  for (const host of hosts) {
    for (const pathname of paths) {
      const result = await request(port, host, pathname);
      assert.equal(result.status, 301, `${host}${pathname} status`);
      assert.equal(
        normalizeLocation(result.location),
        destination,
        `${host}${pathname} location`,
      );
      assert.match(result.location ?? "", /^https:\/\/mybransonvacation\.com\/?/);
      assert.equal(
        (result.location ?? "").startsWith("http://"),
        false,
        `${host}${pathname} must not hop through http`,
      );
    }
  }
}

test(
  "live server 301s legacy hosts and leaves mybransonvacation.com alone",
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

      await assertLiveRedirects(
        port,
        APP_HOSTS,
        ["/", "/branson", "/map", "/anything"],
        APP_DESTINATION,
      );
      await assertLiveRedirects(
        port,
        CONDO_HOSTS,
        ["/", "/anything", "/condo/1"],
        CONDO_DESTINATION,
      );

      for (const host of SITE_HOSTS) {
        const home = await request(port, host, "/");
        assert.notEqual(home.status, 301, `${host}/ should not 301`);
        assert.notEqual(
          normalizeLocation(home.location),
          APP_DESTINATION,
          `${host}/ location`,
        );
        assert.notEqual(
          normalizeLocation(home.location),
          CONDO_DESTINATION,
          `${host}/ location`,
        );

        const map = await request(port, host, "/map");
        assert.notEqual(
          normalizeLocation(map.location),
          APP_DESTINATION,
          `${host}/map should stay on the vacation site`,
        );
        assert.notEqual(
          normalizeLocation(map.location),
          CONDO_DESTINATION,
          `${host}/map should stay on the vacation site`,
        );
      }
    } finally {
      child.kill("SIGTERM");
      await new Promise((resolve) => child.once("exit", resolve));
    }
  },
);
