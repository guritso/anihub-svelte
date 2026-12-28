<script>
    import { onMount } from "svelte";
    import { SvelteSet } from "svelte/reactivity";
    import Card from "./Card.svelte";

    const STATUS_ORDER = [
        "watching",
        "completed",
        "on hold",
        "dropped",
        "plan to watch",
    ];
    const SKELETON_COUNT = 4;
    const MARQUEE_PRELOAD_AHEAD = 6;

    let { config, onstats } = $props();

    let allAnimes = $state([]);
    let loading = $state(true);
    let refreshing = $state(false);
    let error = $state("");
    let isStale = $state(false);

    let selectedStatuses = $state([...(config.anime?.filter || [])]);
    let searchQuery = $state("");
    let sortBy = $state("updated");
    let viewMode = $state("marquee");
    let isPaused = $state(false);
    let showAll = $state(false);

    let marqueeContainerEl;
    let marqueeLoadedIds = new SvelteSet();

    let availableStatuses = $derived.by(() => {
        if (allAnimes.length === 0) {
            return STATUS_ORDER.filter((status) =>
                (config.anime?.filter || []).includes(status)
            );
        }
        const present = new Set(allAnimes.map((item) => item.user.status));
        return STATUS_ORDER.filter((status) => present.has(status));
    });

    let matchedAnimes = $derived.by(() => {
        const query = searchQuery.trim().toLowerCase();

        const filtered = allAnimes.filter((anime) => {
            if (
                selectedStatuses.length > 0 &&
                !selectedStatuses.includes(anime.user.status)
            ) {
                return false;
            }
            if (!query) return true;
            const inTitle = anime.name.toLowerCase().includes(query);
            const inGenres = anime.genres?.some((genre) =>
                genre.toLowerCase().includes(query)
            );
            return inTitle || inGenres;
        });

        const sorted = [...filtered];
        switch (sortBy) {
            case "score":
                sorted.sort(
                    (a, b) =>
                        (b.user.score || 0) - (a.user.score || 0) ||
                        (b.user.updatedTimestamp || 0) -
                            (a.user.updatedTimestamp || 0)
                );
                break;
            case "episodes":
                sorted.sort(
                    (a, b) =>
                        (b.user.episodes || 0) - (a.user.episodes || 0) ||
                        a.name.localeCompare(b.name)
                );
                break;
            case "title":
                sorted.sort((a, b) => a.name.localeCompare(b.name));
                break;
            case "updated":
            default:
                sorted.sort(
                    (a, b) =>
                        (b.user.updatedTimestamp || 0) -
                        (a.user.updatedTimestamp || 0)
                );
                break;
        }

        return sorted;
    });

    let limit = $derived(config.anime?.limit || 20);
    let isCapped = $derived(
        !showAll && !searchQuery.trim() && matchedAnimes.length > limit
    );
    let visibleAnimes = $derived(
        isCapped ? matchedAnimes.slice(0, limit) : matchedAnimes
    );

    let shouldMarquee = $derived(
        !loading && viewMode === "marquee" && visibleAnimes.length > 2
    );

    let rowSpeed = $derived(
        shouldMarquee
            ? Math.max(
                  12,
                  (visibleAnimes.length * 2) / (config.anime?.rowSpeed || 0.6)
              )
            : 0
    );

    // Proactively preload marquee images ahead of the current CSS transform position
    // so covers never glide past blank even when the user is idle.
    $effect(() => {
        if (!shouldMarquee || !marqueeContainerEl) return;

        const items = visibleAnimes;
        const total = items.length;
        if (total === 0) return;

        function preloadUpcoming() {
            if (!marqueeContainerEl) return;
            const style = getComputedStyle(marqueeContainerEl);
            const matrix = new DOMMatrixReadOnly(
                style.transform === "none" ? undefined : style.transform
            );
            const offsetX = Math.max(0, -matrix.m41);
            const cardStride = window.innerWidth <= 600 ? 304 : 354;
            const currentIndex = Math.floor(offsetX / cardStride) % total;

            for (let step = 0; step < MARQUEE_PRELOAD_AHEAD; step++) {
                const item = items[(currentIndex + step) % total];
                const key = item.id ?? item.url;
                if (!marqueeLoadedIds.has(key)) {
                    marqueeLoadedIds.add(key);
                }
            }
        }

        preloadUpcoming();
        if (isPaused) return;

        const intervalId = setInterval(preloadUpcoming, 450);
        return () => clearInterval(intervalId);
    });

    function emitStats(items) {
        if (!onstats) return;
        const scored = items.filter((item) => item.user.score > 0);
        const meanScore =
            scored.length > 0
                ? scored.reduce((sum, item) => sum + item.user.score, 0) /
                  scored.length
                : null;
        const episodesWatched = items.reduce(
            (sum, item) => sum + (item.user.episodes || 0),
            0
        );
        onstats({
            total: items.length,
            watching: items.filter((item) => item.user.status === "watching")
                .length,
            completed: items.filter((item) => item.user.status === "completed")
                .length,
            episodesWatched,
            meanScore,
            loaded: true,
        });
    }

    let activeController;

    async function loadAnimes(forceRefresh = false) {
        if (!config.user?.myAnimeList) {
            loading = false;
            error = "No MyAnimeList username configured in src/config.yaml.";
            return;
        }

        activeController?.abort();
        activeController = new AbortController();

        if (forceRefresh) {
            refreshing = true;
        } else if (allAnimes.length === 0) {
            loading = true;
        }
        error = "";

        try {
            const endpoint = forceRefresh ? "/api/animes?refresh=1" : "/api/animes";
            const res = await fetch(endpoint, { signal: activeController.signal });
            isStale = res.headers.get("X-Cache") === "STALE";

            const data = await res.json();
            if (!res.ok || !Array.isArray(data)) {
                throw new Error(
                    data?.reason || data?.error || "Failed to load anime list."
                );
            }

            allAnimes = data;
            emitStats(data);
        } catch (err) {
            if (err?.name === "AbortError") return;
            error =
                err instanceof Error ? err.message : "Failed to load anime list.";
        } finally {
            loading = false;
            refreshing = false;
        }
    }

    function toggleStatus(status) {
        if (selectedStatuses.includes(status)) {
            selectedStatuses = selectedStatuses.filter((item) => item !== status);
        } else {
            selectedStatuses = [...selectedStatuses, status];
        }
    }

    function clearStatuses() {
        selectedStatuses = [];
    }

    function resetFilters() {
        selectedStatuses = [];
        searchQuery = "";
        sortBy = "updated";
        showAll = true;
    }

    function toggleViewMode() {
        viewMode = viewMode === "marquee" ? "grid" : "marquee";
        if (viewMode === "marquee") {
            isPaused = false;
        }
    }

    onMount(() => {
        loadAnimes(false);
        return () => activeController?.abort();
    });
