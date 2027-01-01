// Turns a picked or dropped File into the bytes the main process reads.
const IMAGE = /\.(png|jpe?g|webp|gif|bmp|avif)$/i;
// Vision models scale images down anyway; larger ones only cost memory.
const MAX_IMAGE_SIDE = 1600;

export function isImageFile(file: File): boolean {
  return IMAGE.test(file.name);
}

/** Redraw as PNG: Ollama reads few formats, the browser reads many. */
async function toPng(file: File): Promise<ArrayBuffer> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("this image could not be opened");
  }
  const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("this image could not be opened");
  return blob.arrayBuffer();
}

export async function uploadOf(file: File): Promise<FileUpload> {
  const bytes = isImageFile(file) ? await toPng(file) : await file.arrayBuffer();
  return { name: file.name, bytes };
}
