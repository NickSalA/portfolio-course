/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS launcher for Node. */
const { execFileSync, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

// Read keys only from the explicitly named isolated stack; never print them.
const config = execFileSync(
    "docker",
    [
        "exec",
        "supabase_kong_portfolio-eva07-isolated",
        "cat",
        "/home/kong/kong.yml",
    ],
    { encoding: "utf8" },
);
const publishable = config.match(/sb_publishable_[A-Za-z0-9_-]+/)?.[0];
const secret = config.match(/sb_secret_[A-Za-z0-9_-]+/)?.[0];
if (!publishable || !secret) throw new Error("Isolated stack keys not found");
const directory = fs.mkdtempSync(
    path.join(os.tmpdir(), "portfolio-eva07-fault-"),
);
try {
    const env = {
        ...process.env,
        NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:55421",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publishable,
        SUPABASE_SECRET_KEY: secret,
        EVA07_FAULT_CONTROL: path.join(directory, "control"),
        NODE_OPTIONS:
            `${process.env.NODE_OPTIONS || ""} --require=${path.join(__dirname, "eva07-server-fault.cjs")}`.trim(),
    };
    const result = spawnSync(
        "pnpm",
        [
            "exec",
            "playwright",
            "test",
            "--workers=1",
            "--grep",
            process.env.EVA07_GREP ||
                "fallo servidor–Supabase|puntos: recuperación en dos contextos|puntos: pérdida post-commit",
        ],
        { env, stdio: "inherit" },
    );
    if (result.error) throw result.error;
    process.exitCode = result.status ?? 1;
} finally {
    fs.rmSync(directory, { recursive: true, force: true });
}
