<script>
    const FALLBACK_IMAGE = "https://placehold.co/192x272?text=No%20image";

    let {
        anime,
        variant = "marquee",
        ariaHidden = false,
        eager = false,
        forceLoad = false,
    } = $props();

    let cardEl;
    let intersected = $state(false);
    let imgLoaded = $state(false);
    let imgFailed = $state(false);

    let shouldLoad = $derived(eager || forceLoad || intersected);
    let currentSrc = $derived(
        imgFailed ? FALLBACK_IMAGE : anime.imageUrl || FALLBACK_IMAGE
    );

    let progressPercentage = $derived(
        anime.episodes > 0
            ? Math.min(100, (anime.user.episodes / anime.episodes) * 100)
            : 0
    );
    let isCompleted = $derived(
        anime.user.status === "completed" || progressPercentage >= 100
    );

    const statusColor = (status) => {
        switch (status) {
            case "watching":
                return "var(--watching-color)";
            case "completed":
                return "var(--completed-color)";
            case "on hold":
                return "var(--on-hold-color)";
            case "dropped":
                return "var(--dropped-color)";
            case "plan to watch":
                return "var(--plan-to-watch-color)";
            default:
                return "var(--watching-color)";
        }
    };

    $effect(() => {
        if (!cardEl || shouldLoad) return;
        if (typeof IntersectionObserver === "undefined") {
            intersected = true;
            return;
        }

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting)) {
                    intersected = true;
                    observer.disconnect();
                }
            },
            {
                // Generous horizontal margin so marquee cards start loading before entering view
                rootMargin: variant === "marquee" ? "100px 650px" : "250px 100px",
            }
        );

        observer.observe(cardEl);
        return () => observer.disconnect();
    });

    function handleImageError() {
        if (!imgFailed) {
            imgFailed = true;
        } else {
            imgLoaded = true;
        }
    }
</script>

<article
    bind:this={cardEl}
    class="anime-card"
    class:is-grid={variant === "grid"}
    aria-hidden={ariaHidden ? "true" : undefined}
    style={`--current-status-color: ${statusColor(anime.user.status)}`}
