import { defineConfig } from "@playwright/test";
import { requireIsolatedSupabase } from "./tests/e2e/support/environment";

requireIsolatedSupabase();

export default defineConfig({
    testDir: "./tests/e2e",
    fullyParallel: true,
    forbidOnly: Boolean(process.env.CI),
    retries: process.env.CI ? 1 : 0,
    reporter: [["list"], ["html", { open: "never" }]],
    use: {
        baseURL: "http://127.0.0.1:3107",
        launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
            ? {
                  executablePath:
                      process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
              }
            : {},
        trace: "retain-on-failure",
        screenshot: "only-on-failure",
    },
    webServer: {
        command:
            process.platform === "win32"
                ? "corepack pnpm dev --port 3107"
                : "pnpm dev --port 3107",
        url: "http://127.0.0.1:3107",
        reuseExistingServer: false,
        timeout: 120_000,
    },
});
