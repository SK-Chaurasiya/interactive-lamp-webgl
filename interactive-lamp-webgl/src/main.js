/**
 * WHD Studio · Lumi interactive lighting catalogue
 *
 * Main application controller for the Three.js product viewer, lamp controls,
 * pull-cord physics, accessible UI state, sound feedback and prototype bag.
 * Product geometry is procedural so the project does not rely on external 3D files.
 */
import * as THREE from "three";
import { gsap } from "gsap";
import "./style.css";

// Cache the DOM elements once; the animation loop never queries the document.
const canvas = document.querySelector("#lamp-canvas");
const viewport = document.querySelector("#stage-viewport");
const fallback = document.querySelector("#webgl-fallback");
const powerButton = document.querySelector("#power-toggle");
const powerButtonLabel = document.querySelector("#power-button-label");
const powerStateLabel = document.querySelector("#power-state");
const sceneStatusText = document.querySelector("#scene-status-text");
const statusIndicator = document.querySelector("#status-indicator");
const brightnessInput = document.querySelector("#brightness");
const brightnessValue = document.querySelector("#brightness-value");
const soundButton = document.querySelector("#sound-toggle");
const soundToggleLabel = document.querySelector("#sound-toggle-label");
const soundToggleState = document.querySelector("#sound-toggle-state");
const soundDescription = document.querySelector("#sound-description");
const resetButton = document.querySelector("#reset-button");
const introDescription = document.querySelector("#intro-description");
const stageDragNote = document.querySelector("#stage-drag-note");
const activeProductCode = document.querySelector("#active-product-code");
const activeProductName = document.querySelector("#active-product-name");
const activeProductMeta = document.querySelector("#active-product-meta");
const activeProductPrice = document.querySelector("#active-product-price");
const featuredAddButton = document.querySelector("#featured-add-to-bag");
const stageCaptionCode = document.querySelector("#stage-caption-code");
const stageProductMark = document.querySelector("#stage-product-mark");
const stageInteractionLabel = document.querySelector(
  "#stage-interaction-label"
);
const interactionHint = document.querySelector("#interaction-hint");
const bagButton = document.querySelector("#bag-button");
const bagCountLabel = document.querySelector("#bag-count");
const bagDrawer = document.querySelector("#bag-drawer");
const bagCloseButton = document.querySelector("#bag-close-button");
const bagClearButton = document.querySelector("#bag-clear-button");
const bagItemsContainer = document.querySelector("#bag-items");
const bagSubtotalLabel = document.querySelector("#bag-subtotal");
const commerceToast = document.querySelector("#commerce-toast");
const rotationReadout = document.querySelector("#rotation-readout");
const compassNeedle = document.querySelector("#compass-needle");
const viewerOrientation = document.querySelector("#viewer-orientation");
const viewerReset = document.querySelector("#viewer-reset");

// Respect the operating-system motion preference throughout GSAP transitions.
const REDUCED_MOTION = window.matchMedia(
  "(prefers-reduced-motion: reduce)"
).matches;
const DEFAULTS = {
  brightness: 72,
  shade: "#D6A16D",
  temperature: "warm"
};

const TEMPERATURES = {
  warm: "#FFBD73",
  neutral: "#FFE8C1",
  cool: "#C3D9FF"
};

// Single source of truth for lamp power, sound and user-selected appearance.
const state = {
  isOn: false,
  soundEnabled: false,
  brightness: DEFAULTS.brightness,
  temperature: DEFAULTS.temperature,
  shade: DEFAULTS.shade,
  lightLevel: 0
};

let renderer;
let scene;
let camera;
let lampRoot;
let lampHead;
let shadeMaterial;
let bulbMaterial;
let lampLight;
let coneMaterial;
let eyes = [];
let mouthSmile;
let mouthOpen;
let tongue;
let cordMesh;
let cordKnob;
let cordGeometry;
let dragPlane;
let isDragging = false;
let dragPointerId = null;
let maxPullDistance = 0;
let lastBlinkAt = 0;
let nextBlinkDelay = 3.8;
let audioContext = null;
let audioClickBuffer = null;
let rafId = 0;
let contextLost = false;
let interactionHandlersBound = false;
let sceneReady = false;
let resizeObserver = null;
let usesWindowResize = false;
let lightCone = null;
let activeProductId = "lumi";
let isOrbiting = false;
let userRotated = false;
let orbitPointerId = null;
let orbitLastX = 0;
let orbitLastY = 0;
let hasOrbitMoved = false;
let toastTimeout = 0;
const cart = new Map();
const productModels = {};
// Reusable bounds and vectors keep responsive camera fitting allocation-free.
const activeCameraTarget = new THREE.Vector3();
const activeModelBounds = new THREE.Box3();
const activeModelSphere = new THREE.Sphere();
const defaultCameraDirection = new THREE.Vector3(3.3, 1.78, 7.8).normalize();

// Product metadata drives the product selector, viewer labels, price and light placement.
const PRODUCTS = {
  lumi: {
    id: "lumi",
    code: "L—001",
    name: "Lumi Character Lamp",
    meta: "Ceramic shade · warm dimmable LED",
    price: 89,
    description: "A characterful ceramic companion with a tactile pull-cord.",
    defaultShade: "#D6A16D",
    lightPosition: [0, 2.36, 0.12],
    lightTarget: [0, 0, 0],
    conePosition: [0, 1.16, 0.12],
    coneScale: [1, 1, 1],
    hasCord: true,
    viewerTargetY: 1.55
  },
  halo: {
    id: "halo",
    code: "L—002",
    name: "Halo Mushroom",
    meta: "Opal glass · brushed champagne",
    price: 119,
    description: "A sculpted opal diffuser with a quiet, warm presence.",
    defaultShade: "#E7E1D4",
    lightPosition: [0, 1.95, 0.05],
    lightTarget: [0, 0.05, 0],
    conePosition: [0, 1.0, 0.05],
    coneScale: [0.9, 0.9, 0.9],
    hasCord: false,
    viewerTargetY: 1.18
  },
  arc: {
    id: "arc",
    code: "L—003",
    name: "Forma Arc",
    meta: "Cast aluminium · champagne finish",
    price: 149,
    description: "An architectural curve balanced by a weighted metal base.",
    defaultShade: "#D9D0BF",
    lightPosition: [1.08, 1.88, 0.1],
    lightTarget: [1.1, 0.12, 0],
    conePosition: [1.08, 1.0, 0.1],
    coneScale: [0.85, 0.85, 0.85],
    hasCord: false,
    viewerTargetY: 1.12
  },
  axis: {
    id: "axis",
    code: "L—004",
    name: "Axis Task Light",
    meta: "Graphite alloy · satin brass details",
    price: 168,
    description: "Quietly engineered movement for focused work and reading.",
    defaultShade: "#45524E",
    lightPosition: [0.68, 1.9, 0.15],
    lightTarget: [0.7, 0.05, 0],
    conePosition: [0.68, 1.0, 0.12],
    coneScale: [0.78, 0.9, 0.78],
    hasCord: false,
    viewerTargetY: 1.25
  },
  nova: {
    id: "nova",
    code: "L—005",
    name: "Nova Portable",
    meta: "Rechargeable · satin champagne aluminium",
    price: 138,
    description:
      "A cordless ambient light with a soft diffused crown, made to move from desk to bedside.",
    defaultShade: "#D9D0BF",
    lightPosition: [0, 1.7, 0],
    lightTarget: [0, 0.05, 0],
    conePosition: [0, 0.92, 0],
    coneScale: [0.72, 0.7, 0.72],
    hasCord: false,
    viewerTargetY: 1.05
  },
  linea: {
    id: "linea",
    code: "L—006",
    name: "Linea Bar Light",
    meta: "Linear LED · brushed graphite and brass",
    price: 194,
    description:
      "A clean architectural bar light with a precise, downward wash for focused spaces.",
    defaultShade: "#AAB6B0",
    lightPosition: [0, 1.85, 0],
    lightTarget: [0, 0.05, 0],
    conePosition: [0, 0.95, 0],
    coneScale: [1.15, 0.8, 0.8],
    hasCord: false,
    viewerTargetY: 1.02
  }
};

// Reusable vectors and curve state keep pointer/physics updates out of the garbage collector.
const cordAnchor = new THREE.Vector3(-0.55, 2.57, 0.94);
const cordRest = new THREE.Vector3(-0.66, 1.67, 0.94);
const cordEnd = cordRest.clone();
const cordVelocity = new THREE.Vector3();
const dragTarget = new THREE.Vector3();
const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();
const tempVector = new THREE.Vector3();
const tempColor = new THREE.Color();
const lightColorState = { r: 1, g: 1, b: 1 };
const dragOffset = new THREE.Vector3();
const dragStartPoint = new THREE.Vector3();
const cordControl = new THREE.Vector3();
const cordCurve = new THREE.QuadraticBezierCurve3(
  cordAnchor.clone(),
  new THREE.Vector3(),
  cordRest.clone()
);
const cordPoint = new THREE.Vector3();
const cordTangent = new THREE.Vector3();
const cordNormal = new THREE.Vector3();
const cordBinormal = new THREE.Vector3();
const cordRadial = new THREE.Vector3();
const cordVertex = new THREE.Vector3();
const cordReference = new THREE.Vector3(0, 0, 1);
const CORD_TUBE_SEGMENTS = 24;
const CORD_RADIAL_SEGMENTS = 8;
const CORD_RADIUS = 0.022;
const CORD_RING = Array.from(
  { length: CORD_RADIAL_SEGMENTS + 1 },
  (_, index) => {
    const angle = (index / CORD_RADIAL_SEGMENTS) * Math.PI * 2;
    return { cosine: Math.cos(angle), sine: Math.sin(angle) };
  }
);

/** Reveal the CSS fallback when WebGL cannot initialize or its context is lost. */
function showFallback(message) {
  fallback.hidden = false;
  if (message) {
    const description = fallback.querySelector("span");
    if (description) description.textContent = message;
  }
  canvas.setAttribute("aria-hidden", "true");
}

