import * as THREE from "three";
import type { Kit } from "./kit";

/** Fetches the pictures under public/art. As much of the work as the browser allows happens away from the page. */

const fileOf = (name: string, small: boolean): string => `/art/${name}${small ? "-s" : ""}.avif`;
/** Pictures with more points than this are sent to the graphics card in strips, and a strip has no more than this many. */
const LARGE = 1_100_000;
const STRIP = 300_000;

const frame = (): Promise<unknown> => new Promise((done) => requestAnimationFrame(done));
let line: Promise<unknown> = Promise.resolve();
/** A frame of one's own: pictures that arrive together go to the graphics card one after another. */
const turn = (): Promise<unknown> => (line = line.then(frame));

async function loadImage(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

type Answer = { readonly id: number; readonly pixels?: ImageData; readonly error?: string };
interface Hand {
  unpack(url: string): Promise<ImageData>;
}

function hire(): Hand | null {
  if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") return null;
  const worker = new Worker(new URL("./pixels.worker.ts", import.meta.url), { type: "module" });
  const waiting = new Map<number, { done(pixels: ImageData): void; fail(error: Error): void }>();
  let count = 0;
  let broken = false;
  worker.onmessage = ({ data: { id, pixels, error } }: MessageEvent<Answer>) => {
    const order = waiting.get(id);
    waiting.delete(id);
    if (pixels) order?.done(pixels);
    else order?.fail(new Error(error));
  };
  worker.onerror = () => {
    broken = true;
    waiting.forEach(({ fail }) => fail(new Error("The worker stopped")));
    waiting.clear();
  };
  return {
    unpack: (url) => new Promise((done, fail) => {
      if (broken) return fail(new Error("The worker stopped"));
      const id = count++;
      waiting.set(id, { done, fail });
      worker.postMessage({ id, url: new URL(url, window.location.href).href });
    }),
  };
}

let hand: Hand | null | undefined;

async function unpackHere(url: string): Promise<ImageData> {
  const image = await loadImage(url);
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("No 2D canvas");
  context.translate(0, canvas.height);
  context.scale(1, -1);
  context.drawImage(image, 0, 0);
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

/** Pixels with the bottom row first, the way WebGL reads them. */
export async function loadPixels(name: string, small: boolean): Promise<ImageData> {
  const url = fileOf(name, small);
  hand = hand === undefined ? hire() : hand;
  // a browser that cannot do it there does it here
  return hand ? hand.unpack(url).catch(() => unpackHere(url)) : unpackHere(url);
}

const BITMAP = { imageOrientation: "flipY", premultiplyAlpha: "none", colorSpaceConversion: "none" } as const;

/** Some browsers accept the request to turn a picture over and then ignore it, so it is tried on two dots first. */
async function testFlip(): Promise<boolean> {
  try {
    const dots = new ImageData(new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255]), 1, 2);
    const flipped = await createImageBitmap(dots, BITMAP);
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [1, 2];
    const context = canvas.getContext("2d");
    context?.drawImage(flipped, 0, 0);
    return context?.getImageData(0, 0, 1, 1).data[0] === 0;
  } catch {
    return false;
  }
}
let canFlip: Promise<boolean> | undefined;

async function loadBitmap(url: string): Promise<ImageBitmap | null> {
  canFlip ??= testFlip();
  if (!(await canFlip)) return null;
  try {
    const answer = await fetch(url);
    return answer.ok ? await createImageBitmap(await answer.blob(), BITMAP) : null;
  } catch {
    return null; // the ordinary way reports what is wrong
  }
}

function set(texture: THREE.Texture, repeat: boolean): void {
  texture.wrapS = texture.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 4;
}

type Whole = THREE.DataTexture | THREE.DataArrayTexture;

/**
 * Puts a strip into a picture that is on the graphics card already. three.js can do this too, but asks the card for its
 * settings every time, and the page then waits until the card has finished all it was doing.
 */
