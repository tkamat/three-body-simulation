// Game Mechanics for Three-Body Simulation
// Handles civilization survival, era detection, and game state

class GameManager {
    constructor(physics) {
        this.physics = physics;

        // Civilization state
        this.population = 1000000;
        this.maxPopulation = 100000000;
        this.advancementLevel = 1;
        this.maxAdvancementLevel = 10;
        this.advancementProgress = 0;
        this.advancementThreshold = 100;

        // Hydration state: 'hydrated', 'dehydrating', 'dehydrated', 'rehydrating'
        this.hydrationState = 'hydrated';
        this.hydrationProgress = 0;
        this.hydrationTime = 50; // Time units to complete hydration change

        // Era state
        this.currentEra = 'stable';
        this.eraStartTime = 0;
        this.eraDuration = 0;
        this.chaosIntensity = 0;

        // Temperature state
        this.temperatureState = 'habitable';
        this.lastTemperatureWarning = 0;

        // Era detection parameters
        this.stableVarianceThreshold = 8;    // Below this = stable
        this.chaoticVarianceThreshold = 15;  // Above this = chaotic (hysteresis)
        this.eraCheckInterval = 5;
        this.lastEraCheck = 0;

        // Game state
        this.gameOver = false;
        this.victory = false;
        this.gameStarted = false;

        // Statistics
        this.stats = {
            totalTime: 0,
            stableEras: 0,
            chaoticEras: 0,
            dehydrations: 0,
            maxPopulation: this.population,
            nearDeathExperiences: 0
        };

        // Event callbacks
        this.onEraChange = null;
        this.onGameOver = null;
        this.onAdvancement = null;
        this.onPopulationChange = null;
        this.onMessage = null;
    }

    start() {
        this.gameStarted = true;
        this.showMessage(
            'Civilization Awakens',
            'Your Trisolaran civilization has emerged. Survive the chaotic dance of three suns. ' +
            'During Stable Eras with habitable temperatures, grow your population. ' +
            'When chaos approaches or temperatures become extreme, dehydrate to survive. ' +
            'Reach Advancement Level 10 to escape this doomed system.'
        );
    }

    reset() {
        this.population = 1000000;
        this.advancementLevel = 1;
        this.advancementProgress = 0;
        this.hydrationState = 'hydrated';
        this.hydrationProgress = 0;
        this.currentEra = 'stable';
        this.eraStartTime = 0;
        this.eraDuration = 0;
        this.chaosIntensity = 0;
        this.temperatureState = 'habitable';
        this.lastTemperatureWarning = 0;
        this.gameOver = false;
        this.victory = false;
        this.gameStarted = false;
        this.lastEraCheck = 0;

        this.stats = {
            totalTime: 0,
            stableEras: 0,
            chaoticEras: 0,
            dehydrations: 0,
            maxPopulation: this.population,
            nearDeathExperiences: 0
        };
    }

    update(dt) {
        if (this.gameOver || !this.gameStarted) return;

        this.stats.totalTime = this.physics.time;

        // Check for era changes
        this.checkEra();

        // Update hydration process
        this.updateHydration(dt);

        // Update population based on era and hydration state
        this.updatePopulation(dt);

        // Check win/lose conditions
        this.checkGameState();
    }

    checkEra() {
        const time = this.physics.time;

        // Only check periodically
        if (time - this.lastEraCheck < this.eraCheckInterval) return;
        this.lastEraCheck = time;

        const variance = this.physics.getRadiationVariance();

        // Calculate chaos intensity based on variance
        this.chaosIntensity = Math.min(1, variance / 30);

        // Use hysteresis to prevent rapid switching between eras
        // Need LOW variance to become stable, HIGH variance to become chaotic
        if (this.currentEra === 'chaotic') {
            // Currently chaotic - need low variance to return to stable
            if (variance < this.stableVarianceThreshold) {
                this.currentEra = 'stable';
                this.eraStartTime = time;
                this.stats.stableEras++;

                if (this.onEraChange) {
                    this.onEraChange('stable');
                }
                // Toast notification handled by UI callback
            }
        } else {
            // Currently stable - need high variance to become chaotic
            if (variance > this.chaoticVarianceThreshold && this.physics.radiationHistory.length > 30) {
                this.currentEra = 'chaotic';
                this.eraStartTime = time;
                this.stats.chaoticEras++;

                if (this.onEraChange) {
                    this.onEraChange('chaotic');
                }
                // Toast notification handled by UI callback
            }
        }

        this.eraDuration = time - this.eraStartTime;
    }

