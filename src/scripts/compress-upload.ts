// Shrinks large photos to WebP in the browser before upload, so the VPS never resizes images.
const MAX_SIDE = 1600;

document.querySelectorAll<HTMLInputElement>('input[type=file][data-compress]').forEach((input) => {
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file || file.size < 300_000 || !('createImageBitmap' in window)) return;
    const bitmap = await createImageBitmap(file).catch(() => null);
    if (!bitmap) return;
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/webp', 0.82));
    if (!blob || blob.type !== 'image/webp' || blob.size >= file.size) return;
    const list = new DataTransfer();
    list.items.add(new File([blob], 'anh.webp', { type: blob.type }));
    input.files = list.files;
  });
});