>
    <div class="anime-card-image" class:placeholder={!imgLoaded}>
        {#if shouldLoad}
            <img
                src={currentSrc}
                alt={ariaHidden ? "" : anime.name}
                crossorigin="anonymous"
                loading={variant === "grid" && !eager ? "lazy" : "eager"}
                decoding="async"
                class:loaded={imgLoaded}
                onload={() => (imgLoaded = true)}
                onerror={handleImageError}
            />
        {/if}
    </div>
    <div class="anime-card-info">
        <div class="anime-card-top">
            <a
                href={anime.url}
                target="_blank"
                rel="noopener noreferrer"
                tabindex={ariaHidden ? -1 : undefined}
                class="anime-card-title"
                title={anime.name}
            >
                {anime.name}
            </a>
            <p class="anime-card-info-item">
                Episodes: <span>{anime.user.episodes}/{anime.episodes || "?"}</span>
            </p>
            <div class="progress-bar" aria-hidden="true">
                <div
                    class="progress"
                    style={`width: ${progressPercentage}%; background-color: ${
                        isCompleted
                            ? "var(--completed-color)"
                            : "var(--count-fire-color)"
                    }`}
                ></div>
            </div>
            <p class="anime-card-info-item status-row">
                <span>Status:</span>
                <span class="status-badge">{anime.user.status}</span>
            </p>
            <p class="anime-card-info-item">
                Scored:
                <span>{anime.user.score ? `${anime.user.score}/10` : "N/A"}</span>
            </p>
            {#if anime.genres && anime.genres.length > 0}
                <div class="anime-card-info-item-genres">
                    {#each anime.genres.slice(0, 3) as genre}
                        <span class="genre-tag">{genre}</span>
                    {/each}
                </div>
            {/if}
        </div>
        <div class="anime-card-footer">
            {#if anime.airing}
                <span class="airing-indicator">Airing</span>
            {/if}
            <p class="anime-card-info-item-updated">{anime.user.updated}</p>
        </div>
    </div>
</article>

<style>
    .anime-card {
        width: 340px;
        height: 238px;
        flex-shrink: 0;
        border-radius: var(--card-border-radius);
        border: var(--card-border-size) solid var(--border-color);
        border-left: 4px solid var(--current-status-color);
        background-color: var(--surface-color);
        display: flex;
        flex-direction: row;
        cursor: default;
        overflow: hidden;
        transition: transform 0.15s ease;
    }

    .anime-card.is-grid {
        width: 100%;
        height: 224px;
        content-visibility: auto;
        contain-intrinsic-size: 300px 224px;
    }

    .anime-card:hover {
        transform: scale(1.01);
        border-color: var(--border-color-hover);
        border-left-color: var(--current-status-color);
    }

    .anime-card-image {
        width: 156px;
        height: 100%;
        flex-shrink: 0;
        overflow: hidden;
        background-color: var(--background-color-active);
    }

    .anime-card-image.placeholder {
        background: linear-gradient(
            180deg,
            var(--background-color-active) 0%,
            var(--background-color-hover) 50%,
            var(--background-color-active) 100%
        );
    }

    .anime-card-image img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
        user-select: none;
        opacity: 0;
        transition: opacity 0.2s ease;
    }

    .anime-card-image img.loaded {
        opacity: 1;
    }

    .anime-card-info {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        padding: 0.6rem;
        gap: 0.35rem;
    }

    .anime-card-top {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
        min-width: 0;
    }

    .anime-card-title {
        font-size: 0.98rem;
        font-weight: 600;
        line-height: 1.25;
        margin-bottom: 0.15rem;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
        text-decoration: none;
    }

    .anime-card-title:hover {
        text-decoration: underline;
        color: var(--text-color-hover);
    }

    .anime-card-info-item {
        font-size: 0.85rem;
        font-weight: 300;
        color: var(--text-color-muted);
    }

    .anime-card-info-item span {
        font-weight: 400;
        color: var(--text-color);
    }

    .status-row {
        display: flex;
        align-items: center;
        gap: 0.3rem;
        flex-wrap: wrap;
    }

    .status-badge {
        color: var(--current-status-color) !important;
        text-transform: capitalize;
        font-weight: 500 !important;
    }

    .progress-bar {
        width: 100%;
        height: 4px;
        background-color: var(--border-color);
        border-radius: 2px;
        margin: 2px 0 4px;
        overflow: hidden;
    }

    .progress {
        height: 100%;
        border-radius: 2px;
        transition: width 0.3s ease;
    }

    .anime-card-info-item-genres {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        margin-top: 2px;
    }

    .genre-tag {
        background-color: var(--background-color);
        border: 1px solid var(--border-color);
        padding: 1px 5px;
        border-radius: var(--button-border-radius);
        font-size: 0.72rem;
        color: var(--text-color-muted);
        white-space: nowrap;
    }

    .anime-card-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.4rem;
        margin-top: auto;
    }

    .airing-indicator {
        font-size: 0.7rem;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: var(--watching-color);
    }

    .anime-card-info-item-updated {
        font-size: 0.74rem;
        font-weight: 300;
        color: var(--text-color-muted);
        text-align: right;
        margin-left: auto;
        white-space: nowrap;
    }

    @media (max-width: 600px) {
        .anime-card {
            width: 290px;
            height: 208px;
        }

        .anime-card.is-grid {
            width: 100%;
            height: auto;
            min-height: 170px;
            contain-intrinsic-size: auto 190px;
        }

        .anime-card-image {
            width: 118px;
        }

        .anime-card-title {
            font-size: 0.9rem;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .anime-card-image img {
            transition: none;
        }
    }
</style>
