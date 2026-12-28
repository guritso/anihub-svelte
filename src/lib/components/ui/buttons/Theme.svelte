<script>
    import { onMount } from "svelte";
    import moonSvg from "#lib/assets/moon.svg?raw";
    import sunSvg from "#lib/assets/sun.svg?raw";
    import { fade } from "svelte/transition";
    import { spring } from "svelte/motion";

    let { theme } = $props();
    let light = $state(false);

    const iconRotation = spring(
        { x: 0 },
        {
            stiffness: 0.1,
            damping: 0.4,
        }
    );

    function applyTheme(isLight) {
        light = isLight;
        document.documentElement.classList.toggle("light-theme", isLight);
        iconRotation.set({ x: isLight ? 180 : 0 });
    }

    onMount(() => {
        const savedTheme = localStorage.getItem("theme");
        const initialTheme = savedTheme || theme;
        applyTheme(initialTheme === "light");
    });

    function toggleTheme() {
        const isLight = !light;
        applyTheme(isLight);
        localStorage.setItem("theme", isLight ? "light" : "dark");
    }
</script>

<button
    title={light ? "Switch to dark theme" : "Switch to light theme"}
    type="button"
    aria-label="Toggle theme"
    aria-pressed={light}
    class="theme-button"
    onclick={toggleTheme}
>
    <span
        class="icon-container"
        style="transform: rotate({$iconRotation.x}deg)"
        in:fade={{ duration: 200 }}
        out:fade={{ duration: 200 }}
    >
        {@html light ? sunSvg : moonSvg}
    </span>
</button>

<style>
    button {
        background: none;
        border: none;
        cursor: pointer;
        height: 24px;
        width: 24px;
        padding: 0;
        margin: 0;
        color: var(--text-color);
        display: flex;
        align-items: center;
        justify-content: center;
        transition: transform 0.2s ease, color 0.2s ease;
    }

    @media (max-width: 600px) {
        button {
            width: 32px;
            height: 32px;
        }
    }

    button:hover {
        transform: scale(1.1);
        color: var(--text-color-hover);
    }

    button:active {
        transform: scale(0.95);
    }

    .icon-container {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        will-change: transform;
    }

    .icon-container :global(svg) {
        width: 19px;
        height: 19px;
    }
</style>