/** Keep all visible and assistive-technology power labels in sync. */
function setUiPower(isOn) {
  powerButton.setAttribute("aria-pressed", String(isOn));
  powerButton.setAttribute(
    "aria-label",
    isOn ? "Turn lamp off" : "Turn lamp on"
  );
  powerButtonLabel.textContent = isOn ? "Turn off" : "Turn on";
  powerStateLabel.textContent = isOn ? "Currently on" : "Currently off";
  sceneStatusText.textContent = `${(PRODUCTS[activeProductId]?.name || "LUMI").toUpperCase()} IS ${isOn ? "ON" : "OFF"}`;
  statusIndicator.classList.toggle("is-on", isOn);
}

/** Update both the range control's visual fill and its accessible output. */
function setBrightnessFill(value) {
  const percent = Number(value);
  brightnessInput.style.background = `linear-gradient(to right, #d5a477 0%, #d5a477 ${percent}%, rgba(216,226,217,.18) ${percent}%, rgba(216,226,217,.18) 100%) center / 100% 4px no-repeat`;
  brightnessValue.value = `${percent}%`;
  brightnessValue.textContent = `${percent}%`;
}

/** Reflect browser audio availability and the user's sound preference in the UI. */
function updateSoundControl(message, unavailable = false) {
  soundButton.setAttribute("aria-pressed", String(state.soundEnabled));
  soundButton.classList.toggle("is-enabled", state.soundEnabled);
  soundButton.disabled = unavailable;
  soundToggleLabel.textContent = unavailable
    ? "Unavailable"
    : state.soundEnabled
      ? "Mute sound"
      : "Enable sound";
  soundToggleState.textContent = unavailable
    ? "N/A"
    : state.soundEnabled
      ? "ON"
      : "OFF";
  const soundDetail = PRODUCTS[activeProductId]?.hasCord
    ? "switch clicks and cord response"
    : "soft switch and interaction feedback";
  soundDescription.textContent =
    message ||
    (state.soundEnabled
      ? `Sound ready · ${soundDetail}`
      : `Optional ${soundDetail}`);
}

/** Create one shared Web Audio context; browsers may keep it suspended until a gesture. */
function getAudioContext() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;

  if (!audioContext) {
    try {
      audioContext = new AudioContextClass({ latencyHint: "interactive" });
    } catch {
      audioContext = new AudioContextClass();
    }
    audioContext.addEventListener("statechange", () => {
      if (
        audioContext &&
        audioContext.state !== "running" &&
        state.soundEnabled
      ) {
        state.soundEnabled = false;
        updateSoundControl(
          "Audio paused by the browser · tap Enable sound to resume"
        );
      }
    });
  }
  return audioContext;
}

/** Build and cache a short noise sample used as the tactile mechanical switch transient. */
function getSwitchNoiseBuffer(context) {
  if (audioClickBuffer) return audioClickBuffer;

  const sampleCount = Math.max(1, Math.floor(context.sampleRate * 0.055));
  audioClickBuffer = context.createBuffer(1, sampleCount, context.sampleRate);
  const samples = audioClickBuffer.getChannelData(0);
  for (let index = 0; index < sampleCount; index += 1) {
    const progress = index / sampleCount;
    const envelope = Math.pow(1 - progress, 3.2);
    samples[index] = (Math.random() * 2 - 1) * envelope;
  }
  return audioClickBuffer;
}

/** Play locally synthesized switch/cord feedback only after sound has been enabled. */
function playToggleSound(isOn) {
  if (!state.soundEnabled || !audioContext || audioContext.state !== "running")
    return;

  try {
    const context = audioContext;
    const now = context.currentTime;

    const click = context.createBufferSource();
    const clickFilter = context.createBiquadFilter();
    const clickGain = context.createGain();
    click.buffer = getSwitchNoiseBuffer(context);
    clickFilter.type = "bandpass";
    clickFilter.frequency.setValueAtTime(isOn ? 1550 : 1120, now);
    clickFilter.Q.setValueAtTime(0.85, now);
    clickGain.gain.setValueAtTime(0.0001, now);
    clickGain.gain.exponentialRampToValueAtTime(0.075, now + 0.003);
    clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.052);
    click.connect(clickFilter);
    clickFilter.connect(clickGain);
    clickGain.connect(context.destination);
    click.start(now);
    click.stop(now + 0.06);

    const tone = context.createOscillator();
    const toneGain = context.createGain();
    tone.type = "sine";
    tone.frequency.setValueAtTime(isOn ? 470 : 410, now + 0.008);
    tone.frequency.exponentialRampToValueAtTime(isOn ? 660 : 285, now + 0.145);
    toneGain.gain.setValueAtTime(0.0001, now);
    toneGain.gain.exponentialRampToValueAtTime(0.026, now + 0.018);
    toneGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
    tone.connect(toneGain);
    toneGain.connect(context.destination);
    tone.start(now);
    tone.stop(now + 0.2);

    if (PRODUCTS[activeProductId]?.hasCord) {
      const pluck = context.createOscillator();
      const pluckGain = context.createGain();
      pluck.type = "triangle";
      pluck.frequency.setValueAtTime(isOn ? 148 : 132, now + 0.006);
      pluck.frequency.exponentialRampToValueAtTime(
        isOn ? 116 : 94,
        now + 0.085
      );
      pluckGain.gain.setValueAtTime(0.0001, now);
      pluckGain.gain.exponentialRampToValueAtTime(0.014, now + 0.008);
      pluckGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.105);
      pluck.connect(pluckGain);
      pluckGain.connect(context.destination);
      pluck.start(now);
      pluck.stop(now + 0.12);
    }
  } catch (error) {
    console.warn("Lumi sound effect could not be played:", error);
    state.soundEnabled = false;
    updateSoundControl("Sound could not start · tap Enable sound to try again");
  }
}

/** Resume audio directly from the user's button gesture to satisfy autoplay policies. */
async function enableSoundFromGesture() {
  try {
    const context = getAudioContext();
    if (!context) {
      updateSoundControl("This browser does not support Web Audio", true);
      return;
    }

    if (context.state !== "running") await context.resume();
    if (context.state !== "running")
      throw new Error(`Audio context state: ${context.state}`);

    state.soundEnabled = true;
    updateSoundControl();
    playToggleSound(state.isOn);
  } catch (error) {
    console.warn("Lumi audio could not be enabled:", error);
    state.soundEnabled = false;
    updateSoundControl("Audio was blocked · tap Enable sound again");
  }
}

/** Apply the animated state value to the physical spotlight, bulb and light cone. */
function applyLight() {
  if (!lampLight || !bulbMaterial || !coneMaterial) return;
  lampLight.intensity = state.lightLevel * 70;
  bulbMaterial.emissiveIntensity = state.lightLevel * 2.8;
  coneMaterial.opacity = state.lightLevel * 0.075;
}

/** Transition the current lamp between on/off states and animate its expression/light. */
function setPower(nextState, { animate = true, playSound = true } = {}) {
  const next = Boolean(nextState);
  const changed = next !== state.isOn;
  state.isOn = next;
  setUiPower(next);

  if (playSound && changed) playToggleSound(next);

  if (lampHead && activeProductId === "lumi") {
    gsap.killTweensOf(lampHead.rotation);
    gsap.to(lampHead.rotation, {
      z: next ? -0.025 : 0,
      duration: animate && !REDUCED_MOTION ? 0.6 : 0.01,
      ease: "elastic.out(1, 0.55)"
    });
  }

  if (eyes.length) {
    eyes.forEach((eye) => {
      gsap.killTweensOf(eye.scale);
      gsap.to(eye.scale, {
        y: next ? 1.32 : 0.83,
        duration: animate && !REDUCED_MOTION ? 0.36 : 0.01,
        ease: "back.out(2)"
      });
    });
  }

  if (mouthSmile && mouthOpen) {
    gsap.to(mouthSmile.material, {
      opacity: next ? 0 : 1,
      duration: animate && !REDUCED_MOTION ? 0.22 : 0.01
    });
    gsap.to(mouthOpen.scale, {
      x: next ? 1 : 0.01,
      y: next ? 1 : 0.01,
      duration: animate && !REDUCED_MOTION ? 0.32 : 0.01,
      ease: "back.out(2)"
    });
    if (tongue)
      gsap.to(tongue.scale, {
        x: next ? 1 : 0.01,
        y: next ? 1 : 0.01,
        duration: animate && !REDUCED_MOTION ? 0.25 : 0.01
      });
  }

  const targetLevel = next ? state.brightness / 100 : 0;
  gsap.killTweensOf(state);
  gsap.to(state, {
    lightLevel: targetLevel,
    duration: animate && !REDUCED_MOTION ? 1.15 : 0.01,
    ease: "power2.inOut",
    onUpdate: applyLight
  });
}

/** Change the emitted light colour without rebuilding the Three.js scene. */
function setTemperature(name) {
  if (!TEMPERATURES[name]) return;
  state.temperature = name;
  document.querySelectorAll("[data-temperature]").forEach((button) => {
    const active = button.dataset.temperature === name;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });

  if (!lampLight) return;
  tempColor.set(TEMPERATURES[name]);
  gsap.killTweensOf(lightColorState);
  gsap.to(lightColorState, {
    r: tempColor.r,
    g: tempColor.g,
    b: tempColor.b,
    duration: REDUCED_MOTION ? 0.01 : 0.65,
    ease: "power2.out",
    onUpdate: () => {
      lampLight.color.setRGB(
        lightColorState.r,
        lightColorState.g,
        lightColorState.b
      );
      bulbMaterial.emissive.setRGB(
        lightColorState.r,
        lightColorState.g,
        lightColorState.b
      );
      coneMaterial.color.setRGB(
        lightColorState.r,
        lightColorState.g,
        lightColorState.b
      );
    }
  });
}