    updateHydration(dt) {
        if (this.hydrationState === 'dehydrating') {
            this.hydrationProgress += dt / this.hydrationTime;

            if (this.hydrationProgress >= 1) {
                this.hydrationProgress = 1;
                this.hydrationState = 'dehydrated';
                this.stats.dehydrations++;

                this.showToast('Dehydration Complete', 'Civilization in suspended animation', 'stable');
            }

        } else if (this.hydrationState === 'rehydrating') {
            this.hydrationProgress -= dt / this.hydrationTime;

            if (this.hydrationProgress <= 0) {
                this.hydrationProgress = 0;
                this.hydrationState = 'hydrated';

                this.showToast('Rehydration Complete', 'Civilization awakened!', 'stable');
            }
        }
    }

    updatePopulation(dt) {
        const previousPop = this.population;

        // Get temperature state from physics
        const temp = this.physics.getPlanetTemperature();
        this.temperatureState = temp.state;

        // Check for extreme temperature damage (only affects hydrated population)
        const isHydrated = this.hydrationState === 'hydrated' || this.hydrationState === 'dehydrating';

        if (isHydrated) {
            if (temp.state === 'freezing') {
                // Freezing: rapid death from cold
                const lossRate = 0.003 * dt;
                this.population = Math.max(0, this.population * (1 - lossRate));

                // Show warning toast (throttled)
                if (this.physics.time - this.lastTemperatureWarning > 200) {
                    this.lastTemperatureWarning = this.physics.time;
                    this.showToast('FREEZING', 'Too far from suns! Dehydrate!', 'warning');
                }
            } else if (temp.state === 'burning') {
                // Burning: rapid death from heat
                const lossRate = 0.004 * dt;
                this.population = Math.max(0, this.population * (1 - lossRate));

                // Show warning toast (throttled)
                if (this.physics.time - this.lastTemperatureWarning > 200) {
                    this.lastTemperatureWarning = this.physics.time;
                    this.showToast('BURNING', 'Too close to sun! Dehydrate!', 'warning');
                }
            } else if (temp.state === 'cold') {
                // Cold: slower population loss
                const lossRate = 0.0008 * dt;
                this.population = Math.max(0, this.population * (1 - lossRate));
            } else if (temp.state === 'hot') {
                // Hot: slower population loss
                const lossRate = 0.001 * dt;
                this.population = Math.max(0, this.population * (1 - lossRate));
            }
        }

        if (this.currentEra === 'stable') {
            if (this.hydrationState === 'hydrated' && (temp.state === 'habitable')) {
                // Population only grows during stable era AND habitable temperature
                const growthRate = 0.0005 * dt;
                this.population = Math.min(this.maxPopulation, this.population * (1 + growthRate));

                // Advancement progress
                this.advancementProgress += dt * 0.1;

                if (this.advancementProgress >= this.advancementThreshold) {
                    this.advanceLevel();
                }
            }
            // Dehydrated population is safe but doesn't grow

        } else {
            // Chaotic era
            if (this.hydrationState === 'hydrated' || this.hydrationState === 'dehydrating') {
                // Population suffers in chaos when hydrated (additional to temperature)
                const lossRate = 0.002 * this.chaosIntensity * dt;
                this.population = Math.max(0, this.population * (1 - lossRate));

                // Track near-death experiences
                if (this.population < previousPop * 0.5 && previousPop > 100000) {
                    this.stats.nearDeathExperiences++;
                }
            }
            // Dehydrated population survives chaos
        }

        // Update max population stat
        if (this.population > this.stats.maxPopulation) {
            this.stats.maxPopulation = this.population;
        }

        if (this.onPopulationChange) {
            this.onPopulationChange(this.population);
        }
    }

