<script>
    import { onMount } from "svelte";
    import Card from "./Card.svelte";

    let { config, onstats } = $props();

    let allRepos = $state([]);
    let loading = $state(true);
    let refreshing = $state(false);
    let error = $state("");
    let isStale = $state(false);

    let searchQuery = $state("");
    let selectedLanguage = $state("all");
    let sortBy = $state("updated");
    let includeForks = $state(Boolean(config.repos?.forks));
    let includeArchived = $state(Boolean(config.repos?.archiveds));
    let showAll = $state(false);

    let excludedNames = $derived(config.repos?.exclude || []);
    let limit = $derived(config.repos?.limit || 10);
    let skeletonCount = $derived(Math.min(limit, 8));

    let nonExcludedRepos = $derived(
        allRepos.filter((repo) => !excludedNames.includes(repo.name))
    );

    let availableLanguages = $derived.by(() => {
        const counts = new Map();
        for (const repo of nonExcludedRepos) {
            if (!includeForks && repo.fork) continue;
            if (!includeArchived && repo.archived) continue;
            if (repo.language) {
                counts.set(repo.language, (counts.get(repo.language) || 0) + 1);
            }
        }
        return [...counts.entries()]
            .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
            .map(([lang]) => lang);
    });

    let matchedRepos = $derived.by(() => {
        const query = searchQuery.trim().toLowerCase();

        const filtered = nonExcludedRepos.filter((repo) => {
            if (!includeForks && repo.fork) return false;
            if (!includeArchived && repo.archived) return false;
            if (selectedLanguage !== "all" && repo.language !== selectedLanguage) {
                return false;
            }
            if (!query) return true;
            return (
                repo.name.toLowerCase().includes(query) ||
                (repo.description && repo.description.toLowerCase().includes(query)) ||
                (repo.language && repo.language.toLowerCase().includes(query))
            );
        });

        const sorted = [...filtered];
        switch (sortBy) {
            case "stars":
                sorted.sort(
                    (a, b) =>
                        (b.stars || 0) - (a.stars || 0) ||
                        new Date(b.updated).getTime() - new Date(a.updated).getTime()
                );
                break;
            case "name":
                sorted.sort((a, b) => a.name.localeCompare(b.name));
                break;
            case "updated":
            default:
                sorted.sort(
                    (a, b) =>
                        new Date(b.updated).getTime() - new Date(a.updated).getTime()
                );
                break;
        }

        return sorted;
    });

    let isCapped = $derived(
        !showAll &&
            !searchQuery.trim() &&
            selectedLanguage === "all" &&
            matchedRepos.length > limit
    );
    let visibleRepos = $derived(
        isCapped ? matchedRepos.slice(0, limit) : matchedRepos
    );

    function emitStats(repos) {
        if (!onstats) return;
        const base = repos.filter((repo) => !excludedNames.includes(repo.name));
        const totalStars = base.reduce((sum, repo) => sum + (repo.stars || 0), 0);
        const langCounts = new Map();
        let recentlyUpdated = 0;
        const weekMs = 7 * 24 * 60 * 60 * 1000;

        for (const repo of base) {
            if (repo.language) {
                langCounts.set(repo.language, (langCounts.get(repo.language) || 0) + 1);
            }
            if (repo.updated && Date.now() - new Date(repo.updated).getTime() < weekMs) {
                recentlyUpdated += 1;
            }
        }

        const topLanguage =
            [...langCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || "N/A";

        onstats({
            total: base.length,
            totalStars,
            topLanguage,
            recentlyUpdated,
            loaded: true,
        });
    }

    let activeController;

    async function loadRepos(forceRefresh = false) {
        if (!config.user?.github) {
            loading = false;
            error = "No GitHub username configured in src/config.yaml.";
            return;
        }

        activeController?.abort();
        activeController = new AbortController();

        if (forceRefresh) {
            refreshing = true;
        } else if (allRepos.length === 0) {
            loading = true;
        }
        error = "";

        try {
            const endpoint = forceRefresh ? "/api/repos?refresh=1" : "/api/repos";
            const res = await fetch(endpoint, { signal: activeController.signal });
            isStale = res.headers.get("X-Cache") === "STALE";

            const data = await res.json();
            if (!res.ok || !Array.isArray(data?.repos)) {
                throw new Error(
                    data?.reason || data?.error || "Failed to load repositories."
                );
            }

            allRepos = data.repos;
            emitStats(data.repos);
        } catch (err) {
            if (err?.name === "AbortError") return;
            error =
                err instanceof Error ? err.message : "Failed to load repositories.";
        } finally {
            loading = false;
            refreshing = false;
        }
    }

    function resetFilters() {
        searchQuery = "";
        selectedLanguage = "all";
        sortBy = "updated";
        includeForks = Boolean(config.repos?.forks);
        includeArchived = Boolean(config.repos?.archiveds);
        showAll = true;
    }

    onMount(() => {
        loadRepos(false);
        return () => activeController?.abort();
    });
</script>

<section class="repos-layout" aria-label="GitHub repositories">
    <header class="section-header">
        <div class="section-title-group">
            <h2 class="section-title">Repositories</h2>
            <span class="section-count">
                {#if loading}
                    —
                {:else if error && allRepos.length === 0}
                    0
                {:else}
                    {visibleRepos.length}{visibleRepos.length !== matchedRepos.length
                        ? ` / ${matchedRepos.length}`
                        : ""}
                {/if}
            </span>
            {#if isStale && !error}
                <span class="stale-note">Cached</span>
            {/if}
        </div>
        <div class="header-actions">
            {#if isCapped && !loading && visibleRepos.length > 0}
                <button
                    type="button"
                    class="ctrl-btn"
                    onclick={() => (showAll = true)}
                >
                    Show all ({matchedRepos.length})
                </button>
            {/if}
            <button
                type="button"
                class="ctrl-btn"
                class:active={includeForks}
                aria-pressed={includeForks}
                onclick={() => (includeForks = !includeForks)}
                disabled={loading || allRepos.length === 0}
            >
                Forks
            </button>
            <button
                type="button"
                class="ctrl-btn"
                class:active={includeArchived}
                aria-pressed={includeArchived}
                onclick={() => (includeArchived = !includeArchived)}
                disabled={loading || allRepos.length === 0}
            >
                Archived
            </button>
            <button
                type="button"
                class="ctrl-btn"
                onclick={() => loadRepos(true)}
                disabled={loading || refreshing}
                title="Refresh repositories"
            >
                {refreshing ? "..." : "Refresh"}
            </button>
        </div>
    </header>

    <div class="controls-bar">
        <input
            type="search"
            class="ctrl-input"
            placeholder="Search repositories..."
            aria-label="Search repositories"
            bind:value={searchQuery}
            disabled={loading || allRepos.length === 0}
        />
        <div class="select-group">
            <select
                class="ctrl-select"
                aria-label="Filter by language"
                bind:value={selectedLanguage}
                disabled={loading || allRepos.length === 0}
            >
                <option value="all">Language: All</option>
                {#each availableLanguages as language}
                    <option value={language}>{language}</option>
                {/each}
            </select>
            <select
                class="ctrl-select"
                aria-label="Sort repositories"
                bind:value={sortBy}
                disabled={loading || allRepos.length === 0}
            >
                <option value="updated">Sort: Updated</option>
                <option value="stars">Sort: Stars</option>
                <option value="name">Sort: Name</option>
            </select>
        </div>
    </div>

    <div class="repos-body">
        {#if loading}
            <div class="repos-container" aria-busy="true" aria-label="Loading repositories">
                {#each Array(skeletonCount) as _, index (index)}
                    <div class="repo-skeleton" aria-hidden="true">
                        <div class="skeleton-line title shimmer"></div>
                        <div class="skeleton-line desc shimmer"></div>
                        <div class="skeleton-line desc short shimmer"></div>
                        <div class="skeleton-footer">
                            <div class="skeleton-line tiny shimmer"></div>
                            <div class="skeleton-line tiny shimmer"></div>
                        </div>
                    </div>
                {/each}
            </div>
        {:else if error && allRepos.length === 0}
            <div class="state-box error-box" role="alert">
                <p class="error-title">Could not load repositories</p>
                <p class="state-text">{error}</p>
                <button type="button" class="ctrl-btn" onclick={() => loadRepos(true)}>
                    Retry
                </button>
            </div>
        {:else if visibleRepos.length === 0}
            <div class="state-box">
                <p class="state-text">No repositories match your current filters.</p>
                <button type="button" class="ctrl-btn" onclick={resetFilters}>
                    Reset filters
                </button>
            </div>
        {:else}
            <div class="repos-container">
                {#each visibleRepos as repo (repo.id ?? repo.url)}
                    <Card {repo} />
                {/each}
            </div>
        {/if}
    </div>
</section>

<style>
    .repos-layout {
        display: flex;
        flex-direction: column;
        border: var(--layout-border-size) solid var(--border-color);
        border-radius: var(--layout-border-radius);
        background-color: var(--background-color);
        padding: 0.85rem 1rem 1rem;
        gap: 0.65rem;
        flex: 1;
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

    .select-group {
        display: flex;
        align-items: center;
        gap: 0.4rem;
        flex-wrap: wrap;
    }

    .ctrl-btn,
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
    .ctrl-select {
        cursor: pointer;
    }

    .ctrl-btn:hover:not(:disabled),
    .ctrl-select:hover:not(:disabled),
    .ctrl-input:focus,
    .ctrl-select:focus {
        border-color: var(--border-color-hover);
        background-color: var(--background-color-hover);
        outline: none;
    }

    .ctrl-btn.active {
        border-color: var(--text-color-highlight);
        background-color: var(--background-color-hover);
        color: var(--text-color);
    }

    .ctrl-btn:disabled,
    .ctrl-input:disabled,
    .ctrl-select:disabled {
        opacity: 0.5;
        cursor: default;
    }

    .ctrl-input {
        flex: 1;
        min-width: 190px;
        max-width: 320px;
    }

    .ctrl-input::placeholder {
        color: var(--text-color-muted);
    }

    .repos-body {
        min-height: 332px;
        display: flex;
        flex-direction: column;
    }

    .repos-container {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
        gap: 0.85rem;
    }

    /* Skeleton cards matching exact Card.svelte dimensions */
    .repo-skeleton {
        min-height: 158px;
        border-radius: var(--card-border-radius);
        border: var(--card-border-size) solid var(--border-color);
        background-color: var(--surface-color);
        padding: 0.65rem;
        display: flex;
        flex-direction: column;
        gap: 0.55rem;
    }

    .skeleton-line {
        height: 11px;
        border-radius: 2px;
        background-color: var(--border-color);
    }

    .skeleton-line.title {
        height: 15px;
        width: 68%;
    }

    .skeleton-line.desc {
        width: 92%;
    }

    .skeleton-line.desc.short {
        width: 64%;
    }

    .skeleton-line.tiny {
        width: 32%;
    }

    .skeleton-footer {
        display: flex;
        justify-content: space-between;
        padding-top: 0.45rem;
        margin-top: auto;
        border-top: 1px solid var(--border-color);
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
        min-height: 332px;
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

    @media (max-width: 600px) {
        .repos-layout {
            border-left: none;
            border-right: none;
            border-radius: 0;
            padding: 0.85rem;
        }

        .ctrl-input {
            max-width: none;
            width: 100%;
        }

        .select-group {
            width: 100%;
        }

        .ctrl-select {
            flex: 1;
        }

        .repos-container {
            grid-template-columns: 1fr;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .shimmer {
            animation: none;
            opacity: 0.6;
        }
    }
</style>
