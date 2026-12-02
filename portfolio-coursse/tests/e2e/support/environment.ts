const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost"]);

export function requireLocalSupabase(
    value = process.env.NEXT_PUBLIC_SUPABASE_URL,
): string {
    if (!value) {
        throw new Error(
            "NEXT_PUBLIC_SUPABASE_URL is required for browser tests",
        );
    }

    const url = new URL(value);
    if (!LOCAL_HOSTS.has(url.hostname)) {
        throw new Error(
            `Refusing browser tests against non-local Supabase host: ${url.hostname}`,
        );
    }

    return url.toString();
}

export function requireIsolatedSupabase(
    value = process.env.NEXT_PUBLIC_SUPABASE_URL,
): string {
    const url = requireLocalSupabase(value);
    if (url !== "http://127.0.0.1:55421/") {
        throw new Error(
            "Browser fixtures require the isolated EVA-07 Supabase API at http://127.0.0.1:55421",
        );
    }
    return url;
}
