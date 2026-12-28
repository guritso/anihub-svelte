<script>
    import { onMount } from "svelte";
    import moonSvg from "#lib/assets/moon.svg?raw";
    import sunSvg from "#lib/assets/sun.svg?raw";
    import { spring } from "svelte/motion";

    let { theme } = $props();
    let light = $state(false);
    let buttonEl;
    let transitionToken = 0;

    const iconRotation = spring(
        { x: 0 },
        {
            stiffness: 0.12,
            damping: 0.45,
        }
    );

    function applyThemeInstant(isLight) {
        light = isLight;
        document.documentElement.classList.toggle("light-theme", isLight);
        iconRotation.set({ x: isLight ? 180 : 0 });
    }

    onMount(() => {
        const savedTheme = localStorage.getItem("theme");
        const initialTheme = savedTheme || theme;
        const root = document.documentElement;
        root.classList.add("theme-switching");
        applyThemeInstant(initialTheme === "light");
        void root.offsetHeight;
        requestAnimationFrame(() => {
            if (transitionToken === 0) {
                root.classList.remove("theme-switching");
            }
        });
    });

    async function toggleTheme(event) {
        const isLight = !light;
        const token = ++transitionToken;
        localStorage.setItem("theme", isLight ? "light" : "dark");

        const root = document.documentElement;
        const prefersReducedMotion = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches;

        // Instant atomic swap fallback when View Transitions API is unavailable
        if (
            typeof document.startViewTransition !== "function" ||
            prefersReducedMotion
        ) {
            root.classList.add("theme-switching");
            applyThemeInstant(isLight);
            void root.offsetHeight;
            requestAnimationFrame(() => {
                if (token === transitionToken) {
                    root.classList.remove("theme-switching");
                }
            });
            return;
        }

        // Compute radial reveal origin from button center (works for mouse & keyboard)
        const rect = (event?.currentTarget || buttonEl)?.getBoundingClientRect();
        const x = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
        const y = rect ? rect.top + rect.height / 2 : 0;
        const endRadius = Math.hypot(
            Math.max(x, window.innerWidth - x),
            Math.max(y, window.innerHeight - y)
        );

        root.classList.add("theme-switching");

        const transition = document.startViewTransition(() => {
            applyThemeInstant(isLight);
        });

        try {
            await transition.ready;
            if (token !== transitionToken) return;
            document.documentElement.animate(
                {
                    clipPath: [
                        `circle(0px at ${x}px ${y}px)`,
                        `circle(${endRadius}px at ${x}px ${y}px)`,
                    ],
                },
                {
                    duration: 420,
                    easing: "cubic-bezier(0.4, 0, 0.2, 1)",
                    pseudoElement: "::view-transition-new(root)",
                }
            );
        } catch {
            // Ignored when a rapid second click cancels the active transition
        }

        try {
            await transition.finished;
        } catch {
            // Ignored on interrupted transitions
        } finally {
            if (token === transitionToken) {
                root.classList.remove("theme-switching");
            }
        }
    }
</script>

<button
    bind:this={buttonEl}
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
        transition: transform 0.2s ease;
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
