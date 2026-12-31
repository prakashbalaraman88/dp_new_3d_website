import * as THREE from 'three';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/**
 * The living drawing: a real 3BHK drawn live on the visitor's own screen, so it
 * is as sharp as that screen. Everything below is a pure function of scroll
 * progress (0..1); light is path-traced offline twice (day, evening) and mixed.
 */

const BASE = '/live-home/';
const ENTRY = { x: 3.0, z: -3.6 }; // the main door: the drawing, floors and walls all spread from here

type Group = { tex: string | null; blend: boolean; start: number; count: number };
type Swatch = { name: string; col: number[]; tex: boolean; alpha: number; glow: number; gloss: number };
type MeshInfo = {
  verts: number;
  indices: number;
  groups: Group[];
  p0: number[];
  ps: number;
  uv: number;
  palette: Swatch[];
  streams: Record<string, [number, number, number]>;
  idx: [number, number];
};
type Item = { n: string; k: number; lo: number[]; hi: number[] } | null;
type HomeInfo = { bytes: number; kinds: string[]; meshes: Record<'shell' | 'fine', MeshInfo>; items: Item[] };
type Plan = { strokes: number[][]; rooms: { n: string; x: number; z: number; w: number; d: number }[]; caps: number[][] };

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const span = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
const smooth = (t: number) => t * t * (3 - 2 * t);
const settle = (t: number) => 1 - (1 - t) ** 3;

/* ------------------------------------------------------------------ camera */

// p, azimuth, elevation, metres of view height at the target, lens, target x y z, how far the home sits off-centre
const SHOTS: number[][] = [
  [0.0, 0, 89.6, 17.6, 14, 0, 0, 0, 1],
  [0.08, 0, 89.6, 17.2, 14, 0, 0, 0, 1],
  [0.22, -22, 56, 16.4, 18, 0, 0.4, 0, 1],
  [0.36, -34, 42, 16.4, 22, 0, 0.5, 0, 1],
  [0.56, 16, 44, 17.0, 24, 0, 0.5, 0, 1],
  [0.7, 24, 34, 16.4, 27, 0.2, 0.6, 0.1, 1],
  [0.785, 7, 5, 7.9, 38, 1.8, 1.4, 1.2, 0.2],
  [0.89, 5, 0, 5.917, 54, 1.614, 1.38, -0.66, 0], // stands exactly where the finished picture was taken
  [1.0, 5, 0, 5.664, 52, 1.614, 1.38, -0.66, 0], // same spot, slowly closer through the lens
];

/** The finished picture: a photograph of the styled room, laid onto the live home from the same spot. */
type Picture = { eye: number[]; az: number; el: number; hw: number; hh: number; cx: number; cy: number };