    advanceLevel() {
        if (this.advancementLevel >= this.maxAdvancementLevel) return;

        this.advancementLevel++;
        this.advancementProgress = 0;
        this.advancementThreshold *= 1.5; // Each level takes longer

        if (this.onAdvancement) {
            this.onAdvancement(this.advancementLevel);
        }

        const levelMessages = {
            2: 'Your civilization has mastered basic agriculture. Survival becomes easier.',
            3: 'The art of writing emerges. Knowledge can now be preserved across generations.',
            4: 'Mathematics and astronomy flourish. You begin to understand the three-body problem.',
            5: 'The industrial revolution transforms your society. Production capacity soars.',
            6: 'Computers are invented. Complex calculations become possible.',
            7: 'Space technology emerges. You can now observe the system from above.',
            8: 'Fusion power is achieved. Energy is no longer a constraint.',
            9: 'Relativistic propulsion is within reach. Escape becomes theoretically possible.',
            10: 'ESCAPE VELOCITY ACHIEVED!'
        };

        this.showMessage(
            `Advancement Level ${this.advancementLevel}`,
            levelMessages[this.advancementLevel] || 'Your civilization continues to advance.'
        );

        // Check for victory
        if (this.advancementLevel >= this.maxAdvancementLevel) {
            this.triggerVictory();
        }
    }

    checkGameState() {
        if (this.population < 1) {
            this.triggerDefeat();
        }
    }

    triggerVictory() {
        this.gameOver = true;
        this.victory = true;

        if (this.onGameOver) {
            this.onGameOver(true, {
                title: 'VICTORY - ESCAPE ACHIEVED',
                message: 'Against all odds, your civilization has transcended the three-body problem. ' +
                    'Generation ships now carry your people toward Alpha Centauri, ' +
                    'leaving behind the chaotic dance of three suns forever.',
                stats: this.stats
            });
        }
    }

    triggerDefeat() {
        this.gameOver = true;
        this.victory = false;

        if (this.onGameOver) {
            this.onGameOver(false, {
                title: 'EXTINCTION',
                message: 'The chaotic forces of the three-body system have claimed another civilization. ' +
                    'Perhaps in another cycle, another species will rise to face the challenge.',
                stats: this.stats
            });
        }
    }

    // Player actions
    toggleDehydration() {
        if (this.gameOver || !this.gameStarted) return false;

        if (this.hydrationState === 'hydrated') {
            this.hydrationState = 'dehydrating';
            this.hydrationProgress = 0;
            return true;

        } else if (this.hydrationState === 'dehydrated') {
            if (this.currentEra === 'chaotic') {
                this.showToast('Cannot Rehydrate', 'Too dangerous during Chaotic Era!', 'warning');
                return false;
            }
            this.hydrationState = 'rehydrating';
            this.hydrationProgress = 1;
            return true;

        } else if (this.hydrationState === 'dehydrating') {
            // Cancel dehydration
            this.hydrationState = 'hydrated';
            this.hydrationProgress = 0;
            return true;

        } else if (this.hydrationState === 'rehydrating') {
            // Cancel rehydration
            this.hydrationState = 'dehydrated';
            this.hydrationProgress = 1;
            return true;
        }

        return false;
    }

    showMessage(title, text) {
        if (this.onMessage) {
            this.onMessage(title, text);
        }
    }

    showToast(title, text, type) {
        if (this.onToast) {
            this.onToast(title, text, type);
        }
    }

    // Getters for UI
    getState() {
        return {
            population: this.population,
            advancementLevel: this.advancementLevel,
            advancementProgress: this.advancementProgress / this.advancementThreshold,
            hydrationState: this.hydrationState,
            hydrationProgress: this.hydrationProgress,
            currentEra: this.currentEra,
            chaosIntensity: this.chaosIntensity,
            temperatureState: this.temperatureState,
            gameOver: this.gameOver,
            victory: this.victory,
            gameStarted: this.gameStarted
        };
    }

    formatPopulation(pop) {
        if (pop >= 1000000) {
            return (pop / 1000000).toFixed(2) + 'M';
        } else if (pop >= 1000) {
            return (pop / 1000).toFixed(1) + 'K';
        }
        return Math.floor(pop).toString();
    }
}

// Export for use in other modules
window.GameManager = GameManager;
