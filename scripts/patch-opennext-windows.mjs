import { readFileSync, writeFileSync } from "node:fs";

function replaceOnce(path, from, to) {
  const source = readFileSync(path, "utf8");
  if (!source.includes(from) || source.includes(to)) return;
  writeFileSync(path, source.replace(from, to));
}

replaceOnce(
  "node_modules/@opennextjs/aws/dist/build/copyTracedFiles.js",
  `if (e.code !== "EEXIST") {
                    throw e;
                }`,
  `if (e.code !== "EEXIST") {
                    cpSync(from, to, { recursive: true, dereference: true });
                }`,
);

replaceOnce(
  "node_modules/@opennextjs/cloudflare/dist/cli/build/bundle-server.js",
  `"next/dist/compiled/ws": shim("empty"),`,
  `"next/dist/compiled/ws": shim("empty"),
        sharp: shim("empty"),
        "@img/sharp-win32-x64": shim("empty"),`,
);

replaceOnce(
  "node_modules/@opennextjs/cloudflare/dist/cli/templates/init.js",
  `for (const [key, value] of Object.entries(env)) {
        if (typeof value === "string") {
            process.env[key] = value;
        }
    }`,
  `for (const [key, value] of Object.entries(env)) {
        if (typeof value === "string") {
            process.env[key] = value;
        }
    }
    for (const key of ["DATABASE_URL", "PLATFORM_SECRET", "RELAYER_API_KEY", "RELAYER_BASE_URL", "TRUSTLESS_WORK_API_KEY", "TRUSTLESS_WORK_API_URL"]) {
        if (typeof env[key] === "string" && env[key]) process.env[key] = env[key];
    }`,
);