/** Apply a selected finish to the active product's editable shade/diffuser material. */
function setShade(hex) {
  state.shade = hex;
  document.querySelectorAll("[data-shade]").forEach((button) => {
    const active = button.dataset.shade.toUpperCase() === hex.toUpperCase();
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  if (shadeMaterial) {
    tempColor.set(hex);
    gsap.killTweensOf(shadeMaterial.color);
    gsap.to(shadeMaterial.color, {
      r: tempColor.r,
      g: tempColor.g,
      b: tempColor.b,
      duration: REDUCED_MOTION ? 0.01 : 0.55,
      ease: "power2.out"
    });
  }
}

/** Standardized physically based material helper for the procedural product models. */
function createMaterial(color, roughness = 0.45, metalness = 0.1) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

/** Add a configured mesh to a product group and return it for later customization. */
function addMesh(parent, geometry, material, position, options = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(position[0], position[1], position[2]);
  if (options.rotation) mesh.rotation.set(...options.rotation);
  if (options.scale) mesh.scale.set(...options.scale);
  mesh.castShadow = options.castShadow ?? true;
  mesh.receiveShadow = options.receiveShadow ?? false;
  parent.add(mesh);
  return mesh;
}

/** Create the emissive material shared by a product's light source. */
function createBulb(color = "#FFF0D1") {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: "#FFBD73",
    emissiveIntensity: 0,
    roughness: 0.2,
    metalness: 0
  });
}

/** Build a cylinder between two 3D points; used for angled lamp arms and supports. */
function addCylinderBetween(
  parent,
  start,
  end,
  radius,
  material,
  radialSegments = 24
) {
  const a = new THREE.Vector3(...start);
  const b = new THREE.Vector3(...end);
  const direction = new THREE.Vector3().subVectors(b, a);
  const length = direction.length();
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, length, radialSegments),
    material
  );
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    direction.normalize()
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** Build a smooth tube through control points for curved stems and cable details. */
function addTubeBetween(
  parent,
  points,
  radius,
  material,
  tubularSegments = 36
) {
  const curve = new THREE.CatmullRomCurve3(
    points.map((point) => new THREE.Vector3(...point))
  );
  const tube = new THREE.Mesh(
    new THREE.TubeGeometry(curve, tubularSegments, radius, 10, false),
    material
  );
  tube.castShadow = true;
  tube.receiveShadow = true;
  parent.add(tube);
  return tube;
}

/** Add a thin underside diffuser so the viewer can inspect the lamp's lower opening. */
function addFaceDownDiffuser(parent, radius, y, material) {
  const diffuser = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 64),
    material
  );
  diffuser.rotation.x = Math.PI / 2;
  diffuser.position.set(0, y, 0);
  diffuser.material.side = THREE.DoubleSide;
  diffuser.castShadow = false;
  diffuser.receiveShadow = true;
  parent.add(diffuser);
  return diffuser;
}

/** Keep the degree readout and compass needle synchronized with the product's yaw. */
function updateViewerOrientation() {
  if (!lampRoot || !rotationReadout || !compassNeedle) return;
  const degrees =
    ((THREE.MathUtils.radToDeg(lampRoot.rotation.y) % 360) + 360) % 360;
  rotationReadout.textContent = `${String(Math.round(degrees)).padStart(3, "0")}°`;
  compassNeedle.style.transform = `translateX(-50%) rotate(${-degrees}deg)`;
  viewerOrientation?.classList.toggle("is-active", userRotated);
}

/**
 * Reframes the active model after product changes or viewport resizes.
 * The narrower horizontal/vertical field of view controls the fit so tall phone
 * screens and wide desktop screens both keep the complete product visible.
 */
function fitCameraToActiveProduct() {
  if (!camera || !lampRoot || !viewport) return;

  lampRoot.updateWorldMatrix(true, true);
  activeModelBounds.setFromObject(lampRoot);
  activeModelBounds.getBoundingSphere(activeModelSphere);

  const verticalFov = THREE.MathUtils.degToRad(camera.fov);
  const horizontalFov =
    2 * Math.atan(Math.tan(verticalFov / 2) * camera.aspect);
  const limitingFov = Math.max(
    THREE.MathUtils.degToRad(10),
    Math.min(verticalFov, horizontalFov)
  );
  const fitDistance = Math.max(
    5.2,
    (activeModelSphere.radius * 1.2) / Math.sin(limitingFov / 2)
  );

  activeCameraTarget.copy(activeModelSphere.center);
  camera.position
    .copy(activeCameraTarget)
    .addScaledVector(defaultCameraDirection, fitDistance);
  camera.near = Math.max(0.05, fitDistance / 120);
  camera.far = Math.max(80, fitDistance * 8);
  camera.lookAt(activeCameraTarget);
  camera.updateProjectionMatrix();
}

/** Animate the active model back to its neutral product-photography angle. */
function resetViewerRotation() {
  if (!lampRoot) return;
  isOrbiting = false;
  canvas.classList.remove("is-dragging", "is-orbiting");
  gsap.killTweensOf(lampRoot.rotation);
  gsap.to(lampRoot.rotation, {
    x: 0,
    y: 0,
    z: 0,
    duration: REDUCED_MOTION ? 0.01 : 0.55,
    ease: "power3.out",
    onUpdate: updateViewerOrientation,
    onComplete: () => {
      userRotated = false;
      updateViewerOrientation();
    }
  });
}

/** Register one procedural model and the materials/parts controlled by the UI. */
function registerProductModel(id, root, modelOptions = {}) {
  productModels[id] = {
    root,
    shadeMaterial: modelOptions.shadeMaterial,
    bulbMaterial: modelOptions.bulbMaterial,
    head: modelOptions.head || null,
    hasCord: Boolean(modelOptions.hasCord)
  };
  root.visible = id === "lumi";
  scene.add(root);
  return productModels[id];
}

/** Build the Halo mushroom lamp from reusable Three.js primitives and PBR materials. */
function createHaloModel() {
  const root = new THREE.Group();
  const ceramic = createMaterial(PRODUCTS.halo.defaultShade, 0.22, 0.04);
  const opal = new THREE.MeshStandardMaterial({
    color: "#F3F0E7",
    roughness: 0.2,
    metalness: 0.02,
    emissive: "#FFF0D8",
    emissiveIntensity: 0.025,
    side: THREE.DoubleSide
  });
  const champagne = createMaterial("#B6A17D", 0.23, 0.84);
  const dark = createMaterial("#343B38", 0.34, 0.76);
  addMesh(
    root,
    new THREE.CylinderGeometry(0.5, 0.56, 0.16, 72),
    champagne,
    [0, 0.1, 0]
  );
  addMesh(
    root,
    new THREE.CylinderGeometry(0.43, 0.5, 0.045, 72),
    dark,
    [0, 0.015, 0]
  );
  addMesh(
    root,
    new THREE.TorusGeometry(0.43, 0.016, 10, 72),
    champagne,
    [0, 0.19, 0],
    { rotation: [Math.PI / 2, 0, 0] }
  );
  addMesh(
    root,
    new THREE.CylinderGeometry(0.115, 0.14, 1.45, 48),
    champagne,
    [0, 0.93, 0]
  );
  addMesh(
    root,
    new THREE.CylinderGeometry(0.16, 0.18, 0.09, 48),
    dark,
    [0, 1.65, 0]
  );
  addMesh(
    root,
    new THREE.TorusGeometry(0.18, 0.014, 10, 48),
    champagne,
    [0, 1.695, 0],
    { rotation: [Math.PI / 2, 0, 0] }
  );
  addMesh(
    root,
    new THREE.SphereGeometry(0.86, 72, 48, 0, Math.PI * 2, 0, Math.PI / 2),
    ceramic,
    [0, 1.76, 0],
    { scale: [1, 0.82, 1] }
  );
  addMesh(
    root,
    new THREE.TorusGeometry(0.855, 0.03, 12, 88),
    champagne,
    [0, 1.765, 0],
    { rotation: [Math.PI / 2, 0, 0] }
  );
  addFaceDownDiffuser(root, 0.79, 1.748, opal);
  addMesh(
    root,
    new THREE.TorusGeometry(0.25, 0.018, 10, 48),
    dark,
    [0, 1.72, 0],
    { rotation: [Math.PI / 2, 0, 0] }
  );
  const bulbMaterial = createBulb("#FFF7E7");
  addMesh(
    root,
    new THREE.SphereGeometry(0.16, 36, 28),
    bulbMaterial,
    [0, 1.58, 0],
    { castShadow: false }
  );
  registerProductModel("halo", root, { shadeMaterial: ceramic, bulbMaterial });
}

/** Build the Forma arc lamp, including its curved support, joints and angled shade. */
function createArcModel() {
  const root = new THREE.Group();
  const champagne = createMaterial("#C0AB85", 0.22, 0.84);
  const dark = createMaterial("#3A4440", 0.32, 0.74);
  const shade = createMaterial(PRODUCTS.arc.defaultShade, 0.24, 0.24);
  const inner = new THREE.MeshStandardMaterial({
    color: "#E4D9C4",
    roughness: 0.44,
    metalness: 0.06,
    emissive: "#E8D7B8",
    emissiveIntensity: 0.08,
    side: THREE.DoubleSide
  });
  addMesh(
    root,
    new THREE.CylinderGeometry(0.55, 0.62, 0.18, 72),
    dark,
    [0, 0.1, 0]
  );
  addMesh(
    root,
    new THREE.CylinderGeometry(0.48, 0.55, 0.055, 72),
    champagne,
    [0, 0.02, 0]
  );
  addMesh(
    root,
    new THREE.TorusGeometry(0.47, 0.016, 10, 72),
    champagne,
    [0, 0.2, 0],
    { rotation: [Math.PI / 2, 0, 0] }
  );
  const arcPoints = [
    [0, 0.18, 0],
    [0.03, 0.78, 0],
    [0.18, 1.3, 0],
    [0.52, 1.72, 0],
    [0.92, 1.95, 0],
    [1.18, 1.98, 0]
  ];
  const arcCurve = new THREE.CatmullRomCurve3(
    arcPoints.map((point) => new THREE.Vector3(...point))
  );
  const arcTube = new THREE.Mesh(
    new THREE.TubeGeometry(arcCurve, 88, 0.075, 18, false),
    champagne
  );
  arcTube.castShadow = true;
  arcTube.receiveShadow = true;
  root.add(arcTube);
  const cablePoints = arcPoints.map(([x, y, z]) => [x - 0.07, y, z + 0.055]);
  addTubeBetween(root, cablePoints, 0.012, dark, 72);
  addMesh(root, new THREE.SphereGeometry(0.145, 32, 24), dark, [1.17, 1.99, 0]);
  addMesh(
    root,
    new THREE.TorusGeometry(0.12, 0.018, 10, 40),
    champagne,
    [1.17, 1.99, 0.09]
  );
  const head = new THREE.Group();
  head.position.set(1.17, 1.99, 0);
  head.rotation.z = -0.28;
  root.add(head);
  addMesh(
    head,
    new THREE.CylinderGeometry(0.2, 0.55, 0.43, 72, 1, true),
    shade,
    [0, -0.23, 0]
  );
  addMesh(
    head,
    new THREE.CylinderGeometry(0.185, 0.515, 0.39, 56, 1, true),
    inner,
    [0, -0.23, 0],
    { castShadow: false }
  );
  addMesh(
    head,
    new THREE.TorusGeometry(0.54, 0.026, 12, 76),
    champagne,
    [0, -0.44, 0],
    { rotation: [Math.PI / 2, 0, 0] }
  );
  addFaceDownDiffuser(head, 0.49, -0.438, inner);
  const bulbMaterial = createBulb("#FFF1D8");
  addMesh(
    head,
    new THREE.SphereGeometry(0.16, 32, 24),
    bulbMaterial,
    [0, -0.54, 0],
    { castShadow: false }
  );
  registerProductModel("arc", root, {
    shadeMaterial: shade,
    bulbMaterial,
    head
  });
}