function shotAt(p: number, out: number[]) {
  let i = 0;
  while (i < SHOTS.length - 2 && p > SHOTS[i + 1][0]) i++;
  const a = SHOTS[i];
  const b = SHOTS[i + 1];
  const h = b[0] - a[0];
  const t = clamp01((p - a[0]) / h);
  const prev = SHOTS[i - 1];
  const next = SHOTS[i + 2];
  for (let k = 1; k < 9; k++) {
    // monotone cubic: smooth through every key, never overshoots one
    const s = (b[k] - a[k]) / h;
    const s0 = prev ? (a[k] - prev[k]) / (a[0] - prev[0]) : 0;
    const s1 = next ? (next[k] - b[k]) / (next[0] - b[0]) : 0;
    const m0 = s0 * s <= 0 ? 0 : (2 * s0 * s) / (s0 + s);
    const m1 = s1 * s <= 0 ? 0 : (2 * s1 * s) / (s1 + s);
    const t2 = t * t;
    const t3 = t2 * t;
    out[k] = (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * h * m0 + (3 * t2 - 2 * t3) * b[k] + (t3 - t2) * h * m1;
  }
}

/* ----------------------------------------------------------------- shaders */

const HOME_VERT = /* glsl */ `
attribute vec4 aPos;
attribute vec4 aNor;
attribute vec2 aUv;
#ifdef SHELL
attribute vec2 aLm;
varying vec2 vLm;
#else
attribute vec3 aDay;
attribute vec3 aEve;
varying vec3 vDay;
varying vec3 vEve;
#endif
uniform sampler2D tItem;
uniform sampler2D tPal;
uniform vec3 uP0;
uniform float uPs;
uniform float uUv;
uniform float uCut;
uniform vec4 uOpen; // the living room curtains: piece, left end, right end, how far drawn
flat varying vec3 vOpen;
varying vec2 vUv;
varying vec3 vPos;
varying vec3 vNor;
varying float vFade;
flat varying vec4 vPal;
flat varying vec3 vMat;
flat varying float vKind;
vec3 lin(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
void main() {
  int id = int(aPos.w + .5);
  vec4 A = texelFetch(tItem, ivec2(id, 0), 0);
  vec4 B = texelFetch(tItem, ivec2(id, 1), 0);
  int m = int(aNor.w + .5);
  vPal = texelFetch(tPal, ivec2(m, 0), 0);
  vMat = texelFetch(tPal, ivec2(m, 1), 0).xyz;
  vec3 p = uP0 + aPos.xyz / 65535. * uPs;
  p.y = A.y + (p.y - A.y) * B.x + B.y;
  p.xz = A.xz + (p.xz - A.xz) * B.w;
  vOpen = vec3(0.);
  if (abs(aPos.w - uOpen.x) < .5 && uOpen.w > 0.) {
    float mid = (uOpen.y + uOpen.z) * .5, squeeze = 1. - .84 * uOpen.w;
    p.x = p.x < mid ? uOpen.y + (p.x - uOpen.y) * squeeze : uOpen.z - (uOpen.z - p.x) * squeeze;
    vOpen = vec3(uOpen.y + (mid - uOpen.y) * squeeze, uOpen.z - (uOpen.z - mid) * squeeze, 1.);
  }
  // the home is shown as an architect's section: tops of walls and wardrobes are drawn at the cut
  if (aNor.y > 114. && (A.w < 2.5 || (A.w > 4.5 && A.w < 8.5)) && p.y > uCut) p.y = uCut;
  vKind = A.w;
  vFade = B.z;
  vNor = aNor.xyz / 127.;
  vPos = p;
  vUv = vec2(aUv.x, -aUv.y) * uUv;
#ifdef SHELL
  vLm = aLm;
#else
  vDay = lin(aDay) * 4.;
  vEve = lin(aEve) * 4.;
#endif
  gl_Position = B.z <= 0. ? vec4(0., 0., 2., 1.) : projectionMatrix * viewMatrix * vec4(p, 1.);
}`;

const HOME_FRAG = /* glsl */ `
#define ENTRY_XZ ${ENTRY.x.toFixed(2)}, ${ENTRY.z.toFixed(2)}
#ifdef MAP
uniform sampler2D map;
#endif
#ifdef SHELL
uniform sampler2D tDay;
uniform sampler2D tBare;
uniform sampler2D tEve;
varying vec2 vLm;
#else
varying vec3 vDay;
varying vec3 vEve;
#endif
uniform samplerCube tEnv;
uniform float uEnv;
uniform float uEvening;
uniform float uWipe;
uniform float uCut;
uniform float uBuild;
uniform float uLinear;
uniform vec3 uPaper;
uniform vec3 uInk;
uniform vec3 uBronze;
uniform vec3 uSoft;
uniform sampler2D tPlate;
uniform sampler2D tPlateZ;
uniform mat4 uPlateM;
uniform vec2 uPlate; // how much of the finished picture, and 1 when the lens stands where it was taken
flat varying vec3 vOpen;
varying vec2 vUv;
varying vec3 vPos;
varying vec3 vNor;
varying float vFade;
flat varying vec4 vPal;
flat varying vec3 vMat;
flat varying float vKind;
float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
vec3 film(vec3 x) {
  // soft shoulder with a firm toe: whites stay clean, shadows keep their depth
  vec3 c = 1. - exp(-x);
  c = mix(c, c * c * (3. - 2. * c), .28);
  float l = dot(c, vec3(.2126, .7152, .0722));
  return max(mix(vec3(l), c, 1.10), 0.);
}
void main() {
  if (vPos.y > uCut + .002 && (vKind < 3.5 || vKind > 4.5)) discard;
  vec3 toCam = cameraPosition - vPos;
  float dist = length(toCam);
  if (vKind < 1.5 && vMat.y > .5) discard; // undersides of plinths, tagged as floor in the model
  if (vOpen.z > 0. && vPos.x > vOpen.x && vPos.x < vOpen.y) discard;
  float fade = vFade;
#ifdef NEAR
  fade *= smoothstep(.7, 1.9, dist);
#endif
  float g = grain(gl_FragCoord.xy);
  if (vKind > 3.5 && vKind < 4.5) {
    if (vPos.x + 7.6 > fade * 15.4) discard; // the ceiling slides across as one clean edge
    fade = 1.;
  }
#ifndef BLEND
  if (fade < .01) discard;
#endif
  vec3 V = toCam / dist;
  vec3 N = normalize(vNor);
  if (dot(N, V) < 0.) N = -N;
  vec3 col = vPal.rgb;
#ifdef MAP
  col *= texture2D(map, vUv).rgb;
#endif
#ifdef SHELL
  vec3 day = texture2D(tDay, vLm).rgb * 4.;
  if (vKind < 5.5) {
    // shadows of the furniture arrive together with the furniture
    float land = smoothstep(0., .1, uBuild - .335 - .0092 * distance(vPos.xz, vec2(ENTRY_XZ)));
    if (land < 1.) {
      vec3 bare = texture2D(tBare, vLm).rgb * 4.; // spots that only ever sit behind a cupboard carry no light of their own
      day = mix(mix(vec3(.84, .81, .76), bare, smoothstep(.08, .42, bare.g)), day, land);
    }
  }
  vec3 eve = texture2D(tEve, vLm).rgb * 4.;
  float dim = dot(eve, vec3(.2126, .7152, .0722)); // outside walls: one calm slate instead of patchy blue
  float even = vKind > 1.5 && vKind < 2.5 ? mix(.05, dim, .2 + .8 * smoothstep(.08, .16, dim)) : dim;
  eve = mix(vec3(.84, .95, 1.2) * even, eve, smoothstep(.05, .16, dim));
  if (vKind > 1.5 && vKind < 2.5 && vPos.y > 2.76) eve = vec3(.038, .043, .054);
  if (vPos.y > 2.88 && vNor.y > -.5) eve = vec3(.038, .043, .054);
  if (vMat.x < -.5) eve = vec3(.040, .045, .056) * (1. - .16 * abs(vNor.x)) * (vNor.y < -.5 ? .8 : 1.); // the building from outside: one calm dusk
#else
  vec3 day = vDay;
  vec3 eve = vEve;
#endif
  vec3 light = mix(day * 1.62 + .035, eve * 1.62 + .008, uEvening);
  vec3 lit = col * light;

  // reflections: the open sky by day, the room itself (captured once) in the evening
  float gloss = vPal.a;
  float F = pow(1. - clamp(dot(N, V), 0., 1.), 5.);
  vec3 R = reflect(-V, N);
  vec3 sky = mix(vec3(.50, .47, .42), vec3(.92, .96, 1.), smoothstep(-.1, .7, R.y)) * mix(1., .05, uEvening);
  vec3 bmin = vec3(-1.67, 0., -2.8), bmax = vec3(3.64, 2.75, 3.9), eye = vec3(1.8, 1.35, .6);
  vec3 t = max((bmax - vPos) / R, (bmin - vPos) / R);
  vec3 hit = vPos + R * max(min(min(t.x, t.y), t.z), 0.) - eye;
  float inside = step(bmin.x - .05, vPos.x) * step(vPos.x, bmax.x + .05) * step(bmin.z - .05, vPos.z) * step(vPos.z, bmax.z + .05);
  vec3 room = textureLod(tEnv, hit, (1. - gloss) * 5.5).rgb;
  vec3 spec = mix(sky, room, uEnv * inside * uEvening);
  float metal = vMat.y;
  float occ = clamp(dot(light, vec3(.45)), 0., 1.);
  float k = mix(.035 + .6 * F, .55 + .35 * F, metal) * gloss * mix(1., occ, .6);
  lit = mix(lit, lit * (1. - k) + spec * mix(vec3(1.), col, metal) * k, step(.001, gloss));

  // things that shine by themselves
  lit += col * max(vMat.x, 0.) * mix(.25, 2.6, uEvening);

  // cut walls keep the draughtsman's solid ink
  if (vNor.y > .9 && vPos.y > min(uCut, 2.88) - .02) {
    if (vKind > 1.5 && vKind < 2.5) lit = mix(uInk, uInk * .5, uEvening);
    else if (vKind > 4.5 && vKind < 6.5) lit = mix(uSoft, uSoft * .22, uEvening);
  }

  vec3 c = uLinear > .5 ? lit : film(lit);
  float a = fade < .999 ? clamp(fade + (g - .5) * .25, 0., 1.) : 1.; // solid pieces close to the lens thin out through multisampling
#ifdef BLEND
  a = clamp(vMat.z + k * .8, 0., 1.) * fade;
#endif

  // the finished picture, laid onto whatever was visible from where it was taken
  if (uPlate.x > 0.) {
    vec4 q = uPlateM * vec4(vPos, 1.);
    vec2 uv = q.xy / max(q.w, .01) * .5 + .5;
    vec2 rim = min(uv, 1. - uv);
    float on = step(.05, q.w) * smoothstep(0., mix(.1, .002, uPlate.y), min(rim.x, rim.y));
    float near = texture2D(tPlateZ, uv).r;
    // it arrives as light: outwards from the chandelier
    float lamp = length((uv - vec2(.488, .83)) * vec2(1.78, 1.)) / 1.3;
    float grow = smoothstep(0., 1., clamp((uPlate.x * 1.4 - lamp) / .4, 0., 1.));
    float m = grow * on * max(1. - smoothstep(near + .03, near + .10, q.w), uPlate.y);
    c += vec3(.10, .085, .06) * grow * (1. - grow) * 4. * on;
    c = mix(c, texture2D(tPlate, vec2(uv.x, 1. - uv.y)).rgb, m);
#ifdef BLEND
    a = mix(a, fade, m);
#endif
  }

  // floors are painted onto the paper, from the front door outwards
  if (vKind < 1.5) {
    float d = distance(vPos.xz, vec2(ENTRY_XZ));
    float w = uWipe * 14.5 - d + (g - .5) * .05;
    float edge = smoothstep(-.02, .05, w) * (1. - smoothstep(.05, .75, w));
    c = mix(uPaper, c, smoothstep(0., .9, w));
    c = mix(c, uBronze, edge * .55);
    if (w < 0.) discard;
  }
  gl_FragColor = vec4(c, a);
  if (uLinear < .5) {
    gl_FragColor.rgb += (g - .5) / 300.;
    #include <colorspace_fragment>
  }
}`;

// how far away the first surface is, seen from where the finished picture was taken
const DEPTH_FRAG = /* glsl */ `
varying float vFade;
void main() {
  if (vFade < .5) discard;
  gl_FragColor = vec4(1. / gl_FragCoord.w, 0., 0., 1.);
}`;

const LINE_VERT = /* glsl */ `
attribute vec4 aSeg;
attribute vec4 aInfo; // along the stroke from, to, delay, weight
attribute float aItem;
uniform sampler2D tItem;
uniform vec2 uRes;
uniform float uPx;
varying float vU;
varying float vDelay;
varying float vSide;
varying float vHalf;
varying vec2 vXZ;
varying float vGone;
flat varying float vW;
void main() {
  vec4 a = projectionMatrix * viewMatrix * vec4(aSeg.x, .012, aSeg.y, 1.);
  vec4 b = projectionMatrix * viewMatrix * vec4(aSeg.z, .012, aSeg.w, 1.);
  vec2 sa = a.xy / a.w * uRes, sb = b.xy / b.w * uRes;
  vec2 dir = sb - sa; float len = max(length(dir), 1e-4); dir /= len;
  vec2 n = vec2(-dir.y, dir.x);
  vW = aInfo.w;
  float w = (aInfo.w > 2.5 ? 2.1 : aInfo.w > .5 ? 1.25 : .85) * uPx;
  vHalf = w * .5; float r = vHalf + 1.;
  vec4 c = position.x < .5 ? a : b;
  c.xy += (n * position.y * r + dir * (position.x < .5 ? -vHalf : vHalf)) * 2. / (uRes * 2.) * 2. * .5 * c.w * 1.;
  vSide = position.y * r;
  vU = mix(aInfo.x, aInfo.y, position.x);
  vDelay = aInfo.z;
  vXZ = position.x < .5 ? aSeg.xy : aSeg.zw;
  vGone = aItem < 0. ? 0. : texelFetch(tItem, ivec2(int(aItem + .5), 1), 0).z;
  gl_Position = c;
}`;

const LINE_FRAG = /* glsl */ `
uniform float uDraw;
uniform float uWipe;
uniform float uFade;
uniform vec3 uInk;
uniform vec3 uSoft;
uniform vec3 uBronze;
varying float vU;
varying float vDelay;
varying float vSide;
varying float vHalf;
varying vec2 vXZ;
varying float vGone;
flat varying float vW;
void main() {
  float at = uDraw * 1.75 - vDelay - vU * .75;
  if (at < 0.) discard;
  float a = clamp(vHalf + .5 - abs(vSide), 0., 1.);
  vec3 c = vW > 2.5 ? uInk : vW > .5 ? mix(uSoft, uInk, .35) : uSoft;
  c = mix(uBronze, c, smoothstep(0., .22, at));      // the pen tip is bronze, the line dries to ink
  a *= (1. - vGone) * uFade;
  gl_FragColor = vec4(c, a);
  #include <colorspace_fragment>
}`;

// flat tops for cupboards and panels where the section cuts through them
const CAP_VERT = /* glsl */ `
attribute vec2 aOwn; // item, its own height
uniform sampler2D tItem;
uniform float uCut;
varying float vShow;
void main() {
  int id = int(aOwn.x + .5);
  vec4 A = texelFetch(tItem, ivec2(id, 0), 0);
  vec4 B = texelFetch(tItem, ivec2(id, 1), 0);
  float top = A.y + (aOwn.y - A.y) * B.x + B.y;
  vShow = B.z;
  gl_Position = projectionMatrix * viewMatrix * vec4(position.x, min(uCut, top), position.z, 1.);
}`;

const CAP_FRAG = /* glsl */ `
uniform vec3 uSoft;
uniform float uEvening;
varying float vShow;
void main() {
  if (vShow < .5) discard;
  gl_FragColor = vec4(mix(uSoft, uSoft * .22, uEvening), 1.);
  #include <colorspace_fragment>
}`;

const PAPER_VERT = /* glsl */ `
varying vec2 vXZ;
void main() { vXZ = position.xz; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;

const PAPER_FRAG = /* glsl */ `
uniform vec3 uPaper;
uniform vec3 uSoft;
uniform sampler2D tShade;
uniform float uGrid;
uniform float uShade;
uniform float uEvening;
varying vec2 vXZ;
float rule(vec2 p, float s) {
  vec2 q = p / s; vec2 w = fwidth(q);
  vec2 l = clamp(1. - abs(fract(q - .5) - .5) / max(w, 1e-5), 0., 1.);
  return max(l.x, l.y) * clamp(1. - max(w.x, w.y) * 3., 0., 1.);
}
void main() {
  float far = 1. - smoothstep(9., 26., length(vXZ));
  vec3 c = mix(uPaper, uSoft, (rule(vXZ, .5) * .10 + rule(vXZ, 2.5) * .14) * uGrid * far);
  vec2 uv = vXZ / 28. + .5;
  float s = texture2D(tShade, uv).r;
  c *= 1. - s * uShade * mix(.62, .85, uEvening);
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`;

/* ------------------------------------------------------------------- loader */

async function unpack(url: string, bytes: number, onProgress: (f: number) => void) {
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`${url}: ${res.status}`);
  const total = Number(res.headers.get('content-length')) || bytes;
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    got += value.length;
    onProgress(Math.min(1, got / total));
  }
  const blob = new Blob(chunks as BlobPart[]);
  // some hosts already undo the gzip on the way, so look at the first two bytes
  const packed = chunks[0][0] === 0x1f && chunks[0][1] === 0x8b;
  const stream = packed ? blob.stream().pipeThrough(new DecompressionStream('gzip')) : null;
  return new Uint8Array(await (stream ? new Response(stream) : blob).arrayBuffer());
}

export type LiveHome = {
  /** p: scroll progress, t: seconds since the drawing started, mx/my: pointer -1..1 */
  render: (p: number, t: number, mx: number, my: number) => void;
  resize: (width: number, height: number, ratio: number) => void;
  load: (onProgress: (f: number) => void) => Promise<void>;
  capture: () => string;
  dispose: () => void;
};

export async function createLiveHome(canvas: HTMLCanvasElement, phone: boolean): Promise<LiveHome> {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
  renderer.info.autoReset = true;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(14, 1, 0.1, 400);
  const plan = (await (await fetch(`${BASE}plan.json`)).json()) as Plan;

  const paperDay = new THREE.Color('#F4EFE5');
  const paperDusk = new THREE.Color('#8b6a4c');
  const paperEve = new THREE.Color('#1d1915');
  const paper = paperDay.clone();
  const ink = new THREE.Color('#2E2A24');
  const soft = new THREE.Color('#7A6F5F');
  const bronze = new THREE.Color('#A98E5F');
  scene.background = paper;

  // one row of fixed facts and one of moving values per piece of the home
  const N = 512;
  const table = new Float32Array(N * 2 * 4);
  const tItem = new THREE.DataTexture(table, N, 2, THREE.RGBAFormat, THREE.FloatType);
  tItem.needsUpdate = true;

  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  blank.needsUpdate = true;
  const cube = new THREE.WebGLCubeRenderTarget(phone ? 128 : 256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });

  const shared = {
    tItem: { value: tItem as THREE.Texture },
    tDay: { value: blank as THREE.Texture },
    tBare: { value: blank as THREE.Texture },
    uCut: { value: 2.45 },
    uBuild: { value: 0 },
    uOpen: { value: new THREE.Vector4(-9, 0, 0, 0) },
    tEve: { value: blank as THREE.Texture },
    tShade: { value: blank as THREE.Texture },
    tEnv: { value: null as THREE.Texture | null }, // filled once the room has been photographed: a picture cannot be read while it is being drawn
    tPlate: { value: blank as THREE.Texture },
    tPlateZ: { value: blank as THREE.Texture },
    uPlateM: { value: new THREE.Matrix4() },
    uPlate: { value: new THREE.Vector2(0, 0) },
    uEnv: { value: 0 },
    uEvening: { value: 0 },
    uWipe: { value: 0 },
    uLinear: { value: 0 },
    uDraw: { value: 0 },
    uFade: { value: 1 },
    uGrid: { value: 1 },
    uShade: { value: 0 },
    uPaper: { value: paper },
    uInk: { value: ink },
    uSoft: { value: soft },
    uBronze: { value: bronze },
    uRes: { value: new THREE.Vector2(1, 1) },
    uPx: { value: 1 },
  };

  /* paper */
  const sheet = new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.16, 0);
  const paperMesh = new THREE.Mesh(sheet, new THREE.ShaderMaterial({ uniforms: shared, vertexShader: PAPER_VERT, fragmentShader: PAPER_FRAG, depthWrite: false }));
  paperMesh.renderOrder = -10;
  paperMesh.frustumCulled = false;
  scene.add(paperMesh);

  /* the drawing */
  const seg: number[] = [];
  const info: number[] = [];
  const own: number[] = [];
  for (const s of plan.strokes) {
    let len = 0;
    const at = [0];
    for (let i = 4; i < s.length; i += 2) at.push((len += Math.hypot(s[i] - s[i - 2], s[i + 1] - s[i - 1])));
    const reach = Math.hypot(s[2] / 100 - ENTRY.x, s[3] / 100 - ENTRY.z) / 14;
    const delay = (s[0] === -1 ? 0.05 : s[0] === -2 ? 0.25 : 0.38) + reach * 0.5;
    for (let i = 4, k = 0; i < s.length; i += 2, k++) {
      seg.push(s[i - 2] / 100, s[i - 1] / 100, s[i] / 100, s[i + 1] / 100);
      info.push(at[k] / len, at[k + 1] / len, delay, s[1]);
      own.push(s[0]);
    }
  }
  const lineGeo = new THREE.InstancedBufferGeometry();
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
  lineGeo.setIndex([0, 1, 2, 0, 2, 3]);
  lineGeo.setAttribute('aSeg', new THREE.InstancedBufferAttribute(new Float32Array(seg), 4));
  lineGeo.setAttribute('aInfo', new THREE.InstancedBufferAttribute(new Float32Array(info), 4));
  lineGeo.setAttribute('aItem', new THREE.InstancedBufferAttribute(new Float32Array(own), 1));
  lineGeo.instanceCount = own.length;
  const lines = new THREE.Mesh(lineGeo, new THREE.ShaderMaterial({ uniforms: shared, vertexShader: LINE_VERT, fragmentShader: LINE_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  lines.frustumCulled = false;
  lines.renderOrder = 5;
  scene.add(lines);

  /* room names and overall sizes, lettered in the site's own fonts */
  await Promise.all([document.fonts.load('500 40px "Cormorant Garamond"'), document.fonts.load('400 20px Montserrat')]).catch(() => undefined);
  const PX = phone ? 128 : 220;
  const letter = document.createElement('canvas');
  letter.width = 17 * PX;
  letter.height = 13.4 * PX;
  const pen = letter.getContext('2d')!;
  pen.scale(PX, PX);
  pen.translate(8.5, 6.7);
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  // where a name reads best in each room, away from the middle of the furniture
  const NUDGE: Record<string, [number, number]> = {
    'Master bedroom': [-0.55, -1.66], 'Bedroom 2': [-0.35, -1.36], 'Bedroom 3': [-0.1, 1.42], Living: [-0.1, 1.02], Dining: [-0.55, 1.42],
    'Bath 2': [-0.35, 0.3], 'Bath 3': [-0.35, 0.3], 'Master bath': [0.32, 0.1], Foyer: [0.05, -0.1], Utility: [0.1, 0.02], 'Living balcony': [-0.75, 0], 'Master balcony': [0.45, -0.1],
  };
  pen.lineJoin = 'round';
  const word = (text: string, x: number, y: number, colour: string, halo: number) => {
    pen.strokeStyle = '#F4EFE5';
    pen.lineWidth = halo;
    pen.strokeText(text, x, y);
    pen.fillStyle = colour;
    pen.fillText(text, x, y);
  };
  for (const r of plan.rooms) {
    const [dx, dy] = NUDGE[r.n] ?? [0, 0];
    const tight = r.w < 1950;
    if (phone && (tight || r.d < 1500)) continue; // too small to read on a phone
    pen.font = `500 ${phone ? 0.42 : tight ? 0.21 : 0.28}px "Cormorant Garamond", serif`;
    word(r.n, phone ? Math.max(-5.9, r.x + dx) : r.x + dx, r.z + dy, '#2E2A24', phone ? 0.16 : 0.12);
    if (phone) continue;
    pen.font = '400 0.115px Montserrat, sans-serif';
    word(`${(r.w / 1000).toFixed(2)} × ${(r.d / 1000).toFixed(2)} m`, r.x + dx, r.z + dy + (tight ? 0.2 : 0.25), '#8d7a56', 0.08);
  }
  pen.strokeStyle = '#A98E5F';
  pen.lineWidth = 0.014;
  pen.font = '400 0.15px Montserrat, sans-serif';
  pen.fillStyle = '#8d7a56';
  const rule = (x0: number, y0: number, x1: number, y1: number, label: string) => {
    pen.beginPath();
    pen.moveTo(x0, y0);
    pen.lineTo(x1, y1);
    for (const [x, y] of [[x0, y0], [x1, y1]]) {
      pen.moveTo(x - 0.09, y + 0.09);
      pen.lineTo(x + 0.09, y - 0.09);
    }
    pen.stroke();
    pen.save();
    pen.translate((x0 + x1) / 2, (y0 + y1) / 2);
    if (x0 === x1) pen.rotate(-Math.PI / 2);
    pen.fillText(label, 0, -0.18);
    pen.restore();
  };
  rule(-7.375, 6.15, 7.375, 6.15, '14.75 m');
  rule(-7.95, -5.47, -7.95, 5.47, '10.95 m');
  const letterTex = new THREE.CanvasTexture(letter);
  letterTex.colorSpace = THREE.SRGBColorSpace;
  letterTex.anisotropy = 8;
  const letterMat = new THREE.MeshBasicMaterial({ map: letterTex, transparent: true, depthWrite: false, toneMapped: false });
  const letterMesh = new THREE.Mesh(new THREE.PlaneGeometry(17, 13.4).rotateX(-Math.PI / 2).translate(0, 0.014, 0), letterMat);
  letterMesh.renderOrder = 6;
  scene.add(letterMesh);

  /* choreography: when each piece of the home arrives */
  let items: Item[] = [];
  let kinds: string[] = [];
  let start: Float32Array = new Float32Array(0);
  let doorway = new Uint8Array(0); // the balcony door and what stands around it, between the lens and the room
  let homeReady = false;
  let bornAt = -1;
  let plateAt = Infinity;
  const ARRIVE: Record<string, [number, number, number]> = {
    // from, spread over the plan, how long one piece takes
    wall: [0.12, 0.13, 0.09],
    opening: [0.25, 0.1, 0.06],
    finish: [0.245, 0.11, 0.05],
    joinery: [0.32, 0.12, 0.06],
    furniture: [0.37, 0.12, 0.055],
    light: [0.45, 0.08, 0.05],
    decor: [0.47, 0.08, 0.05],
    ceiling: [0.75, 0, 0.034],
  };

  function choreograph(p: number) {
    const passed = 1 - smooth(span(p, 0.83, 0.88)); // the lens walks through the balcony door
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!it) continue;
      const kind = kinds[it.k];
      const o = (N + i) * 4;
      if (kind === 'ground' || kind === 'floor') {
        table[o] = 1;
        table[o + 1] = 0;
        table[o + 2] = p > 0.075 ? 1 : 0;
        table[o + 3] = 1;
        continue;
      }
      const [, , dur] = ARRIVE[kind];
      const t = clamp01((p - start[i]) / dur);
      const e = settle(t);
      const grow = Math.max(e, 0.001);
      const small = kind === 'furniture' || kind === 'decor' || kind === 'light';
      table[o] = kind === 'ceiling' ? 1 : grow; // height
      table[o + 1] = small ? (1 - e) * 0.35 : 0; // lift
      table[o + 2] = kind === 'ceiling' ? smooth(t) : t > 0 && (!small || e > 0.15) ? 1 : 0; // shown
      table[o + 3] = small ? grow : 1; // footprint
      if (doorway[i]) table[o + 2] *= passed;
    }
    tItem.needsUpdate = true;
  }

  const materials: THREE.ShaderMaterial[] = [];
  const garbage: { dispose: () => void }[] = [];

  async function texture(url: string, size: number, srgb = true, repeat = true) {
    const blob = await (await fetch(url)).blob();
    const probe = await createImageBitmap(blob);
    const bmp = probe.width > size ? await createImageBitmap(blob, { resizeWidth: size, resizeHeight: Math.round((probe.height * size) / probe.width), resizeQuality: 'high' }) : probe;
    const tex = new THREE.Texture(bmp as unknown as HTMLImageElement);
    tex.flipY = false;
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = Math.min(phone ? 4 : 12, renderer.capabilities.getMaxAnisotropy());
    tex.needsUpdate = true;
    renderer.initTexture(tex);
    garbage.push(tex);
    return tex;
  }

  async function load(onProgress: (f: number) => void) {
    await MeshoptDecoder.ready;
    const home = (await (await fetch(`${BASE}home.json`)).json()) as HomeInfo;
    const names = [...new Set(Object.values(home.meshes).flatMap((m) => m.groups.map((g) => g.tex)).filter((t): t is string => !!t))];
    let bin = 0;
    let done = 0;
    const report = () => onProgress(bin * 0.6 + (done / (names.length + 4)) * 0.4);
    const maps = new Map<string, THREE.Texture>();
    const s = phone ? '-m' : '';
    const [data] = await Promise.all([
      unpack(`${BASE}home.dpz`, home.bytes, (f) => { bin = f; report(); }),
      texture(`${BASE}day${s}.webp`, 4096, true, false).then((t) => { shared.tDay.value = t; done++; report(); }),
      texture(`${BASE}bare${s}.webp`, 4096, true, false).then((t) => { shared.tBare.value = t; done++; report(); }),
      texture(`${BASE}eve${s}.webp`, 4096, true, false).then((t) => { shared.tEve.value = t; done++; report(); }),
      texture(`${BASE}shade.webp`, 1024, false, false).then((t) => { shared.tShade.value = t; done++; report(); }),
      ...names.map((n) => texture(`${BASE}${n}.webp`, phone ? 512 : 1024).then((t) => { maps.set(n, t); done++; report(); })),
    ]);

    items = home.items;
    kinds = home.kinds;
    start = new Float32Array(items.length);
    items.forEach((it, i) => {
      if (!it) return;
      const cx = (it.lo[0] + it.hi[0]) / 2;
      const cz = (it.lo[2] + it.hi[2]) / 2;
      table.set([cx, it.lo[1], cz, it.k], i * 4);
      const [from, spread] = ARRIVE[kinds[it.k]] ?? [0, 0];
      start[i] = from + spread * clamp01(Math.hypot(cx - ENTRY.x, cz - ENTRY.z) / 13);
    });

    doorway = Uint8Array.from(items, (it) => (it && ['opening', 'furniture', 'decor'].includes(kinds[it.k]) && it.hi[2] > 3.724 && it.lo[2] > 3.174 && it.lo[0] > -0.08 && it.hi[0] < 3.7 && !/rug|^Floor lamp/i.test(it.n) ? 1 : 0));

    const curtain = items.findIndex((it) => it?.n === 'Living curtains');
    if (curtain >= 0) shared.uOpen.value.set(curtain, items[curtain]!.lo[0], items[curtain]!.hi[0], 0);

    const solid: { mesh: THREE.Mesh; mats: THREE.Material[]; only: THREE.Material }[] = [];
    const house = new THREE.Group();
    house.visible = false;
    scene.add(house);
    for (const [name, m] of Object.entries(home.meshes)) {
      const geo = new THREE.BufferGeometry();
      const read = (key: string) => {
        const [o, len, w] = m.streams[key];
        const out = new Uint8Array(m.verts * w);
        MeshoptDecoder.decodeVertexBuffer(out, m.verts, w, data.subarray(o, o + len));
        return out.buffer;
      };
      geo.setAttribute('aPos', new THREE.BufferAttribute(new Uint16Array(read('pos')), 4));
      geo.setAttribute('aNor', new THREE.BufferAttribute(new Int8Array(read('nor')), 4));
      geo.setAttribute('aUv', new THREE.BufferAttribute(new Int16Array(read('uv')), 2, true));
      if (name === 'shell') geo.setAttribute('aLm', new THREE.BufferAttribute(new Uint16Array(read('lm')), 2, true));
      else {
        geo.setAttribute('aDay', new THREE.BufferAttribute(new Uint8Array(read('day')), 4, true));
        geo.setAttribute('aEve', new THREE.BufferAttribute(new Uint8Array(read('eve')), 4, true));
      }
      const index = new Uint8Array(m.indices * 4);
      MeshoptDecoder.decodeIndexBuffer(index, m.indices, 4, data.subarray(m.idx[0], m.idx[0] + m.idx[1]));
      geo.setIndex(new THREE.BufferAttribute(new Uint32Array(index.buffer), 1));

      const pal = new Float32Array(256 * 2 * 4);
      m.palette.forEach((q, i) => {
        const c = q.col; // glTF factors are already linear
        pal.set([c[0], c[1], c[2], q.gloss], i * 4);
        pal.set([q.glow, /Metal|Steel|Mirror/.test(q.name) ? 1 : 0, q.alpha, 0], (256 + i) * 4);
      });
      const tPal = new THREE.DataTexture(pal, 256, 2, THREE.RGBAFormat, THREE.FloatType);
      tPal.needsUpdate = true;
      garbage.push(tPal, geo);

      const mats = m.groups.map((g, i) => {
        geo.addGroup(g.start, g.count, i);
        const defines: Record<string, string> = {};
        if (name === 'shell') defines.SHELL = '';
        if (g.tex) defines.MAP = '';
        if (g.blend) defines.BLEND = '';
        if (g.blend || (!g.tex && name === 'shell')) defines.NEAR = '';
        const mat = new THREE.ShaderMaterial({
          defines,
          uniforms: { ...shared, tPal: { value: tPal }, map: { value: g.tex ? maps.get(g.tex)! : blank }, uP0: { value: new THREE.Vector3(...m.p0) }, uPs: { value: m.ps }, uUv: { value: m.uv } },
          vertexShader: HOME_VERT,
          fragmentShader: HOME_FRAG,
          transparent: g.blend,
          depthWrite: !g.blend,
          alphaToCoverage: !g.blend,
          side: THREE.DoubleSide,
        });
        materials.push(mat);
        return mat;
      });
      const mesh = new THREE.Mesh(geo, mats);
      mesh.frustumCulled = false;
      mesh.renderOrder = name === 'shell' ? 0 : 1;
      house.add(mesh);
      const only = new THREE.ShaderMaterial({ uniforms: mats[0].uniforms, defines: name === 'shell' ? { SHELL: '' } : {}, vertexShader: HOME_VERT, fragmentShader: DEPTH_FRAG, side: THREE.DoubleSide });
      materials.push(only);
      solid.push({ mesh, mats, only });
    }

    const flat: number[] = [];
    const whose: number[] = [];
    for (const [k, ...xz] of plan.caps) {
      const it = items[k];
      if (!it) continue;
      for (let i = 0; i < 6; i += 2) {
        flat.push(xz[i] / 1000, 0, xz[i + 1] / 1000);
        whose.push(k, it.hi[1]);
      }
    }
    const capGeo = new THREE.BufferGeometry();
    capGeo.setAttribute('position', new THREE.Float32BufferAttribute(flat, 3));
    capGeo.setAttribute('aOwn', new THREE.Float32BufferAttribute(whose, 2));
    const capMat = new THREE.ShaderMaterial({ uniforms: shared, vertexShader: CAP_VERT, fragmentShader: CAP_FRAG, side: THREE.DoubleSide });
    const caps = new THREE.Mesh(capGeo, capMat);
    caps.frustumCulled = false;
    house.add(caps);
    garbage.push(capGeo, capMat);

    const pic = (await (await fetch(`${BASE}final${phone ? '-m' : ''}.json`)).json()) as Picture;

    // the graphics card prepares every material in the background while the home stays hidden: drawing it any earlier freezes the page for seconds
    renderer.compile(scene, camera);
    renderer.setRenderTarget(cube); // drawing into a picture needs its own version of each material
    solid.forEach((q) => { q.mesh.material = q.only; });
    const depthReady = renderer.compileAsync(house, camera, scene);
    solid.forEach((q) => { q.mesh.material = q.mats; });
    const pictureReady = renderer.compileAsync(scene, camera);
    renderer.setRenderTarget(null);
    await Promise.all([depthReady, pictureReady]).catch(() => undefined);
    await renderer.compileAsync(scene, camera).catch(() => undefined);
    house.visible = true;

    // the evening room photographs itself once; its own picture becomes its reflections
    choreograph(1);
    shared.uEvening.value = 1;
    shared.uWipe.value = 2;
    shared.uCut.value = 9;
    shared.uBuild.value = 1;
    shared.uLinear.value = 1;
    shared.uFade.value = 0;
    lines.visible = letterMesh.visible = false;
    const eye = new THREE.CubeCamera(0.05, 60, cube);
    eye.position.set(1.8, 1.35, 0.6);
    scene.add(eye);
    eye.update(renderer, scene);
    scene.remove(eye);
    shared.uLinear.value = 0;
    shared.tEnv.value = cube.texture;
    shared.uEnv.value = 1;

    // where the finished picture was taken from, and how deep the home is seen from there
    const from = new THREE.PerspectiveCamera(50, 1, 0.05, 60);
    const az = THREE.MathUtils.degToRad(pic.az);
    const el = THREE.MathUtils.degToRad(pic.el);
    from.position.set(pic.eye[0] - 7.26, pic.eye[2], 5.474 - pic.eye[1]);
    from.lookAt(from.position.x - Math.sin(az) * Math.cos(el), from.position.y - Math.sin(el), from.position.z - Math.cos(az) * Math.cos(el));
    from.updateMatrixWorld();
    from.projectionMatrix.makePerspective(...([-1 - pic.cx, 1 - pic.cx].map((v) => v * pic.hw * 0.05) as [number, number]), (1 - pic.cy) * pic.hh * 0.05, (-1 - pic.cy) * pic.hh * 0.05, 0.05, 60);
    from.projectionMatrixInverse.copy(from.projectionMatrix).invert();
    shared.uPlateM.value.multiplyMatrices(from.projectionMatrix, from.matrixWorldInverse);
    const wideZ = phone ? 768 : 2048;
    const deep = new THREE.WebGLRenderTarget(wideZ, Math.round((wideZ * pic.hh) / pic.hw), { type: THREE.HalfFloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    garbage.push(deep);
    const others = [...scene.children.filter((o) => o.visible && o !== house), caps];
    others.forEach((o) => { o.visible = false; });
    solid.forEach((q) => { q.mesh.material = q.only; });
    const back = scene.background;
    scene.background = null;
    renderer.setRenderTarget(deep);
    renderer.setClearColor(0xffffff, 1);
    renderer.clear();
    renderer.render(scene, from);
    renderer.setRenderTarget(null);
    scene.background = back;
    others.forEach((o) => { o.visible = true; });
    solid.forEach((q) => { q.mesh.material = q.mats; });
    shared.tPlateZ.value = deep.texture;
    lines.visible = letterMesh.visible = true;
    // the driver finishes its work only when a view is first drawn: draw every stage once now, so the first scroll
    // does not stutter; the page's own frame paints the opening over it before the screen updates
    for (const stage of [0.14, 0.2, 0.3, 0.5, 0.6, 0.67, 0.69, 0.76, 0.84, 0.88, 0.93]) {
      homeReady = true;
      bornAt = 0;
      render(stage, 9, 0, 0);
      homeReady = false;
      bornAt = -1;
      await new Promise((next) => setTimeout(next));
    }
    homeReady = true;
    onProgress(1);
    // the finished picture is large and only needed at the end, so it follows on its own
    const sharp = !phone && canvas.width > 2100 && renderer.capabilities.maxTextureSize >= 8192;
    texture(`${BASE}final${phone ? '-m' : sharp ? '-4k' : ''}.webp`, 8192, true, false)
      .then((t) => { shared.tPlate.value = t; plateAt = 0; })
      .catch(() => undefined); // without it the live room simply stays
  }

  const shot = new Array<number>(9).fill(0);
  let aspect = 1;
  const target = new THREE.Vector3();

  function render(p: number, t: number, mx: number, my: number) {
    if (homeReady && bornAt < 0) bornAt = t;
    if (plateAt === 0) plateAt = t;
    // a visitor who scrolls before the home has arrived sees it grow in, not pop
    const have = homeReady ? smooth(clamp01((t - bornAt) / 1.2)) : 0;
    const q = homeReady ? p : Math.min(p, 0.075);
    const built = homeReady ? Math.min(p, 0.075 + have) : 0;

    shared.uDraw.value = Math.max(smooth(clamp01(t / 3.4)), span(p, 0.02, 0.09));
    shared.uBuild.value = built;
    shared.uCut.value = 2.45 + 1.2 * smooth(span(q, 0.72, 0.775));
    shared.uWipe.value = span(built, 0.08, 0.25) * 1.12;
    shared.uFade.value = 1 - smooth(span(built, 0.3, 0.42));
    shared.uGrid.value = 1 - smooth(span(q, 0.12, 0.34));
    shared.uShade.value = smooth(span(built, 0.14, 0.32));
    shared.uOpen.value.w = smooth(span(q, 0.79, 0.88)); // curtains draw apart as you walk up
    shared.uPlate.value.set(span(q, 0.862, 0.94) * smooth(clamp01((t - plateAt) / 0.8)), smooth(span(q, 0.885, 0.891)));
    const eve = smooth(span(q, 0.57, 0.69));
    shared.uEvening.value = eve;
    if (eve < 0.5) paper.copy(paperDay).lerp(paperDusk, eve * 2);
    else paper.copy(paperDusk).lerp(paperEve, eve * 2 - 1);
    letterMat.opacity = smooth(clamp01((t - 2) / 1.3)) * (1 - smooth(span(q, 0.085, 0.14)));
    letterMesh.visible = letterMat.opacity > 0.002;
    lines.visible = shared.uFade.value > 0.002;
    if (homeReady) choreograph(built);

    shotAt(q, shot);
    const tall = aspect < 0.9;
    const side = shot[8];
    // phones: the home fills the width and sits in the upper part, words below
    const fit = tall ? Math.max(1, (15.6 + 3.6 * span(q, 0.09, 0.2)) / 17.6 / aspect) : Math.max(1, 1.42 / aspect);
    const wide = 1 + (fit - 1) * clamp01((shot[3] - 5.92) / 7);
    let fov = tall ? shot[4] + clamp01((shot[4] - 30) / 24) * 3 : shot[4];
    // phones: at the end the lens opens up and the picture moves above the paper sheet with the words
    const open = tall ? smooth(span(q, 0.925, 0.985)) : 0;
    const half = Math.min(0.767, 0.44 / aspect);
    if (tall) fov += (THREE.MathUtils.radToDeg(2 * Math.atan(half)) - fov) * open;
    // very wide windows: the lens never looks past the sides of the finished picture
    if (!tall) fov = Math.min(fov, fov + (THREE.MathUtils.radToDeg(2 * Math.atan(0.985 / aspect)) - fov) * smooth(span(q, 0.8, 0.885)));
    const loose = span(q, 0.09, 0.16) * (1 - span(q, 0.8, 0.86));
    const az = THREE.MathUtils.degToRad(shot[1] + mx * 2.4 * loose);
    const el = THREE.MathUtils.degToRad(Math.min(89.6, shot[2] - my * 1.2 * loose));
    const d = (shot[3] * wide) / (2 * Math.tan(THREE.MathUtils.degToRad(shot[4]) / 2));
    target.set(shot[5], shot[6], shot[7]);
    camera.position.set(target.x + d * Math.sin(az) * Math.cos(el), target.y + d * Math.sin(el), target.z + d * Math.cos(az) * Math.cos(el));
    camera.fov = fov;
    camera.near = d > 20 ? 5 : 0.05;
    camera.far = d + 220;
    camera.aspect = aspect;
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] -= tall ? 0 : side * 0.4;
    camera.projectionMatrix.elements[9] -= tall ? side * 0.34 + (1 - 0.52 / half) * open : -0.1 * smooth(span(q, 0.8, 0.885)); // lens shift: the chandelier hangs clear of the menu
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    renderer.render(scene, camera);
  }

  return {
    render,
    load,
    resize(width, height, ratio) {
      aspect = width / height;
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      shared.uRes.value.set(width * ratio, height * ratio);
      shared.uPx.value = ratio;
    },
    capture: () => canvas.toDataURL('image/png'),
    dispose() {
      garbage.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      [lineGeo, sheet, letterTex, letterMat, tItem, cube, blank].forEach((g) => g.dispose());
      renderer.dispose();
    },
  };
}
