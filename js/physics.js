// Physics Engine for Three-Body Problem Simulation
// Uses Velocity Verlet integration for accurate orbital mechanics

class PhysicsEngine {
    constructor() {
        // Gravitational constant (scaled for simulation)
        this.G = 100;

        // Softening parameter to prevent singularities
        this.softening = 5;

        // Time step (adaptive)
        this.baseTimeStep = 0.01;
        this.timeStep = this.baseTimeStep;

        // Bodies in the simulation
        this.suns = [];
        this.planet = null;

        // Simulation state
        this.time = 0;
        this.paused = true;
        this.speedMultiplier = 1;

        // Trail history for planet
        this.planetTrail = [];
        this.maxTrailLength = 500;

        // Radiation history for era detection
        this.radiationHistory = [];
        this.maxRadiationHistory = 100;

        this.initialize();
    }

    initialize() {
        // Initialize three suns with randomized positions and velocities
        // Creating varied initial conditions for different outcomes each game

        const sunColors = ['#FF6600', '#FFD700', '#4169E1'];
        const sunNames = ['Alpha', 'Beta', 'Gamma'];
        const sunTemps = [5000, 5800, 8000];
        const sunRadii = [25, 22, 20];

        // Randomize masses slightly
        const baseMasses = [1.0, 0.8, 1.2];
        const sunMasses = baseMasses.map(m => m * (0.9 + Math.random() * 0.2) * 1000);

        // Generate random positions in a rough triangle arrangement
        const baseRadius = 100 + Math.random() * 40;
        const angleOffset = Math.random() * Math.PI * 2;

        // First pass: create suns with positions and initial velocities
        let totalMass = 0;
        let momentumX = 0;
        let momentumY = 0;

        for (let i = 0; i < 3; i++) {
            const angle = angleOffset + (i * Math.PI * 2 / 3) + (Math.random() - 0.5) * 0.3;
            const radius = baseRadius * (0.9 + Math.random() * 0.2);

            const x = Math.cos(angle) * radius;
            const y = Math.sin(angle) * radius;

            // Velocity perpendicular to position for orbital motion
            // Use lower speeds to keep system bound
            const speed = 0.4 + Math.random() * 0.3;
            const velAngle = angle + Math.PI / 2;
            const direction = Math.random() > 0.5 ? 1 : -1;
            const vx = Math.cos(velAngle) * speed * direction;
            const vy = Math.sin(velAngle) * speed * direction;

            const mass = sunMasses[i];
            totalMass += mass;
            momentumX += mass * vx;
            momentumY += mass * vy;

            this.suns.push({
                name: sunNames[i],
                mass: mass,
                x: x,
                y: y,
                vx: vx,
                vy: vy,
                ax: 0,
                ay: 0,
                color: sunColors[i],
                radius: sunRadii[i],
                temperature: sunTemps[i]
            });
        }

        // Zero out total momentum so center of mass stays fixed
        for (let sun of this.suns) {
            sun.vx -= momentumX / totalMass;
            sun.vy -= momentumY / totalMass;
        }

        // Initialize planet (Trisolaris) at a random position
        const planetAngle = Math.random() * Math.PI * 2;
        const planetRadius = 150 + Math.random() * 50;
        const planetX = Math.cos(planetAngle) * planetRadius;
        const planetY = Math.sin(planetAngle) * planetRadius;

        // Calculate orbital velocity for the planet based on enclosed mass
        // v = sqrt(G * M / r) for circular orbit
        const orbitalSpeed = Math.sqrt(this.G * totalMass / planetRadius) * (0.6 + Math.random() * 0.3);
        const planetVelAngle = planetAngle + Math.PI / 2;
        const planetDirection = Math.random() > 0.5 ? 1 : -1;

        this.planet = {
            name: 'Trisolaris',
            x: planetX,
            y: planetY,
            vx: Math.cos(planetVelAngle) * orbitalSpeed * planetDirection,
            vy: Math.sin(planetVelAngle) * orbitalSpeed * planetDirection,
            ax: 0,
            ay: 0,
            radius: 8,
            color: '#4A90D9'
        };

        // Calculate initial accelerations
        this.calculateAccelerations();

        this.time = 0;
        this.planetTrail = [];
        this.radiationHistory = [];
    }

    reset() {
        this.suns = [];
        this.planet = null;
        this.initialize();
    }

