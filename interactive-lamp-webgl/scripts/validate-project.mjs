/**
 * WHD Studio · Lumi source validator
 *
 * Fast, dependency-free checks for common integration mistakes before a build.
 * This does not replace a browser/WebGL test; it verifies source consistency.
 */
import { readFile } from 'node:fs/promises';

const [html, js, css, packageJsonText] = await Promise.all([
  readFile(new URL('../index.html', import.meta.url), 'utf8'),
  readFile(new URL('../src/main.js', import.meta.url), 'utf8'),
  readFile(new URL('../src/style.css', import.meta.url), 'utf8'),
  readFile(new URL('../package.json', import.meta.url), 'utf8'),
]);
const packageJson = JSON.parse(packageJsonText);
const results = [];

/** Record a validation result and stop with a useful message when it fails. */
function assertCheck(label, condition, details = '') {
  results.push({ label, passed: Boolean(condition) });
  if (!condition) {
    console.error(`FAIL  ${label}${details ? ` · ${details}` : ''}`);
    process.exitCode = 1;
  } else {
    console.log(`PASS  ${label}`);
  }
}

// IDs must be unique because the application uses them as stable UI hooks.
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
const duplicateIds = ids.filter((id, index) => ids.indexOf(id) !== index);
assertCheck('HTML IDs are unique', duplicateIds.length === 0, duplicateIds.join(', '));

// Every direct ID query in the controller must map to an element in the document.
const queriedIds = [...js.matchAll(/document\.querySelector\(['"]#([^'"]+)['"]\)/g)].map((match) => match[1]);
const missingIds = [...new Set(queriedIds)].filter((id) => !ids.includes(id));
assertCheck('JavaScript DOM ID references exist', missingIds.length === 0, missingIds.join(', '));

// Product keys and product-card actions must stay synchronized as the catalogue grows.
const productBlock = js.match(/const PRODUCTS = \{([\s\S]*?)\n\};/);
const productIds = productBlock
  ? [...productBlock[1].matchAll(/^\s{2}([a-z][a-z0-9]*):\s*\{/gm)].map((match) => match[1])
  : [];
const cardProductIds = [
  ...html.matchAll(/data-product-card="([^"]+)"/g),
  ...html.matchAll(/data-view-product="([^"]+)"/g),
  ...html.matchAll(/data-add-product="([^"]+)"/g),
].map((match) => match[1]);
const unknownProductIds = [...new Set(cardProductIds)].filter((id) => !productIds.includes(id));
assertCheck('Product catalogue actions reference known products', productIds.length === 6 && unknownProductIds.length === 0, unknownProductIds.join(', '));

// A viewport meta tag and focusable canvas are required for mobile and keyboard use.
assertCheck('Responsive viewport and safe-area metadata exist', /name="viewport"[^>]*viewport-fit=cover/.test(html));
assertCheck('3D canvas is keyboard focusable and described', /id="lamp-canvas"[^>]*tabindex="0"/.test(html) && /aria-describedby="viewer-instructions"/.test(html));

// Keep pointer interaction, vertical movement, and adaptive camera sizing covered.
assertCheck('Vertical orbit delta is declared', /const deltaY = event\.clientY - orbitLastY;/.test(js));
assertCheck('Adaptive camera framing is enabled', /function fitCameraToActiveProduct\(\)/.test(js) && (js.match(/fitCameraToActiveProduct\(\);/g) || []).length >= 2);
assertCheck('Keyboard rotation and reset controls exist', /case 'ArrowLeft'/.test(js) && /case 'ArrowRight'/.test(js) && /case 'Home'/.test(js));

// Coarse-pointer and short landscape layouts prevent mouse-only sizing assumptions.
assertCheck('Touch target sizing rules exist', /@media \(pointer: coarse\)/.test(css));
assertCheck('Short landscape layout exists and excludes narrow phones', /min-width: 560px\) and \(max-width: 760px\) and \(orientation: landscape\)/.test(css));
assertCheck('Tablet layout becomes a full-width viewer-first stack', /@media \(max-width: 1050px\)[\s\S]*?grid-template-columns: minmax\(0, 1fr\)[\s\S]*?\.stage-panel \{ order: -1; \}/.test(css));
assertCheck('Mobile footer includes bottom safe-area spacing', /\.site-footer \{[\s\S]*?padding: 22px 0 calc\(30px \+ env\(safe-area-inset-bottom\)\)/.test(css));
assertCheck('Horizontal overflow is clipped at page level', /html, body \{ width: 100%; max-width: 100%; overflow-x: clip; \}/.test(css));
assertCheck('Reduced-motion preferences are respected', /prefers-reduced-motion: reduce/.test(css) && /REDUCED_MOTION/.test(js));

// Currency and studio branding must be consistent with the storefront brief.
assertCheck('Prices are formatted as USD', /currency:\s*'USD'/.test(js));
assertCheck('WHD Studio destination is configured', html.includes('https://thewhdstudio.com/'));
assertCheck('Three.js and GSAP are declared dependencies', Boolean(packageJson.dependencies?.three && packageJson.dependencies?.gsap));

// Basic CSS delimiter validation catches accidental unclosed blocks without a parser dependency.
let depth = 0;
let invalidDepth = false;
for (const character of css) {
  if (character === '{') depth += 1;
  if (character === '}') {
    depth -= 1;
    if (depth < 0) invalidDepth = true;
  }
}
assertCheck('CSS blocks are balanced', depth === 0 && !invalidDepth);

const failed = results.filter((result) => !result.passed).length;
console.log(`\n${results.length - failed}/${results.length} project checks passed.`);
if (failed) process.exitCode = 1;
