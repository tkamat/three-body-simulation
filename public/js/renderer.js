// Canvas Renderer for Three-Body Simulation
// Handles all visual rendering with realistic space aesthetics

class Renderer {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');

        // Camera/viewport settings
        this.centerX = 0;
        this.centerY = 0;
        this.scale = 1;

        // Star field background
        this.stars = [];
        this.generateStarField();

        // Animation state
        this.frameCount = 0;

        // Handle resize
        this.resize();
        window.addEventListener('resize', () => this.resize());
    }

    resize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
        this.centerX = this.canvas.width / 2;
        this.centerY = this.canvas.height / 2;

        // Regenerate stars on resize
        this.generateStarField();
    }

    generateStarField() {
        this.stars = [];
        const numStars = 300;

        for (let i = 0; i < numStars; i++) {
            this.stars.push({
                x: Math.random() * this.canvas.width,
                y: Math.random() * this.canvas.height,
                radius: Math.random() * 1.5 + 0.5,
                brightness: Math.random() * 0.5 + 0.5,
                twinkleSpeed: Math.random() * 0.02 + 0.01,
                twinkleOffset: Math.random() * Math.PI * 2
            });
        }
    }

    clear() {
        // Deep space background
        const gradient = this.ctx.createRadialGradient(
            this.centerX, this.centerY, 0,
            this.centerX, this.centerY, Math.max(this.canvas.width, this.canvas.height)
        );
        gradient.addColorStop(0, '#0a0a1a');
        gradient.addColorStop(0.5, '#050510');
        gradient.addColorStop(1, '#000005');

        this.ctx.fillStyle = gradient;
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }

    drawStarField() {
        this.frameCount++;

        for (let star of this.stars) {
            // Twinkle effect
            const twinkle = Math.sin(this.frameCount * star.twinkleSpeed + star.twinkleOffset);
            const brightness = star.brightness * (0.7 + 0.3 * twinkle);

            this.ctx.beginPath();
            this.ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
            this.ctx.fillStyle = `rgba(255, 255, 255, ${brightness})`;
            this.ctx.fill();
        }
    }

    worldToScreen(x, y) {
        return {
            x: this.centerX + x * this.scale,
            y: this.centerY + y * this.scale
        };
    }

    drawSun(sun, index) {
        const pos = this.worldToScreen(sun.x, sun.y);
        const radius = sun.radius * this.scale;

        // Outer glow layers
        const glowLayers = 5;
        for (let i = glowLayers; i >= 0; i--) {
            const glowRadius = radius * (1 + i * 0.8);
            const alpha = 0.15 - i * 0.025;

            const glowGradient = this.ctx.createRadialGradient(
                pos.x, pos.y, 0,
                pos.x, pos.y, glowRadius
            );

            glowGradient.addColorStop(0, this.hexToRgba(sun.color, alpha));
            glowGradient.addColorStop(0.5, this.hexToRgba(sun.color, alpha * 0.5));
            glowGradient.addColorStop(1, 'transparent');

            this.ctx.beginPath();
            this.ctx.arc(pos.x, pos.y, glowRadius, 0, Math.PI * 2);
            this.ctx.fillStyle = glowGradient;
            this.ctx.fill();
        }

        // Sun surface gradient
        const sunGradient = this.ctx.createRadialGradient(
            pos.x - radius * 0.3, pos.y - radius * 0.3, 0,
            pos.x, pos.y, radius
        );

        const coreColor = this.lightenColor(sun.color, 50);
        sunGradient.addColorStop(0, '#FFFFFF');
        sunGradient.addColorStop(0.2, coreColor);
        sunGradient.addColorStop(0.7, sun.color);
        sunGradient.addColorStop(1, this.darkenColor(sun.color, 30));

        this.ctx.beginPath();
        this.ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
        this.ctx.fillStyle = sunGradient;
        this.ctx.fill();

        // Corona effect (subtle rays)
        this.drawCorona(pos.x, pos.y, radius, sun.color);
    }

    drawCorona(x, y, radius, color) {
        const numRays = 12;
        const rayLength = radius * 0.5;

        this.ctx.save();
        this.ctx.translate(x, y);
        this.ctx.rotate(this.frameCount * 0.001);

        for (let i = 0; i < numRays; i++) {
            const angle = (i / numRays) * Math.PI * 2;
            const wobble = Math.sin(this.frameCount * 0.02 + i) * 0.2;

            this.ctx.beginPath();
            this.ctx.moveTo(
                Math.cos(angle) * radius,
                Math.sin(angle) * radius
            );
            this.ctx.lineTo(
                Math.cos(angle) * (radius + rayLength * (1 + wobble)),
                Math.sin(angle) * (radius + rayLength * (1 + wobble))
            );

            const gradient = this.ctx.createLinearGradient(
                Math.cos(angle) * radius,
                Math.sin(angle) * radius,
                Math.cos(angle) * (radius + rayLength),
                Math.sin(angle) * (radius + rayLength)
            );
            gradient.addColorStop(0, this.hexToRgba(color, 0.3));
            gradient.addColorStop(1, 'transparent');

            this.ctx.strokeStyle = gradient;
            this.ctx.lineWidth = 2;
            this.ctx.stroke();
        }

        this.ctx.restore();
    }

    drawPlanet(planet) {
        const pos = this.worldToScreen(planet.x, planet.y);
        const radius = planet.radius * this.scale;

        // Planet shadow (from dominant light source)
        const shadowGradient = this.ctx.createRadialGradient(
            pos.x + radius * 0.3, pos.y + radius * 0.3, 0,
            pos.x, pos.y, radius
        );
        shadowGradient.addColorStop(0, '#1a3a5c');
        shadowGradient.addColorStop(0.5, planet.color);
        shadowGradient.addColorStop(1, '#0a1520');

        this.ctx.beginPath();
        this.ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
        this.ctx.fillStyle = shadowGradient;
        this.ctx.fill();

        // Atmosphere glow
        const atmosGradient = this.ctx.createRadialGradient(
            pos.x, pos.y, radius * 0.8,
            pos.x, pos.y, radius * 1.3
        );
        atmosGradient.addColorStop(0, 'transparent');
        atmosGradient.addColorStop(0.5, 'rgba(100, 150, 255, 0.1)');
        atmosGradient.addColorStop(1, 'transparent');

        this.ctx.beginPath();
        this.ctx.arc(pos.x, pos.y, radius * 1.3, 0, Math.PI * 2);
        this.ctx.fillStyle = atmosGradient;
        this.ctx.fill();
    }

    drawPlanetTrail(trail) {
        if (trail.length < 2) return;

        this.ctx.beginPath();

        const startPos = this.worldToScreen(trail[0].x, trail[0].y);
        this.ctx.moveTo(startPos.x, startPos.y);

        for (let i = 1; i < trail.length; i++) {
            const pos = this.worldToScreen(trail[i].x, trail[i].y);
            const alpha = i / trail.length;

            this.ctx.strokeStyle = `rgba(74, 144, 217, ${alpha * 0.5})`;
            this.ctx.lineWidth = 1 + alpha * 2;

            const prevPos = this.worldToScreen(trail[i - 1].x, trail[i - 1].y);
            this.ctx.beginPath();
            this.ctx.moveTo(prevPos.x, prevPos.y);
            this.ctx.lineTo(pos.x, pos.y);
            this.ctx.stroke();
        }
    }

    drawSolarFlare(sun, intensity) {
        if (intensity < 0.5) return;

        const pos = this.worldToScreen(sun.x, sun.y);
        const numParticles = Math.floor(intensity * 20);

        for (let i = 0; i < numParticles; i++) {
            const angle = Math.random() * Math.PI * 2;
            const dist = sun.radius * (1 + Math.random() * 2);
            const particlePos = {
                x: pos.x + Math.cos(angle) * dist,
                y: pos.y + Math.sin(angle) * dist
            };

            const particleRadius = Math.random() * 3 + 1;

            this.ctx.beginPath();
            this.ctx.arc(particlePos.x, particlePos.y, particleRadius, 0, Math.PI * 2);
            this.ctx.fillStyle = this.hexToRgba(sun.color, Math.random() * 0.5);
            this.ctx.fill();
        }
    }

    render(physics, gameState) {
        this.clear();
        this.drawStarField();

        // Draw planet trail
        this.drawPlanetTrail(physics.planetTrail);

        // Draw suns
        for (let i = 0; i < physics.suns.length; i++) {
            const sun = physics.suns[i];

            // Add solar flares during chaotic era
            if (gameState && gameState.currentEra === 'chaotic') {
                this.drawSolarFlare(sun, gameState.chaosIntensity || 0.5);
            }

            this.drawSun(sun, i);
        }

        // Draw planet
        if (physics.planet) {
            this.drawPlanet(physics.planet);
        }

        // Draw labels for suns (optional, can be toggled)
        this.drawSunLabels(physics.suns);
    }

    drawSunLabels(suns) {
        const labels = ['α', 'β', 'γ'];

        for (let i = 0; i < suns.length; i++) {
            const sun = suns[i];
            const pos = this.worldToScreen(sun.x, sun.y);

            this.ctx.font = '14px "Courier New", monospace';
            this.ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
            this.ctx.textAlign = 'center';
            this.ctx.fillText(labels[i], pos.x, pos.y - sun.radius * this.scale - 10);
        }
    }

    // Utility functions
    hexToRgba(hex, alpha) {
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }

    lightenColor(hex, percent) {
        const num = parseInt(hex.slice(1), 16);
        const amt = Math.round(2.55 * percent);
        const r = Math.min(255, (num >> 16) + amt);
        const g = Math.min(255, ((num >> 8) & 0x00FF) + amt);
        const b = Math.min(255, (num & 0x0000FF) + amt);
        return `#${(1 << 24 | r << 16 | g << 8 | b).toString(16).slice(1)}`;
    }

    darkenColor(hex, percent) {
        const num = parseInt(hex.slice(1), 16);
        const amt = Math.round(2.55 * percent);
        const r = Math.max(0, (num >> 16) - amt);
        const g = Math.max(0, ((num >> 8) & 0x00FF) - amt);
        const b = Math.max(0, (num & 0x0000FF) - amt);
        return `#${(1 << 24 | r << 16 | g << 8 | b).toString(16).slice(1)}`;
    }
}

// Export for use in other modules
window.Renderer = Renderer;
