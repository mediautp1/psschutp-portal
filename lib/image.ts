import imageCompression from "browser-image-compression";

// Shrinks a photo in the browser before upload: WebP, at most `maxPx` wide or
// tall, aiming for <= 250 KB. Saves members' mobile data and our free storage.
export async function compressImage(
  file: File,
  maxPx = 1600,
  onProgress?: (percent: number) => void,
): Promise<File> {
  const blob = await imageCompression(file, {
    maxWidthOrHeight: maxPx,
    maxSizeMB: 0.25,
    fileType: "image/webp",
    initialQuality: 0.8,
    useWebWorker: true,
    onProgress,
  });
  return new File([blob], file.name.replace(/\.\w+$/, "") + ".webp", { type: "image/webp" });
}

/** Width and height of an image file, in pixels. */
export async function imageSize(file: Blob): Promise<{ width: number; height: number }> {
  const bitmap = await createImageBitmap(file);
  const size = { width: bitmap.width, height: bitmap.height };
  bitmap.close();
  return size;
}
