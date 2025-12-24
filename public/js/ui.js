// UI Controller for Three-Body Simulation
// Handles all DOM interactions and display updates

class UIController {
    constructor(physics, game) {
        this.physics = physics;
        this.game = game;

        // Cache DOM elements
        this.elements = {
            // Era display
            eraOverlay: document.getElementById('era-overlay'),
            eraText: document.getElementById('era-text'),
            currentEra: document.getElementById('current-era'),

            // Status displays
            population: document.getElementById('population'),
            hydrationState: document.getElementById('hydration-state'),
            advancement: document.getElementById('advancement'),
            timeElapsed: document.getElementById('time-elapsed'),
            temperatureState: document.getElementById('temperature-state'),

            // Meters
            radiationFill: document.getElementById('radiation-fill'),
            progressContainer: document.getElementById('progress-container'),
            progressLabel: document.getElementById('progress-label'),
            progressFill: document.getElementById('progress-fill'),

            // Controls
            btnPlayPause: document.getElementById('btn-play-pause'),
            playPauseIcon: document.getElementById('play-pause-icon'),
            btnReset: document.getElementById('btn-reset'),
            btnDehydrate: document.getElementById('btn-dehydrate'),
            speedBtns: document.querySelectorAll('.speed-btn'),

            // Sun info
            sunADist: document.getElementById('sun-a-dist'),
            sunBDist: document.getElementById('sun-b-dist'),
            sunCDist: document.getElementById('sun-c-dist'),

            // Message overlay
            messageOverlay: document.getElementById('message-overlay'),
            messageTitle: document.getElementById('message-title'),
            messageText: document.getElementById('message-text'),
            messageBtn: document.getElementById('message-btn'),

            // Game over overlay
            gameOverOverlay: document.getElementById('game-over-overlay'),
            gameOverBox: document.getElementById('game-over-box'),
            gameOverTitle: document.getElementById('game-over-title'),
            gameOverText: document.getElementById('game-over-text'),
            finalStats: document.getElementById('final-stats'),
            restartBtn: document.getElementById('restart-btn'),

            // Toast container
            toastContainer: document.getElementById('toast-container')
        };

        // Track population for change detection
        this.lastPopulation = 1000000;

        this.bindEvents();
        this.setupGameCallbacks();
    }

