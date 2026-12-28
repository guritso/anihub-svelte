import { json } from "@sveltejs/kit";
import { env } from "$env/dynamic/private";
import { user } from "../../../config.yaml";
import { getFresh, getStale, setCached } from "#lib/server/cache.js";

const CACHE_KEY = `repos:${user.github}`;
const CACHE_TTL_MS = 5 * 60 * 1000;

export async function GET({ url }) {
    const forceRefresh = url.searchParams.get("refresh") === "1";

    if (!user?.github) {
        return json(
            { error: "GitHub username is not configured" },
            { status: 400 }
        );
    }

    if (!forceRefresh) {
        const cached = getFresh(CACHE_KEY);
        if (cached) {
            return json(cached, {
                headers: {
                    "X-Cache": "HIT",
                    "Cache-Control": "public, max-age=60",
                },
            });
        }
    }

    const headers = new Headers({
        "User-Agent": "anihub-svelte-app",
        Accept: "application/vnd.github+json",
        ...(env.GITHUB_TOKEN && { Authorization: `Bearer ${env.GITHUB_TOKEN}` }),
    });

    try {
        const response = await fetch(
            `https://api.github.com/users/${encodeURIComponent(user.github)}/repos?sort=updated&per_page=100`,
            {
                headers,
                signal: AbortSignal.timeout(10000),
            }
        );

        if (!response.ok) {
            const isRateLimit = response.status === 403 || response.status === 429;
            throw new Error(
                isRateLimit
                    ? "GitHub API rate limit reached"
                    : `GitHub responded with ${response.status} ${response.statusText}`.trim()
            );
        }

        const data = await response.json();
        if (!Array.isArray(data)) {
            throw new Error("Unexpected response format from GitHub");
        }

        const reduced = reduceJson(data);
        setCached(CACHE_KEY, reduced, CACHE_TTL_MS);

        return json(reduced, {
            headers: {
                "X-Cache": "MISS",
                "Cache-Control": forceRefresh ? "no-store" : "public, max-age=60",
            },
        });
    } catch (error) {
        const stale = getStale(CACHE_KEY);
        if (stale) {
            return json(stale, {
                headers: {
                    "X-Cache": "STALE",
                    "Cache-Control": "no-store",
                },
            });
        }

        return json(
            {
                error: "Failed to fetch repos",
                reason: error instanceof Error ? error.message : "Unknown error",
            },
            { status: 502 }
        );
    }
}

function reduceJson(items) {
    return {
        repos: items.map((repo) => ({
            id: repo.id,
            name: repo.name,
            description: repo.description,
            url: repo.html_url,
            homepage: repo.homepage,
            updated: repo.updated_at,
            language: repo.language,
            stars: repo.stargazers_count || 0,
            forksCount: repo.forks_count || 0,
            fork: Boolean(repo.fork),
            archived: Boolean(repo.archived),
        })),
    };
}
