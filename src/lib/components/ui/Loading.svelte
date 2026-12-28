<script>
    let { size = "2rem", label = "Loading" } = $props();
</script>

<div
    class="spinner"
    role="status"
    aria-label={label}
    style={`width: ${size}; height: ${size};`}
></div>

<style>
    .spinner {
        border: 3px solid var(--border-color);
        border-left-color: var(--primary-color);
        border-radius: 50%;
        animation: spin 0.9s linear infinite;
        margin: auto;
    }

    @keyframes spin {
        to {
            transform: rotate(360deg);
        }
    }
</style>