    calculateAccelerations() {
        // Reset accelerations
        for (let sun of this.suns) {
            sun.ax = 0;
            sun.ay = 0;
        }
        this.planet.ax = 0;
        this.planet.ay = 0;

        // Calculate sun-sun gravitational interactions
        for (let i = 0; i < this.suns.length; i++) {
            for (let j = i + 1; j < this.suns.length; j++) {
                const sun1 = this.suns[i];
                const sun2 = this.suns[j];

                const dx = sun2.x - sun1.x;
                const dy = sun2.y - sun1.y;
                const distSq = dx * dx + dy * dy + this.softening * this.softening;
                const dist = Math.sqrt(distSq);

                // Gravitational force magnitude
                const force = this.G * sun1.mass * sun2.mass / distSq;

                // Acceleration components
                const ax = force * dx / dist;
                const ay = force * dy / dist;

                // Apply to both suns (Newton's third law)
                sun1.ax += ax / sun1.mass;
                sun1.ay += ay / sun1.mass;
                sun2.ax -= ax / sun2.mass;
                sun2.ay -= ay / sun2.mass;
            }
        }

        // Calculate planet acceleration from all suns
        for (let sun of this.suns) {
            const dx = sun.x - this.planet.x;
            const dy = sun.y - this.planet.y;
            const distSq = dx * dx + dy * dy + this.softening * this.softening;
            const dist = Math.sqrt(distSq);

            // Gravitational acceleration on planet
            const acc = this.G * sun.mass / distSq;

            this.planet.ax += acc * dx / dist;
            this.planet.ay += acc * dy / dist;
        }
    }

    step() {
        if (this.paused) return;

        const dt = this.timeStep * this.speedMultiplier;

        // Velocity Verlet integration
        // Step 1: Update positions using current velocities and accelerations
        for (let sun of this.suns) {
            sun.x += sun.vx * dt + 0.5 * sun.ax * dt * dt;
            sun.y += sun.vy * dt + 0.5 * sun.ay * dt * dt;
        }

        this.planet.x += this.planet.vx * dt + 0.5 * this.planet.ax * dt * dt;
        this.planet.y += this.planet.vy * dt + 0.5 * this.planet.ay * dt * dt;

        // Store old accelerations
        const oldAccelerations = {
            suns: this.suns.map(s => ({ ax: s.ax, ay: s.ay })),
            planet: { ax: this.planet.ax, ay: this.planet.ay }
        };

        // Step 2: Calculate new accelerations at new positions
        this.calculateAccelerations();

        // Step 3: Update velocities using average of old and new accelerations
        for (let i = 0; i < this.suns.length; i++) {
            const sun = this.suns[i];
            const oldAcc = oldAccelerations.suns[i];
            sun.vx += 0.5 * (oldAcc.ax + sun.ax) * dt;
            sun.vy += 0.5 * (oldAcc.ay + sun.ay) * dt;
        }

        this.planet.vx += 0.5 * (oldAccelerations.planet.ax + this.planet.ax) * dt;
        this.planet.vy += 0.5 * (oldAccelerations.planet.ay + this.planet.ay) * dt;

        // Apply soft boundary to prevent ejections
        this.applySoftBoundary();

        // Update time
        this.time += dt;

        // Update planet trail
        this.planetTrail.push({ x: this.planet.x, y: this.planet.y });
        if (this.planetTrail.length > this.maxTrailLength) {
            this.planetTrail.shift();
        }

        // Calculate and store radiation
        const radiation = this.calculateRadiation();
        this.radiationHistory.push(radiation);
        if (this.radiationHistory.length > this.maxRadiationHistory) {
            this.radiationHistory.shift();
        }
    }

    applySoftBoundary() {
        // Very soft boundary - only kicks in at extreme distances
        // Should be invisible during normal play
        const sunBoundary = 500;      // Very far out
        const planetBoundary = 600;
        const boundaryStrength = 0.0002;  // Very gentle

        // Apply to suns - very gradual force
        for (let sun of this.suns) {
            const dist = Math.sqrt(sun.x * sun.x + sun.y * sun.y);
            if (dist > sunBoundary) {
                const excess = (dist - sunBoundary) / sunBoundary;  // Normalized
                const force = boundaryStrength * excess;  // Linear, not quadratic
                sun.vx -= (sun.x / dist) * force;
                sun.vy -= (sun.y / dist) * force;
            }
        }

        // Apply to planet
        const planetDist = Math.sqrt(this.planet.x * this.planet.x + this.planet.y * this.planet.y);
        if (planetDist > planetBoundary) {
            const excess = (planetDist - planetBoundary) / planetBoundary;
            const force = boundaryStrength * excess;
            this.planet.vx -= (this.planet.x / planetDist) * force;
            this.planet.vy -= (this.planet.y / planetDist) * force;
        }
    }