/** Build the articulated Axis task light with visible mechanical joints. */
function createAxisModel() {
  const root = new THREE.Group();
  const graphite = createMaterial("#46534E", 0.25, 0.8);
  const brass = createMaterial("#C2A477", 0.2, 0.86);
  const shade = createMaterial(PRODUCTS.axis.defaultShade, 0.28, 0.58);
  const inner = new THREE.MeshStandardMaterial({
    color: "#DAD8C9",
    roughness: 0.42,
    metalness: 0.08,
    emissive: "#FFE2B1",
    emissiveIntensity: 0.07,
    side: THREE.DoubleSide
  });
  addMesh(
    root,
    new THREE.CylinderGeometry(0.53, 0.6, 0.17, 72),
    graphite,
    [0, 0.1, 0]
  );
  addMesh(
    root,
    new THREE.CylinderGeometry(0.44, 0.53, 0.045, 72),
    brass,
    [0, 0.015, 0]
  );
  addMesh(
    root,
    new THREE.TorusGeometry(0.46, 0.016, 10, 72),
    brass,
    [0, 0.19, 0],
    { rotation: [Math.PI / 2, 0, 0] }
  );
  addMesh(
    root,
    new THREE.CylinderGeometry(0.105, 0.12, 0.12, 40),
    graphite,
    [0, 0.25, 0]
  );
  addCylinderBetween(root, [0, 0.22, 0], [0, 1.25, 0], 0.085, graphite, 36);
  addMesh(root, new THREE.SphereGeometry(0.15, 36, 28), brass, [0, 1.26, 0]);
  addMesh(
    root,
    new THREE.TorusGeometry(0.115, 0.018, 10, 40),
    graphite,
    [0, 1.26, 0.115]
  );
  addMesh(
    root,
    new THREE.CylinderGeometry(0.052, 0.052, 0.1, 28),
    brass,
    [0, 1.26, 0.145],
    { rotation: [Math.PI / 2, 0, 0] }
  );
  addCylinderBetween(root, [0, 1.27, 0], [0.73, 2.05, 0], 0.073, graphite, 32);
  addCylinderBetween(
    root,
    [0.07, 1.32, 0.055],
    [0.68, 1.96, 0.055],
    0.024,
    brass,
    20
  );
  addTubeBetween(
    root,
    [
      [0.02, 1.31, 0.09],
      [0.25, 1.52, 0.09],
      [0.49, 1.77, 0.09],
      [0.72, 2.02, 0.09]
    ],
    0.009,
    createMaterial("#202A27", 0.42, 0.22),
    34
  );
  addMesh(root, new THREE.SphereGeometry(0.15, 36, 28), brass, [0.73, 2.05, 0]);
  addMesh(
    root,
    new THREE.TorusGeometry(0.115, 0.018, 10, 40),
    graphite,
    [0.73, 2.05, 0.12]
  );
  const head = new THREE.Group();
  head.position.set(0.73, 2.05, 0);
  head.rotation.z = -0.36;
  root.add(head);
  addMesh(
    head,
    new THREE.CylinderGeometry(0.18, 0.42, 0.38, 64, 1, true),
    shade,
    [0, -0.21, 0]
  );
  addMesh(
    head,
    new THREE.CylinderGeometry(0.16, 0.39, 0.34, 48, 1, true),
    inner,
    [0, -0.21, 0],
    { castShadow: false }
  );
  addMesh(
    head,
    new THREE.TorusGeometry(0.41, 0.025, 12, 68),
    brass,
    [0, -0.4, 0],
    { rotation: [Math.PI / 2, 0, 0] }
  );
  addFaceDownDiffuser(head, 0.37, -0.398, inner);
  const bulbMaterial = createBulb("#FFF2D9");
  addMesh(
    head,
    new THREE.SphereGeometry(0.14, 32, 24),
    bulbMaterial,
    [0, -0.48, 0],
    { castShadow: false }
  );
  registerProductModel("axis", root, {
    shadeMaterial: shade,
    bulbMaterial,
    head
  });
}

/** Build the cordless Nova lamp, including its switch, charging port and indicator. */
function createNovaModel() {
  const root = new THREE.Group();
  const body = createMaterial("#B9A98D", 0.22, 0.78);
  const dark = createMaterial("#303A36", 0.28, 0.74);
  const brass = createMaterial("#C6A77B", 0.22, 0.84);
  const diffuser = new THREE.MeshStandardMaterial({
    color: "#F2EBDD",
    roughness: 0.18,
    metalness: 0.02,
    emissive: "#FFE4B8",
    emissiveIntensity: 0.035,
    side: THREE.DoubleSide
  });
  addMesh(
    root,
    new THREE.CylinderGeometry(0.42, 0.48, 0.14, 64),
    dark,
    [0, 0.09, 0]
  );
  addMesh(
    root,
    new THREE.CylinderGeometry(0.34, 0.4, 0.035, 64),
    body,
    [0, 0.18, 0]
  );
  addMesh(
    root,
    new THREE.CylinderGeometry(0.3, 0.34, 0.76, 64),
    body,
    [0, 0.57, 0]
  );
  addMesh(
    root,
    new THREE.TorusGeometry(0.31, 0.025, 10, 64),
    dark,
    [0, 0.96, 0],
    { rotation: [Math.PI / 2, 0, 0] }
  );
  addMesh(
    root,
    new THREE.SphereGeometry(0.36, 56, 36, 0, Math.PI * 2, 0, Math.PI / 2),
    diffuser,
    [0, 0.98, 0],
    { scale: [1, 0.82, 1] }
  );
  addFaceDownDiffuser(root, 0.32, 0.975, diffuser);
  addMesh(
    root,
    new THREE.CylinderGeometry(0.072, 0.072, 0.025, 40),
    dark,
    [0.2, 0.205, 0.1]
  );
  addMesh(
    root,
    new THREE.CylinderGeometry(0.043, 0.043, 0.012, 40),
    brass,
    [0.2, 0.224, 0.1]
  );
  addMesh(
    root,
    new THREE.BoxGeometry(0.12, 0.038, 0.018),
    dark,
    [0, 0.38, 0.337]
  );
  addMesh(
    root,
    new THREE.BoxGeometry(0.07, 0.012, 0.008),
    brass,
    [0, 0.38, 0.349]
  );
  const indicator = new THREE.MeshBasicMaterial({ color: "#E9C18D" });
  addMesh(
    root,
    new THREE.SphereGeometry(0.012, 12, 10),
    indicator,
    [0.11, 0.27, 0.325],
    { castShadow: false }
  );
  const bulbMaterial = createBulb("#FFF3DE");
  addMesh(
    root,
    new THREE.SphereGeometry(0.12, 28, 22),
    bulbMaterial,
    [0, 0.88, 0],
    { castShadow: false }
  );
  root.scale.setScalar(1.32);
  registerProductModel("nova", root, { shadeMaterial: diffuser, bulbMaterial });
}

/** Build the Linea linear lamp with its support post, pivot and LED bar. */
function createLineaModel() {
  const root = new THREE.Group();
  const graphite = createMaterial("#52615A", 0.25, 0.82);
  const alloy = createMaterial("#AEB7AB", 0.23, 0.78);
  const brass = createMaterial("#C0A078", 0.2, 0.86);
  const diffuser = new THREE.MeshStandardMaterial({
    color: "#E9E1D0",
    roughness: 0.24,
    metalness: 0.12,
    emissive: "#FFE4B9",
    emissiveIntensity: 0.04,
    side: THREE.DoubleSide
  });
  addMesh(
    root,
    new THREE.CylinderGeometry(0.48, 0.55, 0.16, 64),
    graphite,
    [0, 0.09, 0]
  );
  addMesh(
    root,
    new THREE.CylinderGeometry(0.39, 0.48, 0.04, 64),
    brass,
    [0, 0.19, 0]
  );
  addCylinderBetween(root, [-0.12, 0.2, 0], [-0.12, 1.62, 0], 0.067, alloy, 28);
  addMesh(
    root,
    new THREE.CylinderGeometry(0.1, 0.1, 0.1, 36),
    graphite,
    [-0.12, 1.58, 0]
  );
  addMesh(
    root,
    new THREE.SphereGeometry(0.125, 32, 24),
    brass,
    [-0.12, 1.65, 0]
  );
  addMesh(
    root,
    new THREE.TorusGeometry(0.095, 0.015, 10, 36),
    graphite,
    [-0.12, 1.65, 0.105]
  );
  const head = new THREE.Group();
  head.position.set(0.02, 1.74, 0);
  root.add(head);
  addMesh(head, new THREE.BoxGeometry(1.7, 0.15, 0.25), graphite, [0, 0, 0]);
  addMesh(
    head,
    new THREE.BoxGeometry(1.62, 0.045, 0.2),
    diffuser,
    [0, -0.095, 0]
  );
  addMesh(head, new THREE.BoxGeometry(1.48, 0.02, 0.13), brass, [0, 0.085, 0]);
  const bulbMaterial = createBulb("#FFF1D7");
  addMesh(
    head,
    new THREE.BoxGeometry(1.42, 0.035, 0.1),
    bulbMaterial,
    [0, -0.12, 0],
    { castShadow: false }
  );
  addMesh(head, new THREE.SphereGeometry(0.07, 24, 18), brass, [0, 0.02, 0.13]);
  registerProductModel("linea", root, {
    shadeMaterial: diffuser,
    bulbMaterial,
    head
  });
}

