import { json } from "@sveltejs/kit";
import { URL, URLSearchParams } from "node:url";
import { user } from "../../../config.yaml";
import { getFresh, getStale, setCached } from "#lib/server/cache.js";

const CACHE_KEY = `animes:${user.myAnimeList}`;
const CACHE_TTL_MS = 5 * 60 * 1000;

export async function GET({ url }) {
    const forceRefresh = url.searchParams.get("refresh") === "1";

    if (!user?.myAnimeList) {
        return json(
            { error: "MyAnimeList username is not configured" },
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

    const params = new URLSearchParams({
        offset: "0",
        order: "5",
        status: "7",
    });

    const malUrl = new URL(
        `https://myanimelist.net/animelist/${encodeURIComponent(user.myAnimeList)}/load.json?${params}`
    );

    try {
        const response = await fetch(malUrl, {
            headers: {
                "User-Agent": "anihub-svelte-app",
                Accept: "application/json",
            },
            signal: AbortSignal.timeout(10000),
        });

        if (!response.ok) {
            throw new Error(
                `MyAnimeList responded with ${response.status} ${response.statusText}`.trim()
            );
        }

        const data = await response.json();
        if (!Array.isArray(data)) {
            throw new Error("Unexpected response format from MyAnimeList");
        }

        const reducedJson = reduceJson(data);
        setCached(CACHE_KEY, reducedJson, CACHE_TTL_MS);

        return json(reducedJson, {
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
                error: "Failed to fetch anime list",
                reason: error instanceof Error ? error.message : "Unknown error",
            },
            { status: 502 }
        );
    }
}

function reduceJson(items) {
    return items.map((anime) => ({
        id: anime.anime_id,
        name: anime.anime_title,
        episodes: anime.anime_num_episodes || 0,
        airing: anime.anime_airing_status === 1,
        mediaType: anime.anime_media_type_string || "Unknown",
        imageUrl: getImageUrl(anime.anime_image_path),
        url: `https://myanimelist.net/anime/${anime.anime_id}`,
        genres: Array.isArray(anime.genres)
            ? anime.genres.map((genre) => genre.name).filter(Boolean)
            : [],
        user: {
            status: getStatus(anime.status),
            score: anime.score || 0,
            episodes: anime.num_watched_episodes || 0,
            updated: getDate(anime.updated_at),
            updatedTimestamp: anime.updated_at || 0,
        },
    }));
}

function getStatus(status) {
    switch (status) {
        case 1:
            return "watching";
        case 2:
            return "completed";
        case 3:
            return "on hold";
        case 4:
            return "dropped";
        case 6:
            return "plan to watch";
        default:
            return "unknown";
    }
}

function getImageUrl(url) {
    return url
        ? url.replace("/r/192x272/", "/").replace(".jpg", ".webp").split("?")[0]
        : "https://placehold.co/192x272?text=No%20image";
}

function getDate(timestamp) {
    if (!timestamp) return "Unknown";
    const dateObj = new Date(timestamp * 1000);
    return dateObj.toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
    });
}
