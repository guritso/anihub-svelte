import { json } from "@sveltejs/kit";
import { URL, URLSearchParams } from "node:url";
import { user } from "../../../config.yaml";
import { getFresh, getStale, setCached } from "#lib/server/cache.js";

const CACHE_KEY = `animes:${user.myAnimeList}`;
const CACHE_TTL_MS = 5 * 60 * 1000;
const MAL_PAGE_SIZE = 300;
const MAX_PAGES = 20;

const STATUS_MAP = {
    1: "watching",
    2: "completed",
    3: "on hold",
    4: "dropped",
    6: "plan to watch",
};

export async function GET({ url }) {
    const forceRefresh = url.searchParams.get("refresh") === "1";
    const offsetParam = url.searchParams.get("offset");
    const limitParam = url.searchParams.get("limit");
    const statusParam = url.searchParams.get("status");

    if (!user?.myAnimeList) {
        return json(
            { error: "MyAnimeList username is not configured" },
            { status: 400 }
        );
    }

    let fullList = null;
    let cacheStatus = "MISS";

    if (!forceRefresh) {
        const cached = getFresh(CACHE_KEY);
        if (cached) {
            fullList = cached;
            cacheStatus = "HIT";
        }
    }

    if (!fullList) {
        try {
            fullList = await fetchAllAnimes(user.myAnimeList);
            setCached(CACHE_KEY, fullList, CACHE_TTL_MS);
            cacheStatus = "MISS";
        } catch (error) {
            const stale = getStale(CACHE_KEY);
            if (stale) {
                fullList = stale;
                cacheStatus = "STALE";
            } else {
                return json(
                    {
                        error: "Failed to fetch anime list",
                        reason:
                            error instanceof Error
                                ? error.message
                                : "Unknown error",
                    },
                    { status: 502 }
                );
            }
        }
    }

    const totalCount = fullList.length;
    let result = fullList;

    if (statusParam) {
        const normalizedStatus = statusParam.trim().toLowerCase();
        const mappedStatus = STATUS_MAP[normalizedStatus] || normalizedStatus;
        if (mappedStatus !== "all" && mappedStatus !== "7") {
            result = result.filter(
                (anime) => anime.user.status === mappedStatus
            );
        }
    }

    const filteredCount = result.length;

    if (offsetParam !== null || limitParam !== null) {
        const parsedOffset = Number.parseInt(offsetParam ?? "0", 10);
        const offset = Number.isFinite(parsedOffset) && parsedOffset > 0
            ? parsedOffset
            : 0;
        const parsedLimit = limitParam !== null
            ? Number.parseInt(limitParam, 10)
            : MAL_PAGE_SIZE;
        const limit = Number.isFinite(parsedLimit) && parsedLimit > 0
            ? parsedLimit
            : MAL_PAGE_SIZE;
        result = result.slice(offset, offset + limit);
    }

    return json(result, {
        headers: {
            "X-Cache": cacheStatus,
            "X-Total-Count": String(totalCount),
            "X-Filtered-Count": String(filteredCount),
            "Cache-Control":
                forceRefresh || cacheStatus === "STALE"
                    ? "no-store"
                    : "public, max-age=60",
        },
    });
}

async function fetchAllAnimes(username) {
    const collected = [];
    const seenIds = new Set();

    for (let pageIndex = 0; pageIndex < MAX_PAGES; pageIndex++) {
        const offset = pageIndex * MAL_PAGE_SIZE;
        const params = new URLSearchParams({
            offset: String(offset),
            order: "5",
            status: "7",
        });

        const malUrl = new URL(
            `https://myanimelist.net/animelist/${encodeURIComponent(username)}/load.json?${params}`
        );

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

        const page = await response.json();
        if (!Array.isArray(page)) {
            throw new Error("Unexpected response format from MyAnimeList");
        }

        let addedOnPage = 0;
        for (const anime of page) {
            if (!seenIds.has(anime.anime_id)) {
                seenIds.add(anime.anime_id);
                collected.push(anime);
                addedOnPage += 1;
            }
        }

        if (page.length < MAL_PAGE_SIZE || addedOnPage === 0) {
            break;
        }
    }

    return reduceJson(collected);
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
            status: STATUS_MAP[anime.status] || "unknown",
            score: anime.score || 0,
            episodes: anime.num_watched_episodes || 0,
            updated: getDate(anime.updated_at),
            updatedTimestamp: anime.updated_at || 0,
        },
    }));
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
