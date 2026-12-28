<script>
    let canvas;

    $effect(() => {
        if (!canvas) return;

        const today = new Date();
        const month = today.getMonth() + 1;
        const day = today.getDate();

        if (!(month === 12 && day >= 22 && day <= 26)) return;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        let snowflakes = [];
        let animationFrameId = 0;

        function createSnowflakes() {
            const snowflakeCount = 160;
            for (let i = 0; i < snowflakeCount; i++) {
                snowflakes.push({
                    x: Math.random() * canvas.width,
                    y: Math.random() * canvas.height,
                    opacity: Math.random() * 0.8 + 0.1,
                    speedX: Math.random() * 2.4 - 1.2,
                    speedY: Math.random() * 1.6 + 0.8,
                    radius: Math.random() * 2.2 + 0.5,
                });
            }
        }

        function drawSnowflakes() {
            for (let i = 0; i < snowflakes.length; i++) {
                const flake = snowflakes[i];
                const gradient = ctx.createRadialGradient(
                    flake.x,
                    flake.y,
                    0,
                    flake.x,
                    flake.y,
                    flake.radius
                );
                gradient.addColorStop(0, `rgba(255, 255, 255, ${flake.opacity})`);
                gradient.addColorStop(0.8, `rgba(210, 236, 242, ${flake.opacity})`);
                gradient.addColorStop(1, `rgba(237, 247, 249, ${flake.opacity})`);

                ctx.beginPath();
                ctx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
                ctx.fillStyle = gradient;
                ctx.fill();
            }
        }

        function moveSnowflakes() {
            for (let i = 0; i < snowflakes.length; i++) {
                const flake = snowflakes[i];
                flake.x += flake.speedX;
                flake.y += flake.speedY;

                if (flake.y > canvas.height) {
                    flake.x = Math.random() * canvas.width;
                    flake.y = -flake.radius;
                }
                if (flake.x > canvas.width) {
                    flake.x = -5;
                } else if (flake.x < 0) {
                    flake.x = canvas.width + 5;
                }
            }
        }

        function update() {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            drawSnowflakes();
            moveSnowflakes();
            animationFrameId = requestAnimationFrame(update);
        }

        function resizeCanvas() {
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
            snowflakes = [];
            createSnowflakes();
        }

        window.addEventListener("resize", resizeCanvas);
        resizeCanvas();
        update();

        return () => {
            window.removeEventListener("resize", resizeCanvas);
            cancelAnimationFrame(animationFrameId);
        };
    });
</script>

<canvas bind:this={canvas} id="background-canvas" aria-hidden="true"></canvas>

<style>
    canvas {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
        z-index: -1;
    }
</style>
