<script>
    import { onMount } from "svelte";
    import Card from "./Card.svelte";
    import Loading from "#lib/components/ui/Loading.svelte";

    const STATUS_ORDER = [
        "watching",
        "completed",
        "on hold",
        "dropped",
        "plan to watch",
    ];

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

    let availableStatuses = $derived.by(() => {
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
        viewMode === "marquee" && visibleAnimes.length > 2
    );

    let rowSpeed = $derived(
        shouldMarquee
            ? Math.max(12, (visibleAnimes.length * 2) / (config.anime?.rowSpeed || 0.6))
            : 0
    );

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
                throw new Error(data?.reason || data?.error || "Failed to load anime list.");
            }

            allAnimes = data;
            emitStats(data);
        } catch (err) {
            if (err?.name === "AbortError") return;
            error = err instanceof Error ? err.message : "Failed to load anime list.";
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
            {#if !loading && !error}
                <span class="section-count">
                    {visibleAnimes.length}{visibleAnimes.length !== matchedAnimes.length
                        ? ` / ${matchedAnimes.length}`
                        : ""}
                </span>
            {/if}
            {#if isStale && !error}
                <span class="stale-note">Cached</span>
            {/if}
        </div>
        <div class="header-actions">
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

    {#if !loading && allAnimes.length > 0}
        <div class="controls-bar">
            <div class="status-chips" role="group" aria-label="Filter anime by status">
                <button
                    type="button"
                    class="chip-btn"
                    class:active={selectedStatuses.length === 0}
                    onclick={clearStatuses}
                >
                    All
                </button>
                {#each availableStatuses as status}
                    <button
                        type="button"
                        class="chip-btn"
                        class:active={selectedStatuses.includes(status)}
                        onclick={() => toggleStatus(status)}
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
                />
                <select
                    class="ctrl-select"
                    aria-label="Sort anime"
                    bind:value={sortBy}
                >
                    <option value="updated">Sort: Updated</option>
                    <option value="score">Sort: Score</option>
                    <option value="episodes">Sort: Episodes</option>
                    <option value="title">Sort: Title</option>
                </select>
            </div>
        </div>
    {/if}

    <div class="animes-body">
        {#if loading}
            <div class="state-box">
                <Loading size="2rem" label="Loading anime list" />
                <p class="state-text">Loading anime list...</p>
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
                {#each visibleAnimes as anime (anime.id ?? anime.url)}
                    <Card {anime} variant="grid" />
                {/each}
            </div>
        {:else}
            <div class="marquee-viewport">
                <div
                    class="animes-container"
                    class:scrolling={shouldMarquee}
                    class:paused={isPaused}
                    style={shouldMarquee ? `--row-speed: ${rowSpeed}s` : undefined}
                >
                    {#each visibleAnimes as anime (anime.id ?? anime.url)}
                        <Card {anime} variant="marquee" />
                    {/each}
                    {#if shouldMarquee}
                        {#each visibleAnimes as anime (`dup-${anime.id ?? anime.url}`)}
                            <Card {anime} variant="marquee" ariaHidden={true} />
                        {/each}
                    {/if}
                </div>
            </div>
        {/if}

        {#if isCapped && !loading && visibleAnimes.length > 0}
            <div class="footer-action">
                <button
                    type="button"
                    class="ctrl-btn"
                    onclick={() => (showAll = true)}
                >
                    Show all ({matchedAnimes.length})
                </button>
            </div>
        {/if}
    </div>
</section>

<style>
    .animes-layout {
        border: var(--layout-border-size) solid var(--border-color);
        border-radius: var(--layout-border-radius);
        background-color: var(--background-color);
        padding: 0.9rem 1rem 1rem;
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
        overflow: hidden;
    }

    .section-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        flex-wrap: wrap;
    }

    .section-title-group {
        display: flex;
        align-items: baseline;
        gap: 0.55rem;
    }

    .section-title {
        font-size: 1.05rem;
        font-weight: 500;
        text-transform: uppercase;
        letter-spacing: 0.06em;
    }

    .section-count {
        font-size: 0.82rem;
        color: var(--text-color-muted);
    }

    .stale-note {
        font-size: 0.74rem;
        color: var(--on-hold-color);
    }

    .header-actions {
        display: flex;
        align-items: center;
        gap: 0.4rem;
    }

    .controls-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.6rem;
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
        transition:
            border-color 0.2s ease,
            background-color 0.2s ease,
            color 0.2s ease;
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
    .chip-btn:hover,
    .ctrl-select:hover,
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

    .ctrl-btn:disabled {
        opacity: 0.5;
        cursor: not-allowed;
    }

    .ctrl-input {
        min-width: 170px;
    }

    .ctrl-input::placeholder {
        color: var(--text-color-muted);
    }

    .animes-body {
        min-height: 220px;
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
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

    .state-box {
        min-height: 200px;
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

    .footer-action {
        display: flex;
        justify-content: center;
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

        .animes-grid {
            grid-template-columns: 1fr;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .animes-container.scrolling {
            animation: none;
            overflow-x: auto;
        }
    }
</style>
