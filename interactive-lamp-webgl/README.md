# Lumi Studio — Modern Lighting Objects

A premium lighting-store prototype built around a live Three.js product viewer. It retains the original Lumi character lamp and adds five modern lamp designs that can be loaded into the same 3D scene.

## Products

- **Lumi Character Lamp** — original pull-cord character lamp with expression animation.
- **Halo Mushroom** — sculptural opal-inspired table lamp with a brushed champagne base.
- **Forma Arc** — curved champagne-metal ambient lamp with a weighted base.
- **Axis Task Light** — graphite task lamp with satin-brass joints and a focused shade.
- **Nova Portable** — cordless opal-inspired ambient lantern.
- **Linea Bar Light** — minimal linear LED desk light.

The five additional models are generated procedurally with Three.js. Select **View in 3D** on a product card to load the real model into the main viewer. Drag the model to rotate it. Lumi retains its spring-based pull-cord interaction; the other lamps use drag-to-rotate.

## Stack

- Three.js `0.187.0` with `WebGLRenderer` / WebGL 2
- GSAP `3.15.1` for state transitions and the Lumi expression
- Vite `8.4.2`
- Vanilla JavaScript modules and CSS

## Requirements

- Node.js `20.19+` or `22.12+`
- npm
- A browser with WebGL 2 support

## Run locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite, usually `http://localhost:5173/`.

On Windows, `start.bat` checks the Node.js version, installs missing dependencies and starts Vite. On macOS/Linux, run `./start.sh`.

Do not open `index.html` directly with `file://`. This project uses npm module imports and must be served through Vite.

## Production build

```bash
npm run build
npm run preview
```

The deployable static site is generated in `dist/`. Vite is configured with a relative asset base so the build can be hosted from a subdirectory.

## Store prototype behaviour

- Product cards switch the active Three.js model in the main viewer.
- Brightness, colour temperature and shade/body finish controls work on the selected model.
- The product viewer supports mouse/touch drag-to-rotate and keyboard arrow-key rotation. Home resets the view; Space toggles Lumi power when the viewer is focused. Lumi's pull-cord also toggles power.
- The shopping bag counter and subtotal toast are front-end demonstrations only. There is no checkout, inventory, payment or order API connected.
- Product prices are illustrative USD prototype values. Replace them with approved catalogue prices before launch.
- Audio is optional and generated locally with the Web Audio API. The browser audio context is unlocked from the sound button. The original cord pluck is only played for the Lumi pull-cord model.

## Technical notes

- Lamp geometry is procedural; no third-party GLB models or remote product images are required.
- A single shared WebGL renderer displays the selected product, avoiding multiple simultaneous WebGL contexts for each product card.
- The spotlight, target and light cone are parented to the selected product root so they rotate with it in the viewer.
- The Lumi cord uses a damped spring simulation with dynamically updated tube geometry and a larger invisible hit target for touch input.
- Device pixel ratio is capped to reduce GPU load. Reduced-motion preferences are respected.
- A static fallback is shown if WebGL initialization fails.
- The original uploaded HTML, CSS and JS files remain in `legacy-index.html`, `legacy-style.css` and `legacy-script.js` for reference.

## Validation

`npm run check` validates JavaScript syntax plus HTML ID references, product-card references, keyboard/touch/responsive hooks, USD formatting, WHD branding and CSS block balance. A deeper HTML/CSS parse was also run during packaging. A Vite production build and live browser/WebGL interaction test could not be completed in the packaging environment because dependency installation from the npm registry timed out. Run `npm install` and `npm run build` locally before deployment.


## Latest storefront updates