/** Register every catalogue model once during scene setup. */
function createAdditionalLamps() {
  createHaloModel();
  createArcModel();
  createAxisModel();
  createNovaModel();
  createLineaModel();
}

/** Format all catalogue prices consistently as whole-dollar USD values. */
function formatPrice(price) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0
  }).format(Number(price));
}

/** Render the interactive bag drawer items and demo subtotal. */
function renderBagDrawer() {
  if (!bagItemsContainer || !bagSubtotalLabel) return;
  if (!cart.size) {
    bagItemsContainer.innerHTML =
      '<p class="bag-empty">Your bag is empty · explore the lighting collection below.</p>';
    bagSubtotalLabel.textContent = formatPrice(0);
    return;
  }

  let subtotal = 0;
  bagItemsContainer.innerHTML = [...cart.entries()]
    .map(([id, quantity]) => {
      const product = PRODUCTS[id];
      const lineTotal = product.price * quantity;
      subtotal += lineTotal;
      return `
        <div class="bag-item" data-bag-id="${id}">
          <div class="bag-item-info">
            <strong>${product.name}</strong>
            <span>${product.code} · ${formatPrice(lineTotal)}</span>
          </div>
          <div class="bag-item-actions">
            <button type="button" class="bag-qty-btn" data-qty-delta="-1" data-product-id="${id}" aria-label="Decrease quantity of ${product.name}">−</button>
            <span class="bag-qty-value">${quantity}</span>
            <button type="button" class="bag-qty-btn" data-qty-delta="1" data-product-id="${id}" aria-label="Increase quantity of ${product.name}">+</button>
            <button type="button" class="bag-remove-btn" data-remove-id="${id}" aria-label="Remove ${product.name}">×</button>
          </div>
        </div>
      `;
    })
    .join("");

  bagSubtotalLabel.textContent = formatPrice(subtotal);
}

/** Recalculate the bag quantity, update drawer contents, and keep ARIA attributes accurate. */
function updateBagCount() {
  const count = [...cart.values()].reduce(
    (total, quantity) => total + quantity,
    0
  );
  bagCountLabel.textContent = String(count);
  bagButton.setAttribute(
    "aria-label",
    `Open shopping bag, ${count} ${count === 1 ? "item" : "items"}`
  );
  renderBagDrawer();
}

/** Toggle visibility of the interactive bag drawer. */
function setBagOpen(open) {
  if (!bagDrawer) return;
  const nextOpen = Boolean(open);
  bagDrawer.hidden = !nextOpen;
  bagButton.setAttribute("aria-expanded", String(nextOpen));
}

/** Announce lightweight prototype-cart feedback without interrupting the user. */
function showCommerceToast(message) {
  commerceToast.textContent = message;
  commerceToast.hidden = false;
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => {
    commerceToast.hidden = true;
  }, 2400);
}

/** Prototype cart action: increment a product quantity and announce the result. */
function addToBag(productId) {
  const product = PRODUCTS[productId];
  if (!product) return;
  cart.set(productId, (cart.get(productId) || 0) + 1);
  updateBagCount();
  showCommerceToast(
    `${product.name} added to demo bag · ${formatPrice(product.price)}`
  );
}

/** Select a catalogue product and synchronize the model, camera, controls and copy. */
function selectProduct(productId, { scrollToViewer = false } = {}) {
  const product = PRODUCTS[productId];
  const model = productModels[productId];
  if (!product || !model) return;

  activeProductId = productId;
  Object.entries(productModels).forEach(([id, entry]) => {
    entry.root.visible = id === productId;
  });
  lampRoot = model.root;
  lampHead = model.head;
  shadeMaterial = model.shadeMaterial;
  bulbMaterial = model.bulbMaterial;
  eyes = model.eyes || [];
  mouthSmile = model.mouthSmile || null;
  mouthOpen = model.mouthOpen || null;
  tongue = model.tongue || null;

  if (lampLight) {
    if (lampLight.parent !== lampRoot) lampRoot.add(lampLight);
    if (lampLight.target.parent !== lampRoot) lampRoot.add(lampLight.target);
    lampLight.position.set(...product.lightPosition);
    lampLight.target.position.set(...product.lightTarget);
  }
  if (lightCone) {
    if (lightCone.parent !== lampRoot) lampRoot.add(lightCone);
    lightCone.position.set(...product.conePosition);
    lightCone.scale.set(...product.coneScale);
  }

  const showCord = product.hasCord;
  if (cordMesh) cordMesh.visible = showCord;
  if (cordKnob) cordKnob.visible = showCord;
  if (showCord) {
    cordEnd.copy(cordRest);
    cordVelocity.set(0, 0, 0);
    updateCordGeometry();
  }
  lampRoot.rotation.set(0, 0, 0);
  userRotated = false;
  fitCameraToActiveProduct();
  updateViewerOrientation();
  const productOrder = Object.keys(PRODUCTS);
  const productNumber = productOrder.indexOf(productId) + 1;
  const productTotal = productOrder.length;
  document.querySelector(".panel-index").textContent =
    `${String(productNumber).padStart(2, "0")} / ${String(productTotal).padStart(2, "0")}`;
  setShade(product.defaultShade);
  setTemperature(state.temperature);
  setUiPower(state.isOn);
  setPower(state.isOn, { animate: false, playSound: false });

  activeProductCode.textContent = product.code;
  activeProductName.textContent = product.name;
  activeProductMeta.textContent = product.meta;
  activeProductPrice.textContent = formatPrice(product.price);
  featuredAddButton.dataset.addProduct = productId;
  stageCaptionCode.textContent = `FORM STUDY / ${product.code}`;
  stageProductMark.innerHTML = `${product.name.toUpperCase()}<br />${product.code} / STUDIO EDITION`;
  stageInteractionLabel.textContent = showCord
    ? "DRAG CORD TO SWITCH · DRAG SCENE TO ROTATE"
    : "DRAG TO ROTATE · EXPLORE THE FORM";
  stageDragNote.innerHTML = showCord
    ? '<span aria-hidden="true">↕</span> DRAG THE CORD'
    : '<span aria-hidden="true">↔</span> DRAG TO ROTATE';
  interactionHint.hidden = !showCord;
  introDescription.textContent = product.description;
  canvas.setAttribute(
    "aria-label",
    showCord
      ? "A 3D character lamp. Drag its pull-cord to switch it on or off, or drag the scene to rotate."
      : `A 3D ${product.name}. Drag the scene to rotate the product.`
  );

  document.querySelectorAll("[data-product-card]").forEach((card) => {
    const active = card.dataset.productCard === productId;
    card.classList.toggle("is-selected", active);
    const viewButton = card.querySelector("[data-view-product]");
    if (viewButton) viewButton.setAttribute("aria-pressed", String(active));
  });

  if (scrollToViewer) {
    document.querySelector(".stage-panel").scrollIntoView({
      behavior: REDUCED_MOTION ? "auto" : "smooth",
      block: "center"
    });
  }
}

