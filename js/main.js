// Main Entry Point for Three-Body Simulation
// Initializes all components and runs the game loop

class ThreeBodySimulation {
    constructor() {
        this.canvas = document.getElementById('simulation-canvas');
        this.physics = new PhysicsEngine();
        this.renderer = new Renderer(this.canvas);
        this.game = new GameManager(this.physics);
        this.ui = new UIController(this.physics, this.game);

        this.lastTime = 0;
        this.accumulator = 0;
        this.fixedTimeStep = 16; // ~60 FPS physics

        // Start the animation loop
        this.animate = this.animate.bind(this);
        requestAnimationFrame(this.animate);

        console.log('Three-Body Simulation initialized');
        console.log('Press SPACE to start/pause');
        console.log('Press D to toggle dehydration');
        console.log('Press R to reset');
    }

    animate(currentTime) {
        requestAnimationFrame(this.animate);

        // Calculate delta time
        const deltaTime = currentTime - this.lastTime;
        this.lastTime = currentTime;

        // Accumulate time for fixed physics steps
        this.accumulator += deltaTime;

        // Run physics at fixed timestep
        while (this.accumulator >= this.fixedTimeStep) {
            // Multiple physics steps per frame for higher speed settings
            const steps = Math.ceil(this.physics.speedMultiplier);
            for (let i = 0; i < steps; i++) {
                this.physics.step();
                this.game.update(this.physics.timeStep);
            }
            this.accumulator -= this.fixedTimeStep;
        }

        // Render
        this.renderer.render(this.physics, this.game.getState());

        // Update UI
        this.ui.update();
    }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.simulation = new ThreeBodySimulation();
});