- Product index updates dynamically to `current / total` when a model is selected.
- The viewer supports horizontal and vertical pointer drag rotation with a limited pitch range.
- All product prices are formatted in US dollars (USD).
- Two additional procedural models are included: Nova Portable and Linea Bar Light.
- Footer branding links to [WHD Studio](https://thewhdstudio.com/).
- A custom inline SVG favicon matches the dark and champagne visual identity.

## 3D inspection update

The product viewer now uses fixed world-space studio guides (floor grid, turntable ring and radial degree ticks) so the lamp's movement is visible against a stationary reference. Drag across the viewer to orbit horizontally and tilt vertically. The compass and view-angle readout track the current yaw; use **Reset view** to return to the default angle.

The featured models have received additional structural details: diffuser undersides and inner rims for the glass shades, visible pivot hardware and a secondary tension/cable detail on the adjustable task lamp, a charging port and touch switch on Nova, and a more legible support on Linea. These are still procedural Three.js product studies rather than photorealistic CAD assets.


## Responsive and production handoff notes

### Responsive behavior

- Desktop: editorial controls and the 3D viewer are displayed side by side.
- Wide desktop (above 1050px): editorial controls and the 3D viewer sit side by side.
- Tablet and compact windows (1050px and below): the viewer becomes a full-width first section, with editorial copy and controls below it. This prevents the squeezed, offset viewer layout on tablet-width screens.
- Phones (760px and below): the viewer remains first, controls follow, and product cards stack into a single column.
- Narrow phones: shell margins, control padding, temperature choices and viewer HUD compact without removing key controls.
- Short landscape phones (560px to 760px wide): the experience can return to a side-by-side layout with a shorter 3D stage; narrower landscape devices remain stacked to avoid a cramped viewer.
- Mobile footer: WHD Studio links stack vertically, have touch-friendly hit areas and reserve bottom space for device safe areas/home indicators.
- Coarse-pointer devices receive larger touch targets and a reduced renderer pixel-ratio ceiling. The slider has a larger touch track while retaining a thin visual rail.
- The 3D camera automatically reframes the active product from its bounds on product changes and viewport resizes. Horizontal and vertical pointer deltas are both handled by the orbit controller.

### Source comments

The active JavaScript controller has module documentation and explanatory comments for every top-level function, state group, model factory, interaction flow, audio path, responsive camera fit and resource cleanup. HTML comments identify page landmarks and interaction regions. CSS comments identify theme, layout, controls, viewer, collection, accessibility and responsive layers. Launch scripts are also annotated. `package.json` remains valid JSON and therefore uses the README for configuration explanations rather than unsupported inline comments. The archived `legacy-*` files are preserved unchanged as the original reference implementation.

### Local development

```bash
npm install
npm run dev
```

### Production build

```bash
npm run check
npm run build
npm run preview
```

`npm run check` is dependency-free and can be run before installing the build tools. `npm run build` requires the dependencies installed by `npm install`.

Deploy the generated `dist/` directory to a static host. The Vite base path is relative, so the build can be hosted at a domain root or under a project subpath.

### Important scope and launch checks

- The bag is a front-end demonstration only. No inventory, checkout, payment, order management or customer account backend is connected.
- Product names, descriptions and USD prices are prototype content and must be reviewed before a real commercial launch.
- Test on current Chrome, Edge, Firefox and Safari, plus at least one iOS Safari and Android Chrome device.
- Test WebGL unavailable/context-lost behavior, reduced-motion preference, keyboard-only use, portrait/landscape rotation, and 320px to ultrawide viewport widths.
- Confirm font-loading behavior and provide locally hosted fonts if a third-party font request is not acceptable for the deployment's privacy/performance requirements.
- Run a Lighthouse accessibility/performance audit on the deployed build before publishing.


## Latest responsive layout correction

- The tablet breakpoint was changed from a compressed two-column layout to a full-width viewer-first stack at 1050px and below. The two-column editorial/viewer layout is retained only when the viewport is wider than that threshold.
- The mobile footer now stacks links, adds vertical rhythm, and reserves safe-area padding so the last navigation link does not sit against the bottom edge.
- Page-level horizontal overflow is clipped, layout children are explicitly shrinkable, and the viewer canvas is constrained to its parent width.
- The short-landscape split layout now applies only to devices at least 560px wide. Narrow landscape phones stay in the single-column flow.
- `npm run check` includes explicit checks for the tablet stack, mobile footer safe area, horizontal overflow protection and the landscape breakpoint.
