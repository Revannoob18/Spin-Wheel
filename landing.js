// Landing page interactions and preview wheel animation
(function () {
    "use strict";

    // Mobile navigation toggle
    const navToggle = document.getElementById("navToggle");
    const navMenu = document.querySelector(".nav-menu");

    if (navToggle && navMenu) {
        navToggle.addEventListener("click", function () {
            navMenu.classList.toggle("active");
        });

        // Close menu when clicking outside
        document.addEventListener("click", function (e) {
            if (!navToggle.contains(e.target) && !navMenu.contains(e.target)) {
                navMenu.classList.remove("active");
            }
        });

        // Close menu when clicking a link
        const navLinks = navMenu.querySelectorAll("a");
        navLinks.forEach(function (link) {
            link.addEventListener("click", function () {
                navMenu.classList.remove("active");
            });
        });
    }

    // Preview wheel animation in hero section
    const previewCanvas = document.getElementById("previewCanvas");
    if (previewCanvas && previewCanvas.getContext) {
        const ctx = previewCanvas.getContext("2d");
        let rotation = 0;

        const items = ["Hadiah", "Voucher", "Diskon", "Gratis", "Coba Lagi", "Jackpot"];
        const colors = [
            "#ef4444", "#f59e0b", "#22c55e", "#3b82f6", "#8b5cf6", "#ec4899"
        ];

        function drawPreviewWheel() {
            const rect = previewCanvas.getBoundingClientRect();
            const width = previewCanvas.width;
            const height = previewCanvas.height;
            const cx = width / 2;
            const cy = height / 2;
            const radius = Math.min(width, height) * 0.42;

            ctx.clearRect(0, 0, width, height);

            const n = items.length;
            const segmentAngle = (Math.PI * 2) / n;

            // Draw segments
            for (let i = 0; i < n; i++) {
                const startAngle = rotation + i * segmentAngle;
                const endAngle = startAngle + segmentAngle;

                ctx.fillStyle = colors[i % colors.length];
                ctx.beginPath();
                ctx.moveTo(cx, cy);
                ctx.arc(cx, cy, radius, startAngle, endAngle, false);
                ctx.closePath();
                ctx.fill();

                // Border
                ctx.strokeStyle = "rgba(15,23,42,0.85)";
                ctx.lineWidth = 2;
                ctx.stroke();
            }

            // Draw labels
            ctx.fillStyle = "#0b1120";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.font = `bold ${radius * 0.12}px system-ui, sans-serif`;

            for (let i = 0; i < n; i++) {
                const startAngle = rotation + i * segmentAngle;
                const angle = startAngle + segmentAngle / 2;

                const textRadius = radius * 0.65;
                const x = cx + Math.cos(angle) * textRadius;
                const y = cy + Math.sin(angle) * textRadius;

                ctx.save();
                ctx.translate(x, y);
                ctx.rotate(angle + Math.PI / 2);
                ctx.fillText(items[i], 0, 0);
                ctx.restore();
            }

            // Center circle
            ctx.beginPath();
            ctx.arc(cx, cy, radius * 0.18, 0, Math.PI * 2, false);
            const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius * 0.18);
            grad.addColorStop(0, "#020617");
            grad.addColorStop(1, "#0f172a");
            ctx.fillStyle = grad;
            ctx.fill();
            ctx.strokeStyle = "#22c55e";
            ctx.lineWidth = 3;
            ctx.stroke();

            // Slow rotation
            rotation += 0.008;

            requestAnimationFrame(drawPreviewWheel);
        }

        drawPreviewWheel();
    }

    // Smooth scroll for anchor links
    document.querySelectorAll('a[href^="#"]').forEach(function (anchor) {
        anchor.addEventListener("click", function (e) {
            const href = this.getAttribute("href");
            if (href !== "#" && href.length > 1) {
                const target = document.querySelector(href);
                if (target) {
                    e.preventDefault();
                    target.scrollIntoView({ behavior: "smooth", block: "start" });
                }
            }
        });
    });

    // Add scroll animations (fade in on scroll)
    const observerOptions = {
        threshold: 0.1,
        rootMargin: "0px 0px -50px 0px"
    };

    const observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
            if (entry.isIntersecting) {
                entry.target.style.opacity = "1";
                entry.target.style.transform = "translateY(0)";
            }
        });
    }, observerOptions);

    const animatedElements = document.querySelectorAll(
        ".feature-card, .step-card, .testimonial-card"
    );

    animatedElements.forEach(function (el) {
        el.style.opacity = "0";
        el.style.transform = "translateY(20px)";
        el.style.transition = "opacity 0.6s ease, transform 0.6s ease";
        observer.observe(el);
    });
})();