    calculateRadiation() {
        // Calculate total radiation flux on planet from all suns
        // Radiation follows inverse square law
        let totalFlux = 0;

        for (let sun of this.suns) {
            const dx = sun.x - this.planet.x;
            const dy = sun.y - this.planet.y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            // Luminosity proportional to mass and temperature
            const luminosity = sun.mass * sun.temperature / 5000;

            // Flux = L / r^2, scaled for our simulation distances
            // At distance 100, we want flux ~20-30 (habitable)
            // At distance 50, we want flux ~80+ (burning)
            // At distance 300+, we want flux <5 (freezing)
            const flux = (luminosity * 500) / (dist * dist + 100);
            totalFlux += flux;
        }

        return totalFlux;
    }

    getRadiationVariance() {
        if (this.radiationHistory.length < 10) return 0;

        // Calculate variance of recent radiation
        const recent = this.radiationHistory.slice(-50);
        const mean = recent.reduce((a, b) => a + b, 0) / recent.length;
        const variance = recent.reduce((sum, val) => sum + (val - mean) ** 2, 0) / recent.length;

        return variance;
    }

    getNormalizedRadiation() {
        const radiation = this.calculateRadiation();
        // Normalize to 0-1 range (approximate)
        return Math.min(1, radiation / 50);
    }

    getPlanetTemperature() {
        // Calculate effective temperature based on radiation from all suns
        // Returns: { value: number (0-1 scale), state: 'freezing'|'cold'|'habitable'|'hot'|'burning' }
        const radiation = this.calculateRadiation();

        // Define temperature zones
        // radiation < 5: freezing (too far from all suns)
        // radiation 5-15: cold but survivable
        // radiation 15-40: habitable zone
        // radiation 40-60: hot but survivable
        // radiation > 60: burning (too close to sun)

        const normalized = Math.min(1, radiation / 80);

        let state;
        if (radiation < 5) {
            state = 'freezing';
        } else if (radiation < 15) {
            state = 'cold';
        } else if (radiation < 40) {
            state = 'habitable';
        } else if (radiation < 60) {
            state = 'hot';
        } else {
            state = 'burning';
        }

        return {
            value: normalized,
            state: state,
            radiation: radiation
        };
    }

    getClosestSunDistance() {
        let minDist = Infinity;
        for (let sun of this.suns) {
            const dx = sun.x - this.planet.x;
            const dy = sun.y - this.planet.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < minDist) minDist = dist;
        }
        return minDist;
    }

    getSunDistances() {
        // Get distances from planet to each sun in AU (scaled)
        const scale = 50; // 50 units = 1 AU for display

        return this.suns.map(sun => {
            const dx = sun.x - this.planet.x;
            const dy = sun.y - this.planet.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            return (dist / scale).toFixed(2);
        });
    }

    getSystemEnergy() {
        // Calculate total system energy (for debugging stability)
        let kinetic = 0;
        let potential = 0;

        // Sun kinetic energy
        for (let sun of this.suns) {
            kinetic += 0.5 * sun.mass * (sun.vx * sun.vx + sun.vy * sun.vy);
        }

        // Sun-sun potential energy
        for (let i = 0; i < this.suns.length; i++) {
            for (let j = i + 1; j < this.suns.length; j++) {
                const sun1 = this.suns[i];
                const sun2 = this.suns[j];
                const dx = sun2.x - sun1.x;
                const dy = sun2.y - sun1.y;
                const dist = Math.sqrt(dx * dx + dy * dy + this.softening * this.softening);
                potential -= this.G * sun1.mass * sun2.mass / dist;
            }
        }

        return kinetic + potential;
    }

    getYear() {
        // Convert simulation time to "Trisolaran years"
        return Math.floor(this.time / 10);
    }

    setPaused(paused) {
        this.paused = paused;
    }

    setSpeed(multiplier) {
        this.speedMultiplier = multiplier;
    }
}

// Export for use in other modules
window.PhysicsEngine = PhysicsEngine;
