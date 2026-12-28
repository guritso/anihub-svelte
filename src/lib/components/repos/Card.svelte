<script>
    import githubSvg from "#lib/assets/github.svg?raw";
    import fireSvg from "#lib/assets/fire.svg?raw";
    import linkSvg from "#lib/assets/link.svg?raw";

    let { repo } = $props();

    function safeUrl(value) {
        if (!value) return null;
        try {
            const parsed = new URL(value);
            return parsed.protocol === "http:" || parsed.protocol === "https:"
                ? parsed.href
                : null;
        } catch {
            return null;
        }
    }

    let repoUrl = $derived(safeUrl(repo.url));
    let homepageUrl = $derived(safeUrl(repo.homepage));

    function formatDate(dateString) {
        if (!dateString) return "Unknown";
        const date = new Date(dateString);
        return date.toLocaleDateString("en-US", {
            year: "numeric",
            month: "short",
        });
    }

    function isRecentlyUpdated(updatedDate) {
        if (!updatedDate) return false;
        const updated = new Date(updatedDate);
        const diffDays = (Date.now() - updated.getTime()) / (1000 * 60 * 60 * 24);
        return diffDays < 7;
    }
</script>

<article class="repo-card">
    <a
        href={repoUrl}
        target="_blank"
        rel="noopener noreferrer"
        class="repo-card-main"
        aria-label={`Repository ${repo.name}`}
    >
        <div class="repo-card-title-container">
            <span class="repo-card-title-container-icon" aria-hidden="true">
                {@html githubSvg}
            </span>
            <h3 class="repo-card-title" title={repo.name}>{repo.name}</h3>
        </div>
        <p class="repo-card-description">
            {repo.description || "No description available."}
        </p>
        <div class="repo-card-meta">
            <p class="repo-card-info-item">
                <span>{repo.language || "Unknown"}</span>
            </p>
            {#if repo.fork}
                <span class="repo-tag">Fork</span>
            {/if}
            {#if repo.archived}
                <span class="repo-tag archived">Archived</span>
            {/if}
        </div>
    </a>

    <div class="repo-card-bottom">
        <div class="repo-card-bottom-left">
            <p class="repo-card-info-item" title="Stars">
                ★ <span>{repo.stars || 0}</span>
            </p>
            {#if homepageUrl}
                <a
                    href={homepageUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    class="repo-website-button"
                    aria-label={`Visit website for ${repo.name}`}
                    title="Visit website"
                >
                    {@html linkSvg}
                </a>
            {/if}
        </div>
        <p
            class="repo-card-info-item-updated"
            title={isRecentlyUpdated(repo.updated) ? "Updated within the last 7 days" : undefined}
        >
            {#if isRecentlyUpdated(repo.updated)}
                <span class="recently-updated" aria-hidden="true">
                    {@html fireSvg}
                </span>
            {/if}
            {formatDate(repo.updated)}
        </p>
    </div>
</article>

<style>
    .repo-card {
        min-height: 158px;
        border-radius: var(--card-border-radius);
        border: var(--card-border-size) solid var(--border-color);
        background-color: var(--surface-color);
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        padding: 0.65rem;
        gap: 0.5rem;
        min-width: 0;
        transition:
            transform 0.15s ease,
            border-color 0.2s ease,
            background-color 0.2s ease;
    }

    .repo-card:hover {
        transform: scale(1.01);
        border-color: var(--border-color-hover);
        background-color: var(--background-color-hover);
    }

    .repo-card-main {
        display: flex;
        flex-direction: column;
        gap: 0.4rem;
        min-width: 0;
        flex: 1;
    }

    .repo-card-main:hover .repo-card-title {
        text-decoration: underline;
    }

    .repo-card-title-container {
        display: flex;
        flex-direction: row;
        align-items: center;
        gap: 0.45rem;
        min-width: 0;
    }

    .repo-card-title-container-icon {
        display: flex;
        align-items: center;
        flex-shrink: 0;
    }

    .repo-card-title {
        font-size: 0.98rem;
        font-weight: 500;
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
        min-width: 0;
    }

    .repo-card-description {
        font-size: 0.84rem;
        line-height: 1.4;
        color: var(--text-color-highlight);
        display: -webkit-box;
        -webkit-line-clamp: 2;
        line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
        flex: 1;
    }

    .repo-card-meta {
        display: flex;
        align-items: center;
        gap: 0.4rem;
        flex-wrap: wrap;
    }

    .repo-tag {
        font-size: 0.68rem;
        padding: 1px 5px;
        border: 1px solid var(--border-color);
        border-radius: var(--button-border-radius);
        color: var(--text-color-muted);
    }

    .repo-tag.archived {
        color: var(--on-hold-color);
        border-color: var(--on-hold-color);
    }

    .repo-card-info-item {
        font-size: 0.84rem;
        font-weight: 300;
        color: var(--text-color-muted);
    }

    .repo-card-info-item span {
        font-weight: 400;
        color: var(--text-color);
    }

    .repo-card-bottom {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 0.5rem;
        padding-top: 0.35rem;
        border-top: 1px solid var(--border-color);
    }

    .repo-card-bottom-left {
        display: flex;
        align-items: center;
        gap: 0.55rem;
    }

    .repo-website-button {
        color: var(--text-color-muted);
        transition: color 0.2s ease;
        display: flex;
        align-items: center;
        cursor: pointer;
    }

    .repo-website-button:hover {
        color: var(--text-color-highlight);
    }

    .repo-card-info-item-updated {
        display: flex;
        align-items: center;
        font-size: 0.76rem;
        font-weight: 300;
        color: var(--text-color-muted);
        white-space: nowrap;
    }

    .recently-updated {
        display: flex;
        align-items: center;
        color: var(--count-fire-color);
        margin-right: 4px;
    }
</style>