/** Assemble the Three.js scene, studio guides, lighting and all selectable models. */
function createLamp() {
  scene = new THREE.Scene();
  scene.background = null;
  scene.fog = new THREE.Fog("#202c29", 10, 24);

  camera = new THREE.PerspectiveCamera(35, 1, 0.1, 60);
  camera.position.set(3.3, 3.5, 7.8);
  camera.lookAt(0, 1.72, 0);

  lampRoot = new THREE.Group();
  scene.add(lampRoot);

  const ceramic = createMaterial("#D6A16D", 0.3, 0.16);
  shadeMaterial = ceramic;
  const innerCeramic = createMaterial("#49382B", 0.58, 0.05);
  const brushedMetal = createMaterial("#87928A", 0.28, 0.72);
  const darkMetal = createMaterial("#424E48", 0.38, 0.78);
  const rubber = createMaterial("#252E2C", 0.76, 0.05);

  addMesh(
    lampRoot,
    new THREE.CylinderGeometry(0.56, 0.66, 0.18, 64),
    brushedMetal,
    [0, 0.12, 0]
  );
  addMesh(
    lampRoot,
    new THREE.CylinderGeometry(0.47, 0.56, 0.07, 64),
    darkMetal,
    [0, 0.025, 0]
  );
  addMesh(
    lampRoot,
    new THREE.TorusGeometry(0.52, 0.018, 10, 64),
    createMaterial("#B6B7A9", 0.24, 0.8),
    [0, 0.205, 0],
    { rotation: [Math.PI / 2, 0, 0] }
  );
  addMesh(
    lampRoot,
    new THREE.CylinderGeometry(0.115, 0.14, 2.42, 32),
    brushedMetal,
    [0, 1.405, 0]
  );
  addMesh(
    lampRoot,
    new THREE.TorusGeometry(0.145, 0.024, 10, 32),
    darkMetal,
    [0, 2.58, 0],
    { rotation: [Math.PI / 2, 0, 0] }
  );
  addMesh(
    lampRoot,
    new THREE.SphereGeometry(0.18, 24, 18),
    brushedMetal,
    [0, 2.59, 0],
    { scale: [1, 0.72, 1] }
  );

  lampHead = new THREE.Group();
  lampHead.position.set(0, 2.59, 0);
  lampRoot.add(lampHead);

  const shadeHeight = 0.82;
  const shadeTop = 0.48;
  const shadeBottom = 1.08;
  addMesh(
    lampHead,
    new THREE.CylinderGeometry(shadeTop, shadeBottom, shadeHeight, 80, 1, true),
    shadeMaterial,
    [0, shadeHeight / 2, 0],
    { castShadow: true }
  );
  addMesh(
    lampHead,
    new THREE.CylinderGeometry(
      shadeTop * 0.96,
      shadeBottom * 0.94,
      shadeHeight * 0.94,
      64,
      1,
      true
    ),
    innerCeramic,
    [0, shadeHeight / 2 - 0.005, 0],
    { castShadow: false }
  );
  addMesh(
    lampHead,
    new THREE.TorusGeometry(shadeBottom - 0.01, 0.027, 12, 80),
    brushedMetal,
    [0, 0.018, 0],
    { rotation: [Math.PI / 2, 0, 0] }
  );
  addMesh(
    lampHead,
    new THREE.TorusGeometry(shadeTop, 0.018, 10, 64),
    darkMetal,
    [0, shadeHeight - 0.005, 0],
    { rotation: [Math.PI / 2, 0, 0] }
  );
  addMesh(
    lampHead,
    new THREE.CylinderGeometry(0.19, 0.23, 0.08, 40),
    darkMetal,
    [0, shadeHeight + 0.015, 0]
  );

  const bulbHousing = createMaterial("#D8D4C9", 0.28, 0.12);
  addMesh(
    lampHead,
    new THREE.CylinderGeometry(0.085, 0.085, 0.15, 24),
    bulbHousing,
    [0, -0.06, 0]
  );
  bulbMaterial = new THREE.MeshStandardMaterial({
    color: "#FFF0D1",
    emissive: "#FFBD73",
    emissiveIntensity: 0,
    roughness: 0.23,
    metalness: 0
  });
  addMesh(
    lampHead,
    new THREE.SphereGeometry(0.19, 32, 24),
    bulbMaterial,
    [0, -0.23, 0],
    { castShadow: false }
  );
  const filamentMaterial = new THREE.MeshBasicMaterial({ color: "#FFE2A8" });
  const filament = addMesh(
    lampHead,
    new THREE.CylinderGeometry(0.012, 0.012, 0.13, 8),
    filamentMaterial,
    [0, -0.23, 0],
    { castShadow: false }
  );
  filament.rotation.z = Math.PI / 2;

  coneMaterial = new THREE.MeshBasicMaterial({
    color: "#FFBD73",
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  lightCone = addMesh(
    scene,
    new THREE.ConeGeometry(1.45, 2.4, 48, 1, true),
    coneMaterial,
    [0, 1.16, 0.12],
    { castShadow: false }
  );
  lightCone.renderOrder = 2;

  lampLight = new THREE.SpotLight("#FFBD73", 0, 9, 0.54, 0.62, 2);
  lampLight.position.set(0, 2.36, 0.12);
  lampLight.target.position.set(0, 0, 0);
  lampLight.castShadow = true;
  lampLight.shadow.mapSize.set(768, 768);
  lampLight.shadow.radius = 5;
  lampLight.shadow.camera.near = 0.1;
  lampLight.shadow.camera.far = 9;
  lampLight.shadow.bias = -0.0002;
  scene.add(lampLight, lampLight.target);

  const shadeRadiusAt = (y) =>
    THREE.MathUtils.lerp(
      shadeBottom,
      shadeTop,
      THREE.MathUtils.clamp(y / shadeHeight, 0, 1)
    );
  const frontSurfaceZ = (x, y, offset = 0.018) => {
    const radius = shadeRadiusAt(y);
    return Math.sqrt(Math.max(0, radius * radius - x * x)) + offset;
  };

  const eyeMaterial = new THREE.MeshStandardMaterial({
    color: "#17201E",
    roughness: 0.35,
    metalness: 0.05
  });
  [-0.3, 0.3].forEach((x) => {
    const eye = new THREE.Group();
    const eyeY = 0.34;
    const eyeZ = frontSurfaceZ(x, eyeY);
    eye.position.set(x, eyeY, eyeZ);
    lampHead.add(eye);

    const eyeOffsets = [
      [-0.105, 0],
      [-0.055, 0.047],
      [0, 0.055],
      [0.055, 0.047],
      [0.105, 0]
    ];
    const eyeCurve = new THREE.CatmullRomCurve3(
      eyeOffsets.map(
        ([dx, dy]) =>
          new THREE.Vector3(dx, dy, frontSurfaceZ(x + dx, eyeY + dy) - eyeZ)
      )
    );
    eye.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(eyeCurve, 16, 0.016, 8, false),
        eyeMaterial
      )
    );
    eyes.push(eye);
  });

  const smilePoints = [
    [-0.105, 0.12],
    [-0.055, 0.075],
    [0, 0.065],
    [0.055, 0.075],
    [0.105, 0.12]
  ].map(([x, y]) => new THREE.Vector3(x, y, frontSurfaceZ(x, y, 0.016)));
  mouthSmile = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(smilePoints),
      16,
      0.014,
      8,
      false
    ),
    new THREE.MeshBasicMaterial({
      color: "#30211C",
      transparent: true,
      opacity: 1
    })
  );
  lampHead.add(mouthSmile);

  const makeConformingEllipse = (
    centerX,
    centerY,
    radiusX,
    radiusY,
    offset,
    segments = 36
  ) => {
    const centerZ = frontSurfaceZ(centerX, centerY, offset);
    const geometry = new THREE.CircleGeometry(1, segments);
    const positions = geometry.getAttribute("position");
    for (let i = 0; i < positions.count; i += 1) {
      const localX = positions.getX(i) * radiusX;
      const localY = positions.getY(i) * radiusY;
      const surfaceZ = frontSurfaceZ(
        centerX + localX,
        centerY + localY,
        offset
      );
      positions.setXYZ(i, localX, localY, surfaceZ - centerZ);
    }
    positions.needsUpdate = true;
    geometry.computeVertexNormals();
    return { geometry, centerZ };
  };

  const mouthSurface = makeConformingEllipse(0, 0.12, 0.105, 0.068, 0.012, 40);
  const mouthGroup = new THREE.Group();
  mouthGroup.position.set(0, 0.12, mouthSurface.centerZ);
  lampHead.add(mouthGroup);
  mouthOpen = new THREE.Mesh(
    mouthSurface.geometry,
    new THREE.MeshBasicMaterial({ color: "#241A19", side: THREE.DoubleSide })
  );
  mouthOpen.scale.set(1, 0.01, 1);
  mouthGroup.add(mouthOpen);

  const tongueSurface = makeConformingEllipse(
    0.025,
    0.078,
    0.044,
    0.023,
    0.018,
    28
  );
  const tongueGroup = new THREE.Group();
  tongueGroup.position.set(0.025, 0.078, tongueSurface.centerZ);
  lampHead.add(tongueGroup);
  tongue = new THREE.Mesh(
    tongueSurface.geometry,
    new THREE.MeshBasicMaterial({ color: "#D96F62", side: THREE.DoubleSide })
  );
  tongue.scale.set(0.01, 0.01, 1);
  tongueGroup.add(tongue);

  scene.add(new THREE.HemisphereLight("#DCE6E0", "#18211F", 1.2));
  const keyLight = new THREE.DirectionalLight("#E2E9DF", 2.0);
  keyLight.position.set(-3.5, 6.5, 4.5);
  keyLight.castShadow = false;
  scene.add(keyLight);

  const floorMaterial = new THREE.MeshStandardMaterial({
    color: "#25312D",
    roughness: 0.82,
    metalness: 0.05
  });
  const floor = addMesh(
    scene,
    new THREE.PlaneGeometry(100, 100),
    floorMaterial,
    [0, -0.025, 0],
    {
      rotation: [-Math.PI / 2, 0, 0],
      receiveShadow: true,
      castShadow: false
    }
  );
  floor.rotation.x = -Math.PI / 2;

  const groundingRing = addMesh(
    scene,
    new THREE.TorusGeometry(1.5, 0.009, 8, 120),
    new THREE.MeshBasicMaterial({
      color: "#8D9F91",
      transparent: true,
      opacity: 0.28,
      depthWrite: false
    }),
    [0, -0.006, 0],
    { rotation: [Math.PI / 2, 0, 0], castShadow: false }
  );
  groundingRing.scale.set(1.18, 1, 0.82);
  addMesh(
    scene,
    new THREE.TorusGeometry(1.12, 0.006, 6, 120),
    new THREE.MeshBasicMaterial({
      color: "#D2B18A",
      transparent: true,
      opacity: 0.12,
      depthWrite: false
    }),
    [0, -0.004, 0],
    { rotation: [Math.PI / 2, 0, 0], castShadow: false }
  );

  const floorGrid = new THREE.GridHelper(8, 32, "#9AAC9E", "#73867B");
  floorGrid.position.y = -0.018;
  const gridMaterials = Array.isArray(floorGrid.material)
    ? floorGrid.material
    : [floorGrid.material];
  gridMaterials.forEach((material) => {
    material.transparent = true;
    material.opacity = 0.105;
    material.depthWrite = false;
  });
  scene.add(floorGrid);

  const tickPositions = [];
  const tickRadius = 1.72;
  for (let index = 0; index < 48; index += 1) {
    const angle = (index / 48) * Math.PI * 2;
    const major = index % 4 === 0;
    const innerRadius = tickRadius - (major ? 0.11 : 0.055);
    tickPositions.push(
      Math.cos(angle) * innerRadius,
      -0.011,
      Math.sin(angle) * innerRadius,
      Math.cos(angle) * tickRadius,
      -0.011,
      Math.sin(angle) * tickRadius
    );
  }
  const tickGeometry = new THREE.BufferGeometry();
  tickGeometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(tickPositions, 3)
  );
  scene.add(
    new THREE.LineSegments(
      tickGeometry,
      new THREE.LineBasicMaterial({
        color: "#C6A27B",
        transparent: true,
        opacity: 0.34,
        depthWrite: false
      })
    )
  );

  const wallGridPositions = [];
  for (let x = -5; x <= 5; x += 0.5)
    wallGridPositions.push(x, 0.15, -3.6, x, 5.5, -3.6);
  for (let y = 0.5; y <= 5.5; y += 0.5)
    wallGridPositions.push(-5, y, -3.6, 5, y, -3.6);
  const wallGridGeometry = new THREE.BufferGeometry();
  wallGridGeometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(wallGridPositions, 3)
  );
  scene.add(
    new THREE.LineSegments(
      wallGridGeometry,
      new THREE.LineBasicMaterial({
        color: "#9AAC9E",
        transparent: true,
        opacity: 0.07,
        depthWrite: false
      })
    )
  );

  createCord(rubber, brushedMetal);
  productModels.lumi = {
    root: lampRoot,
    shadeMaterial,
    bulbMaterial,
    head: lampHead,
    hasCord: true,
    eyes,
    mouthSmile,
    mouthOpen,
    tongue
  };
  lampRoot.visible = true;

  createAdditionalLamps();
  setShade(DEFAULTS.shade);
  setTemperature(DEFAULTS.temperature);
  applyLight();
  selectProduct("lumi");
}

