# Orbit Workshop

A two-dimensional gravity workbench with an impulse planner. Compare two trajectories, measure the separation between moving bodies, then try the manoeuvre and reverse it.

[Open the demo](https://ivan-beneda.vezen.chatgpt.site/?p=orbit-workshop&lang=en) · [Slovenská verzia](https://ivan-beneda.vezen.chatgpt.site/?p=orbit-workshop) · [Portfolio source](https://github.com/Ivan-Beneda/portfolio)

![A gravity sandbox with projected trajectories and energy diagnostics](docs/preview.webp)

## A two-minute experiment

1. Choose **Solar system**. Select B02 and open **Δv · Manoeuvre**. The simulation pauses for a forward prediction. Choose B03 as the target.
2. Start with a delay of 0.375, a velocity change of +1.25 in the direction of motion and 0 to the left. The light blue dashed curve is the original trajectory. The solid gold one is the proposal. Drag from the orange diamond or adjust the sliders.
3. The lower plot shows distance to B03. At +0.750 the original separation is approximately 1.015 units and the proposal is 0.321. The two minimum buttons seek independently. The original's smallest sampled distance after the burn is about 0.479 at the +2.000 horizon.
4. Save the [193-sample comparison CSV](docs/manoeuvre.csv). Apply jumps to the impulse and commits the proposed velocity. **Undo burn** restores the pre-plan state even after some playback. A new edit, reset, import or reload clears that in-memory checkpoint.

![Comparison of original and proposed trajectories with sampled distances](docs/manoeuvre.webp)

[Binary system](docs/binary.webp) · [Touch controls](docs/phone.webp) · [Slovak phone planner](docs/pilot.webp)

## Try it

- Start the binary or triangular system and press **Run**. Pause to edit the selected body's mass and velocity. Select a body by clicking it or choosing its number, then enable **Track body** to centre the view on it.
- Drag through empty space to launch a new particle. The arrow shows the velocity vector. **Fit** brings the bodies into view. **Barycentre** subtracts their centre of mass and bulk velocity.
- Step once, reverse time and step once more. Export the state as JSON, a PNG or a CSV with the next 385 samples per body, starting at the present.

With focus on the sky, use ← or → to select a body, Space to play or pause, the period key to step, M to plan and Escape to leave the planner or cancel a drag. Use F to fit and + or − to zoom. **+ Body** and the X, Y, Vx, Vy fields also let you place a body without dragging. X points right, Y points up. All states and files stay on the device.

## How it works

The [physics module](src/physics.ts) applies a symmetric kick–drift–kick leapfrog step. Pairs exchange equal and opposite impulses. The potential and force share a softening length of 0.085. One internal step spans 1/384 model time unit, and the step button advances six internal steps. Playback speed changes the number of steps.

The dashed paths run the same integrator on a copy. Editing a body establishes a new reference energy. The plot displays percentage change relative to the magnitude of the reference energy with a small denominator floor. L is angular momentum about the origin. Tests check conservation of linear and angular momentum, long binary energy drift, forecast agreement, reversal and export.

### What the manoeuvre changes

The [planner](src/planner.ts) advances two copies of the entire system. They remain identical through the instant of the burn. At that point the second copy receives one velocity change on the selected body. The along axis uses that body's current velocity in the simulation's inertial frame. The left axis is perpendicular in the plane. At rest the reference axis defaults to +X. The target moves under gravity in both copies. Applying a change can alter the target's path as well.

The comparison CSV includes time, the two identifiers, a burn flag, impulse components and the two pairs of positions and distances. Samples are 1/96 apart and span two time units. The displayed minima consider the burn instant through the final sample. An encounter between samples can be missed. These values are centre-to-centre distances in model units. Neither the displayed radii nor the point-mass approximation describe collisions.

The [planner tests](tests/planner.test.mjs) compare every proposed sample against the integration after a commit, check the unchanged baseline and verify the components and timing in the exported data. [Browser tests](tests/browser.mjs) exercise real downloads, touch movement, keyboard, reset, invalid imports, one-body and fourteen-body states. The [star field](src/space.js) uses a seeded, layered dust texture generated once per viewport change.

### References checked on 18 December 2026

- [poliastro's manoeuvre API](https://docs.poliastro.space/en/stable/autoapi/poliastro/maneuver/index.html) and the [GMAT impulsive burn reference](https://documentation.help/GMAT/ImpulsiveBurn.html) describe timed delta-v manoeuvres and the importance of specifying a coordinate frame. This model uses a single impulse in two dimensions.
- [JPL's Geometry Finder guide](https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/req/gf.html) describes event-search resolution and missed extrema. The workbench reports the minimum of the stated samples.
- [NASA's trajectory chapter](https://science.nasa.gov/learn/basics-of-space-flight/chapter4-1/) illustrates how motion relative to a target can differ from motion in an inertial frame.

## Run locally

Use Node.js 24 or newer. From the repository root run

```sh
npm ci
npm run check
npm test
npm start
```

Open [English](http://127.0.0.1:4173/) or [Slovak](http://127.0.0.1:4173/?lang=sk). Set `PORT` to choose another local port. Run `npm run build` for the static client in `dist/`.

For browser tests run `npx playwright install chromium` then `npm run test:browser`, or set `CHANNEL=msedge` when Edge is installed. Deploy the whole `dist/` directory, including the Space Grotesk and IBM Plex Mono licence notices.

## Scope

The model uses dimensionless units with G = 1, up to 14 point masses and a fixed step. Display radii are illustrative. Bodies can overlap. Close encounters can accumulate large numerical errors. These are synthetic systems for experimenting with game physics.

Part of Ivan Beneda’s December 2026 portfolio, developed with AI assistance.
