# Orbit Workshop

A two-dimensional gravity workbench. Drag a velocity vector, change the mass of a body, reverse time and inspect the separation between a prediction and a recorded orbit.

[Open the demo](https://ivan-beneda.vezen.chatgpt.site/?p=orbit-workshop&lang=en) · [Slovenská verzia](https://ivan-beneda.vezen.chatgpt.site/?p=orbit-workshop) · [Portfolio source](https://github.com/Ivan-Beneda/portfolio)

![A gravity sandbox with projected trajectories and energy diagnostics](docs/preview.webp)

## Try it

- Start the binary or triangular system and press **Run**. Pause to edit the selected body's mass and velocity. Select a body by clicking it or choosing its number, then enable **Track body** to centre the view on it.
- Drag through empty space to launch a new particle. The arrow shows the velocity vector. **Fit** brings the bodies into view. **Barycentre** subtracts their centre of mass and bulk velocity.
- Step once, reverse time and step once more. Export the state as JSON, a PNG or a CSV with the next 385 samples per body, starting at the present.

## How it works

The [physics module](src/physics.ts) applies a symmetric kick–drift–kick leapfrog step. Pairs exchange equal and opposite impulses. The potential and force share a softening length of 0.085. One internal step spans 1/384 model time unit, and the step button advances six internal steps. Playback speed changes the number of steps.

The dashed paths run the same integrator on a copy. Editing a body establishes a new reference energy. The plot displays percentage change relative to the magnitude of the reference energy with a small denominator floor. L is angular momentum about the origin. Tests check conservation of linear and angular momentum, long binary energy drift, forecast agreement, reversal and export.

## Run locally

Use Node.js 24 or newer. From the repository root run

```sh
npm ci
npm run check
npm test
npm start
```

Open [English](http://127.0.0.1:4173/) or [Slovak](http://127.0.0.1:4173/?lang=sk). Set `PORT` to choose another local port. Run `npm run build` for the static client in `dist/`.

## Scope

The model uses dimensionless units with G = 1, up to 14 point masses and a fixed step. Display radii are illustrative. Bodies can overlap. Close encounters can accumulate large numerical errors. These are synthetic systems for experimenting with game physics.

Part of Ivan Beneda’s December 2026 portfolio, developed with AI assistance.