/** Create a dynamic tube mesh and generous invisible hit target for touch users. */
function createCord(cordMaterial, metalMaterial) {
  const vertexCount = (CORD_TUBE_SEGMENTS + 1) * (CORD_RADIAL_SEGMENTS + 1);
  const positions = new Float32Array(vertexCount * 3);
  const indices = [];

  for (let i = 0; i <= CORD_TUBE_SEGMENTS; i += 1) {
    for (let j = 0; j <= CORD_RADIAL_SEGMENTS; j += 1) {
      const current = i * (CORD_RADIAL_SEGMENTS + 1) + j;
      if (i < CORD_TUBE_SEGMENTS && j < CORD_RADIAL_SEGMENTS) {
        const next = current + CORD_RADIAL_SEGMENTS + 1;
        indices.push(current, current + 1, next, next, current + 1, next + 1);
      }
    }
  }

  cordGeometry = new THREE.BufferGeometry();
  cordGeometry.setAttribute(
    "position",
    new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage)
  );
  cordGeometry.setIndex(indices);
  cordMesh = new THREE.Mesh(cordGeometry, cordMaterial);
  cordMesh.frustumCulled = false;
  lampRoot.add(cordMesh);

  cordKnob = new THREE.Group();
  lampRoot.add(cordKnob);
  addMesh(
    cordKnob,
    new THREE.SphereGeometry(0.105, 24, 18),
    createMaterial("#D6A16D", 0.3, 0.25),
    [0, 0, 0],
    { scale: [0.86, 1.18, 0.86] }
  );
  addMesh(
    cordKnob,
    new THREE.CylinderGeometry(0.047, 0.047, 0.07, 20),
    metalMaterial,
    [0, 0.105, 0]
  );
  addMesh(
    cordKnob,
    new THREE.SphereGeometry(0.028, 16, 12),
    metalMaterial,
    [0, 0.15, 0],
    { scale: [1, 0.65, 1] }
  );

  const hitArea = new THREE.Mesh(
    new THREE.SphereGeometry(0.245, 16, 12),
    new THREE.MeshBasicMaterial({
      color: "#FFFFFF",
      transparent: true,
      opacity: 0,
      colorWrite: false,
      depthWrite: false
    })
  );
  hitArea.name = "cord-hit-area";
  hitArea.frustumCulled = false;
  cordKnob.add(hitArea);

  updateCordGeometry();
}

/** Rebuild cord vertices in-place from the current quadratic Bézier centreline. */
function updateCordGeometry() {
  if (!cordGeometry || !cordKnob) return;

  cordControl.copy(cordAnchor).add(cordEnd).multiplyScalar(0.5);
  cordControl.x += (cordEnd.x - cordAnchor.x) * 0.12;
  cordControl.y -= Math.min(0.17, cordAnchor.distanceTo(cordEnd) * 0.1);
  cordControl.z += 0.035;
  cordCurve.v0.copy(cordAnchor);
  cordCurve.v1.copy(cordControl);
  cordCurve.v2.copy(cordEnd);

  const positionAttribute = cordGeometry.getAttribute("position");
  const positions = positionAttribute.array;

  for (let i = 0; i <= CORD_TUBE_SEGMENTS; i += 1) {
    const t = i / CORD_TUBE_SEGMENTS;
    cordCurve.getPoint(t, cordPoint);
    cordCurve.getTangent(t, cordTangent).normalize();
    cordNormal.crossVectors(cordTangent, cordReference).normalize();
    if (cordNormal.lengthSq() < 0.001) cordNormal.set(1, 0, 0);
    cordBinormal.crossVectors(cordTangent, cordNormal).normalize();

    for (let j = 0; j <= CORD_RADIAL_SEGMENTS; j += 1) {
      const ring = CORD_RING[j];
      cordRadial
        .copy(cordNormal)
        .multiplyScalar(ring.cosine * CORD_RADIUS)
        .addScaledVector(cordBinormal, ring.sine * CORD_RADIUS);
      cordVertex.copy(cordPoint).add(cordRadial);
      const offset = (i * (CORD_RADIAL_SEGMENTS + 1) + j) * 3;
      positions[offset] = cordVertex.x;
      positions[offset + 1] = cordVertex.y;
      positions[offset + 2] = cordVertex.z;
    }
  }

  positionAttribute.needsUpdate = true;
  cordGeometry.computeVertexNormals();
  cordGeometry.computeBoundingSphere();
  cordKnob.position.copy(cordEnd);
}

/** Integrate a damped spring so the released cord returns naturally to rest. */
function updateCordPhysics(delta) {
  if (isDragging) return;
  const isMoving =
    cordEnd.distanceToSquared(cordRest) > 0.000025 ||
    cordVelocity.lengthSq() > 0.0004;
  if (!isMoving) return;
  const displacement = tempVector.copy(cordRest).sub(cordEnd);
  const acceleration = displacement
    .multiplyScalar(105)
    .addScaledVector(cordVelocity, -14);
  cordVelocity.addScaledVector(acceleration, delta);
  cordEnd.addScaledVector(cordVelocity, delta);

  if (
    cordEnd.distanceToSquared(cordRest) < 0.000025 &&
    cordVelocity.lengthSq() < 0.0004
  ) {
    cordEnd.copy(cordRest);
    cordVelocity.set(0, 0, 0);
  }
  updateCordGeometry();
}

/** Convert CSS-pixel pointer coordinates into Three.js normalized device coordinates. */
function pointerToNdc(event) {
  const bounds = canvas.getBoundingClientRect();
  pointerNdc.x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
  pointerNdc.y = -((event.clientY - bounds.top) / bounds.height) * 2 + 1;
}

/** Start a cord pull on Lumi or begin orbiting the selected product. */
function beginCordDrag(event) {
  if (event.isPrimary === false) return;
  if (!sceneReady || !renderer || !camera || !cordKnob || !cordMesh) return;
  if (event.pointerType === "mouse" && event.button !== 0) return;
  pointerToNdc(event);
  raycaster.setFromCamera(pointerNdc, camera);
  const canPullCord = PRODUCTS[activeProductId].hasCord;
  const hits = canPullCord
    ? raycaster.intersectObjects([cordKnob, cordMesh], true)
    : [];

  if (!canPullCord || !hits.length) {
    isOrbiting = true;
    orbitPointerId = event.pointerId;
    orbitLastX = event.clientX;
    orbitLastY = event.clientY;
    hasOrbitMoved = false;
    canvas.classList.add("is-orbiting");
    canvas.setPointerCapture?.(event.pointerId);
    event.preventDefault();
    return;
  }

  isDragging = true;
  dragPointerId = event.pointerId;
  maxPullDistance = 0;
  cordVelocity.set(0, 0, 0);
  const cameraDirection = camera.getWorldDirection(dragOffset);
  const cordEndWorld = lampRoot.localToWorld(cordEnd.clone());
  dragPlane = new THREE.Plane().setFromNormalAndCoplanarPoint(
    cameraDirection,
    cordEndWorld
  );
  if (raycaster.ray.intersectPlane(dragPlane, dragStartPoint)) {
    dragOffset.copy(cordEndWorld).sub(dragStartPoint);
  } else {
    dragOffset.set(0, 0, 0);
  }
  canvas.classList.add("is-dragging");
  canvas.setPointerCapture?.(event.pointerId);
  event.preventDefault();
}

/** Update either the cord's drag target or the product's horizontal/vertical orbit. */
function moveCordDrag(event) {
  if (isOrbiting && event.pointerId === orbitPointerId) {
    const deltaX = event.clientX - orbitLastX;
    const deltaY = event.clientY - orbitLastY;
    orbitLastX = event.clientX;
    orbitLastY = event.clientY;
    if (lampRoot) {
      lampRoot.rotation.y += deltaX * 0.009;
      lampRoot.rotation.x = THREE.MathUtils.clamp(
        lampRoot.rotation.x - deltaY * 0.005,
        -0.26,
        0.26
      );
      userRotated = true;
      hasOrbitMoved ||= Math.abs(deltaX) + Math.abs(deltaY) > 1;
      updateViewerOrientation();
    }
    event.preventDefault();
    return;
  }
  if (!isDragging || event.pointerId !== dragPointerId) return;
  pointerToNdc(event);
  raycaster.setFromCamera(pointerNdc, camera);
  if (!raycaster.ray.intersectPlane(dragPlane, dragTarget)) return;

  dragTarget.add(dragOffset);
  lampRoot.worldToLocal(dragTarget);
  dragTarget.x = THREE.MathUtils.clamp(dragTarget.x, -1.75, 1.15);
  dragTarget.y = THREE.MathUtils.clamp(dragTarget.y, 0.53, cordAnchor.y - 0.14);
  cordEnd.copy(dragTarget);
  maxPullDistance = Math.max(maxPullDistance, cordEnd.distanceTo(cordRest));
  updateCordGeometry();
  event.preventDefault();
}

