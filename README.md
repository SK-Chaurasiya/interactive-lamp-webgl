# Lumi Studio — Interactive 3D Lighting Catalogue

An interactive Three.js lighting-store prototype built around a single shared WebGL 2 product viewer. It features the original pull-cord **Lumi Character Lamp** alongside five procedurally generated modern lamp designs, real-time lighting and finish controls, optional Web Audio sound effects, and a demo shopping bag drawer.

> **Live Demo:** `https://your-site-name.netlify.app` *(update with your Netlify URL)*  
> **Studio:** [The WHD Studio](https://thewhdstudio.com/)

---

## Features

* **6 Procedural 3D Lamp Models** — No external `.glb`/`.gltf` files required; all geometry is built procedurally with Three.js primitives, PBR materials, and underside diffuser details:
  * `L—001` **Lumi Character Lamp** — Ceramic shade with a damped spring-physics pull-cord and animated expression (`$89`)
  * `L—002` **Halo Mushroom** — Sculpted opal glass dome with brushed champagne base (`$119`)
  * `L—003` **Forma Arc** — Curved cast-aluminium arc with weighted base and power lead detail (`$149`)
  * `L—004` **Axis Task Light** — Articulated graphite task lamp with satin-brass pivot joints and tension link (`$168`)
  * `L—005` **Nova Portable** — Cordless opal lantern with tactile switch, charging port, and indicator (`$138`)
  * `L—006` **Linea Bar Light** — Minimal linear LED bar with downward wash (`$194`)
* **Live 3D Viewer & Orientation HUD** — Drag horizontally/vertically to orbit, track live yaw with the compass and degree readout, and reset the angle with **Reset view** or the `Home` key.
* **Interactive Controls** — Power toggle, brightness slider (`10–100%`), light temperature (`Warm`, `Neutral`, `Cool`), and 7 shade/finish swatches that transition smoothly via GSAP.
* **Synthesized Sound Effects** — Optional switch clicks, rounded tones, and a low pluck for Lumi's pull-cord generated locally with the Web Audio API (no external audio files).
* **Prototype Shopping Bag Drawer** — Slide-out drawer showing selected items, quantity controls (`−` / `+`), remove actions, clear bag, and a demo USD subtotal.
* **Accessibility & Performance Guardrails** — Full keyboard support (arrow keys to rotate, `Home` to reset, `Space`/`Enter` to toggle Lumi), `prefers-reduced-motion` support, capped device pixel ratio on mobile/coarse pointers, adaptive camera framing, and a static CSS fallback if WebGL is unavailable or its context is lost.

---

## Tech Stack

* **3D & Motion:** Three.js `0.187.0` (`WebGLRenderer` / WebGL 2), GSAP `3.15.1`
* **Build & Tooling:** Vite `8.4.2`, Node.js (`^20.19.0 || >=22.12.0`)
* **Frontend:** Vanilla ES modules, semantic HTML5, responsive CSS with safe-area insets

---

## Project Structure 
<br>
interactive-lamp-webgl/ <br>
├── index.html                   # Storefront markup, 6-card collection, and bag drawer <br>
├── src/ <br>
│   ├── main.js                  # Three.js scene, procedural lamps, physics, audio & UI logic <br>
│   └── style.css                # Dark editorial theme, responsive grids & safe-area rules <br>
├── scripts/ <br>
│   └── validate-project.mjs     # Dependency-free source & layout validator <br>
├── vite.config.js               # Relative base path config for static hosting <br>
├── package.json                 # Dependencies and scripts <br>
├── start.bat / start.sh         # Local launch helpers <br>
└── legacy-*                     # Archived original reference files (not part of active build) <br>

---

## Getting Started

Do not open `index.html` directly via `file://`—this project uses ES module imports and should be served through Vite.

```bash
# Install dependencies
npm install

# Run the local development server
npm run dev