    bindEvents() {
        // Play/Pause
        this.elements.btnPlayPause.addEventListener('click', () => {
            this.togglePlayPause();
        });

        // Reset
        this.elements.btnReset.addEventListener('click', () => {
            this.resetGame();
        });

        // Dehydrate/Rehydrate
        this.elements.btnDehydrate.addEventListener('click', () => {
            this.game.toggleDehydration();
            this.updateDehydrateButton();
        });

        // Speed controls
        this.elements.speedBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const speed = parseFloat(btn.dataset.speed);
                this.setSpeed(speed);

                // Update active state
                this.elements.speedBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
            });
        });

        // Message dismiss
        this.elements.messageBtn.addEventListener('click', () => {
            this.hideMessage();
        });

        // Restart
        this.elements.restartBtn.addEventListener('click', () => {
            this.restartGame();
        });

        // Keyboard controls
        document.addEventListener('keydown', (e) => {
            switch (e.key) {
                case ' ':
                    e.preventDefault();
                    this.togglePlayPause();
                    break;
                case 'd':
                case 'D':
                    this.game.toggleDehydration();
                    this.updateDehydrateButton();
                    break;
                case 'r':
                case 'R':
                    if (e.ctrlKey || e.metaKey) return; // Don't override refresh
                    this.resetGame();
                    break;
            }
        });
    }

    setupGameCallbacks() {
        // Era change callback - use toast, not blocking popup
        this.game.onEraChange = (era) => {
            this.updateEraDisplay(era);
            if (era === 'stable') {
                this.showToast('Stable Era Begins', 'Conditions are favorable. Rehydrate and grow!', 'stable');
            } else {
                this.showToast('CHAOTIC ERA', 'Radiation fluctuating dangerously!', 'chaotic');
            }
        };

        // Game over callback
        this.game.onGameOver = (victory, data) => {
            this.showGameOver(victory, data);
        };

        // Advancement callback
        this.game.onAdvancement = (level) => {
            this.flashAdvancement();
        };

        // Toast callback for non-blocking messages
        this.game.onToast = (title, text, type) => {
            this.showToast(title, text, type);
        };

        // Message callback (for important blocking messages only)
        this.game.onMessage = (title, text) => {
            this.showMessage(title, text);
        };
    }

    togglePlayPause() {
        const isPaused = this.physics.paused;

        if (isPaused) {
            this.physics.setPaused(false);
            this.elements.playPauseIcon.textContent = '❚❚';

            // Start game if not started
            if (!this.game.gameStarted) {
                this.game.start();
            }
        } else {
            this.physics.setPaused(true);
            this.elements.playPauseIcon.textContent = '▶';
        }
    }

    setSpeed(speed) {
        this.physics.setSpeed(speed);
    }

    resetGame() {
        this.physics.reset();
        this.game.reset();
        this.physics.setPaused(true);
        this.elements.playPauseIcon.textContent = '▶';

        // Reset UI
        this.lastPopulation = 1000000;
        this.elements.population.textContent = '1.00M';
        this.elements.population.className = 'value';
        this.elements.eraOverlay.className = 'stable';
        this.elements.eraText.textContent = 'STABLE ERA';
        this.elements.currentEra.className = 'value stable';
        this.elements.currentEra.textContent = 'Stable';
        this.elements.temperatureState.textContent = 'Habitable';
        this.elements.temperatureState.className = 'value habitable';
        this.elements.gameOverOverlay.classList.add('hidden');
        this.updateDehydrateButton();
    }

    restartGame() {
        this.resetGame();
        this.hideGameOver();
        this.togglePlayPause(); // Auto-start
    }

    update() {
        const state = this.game.getState();
        const distances = this.physics.getSunDistances();

        // Update population with color coding
        const popText = this.game.formatPopulation(state.population);
        this.elements.population.textContent = popText;

        // Color code population based on status
        if (state.population < this.lastPopulation * 0.99) {
            // Population dropping - red
            this.elements.population.className = 'value dying';
        } else if (state.population > this.lastPopulation * 1.001) {
            // Population growing - green
            this.elements.population.className = 'value growing';
        } else {
            // Stable
            this.elements.population.className = 'value';
        }

        // Critical population warning
        if (state.population < 100000 && state.population > 0) {
            this.elements.population.className = 'value critical';
        }

        this.lastPopulation = state.population;

        // Update hydration state
        let hydrationText = state.hydrationState.charAt(0).toUpperCase() + state.hydrationState.slice(1);
        this.elements.hydrationState.textContent = hydrationText;

        // Update advancement
        this.elements.advancement.textContent = `Level ${state.advancementLevel}`;

        // Update time
        this.elements.timeElapsed.textContent = `Year ${this.physics.getYear()}`;

        // Update temperature state
        const tempLabels = {
            'freezing': 'FREEZING',
            'cold': 'Cold',
            'habitable': 'Habitable',
            'hot': 'Hot',
            'burning': 'BURNING'
        };
        this.elements.temperatureState.textContent = tempLabels[state.temperatureState] || 'Unknown';
        this.elements.temperatureState.className = `value ${state.temperatureState}`;

        // Update radiation meter
        const radiation = this.physics.getNormalizedRadiation();
        this.elements.radiationFill.style.width = `${radiation * 100}%`;

        // Update hydration progress
        if (state.hydrationState === 'dehydrating' || state.hydrationState === 'rehydrating') {
            this.elements.progressContainer.classList.remove('hidden');
            this.elements.progressLabel.textContent =
                state.hydrationState === 'dehydrating' ? 'Dehydrating...' : 'Rehydrating...';
            this.elements.progressFill.style.width = `${state.hydrationProgress * 100}%`;
        } else {
            this.elements.progressContainer.classList.add('hidden');
        }

        // Update sun distances
        this.elements.sunADist.textContent = distances[0];
        this.elements.sunBDist.textContent = distances[1];
        this.elements.sunCDist.textContent = distances[2];

        // Update dehydrate button state
        this.updateDehydrateButton();
    }

    updateEraDisplay(era) {
        this.elements.eraOverlay.className = era;

        if (era === 'stable') {
            this.elements.eraText.textContent = 'STABLE ERA';
            this.elements.currentEra.className = 'value stable';
            this.elements.currentEra.textContent = 'Stable';
        } else {
            this.elements.eraText.textContent = 'CHAOTIC ERA';
            this.elements.currentEra.className = 'value chaotic';
            this.elements.currentEra.textContent = 'Chaotic';
        }
    }

    updateDehydrateButton() {
        const state = this.game.getState();
        const btn = this.elements.btnDehydrate;

        switch (state.hydrationState) {
            case 'hydrated':
                btn.textContent = 'DEHYDRATE CIVILIZATION';
                btn.classList.remove('rehydrate');
                btn.disabled = false;
                break;
            case 'dehydrating':
                btn.textContent = 'CANCEL DEHYDRATION';
                btn.classList.remove('rehydrate');
                btn.disabled = false;
                break;
            case 'dehydrated':
                btn.textContent = 'REHYDRATE CIVILIZATION';
                btn.classList.add('rehydrate');
                btn.disabled = state.currentEra === 'chaotic';
                break;
            case 'rehydrating':
                btn.textContent = 'CANCEL REHYDRATION';
                btn.classList.add('rehydrate');
                btn.disabled = false;
                break;
        }
    }

    showToast(title, text, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.innerHTML = `
            <div class="toast-title">${title}</div>
            <div class="toast-text">${text}</div>
        `;

        this.elements.toastContainer.appendChild(toast);

        // Remove after animation completes (4 seconds)
        setTimeout(() => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        }, 4000);
    }

    showMessage(title, text) {
        this.elements.messageTitle.textContent = title;
        this.elements.messageText.textContent = text;
        this.elements.messageOverlay.classList.remove('hidden');

        // Pause during message
        this.physics.setPaused(true);
        this.elements.playPauseIcon.textContent = '▶';
    }

    hideMessage() {
        this.elements.messageOverlay.classList.add('hidden');

        // Resume if game is active
        if (this.game.gameStarted && !this.game.gameOver) {
            this.physics.setPaused(false);
            this.elements.playPauseIcon.textContent = '❚❚';
        }
    }

    showGameOver(victory, data) {
        const box = this.elements.gameOverBox;

        if (victory) {
            box.className = 'victory';
        } else {
            box.className = 'defeat';
        }

        this.elements.gameOverTitle.textContent = data.title;
        this.elements.gameOverText.textContent = data.message;

        // Format stats
        const stats = data.stats;
        this.elements.finalStats.innerHTML = `
            <p><strong>Time Survived:</strong> ${Math.floor(stats.totalTime / 10)} Trisolaran years</p>
            <p><strong>Stable Eras:</strong> ${stats.stableEras}</p>
            <p><strong>Chaotic Eras:</strong> ${stats.chaoticEras}</p>
            <p><strong>Dehydrations:</strong> ${stats.dehydrations}</p>
            <p><strong>Peak Population:</strong> ${this.game.formatPopulation(stats.maxPopulation)}</p>
        `;

        this.elements.gameOverOverlay.classList.remove('hidden');
        this.physics.setPaused(true);
        this.elements.playPauseIcon.textContent = '▶';
    }

    hideGameOver() {
        this.elements.gameOverOverlay.classList.add('hidden');
    }

    flashAdvancement() {
        // Visual feedback for level up
        const panel = document.getElementById('ui-panel');
        panel.style.boxShadow = '0 0 50px rgba(100, 255, 150, 0.8)';

        setTimeout(() => {
            panel.style.boxShadow = '0 0 30px rgba(0, 50, 150, 0.3)';
        }, 500);
    }
}

// Export for use in other modules
window.UIController = UIController;
