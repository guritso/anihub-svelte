<script>
    import ProfileLayout from "#lib/components/profile/ProfileLayout.svelte";
    import AnimesLayout from "#lib/components/anime/AnimesLayout.svelte";
    import ReposLayout from "#lib/components/repos/ReposLayout.svelte";
    import config from "../config.yaml";

    let animeStats = $state(null);
    let repoStats = $state(null);
</script>

<svelte:head>
    <title>{config.user.name}</title>
    <meta name="description" content={config.user.bio} />
    <meta property="og:title" content={config.user.name} />
    <meta property="og:description" content={config.user.bio} />
    <meta property="og:image" content={config.user.avatar} />
</svelte:head>

<div class="main-layout">
    <ProfileLayout {config} {animeStats} {repoStats} />
    <AnimesLayout {config} onstats={(stats) => (animeStats = stats)} />
    <ReposLayout {config} onstats={(stats) => (repoStats = stats)} />
</div>

<style>
    .main-layout {
        display: flex;
        flex-direction: column;
        gap: 1rem;
        width: 1152px;
        max-width: 100%;
        min-height: 100vh;
        padding: 1rem;
    }

    @media (max-width: 600px) {
        .main-layout {
            padding: 0;
            gap: 0;
        }
    }
</style>
