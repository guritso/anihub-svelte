<script>
    import { onMount } from "svelte";
    import vhsSvg from "#lib/assets/vhs.svg?raw";

    let { vhs = false } = $props();
    let vhsState = $state(false);

    function applyVHS(enable) {
        vhsState = enable;
        document.documentElement.classList.toggle("vhs-effect", enable);
    }

    onMount(() => {
        const saved = localStorage.getItem("vhs");
        const initial = saved !== null ? saved === "true" : Boolean(vhs);
        applyVHS(initial);
    });

    function toggleVHS() {
        const next = !vhsState;
        applyVHS(next);
        localStorage.setItem("vhs", String(next));
    }
</script>

<button
    title={vhsState ? "Disable VHS filter" : "Enable VHS filter"}
    type="button"
    aria-label="Toggle VHS filter"
    aria-pressed={vhsState}
    class="vhs-button"
    class:active={vhsState}
    onclick={toggleVHS}
>
    <span class="icon" aria-hidden="true">{@html vhsSvg}</span>
</button>

<style>
    .vhs-button {
        background: none;
        border: none;
        cursor: pointer;
        height: 24px;
        width: 24px;
        padding: 0;
        margin: 0;
        color: var(--text-color-muted);
        display: flex;
        align-items: center;
        justify-content: center;
        transition: transform 0.2s ease, color 0.2s ease;
    }

    .vhs-button.active {
        color: var(--count-fire-color);
    }

    @media (max-width: 600px) {
        .vhs-button {
            width: 32px;
            height: 32px;
        }
    }

    .vhs-button:hover {
        transform: scale(1.1);
        color: var(--text-color);
    }

    .vhs-button:active {
        transform: scale(0.95);
    }

    .icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 1.15rem;
    }
</style>