</script>

<section class="animes-layout" aria-label="Anime list">
    <header class="section-header">
        <div class="section-title-group">
            <h2 class="section-title">Anime</h2>
            <span class="section-count">
                {#if loading}
                    —
                {:else if error && allAnimes.length === 0}
                    0
                {:else}
                    {visibleAnimes.length}{visibleAnimes.length !== matchedAnimes.length
                        ? ` / ${matchedAnimes.length}`
                        : ""}
                {/if}
            </span>
            {#if isStale && !error}
                <span class="stale-note">Cached</span>
            {/if}
        </div>
        <div class="header-actions">
            {#if isCapped && !loading && visibleAnimes.length > 0}
                <button
                    type="button"
                    class="ctrl-btn"
                    onclick={() => (showAll = true)}
                >
                    Show all ({matchedAnimes.length})
                </button>
            {/if}
            {#if shouldMarquee}
                <button
                    type="button"
                    class="ctrl-btn"
                    onclick={() => (isPaused = !isPaused)}
                    aria-pressed={isPaused}
                >
                    {isPaused ? "Resume" : "Pause"}
                </button>
            {/if}
            <button
                type="button"
                class="ctrl-btn"
                onclick={toggleViewMode}
                aria-pressed={viewMode === "grid"}
                disabled={loading}
            >
                {viewMode === "marquee" ? "Grid" : "Marquee"}
            </button>
            <button
                type="button"
                class="ctrl-btn"
                onclick={() => loadAnimes(true)}
                disabled={loading || refreshing}
                title="Refresh anime list"
            >
                {refreshing ? "..." : "Refresh"}
            </button>
        </div>
    </header>

    <div class="controls-bar">
        <div class="status-chips" role="group" aria-label="Filter anime by status">
            <button
                type="button"
                class="chip-btn"
                class:active={!loading && selectedStatuses.length === 0}
                onclick={clearStatuses}
                disabled={loading || allAnimes.length === 0}
            >
                All
            </button>
            {#each availableStatuses as status}
                <button
                    type="button"
                    class="chip-btn"
                    class:active={!loading && selectedStatuses.includes(status)}
                    onclick={() => toggleStatus(status)}
                    disabled={loading || allAnimes.length === 0}
                >
                    {status}
                </button>
            {/each}
        </div>
        <div class="search-sort-group">
            <input
                type="search"
                class="ctrl-input"
                placeholder="Search title or genre..."
                aria-label="Search anime"
                bind:value={searchQuery}
                disabled={loading || allAnimes.length === 0}
            />
            <select
                class="ctrl-select"
                aria-label="Sort anime"
                bind:value={sortBy}
                disabled={loading || allAnimes.length === 0}
            >
                <option value="updated">Sort: Updated</option>
                <option value="score">Sort: Score</option>
                <option value="episodes">Sort: Episodes</option>
                <option value="title">Sort: Title</option>
            </select>
        </div>
    </div>

    <div class="animes-body">
        {#if loading}
            <div class="marquee-viewport" aria-busy="true" aria-label="Loading anime list">
                <div class="animes-container">
                    {#each Array(SKELETON_COUNT) as _, index (index)}
                        <div class="anime-skeleton" aria-hidden="true">
                            <div class="skeleton-cover shimmer"></div>
                            <div class="skeleton-info">
                                <div class="skeleton-line title shimmer"></div>
                                <div class="skeleton-line medium shimmer"></div>
                                <div class="skeleton-bar shimmer"></div>
                                <div class="skeleton-line short shimmer"></div>
                                <div class="skeleton-line short shimmer"></div>
                                <div class="skeleton-line date shimmer"></div>
                            </div>
                        </div>
                    {/each}
                </div>
            </div>
        {:else if error && allAnimes.length === 0}
            <div class="state-box error-box" role="alert">
                <p class="error-title">Could not load anime list</p>
                <p class="state-text">{error}</p>
                <button type="button" class="ctrl-btn" onclick={() => loadAnimes(true)}>
                    Retry
                </button>
            </div>
        {:else if visibleAnimes.length === 0}
            <div class="state-box">
                <p class="state-text">No anime match your current filters.</p>
                <button type="button" class="ctrl-btn" onclick={resetFilters}>
                    Reset filters
                </button>
            </div>
        {:else if viewMode === "grid"}
            <div class="animes-grid">
                {#each visibleAnimes as anime, index (anime.id ?? anime.url)}
                    <Card {anime} variant="grid" eager={index < 6} />
                {/each}
            </div>
        {:else}
            <div class="marquee-viewport">
                <div
                    bind:this={marqueeContainerEl}
                    class="animes-container"
                    class:scrolling={shouldMarquee}
                    class:paused={isPaused}
                    style={shouldMarquee ? `--row-speed: ${rowSpeed}s` : undefined}
                >
                    {#each visibleAnimes as anime, index (anime.id ?? anime.url)}
                        <Card
                            {anime}
                            variant="marquee"
                            eager={index < 6}
                            forceLoad={marqueeLoadedIds.has(anime.id ?? anime.url)}
                        />
                    {/each}
                    {#if shouldMarquee}
                        {#each visibleAnimes as anime (`dup-${anime.id ?? anime.url}`)}
                            <Card
                                {anime}
                                variant="marquee"
                                ariaHidden={true}
                                forceLoad={marqueeLoadedIds.has(anime.id ?? anime.url)}
                            />
                        {/each}
                    {/if}
                </div>
            </div>
        {/if}
    </div>
</section>

<style>
    .animes-layout {
        border: var(--layout-border-size) solid var(--border-color);
        border-radius: var(--layout-border-radius);
        background-color: var(--background-color);
        padding: 0.85rem 1rem 1rem;
        display: flex;
        flex-direction: column;
        gap: 0.65rem;
        overflow: hidden;
    }

    .section-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.65rem;
        flex-wrap: wrap;
        min-height: 28px;
    }

    .section-title-group {
        display: flex;
        align-items: baseline;
        gap: 0.5rem;
    }

    .section-title {
        font-size: 1rem;
        font-weight: 500;
        text-transform: uppercase;
        letter-spacing: 0.06em;
    }

    .section-count {
        font-size: 0.8rem;
        color: var(--text-color-muted);
    }

    .stale-note {
        font-size: 0.72rem;
        color: var(--on-hold-color);
    }

    .header-actions {
        display: flex;
        align-items: center;
        gap: 0.35rem;
        flex-wrap: wrap;
    }

    .controls-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.55rem;
        flex-wrap: wrap;
        padding-bottom: 0.65rem;
        border-bottom: 1px solid var(--border-color);
    }

    .status-chips {
        display: flex;
        align-items: center;
        gap: 0.35rem;
        flex-wrap: wrap;
    }

    .search-sort-group {
        display: flex;
        align-items: center;
        gap: 0.4rem;
        flex-wrap: wrap;
    }

    .ctrl-btn,
    .chip-btn,
    .ctrl-input,
    .ctrl-select {
        border: var(--button-border-size) solid var(--border-color);
        border-radius: var(--button-border-radius);
        background-color: var(--surface-color);
        color: var(--text-color);
        font-size: 0.78rem;
        padding: 0.28rem 0.6rem;
        transition: border-color 0.15s ease;
    }

    .ctrl-btn,
    .chip-btn,
    .ctrl-select {
        cursor: pointer;
    }

    .chip-btn {
        text-transform: capitalize;
        color: var(--text-color-muted);
    }

    .ctrl-btn:hover:not(:disabled),
    .chip-btn:hover:not(:disabled),
    .ctrl-select:hover:not(:disabled),
    .ctrl-input:focus,
    .ctrl-select:focus {
        border-color: var(--border-color-hover);
        background-color: var(--background-color-hover);
        outline: none;
    }

    .chip-btn.active {
        border-color: var(--text-color-highlight);
        color: var(--text-color);
        background-color: var(--background-color-hover);
    }

    .ctrl-btn:disabled,
    .chip-btn:disabled,
    .ctrl-input:disabled,
    .ctrl-select:disabled {
        opacity: 0.5;
        cursor: default;
    }

    .ctrl-input {
        min-width: 170px;
    }

    .ctrl-input::placeholder {
        color: var(--text-color-muted);
    }

    .animes-body {
        min-height: 238px;
        display: flex;
        flex-direction: column;
    }

    .marquee-viewport {
        overflow: hidden;
        width: 100%;
    }

    .animes-container {
        display: flex;
        flex-direction: row;
        gap: 0.85rem;
        width: max-content;
    }

    .animes-container.scrolling {
        animation: scroll var(--row-speed) linear infinite;
        animation-delay: 0.5s;
    }

    .animes-container.scrolling:hover,
    .animes-container.paused {
        animation-play-state: paused;
    }

    .animes-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
        gap: 0.85rem;
    }

    /* Skeleton cards matching exact Card.svelte dimensions */
    .anime-skeleton {
        width: 340px;
        height: 238px;
        flex-shrink: 0;
        border-radius: var(--card-border-radius);
        border: var(--card-border-size) solid var(--border-color);
        border-left: 4px solid var(--border-color);
        background-color: var(--surface-color);
        display: flex;
        overflow: hidden;
    }

    .skeleton-cover {
        width: 156px;
        height: 100%;
        flex-shrink: 0;
        background-color: var(--background-color-hover);
    }

    .skeleton-info {
        flex: 1;
        padding: 0.6rem;
        display: flex;
        flex-direction: column;
        gap: 0.55rem;
    }

    .skeleton-line {
        height: 12px;
        border-radius: 2px;
        background-color: var(--border-color);
    }

    .skeleton-line.title {
        height: 16px;
        width: 90%;
    }

    .skeleton-line.medium {
        width: 70%;
    }

    .skeleton-line.short {
        width: 52%;
    }

    .skeleton-line.date {
        width: 45%;
        margin-top: auto;
        align-self: flex-end;
    }

    .skeleton-bar {
        height: 4px;
        width: 100%;
        border-radius: 2px;
        background-color: var(--border-color);
    }

    .shimmer {
        animation: skeleton-pulse 1.4s ease-in-out infinite;
    }

    @keyframes skeleton-pulse {
        0%,
        100% {
            opacity: 0.45;
        }
        50% {
            opacity: 0.85;
        }
    }

    .state-box {
        height: 238px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 0.65rem;
        text-align: center;
        padding: 1rem;
    }

    .error-box {
        border: 1px dashed var(--error-color);
        border-radius: var(--card-border-radius);
        background-color: var(--error-background-color);
    }

    .error-title {
        font-size: 0.92rem;
        font-weight: 500;
        color: var(--error-color);
    }

    .state-text {
        font-size: 0.84rem;
        color: var(--text-color-muted);
    }

    @keyframes scroll {
        0% {
            transform: translateX(0);
        }
        100% {
            transform: translateX(-50%);
        }
    }

    @media (max-width: 600px) {
        .animes-layout {
            border-left: none;
            border-right: none;
            border-radius: 0;
            padding: 0.85rem;
        }

        .search-sort-group {
            width: 100%;
        }

        .ctrl-input {
            flex: 1;
            min-width: 0;
        }

        .animes-body,
        .state-box {
            min-height: 208px;
            height: auto;
        }

        .anime-skeleton {
            width: 290px;
            height: 208px;
        }

        .skeleton-cover {
            width: 118px;
        }

        .animes-grid {
            grid-template-columns: 1fr;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .animes-container.scrolling {
            animation: none;
            overflow-x: auto;
        }

        .shimmer {
            animation: none;
            opacity: 0.6;
        }
    }
</style>
