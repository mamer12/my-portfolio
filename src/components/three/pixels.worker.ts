/** Unpacks a picture away from the page, so nothing on it stops moving. Bottom row first, the way WebGL reads pixels. */
interface Order {
  readonly id: number;
  readonly url: string;
}

async function unpack(url: string): Promise<ImageData> {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${url} answered ${answer.status}`);
  const picture = await createImageBitmap(await answer.blob());
  const canvas = new OffscreenCanvas(picture.width, picture.height);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("No 2D canvas");
  context.translate(0, canvas.height);
  context.scale(1, -1);
  context.drawImage(picture, 0, 0);
  picture.close();
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

self.onmessage = ({ data: { id, url } }: MessageEvent<Order>) => {
  unpack(url).then(
    (pixels) => self.postMessage({ id, pixels }, { transfer: [pixels.data.buffer] }),
    (error: unknown) => self.postMessage({ id, error: String(error) }),
  );
};

export {};
