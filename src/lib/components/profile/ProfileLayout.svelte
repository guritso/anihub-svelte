<script>
    import SocialButtons from "../ui/SocialButtons.svelte";
    import ActionButtons from "./ActionButtons.svelte";

    let { config, animeStats = null, repoStats = null } = $props();

    let formattedMeanScore = $derived(
        animeStats?.meanScore != null ? animeStats.meanScore.toFixed(1) : "—"
    );

    function handleAvatarError(event) {
        const img = event.currentTarget;
        if (!img.src.endsWith("/mine.webp")) {
            img.src = "/mine.webp";
        }
    }
</script>

<section class="profile-layout" aria-label="Profile">
    <div class="profile-top">
        <img
            src={config.user.avatar || "/mine.webp"}
            alt={`${config.user.name} avatar`}
            class="profile-picture"
            crossorigin="anonymous"
            onerror={handleAvatarError}
        />
        <div class="profile-info">
            <div class="info-container">
                <h1 class="profile-name">{config.user.name}</h1>
                <p class="profile-bio">{config.user.bio}</p>
            </div>
            <SocialButtons social={config.social} />
        </div>
        <ActionButtons {config} />
    </div>

    {#if animeStats?.loaded || repoStats?.loaded}
        <div class="stats-strip" aria-label="Summary statistics">
            {#if animeStats?.loaded}
                <div class="stat-item">
                    <span class="stat-label">Watching</span>
                    <span class="stat-value watching">{animeStats.watching}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">Completed</span>
                    <span class="stat-value completed">{animeStats.completed}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">Episodes</span>
                    <span class="stat-value">{animeStats.episodesWatched}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">Avg Score</span>
                    <span class="stat-value">{formattedMeanScore}</span>
                </div>
            {/if}
            {#if repoStats?.loaded}
                <div class="stat-item">
                    <span class="stat-label">Repos</span>
                    <span class="stat-value">{repoStats.total}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">Stars</span>
                    <span class="stat-value">★ {repoStats.totalStars}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">Top Lang</span>
                    <span class="stat-value">{repoStats.topLanguage}</span>
                </div>
            {/if}
        </div>
    {/if}
</section>

<style>
    .profile-layout {
        display: flex;
        flex-direction: column;
        border: var(--layout-border-size) solid var(--border-color);
        border-radius: var(--layout-border-radius);
        background-color: var(--background-color);
        padding: 1rem;
        gap: 0.9rem;
        width: 100%;
        position: relative;
    }

    .profile-top {
        display: flex;
        flex-direction: row;
        gap: 1rem;
        width: 100%;
        position: relative;
    }

    .profile-picture {
        width: 132px;
        height: 132px;
        flex-shrink: 0;
        border-radius: var(--card-border-radius);
        border: 1px solid var(--border-color);
        object-fit: cover;
        object-position: center;
        user-select: none;
        aspect-ratio: 1/1;
    }

    .profile-info {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 0.75rem;
        width: 100%;
        min-width: 0;
        overflow: hidden;
    }

    .info-container {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
    }

    .profile-name {
        font-size: 1.75rem;
        font-weight: 500;
        line-height: 1.2;
        margin: 0;
    }

    .profile-bio {
        font-size: 1rem;
        line-height: 1.5;
        font-weight: 300;
        color: var(--text-color-muted);
        margin: 0;
    }

    .stats-strip {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(105px, 1fr));
        gap: 0.5rem;
        padding-top: 0.8rem;
        border-top: 1px solid var(--border-color);
    }

    .stat-item {
        display: flex;
        flex-direction: column;
        gap: 0.12rem;
        padding: 0.45rem 0.65rem;
        border: 1px solid var(--border-color);
        border-radius: var(--button-border-radius);
        background-color: var(--surface-color);
        min-width: 0;
    }

    .stat-label {
        font-size: 0.68rem;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--text-color-muted);
    }

    .stat-value {
        font-size: 0.98rem;
        font-weight: 500;
        color: var(--text-color);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .stat-value.watching {
        color: var(--watching-color);
    }

    .stat-value.completed {
        color: var(--completed-color);
    }

    @media (max-width: 600px) {
        .profile-layout {
            border-left: none;
            border-right: none;
            border-top: none;
            border-radius: 0;
            padding: 1rem 0.85rem;
        }

        .profile-top {
            flex-direction: column;
            align-items: center;
        }

        .profile-picture {
            width: 112px;
            height: 112px;
        }

        .info-container {
            align-items: center;
        }

        .profile-bio {
            text-align: center;
        }

        .stats-strip {
            grid-template-columns: repeat(auto-fit, minmax(92px, 1fr));
        }
    }
</style>