function put(renderer: THREE.WebGLRenderer, whole: Whole, y: number, strip: ImageBitmap | { readonly pixels: ImageData; readonly high: number; readonly layer: number }): void {
  const gl = renderer.getContext();
  if (!(gl instanceof WebGL2RenderingContext)) return;
  const { __webglTexture: target } = renderer.properties.get(whole) as { readonly __webglTexture?: WebGLTexture };
  if (!target) return;
  const kind = strip instanceof ImageBitmap ? gl.TEXTURE_2D : gl.TEXTURE_2D_ARRAY;
  renderer.state.bindTexture(kind, target);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  if (strip instanceof ImageBitmap) return gl.texSubImage2D(kind, 0, 0, y, gl.RGBA, gl.UNSIGNED_BYTE, strip);
  const { pixels: { data, width }, high, layer } = strip;
  gl.texSubImage3D(kind, 0, 0, y, layer, width, high, 1, gl.RGBA, gl.UNSIGNED_BYTE, data, y * width * 4);
}

/** The smaller copies are made once, from the finished picture. */
function shrink(renderer: THREE.WebGLRenderer, whole: Whole): void {
  const gl = renderer.getContext();
  const { __webglTexture: target } = renderer.properties.get(whole) as { readonly __webglTexture?: WebGLTexture };
  if (!(gl instanceof WebGL2RenderingContext) || !target) return;
  const kind = whole instanceof THREE.DataArrayTexture ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D;
  renderer.state.bindTexture(kind, target);
  gl.generateMipmap(kind);
}

/** Pictures of one size, one behind another. There is room for all of them at once; `fillLayer` brings each. */
export function makeLayers(renderer: THREE.WebGLRenderer, width: number, height: number, count: number): THREE.DataArrayTexture {
  const texture = new THREE.DataArrayTexture(null, width, height, count);
  set(texture, false);
  texture.generateMipmaps = true;
  texture.source.dataReady = false;
  texture.needsUpdate = true;
  renderer.initTexture(texture);
  return texture;
}

/** `rest` is called before each strip. */
export async function fillLayer(renderer: THREE.WebGLRenderer, layers: THREE.DataArrayTexture, layer: number, pixels: ImageData, rest: () => Promise<unknown> = turn): Promise<void> {
  const tall = Math.ceil(STRIP / pixels.width);
  for (let y = 0; y < pixels.height; y += tall) {
    await rest();
    put(renderer, layers, y, { pixels, layer, high: Math.min(tall, pixels.height - y) });
  }
  await rest();
  shrink(renderer, layers);
}

/** A large picture, one strip a frame, so that no single frame waits for all of it. */
async function sendInStrips(renderer: THREE.WebGLRenderer, bitmap: ImageBitmap, repeat: boolean): Promise<THREE.Texture> {
  const { width, height } = bitmap;
  const whole = new THREE.DataTexture(null, width, height);
  set(whole, repeat);
  whole.generateMipmaps = true;
  whole.source.dataReady = false; // room is made now, the picture follows
  whole.needsUpdate = true;
  renderer.initTexture(whole);
  const tall = Math.ceil(STRIP / width);
  for (let y = 0; y < height; y += tall) {
    await turn();
    const strip = await createImageBitmap(bitmap, 0, y, width, Math.min(tall, height - y));
    put(renderer, whole, y, strip);
    strip.close();
  }
  await turn();
  shrink(renderer, whole);
  bitmap.close();
  return whole;
}

export async function loadRelief(name: string, { small, fresh, renderer }: Pick<Kit, "small" | "fresh"> & Partial<Pick<Kit, "renderer">>, repeat = false): Promise<THREE.Texture> {
  const url = fileOf(name, small);
  const bitmap = await loadBitmap(url);
  if (bitmap && renderer && bitmap.width * bitmap.height > LARGE) return sendInStrips(renderer, bitmap, repeat);
  const texture = new THREE.Texture(bitmap ?? (await loadImage(url)));
  if (bitmap) {
    texture.flipY = false; // already turned over
    texture.onUpdate = () => { bitmap.close(); texture.onUpdate = null; }; // the graphics card has its own copy now
  }
  fresh.add(texture);
  set(texture, repeat);
  texture.needsUpdate = true;
  return texture;
}
