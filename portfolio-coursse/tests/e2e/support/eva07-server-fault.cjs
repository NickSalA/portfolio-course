/* eslint-disable @typescript-eslint/no-require-imports -- Node preload uses CommonJS. */
// Loaded only by the isolated E2E server via NODE_OPTIONS.
const fs = require("node:fs");
const originalFetch = globalThis.fetch;
const control = process.env.EVA07_FAULT_CONTROL;
if (
    !control ||
    process.env.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:55421"
) {
    throw new Error(
        "EVA-07 fault injection requires the isolated Supabase URL and a control file",
    );
}
globalThis.fetch = async function (input, init) {
    const url = typeof input === "string" ? input : input.url || String(input);
    const prefix = "http://127.0.0.1:55421/rest/v1/rpc/";
    if (url.startsWith(prefix)) {
        const rpc = url.slice(prefix.length);
        let config;
        try {
            const raw = fs.readFileSync(control, "utf8").trim();
            config =
                raw === "before" || raw === "after"
                    ? { rpc: "save_group_grade", mode: raw }
                    : JSON.parse(raw);
            if (
                ![
                    "save_group_grade",
                    "coordinate_grade_attempt",
                    "select_course_group_versioned",
                    "coordinate_point_attempt",
                ].includes(config.rpc) ||
                !["before", "after"].includes(config.mode) ||
                rpc !== config.rpc
            )
                return originalFetch(input, init);
            if (
                rpc === "coordinate_point_attempt" ||
                rpc === "coordinate_grade_attempt"
            ) {
                const body = JSON.parse(String(init?.body ?? "{}"));
                if (body.operation !== (config.operation || "confirm"))
                    return originalFetch(input, init);
            }
            fs.unlinkSync(control);
        } catch (error) {
            if (error.code === "ENOENT") return originalFetch(input, init);
            throw error;
        }
        const { mode } = config;
        if (mode === "after") {
            const response = await originalFetch(input, init);
            const body = await response.text();
            fs.writeFileSync(
                `${control}.observed`,
                JSON.stringify({ mode, rpc, status: response.status, body }),
            );
        } else {
            fs.writeFileSync(
                `${control}.observed`,
                JSON.stringify({ mode, rpc }),
            );
        }
        throw new TypeError(
            `EVA-07 simulated server-to-Supabase ${mode} transport failure`,
        );
    }
    return originalFetch(input, init);
};