/** Finish an interaction, release pointer capture and reject cancelled pull gestures. */
function endCordDrag(event, { cancelled = false } = {}) {
  if (isOrbiting && (!event || event.pointerId === orbitPointerId)) {
    isOrbiting = false;
    canvas.classList.remove("is-dragging", "is-orbiting");
    if (!cancelled && hasOrbitMoved) userRotated = true;
    updateViewerOrientation();
    if (orbitPointerId !== null && canvas.hasPointerCapture?.(orbitPointerId)) {
      canvas.releasePointerCapture(orbitPointerId);
    }
    orbitPointerId = null;
    hasOrbitMoved = false;
    return;
  }
  if (!isDragging || (event && event.pointerId !== dragPointerId)) return;
  isDragging = false;
  canvas.classList.remove("is-dragging");
  if (dragPointerId !== null && canvas.hasPointerCapture?.(dragPointerId)) {
    canvas.releasePointerCapture(dragPointerId);
  }
  dragPointerId = null;

  if (!cancelled && maxPullDistance > 0.43) {
    setPower(!state.isOn);
  }
  maxPullDistance = 0;
}

/** Attach UI and pointer handlers once; controls remain usable when WebGL fails. */
function bindInteractions() {
  if (interactionHandlersBound) return;
  interactionHandlersBound = true;
  canvas.addEventListener("pointerdown", beginCordDrag);
  canvas.addEventListener("pointermove", moveCordDrag);
  canvas.addEventListener("pointerup", endCordDrag);
  canvas.addEventListener("pointercancel", (event) =>
    endCordDrag(event, { cancelled: true })
  );
  canvas.addEventListener("lostpointercapture", (event) =>
    endCordDrag(event, { cancelled: true })
  );

  canvas.addEventListener("keydown", (event) => {
    if (!sceneReady || !lampRoot) return;
    const step = event.shiftKey ? 0.18 : 0.08;
    let handled = true;
    let viewChanged = false;

    switch (event.key) {
      case "ArrowLeft":
        lampRoot.rotation.y -= step;
        viewChanged = true;
        break;
      case "ArrowRight":
        lampRoot.rotation.y += step;
        viewChanged = true;
        break;
      case "ArrowUp":
        lampRoot.rotation.x = THREE.MathUtils.clamp(
          lampRoot.rotation.x - step,
          -0.26,
          0.26
        );
        viewChanged = true;
        break;
      case "ArrowDown":
        lampRoot.rotation.x = THREE.MathUtils.clamp(
          lampRoot.rotation.x + step,
          -0.26,
          0.26
        );
        viewChanged = true;
        break;
      case "Home":
        resetViewerRotation();
        break;
      case " ":
      case "Enter":
        if (PRODUCTS[activeProductId]?.hasCord) setPower(!state.isOn);
        else handled = false;
        break;
      default:
        handled = false;
    }

    if (handled) event.preventDefault();
    if (viewChanged) {
      userRotated = true;
      updateViewerOrientation();
    }
  });

  powerButton.addEventListener("click", () => setPower(!state.isOn));
  viewerReset?.addEventListener("click", resetViewerRotation);

  document.querySelectorAll("[data-view-product]").forEach((button) => {
    button.addEventListener("click", () =>
      selectProduct(button.dataset.viewProduct, { scrollToViewer: true })
    );
  });
  document
    .querySelectorAll(".product-card [data-add-product]")
    .forEach((button) => {
      button.addEventListener("click", () =>
        addToBag(button.dataset.addProduct)
      );
    });
  featuredAddButton.addEventListener("click", () =>
    addToBag(featuredAddButton.dataset.addProduct || activeProductId)
  );

  bagButton.addEventListener("click", () => {
    const isOpen = bagDrawer && !bagDrawer.hidden;
    setBagOpen(!isOpen);
  });
  bagCloseButton?.addEventListener("click", () => setBagOpen(false));
  bagClearButton?.addEventListener("click", () => {
    cart.clear();
    updateBagCount();
  });
  bagItemsContainer?.addEventListener("click", (event) => {
    const qtyButton = event.target.closest("[data-qty-delta]");
    if (qtyButton) {
      const id = qtyButton.dataset.productId;
      const delta = Number(qtyButton.dataset.qtyDelta);
      const nextQty = (cart.get(id) || 0) + delta;
      if (nextQty <= 0) cart.delete(id);
      else cart.set(id, nextQty);
      updateBagCount();
      return;
    }
    const removeButton = event.target.closest("[data-remove-id]");
    if (removeButton) {
      cart.delete(removeButton.dataset.removeId);
      updateBagCount();
    }
  });
  updateBagCount();

  brightnessInput.addEventListener("input", (event) => {
    state.brightness = Number(event.currentTarget.value);
    setBrightnessFill(state.brightness);
    if (state.isOn) {
      gsap.killTweensOf(state);
      gsap.to(state, {
        lightLevel: state.brightness / 100,
        duration: REDUCED_MOTION ? 0.01 : 0.28,
        ease: "power2.out",
        onUpdate: applyLight
      });
    }
  });

  document.querySelectorAll("[data-temperature]").forEach((button) => {
    button.addEventListener("click", () =>
      setTemperature(button.dataset.temperature)
    );
  });

  document.querySelectorAll("[data-shade]").forEach((button) => {
    button.addEventListener("click", () => setShade(button.dataset.shade));
  });

  soundButton.addEventListener("click", () => {
    if (state.soundEnabled) {
      state.soundEnabled = false;
      updateSoundControl("Silent mode · sound effects are muted");
      return;
    }
    enableSoundFromGesture();
  });
  updateSoundControl();

  resetButton.addEventListener("click", () => {
    state.brightness = DEFAULTS.brightness;
    brightnessInput.value = String(DEFAULTS.brightness);
    setBrightnessFill(DEFAULTS.brightness);
    setTemperature(DEFAULTS.temperature);
    if (activeProductId !== "lumi") {
      selectProduct("lumi");
    } else {
      setShade(DEFAULTS.shade);
      cordEnd.copy(cordRest);
      cordVelocity.set(0, 0, 0);
      updateCordGeometry();
      resetViewerRotation();
    }
    setPower(false);
  });
}

/** Resize the drawing buffer to the live viewport without stretching the scene. */
function handleResize() {
  if (!renderer || !camera) return;
  const bounds = viewport.getBoundingClientRect();
  const width = Math.max(1, bounds.width);
  const height = Math.max(1, bounds.height);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  const isCompactViewport =
    width < 600 || window.matchMedia("(pointer: coarse)").matches;
  renderer.setPixelRatio(
    Math.min(window.devicePixelRatio || 1, isCompactViewport ? 1.35 : 1.75)
  );
  renderer.setSize(width, height, false);
  fitCameraToActiveProduct();
}

/** Re-sync viewport sizing when returning to a visible browser tab. */
function handleVisibilityChange() {
  if (!document.hidden) handleResize();
}

/** Render one frame, advance cord physics and schedule character blinking. */
function animate(time = 0) {
  rafId = window.requestAnimationFrame(animate);
  if (document.hidden || contextLost || !renderer || !scene || !camera) return;

  const delta = Math.min(
    0.032,
    Math.max(0.001, (time - (animate.lastTime || time)) / 1000)
  );
  animate.lastTime = time;

  updateCordPhysics(delta);

  if (!REDUCED_MOTION) {
    if (!isDragging && time - lastBlinkAt > nextBlinkDelay * 1000) {
      lastBlinkAt = time;
      nextBlinkDelay = 3.4 + Math.random() * 3.6;
      eyes.forEach((eye) => {
        gsap.killTweensOf(eye.scale);
        gsap.to(eye.scale, {
          y: 0.08,
          duration: 0.085,
          yoyo: true,
          repeat: 1,
          repeatDelay: 0.06,
          ease: "power1.inOut"
        });
      });
    }
  }

  renderer.render(scene, camera);
}

/** Bootstrap WebGL and install lifecycle handlers with a graceful fallback path. */
function init() {
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
      preserveDrawingBuffer: false
    });
  } catch (error) {
    console.warn("WebGL could not be initialized:", error);
    showFallback(
      "WebGL is unavailable in this browser or has been disabled. The power and customization controls remain available."
    );
    bindInteractions();
    setBrightnessFill(DEFAULTS.brightness);
    setUiPower(false);
    return;
  }

  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  try {
    createLamp();
    sceneReady = true;
    bindInteractions();
    setBrightnessFill(DEFAULTS.brightness);
    setUiPower(false);
    setPower(false, { animate: false, playSound: false });
    handleResize();

    if ("ResizeObserver" in window) {
      resizeObserver = new ResizeObserver(handleResize);
      resizeObserver.observe(viewport);
    } else {
      usesWindowResize = true;
      window.addEventListener("resize", handleResize, { passive: true });
    }

    canvas.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      contextLost = true;
      showFallback(
        "The graphics context was interrupted. The 3D view will return when the browser restores it."
      );
    });

    canvas.addEventListener("webglcontextrestored", () => {
      contextLost = false;
      fallback.hidden = true;
      canvas.removeAttribute("aria-hidden");
      handleResize();
    });

    document.addEventListener("visibilitychange", handleVisibilityChange);

    animate();
  } catch (error) {
    console.error("The 3D scene failed to initialize:", error);
    showFallback(
      "The 3D scene could not be started. The control panel is still available."
    );
    bindInteractions();
    setBrightnessFill(DEFAULTS.brightness);
    setUiPower(false);
  }
}

init();

// Release GPU/audio resources when the page is discarded or navigated away from.
window.addEventListener("pagehide", () => {
  resizeObserver?.disconnect();
  if (usesWindowResize) window.removeEventListener("resize", handleResize);
  document.removeEventListener("visibilitychange", handleVisibilityChange);
  if (rafId) window.cancelAnimationFrame(rafId);
  if (scene) {
    const geometries = new Set();
    const materials = new Set();
    scene.traverse((object) => {
      if (object.geometry) geometries.add(object.geometry);
      if (object.material) {
        for (const material of Array.isArray(object.material)
          ? object.material
          : [object.material]) {
          materials.add(material);
        }
      }
    });
    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => material.dispose());
  }
  if (renderer) renderer.dispose();
  if (audioContext && audioContext.state !== "closed")
    audioContext.close().catch(() => {});
});
