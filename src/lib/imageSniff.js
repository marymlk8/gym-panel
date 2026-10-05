// تشخیص نوع واقعی تصویر از روی بایت‌های ابتدای فایل (magic bytes).
// file.type را مرورگر/کلاینت می‌فرستد و قابل جعل است؛ این تابع فقط به محتوا نگاه می‌کند.

const startsWith = (buf, bytes, offset = 0) =>
  buf.length >= offset + bytes.length && bytes.every((b, i) => buf[offset + i] === b);

const ascii = (buf, start, end) => buf.subarray(start, end).toString("latin1");

/** خروجی: { mime, ext } یا null اگر JPEG/PNG/GIF/WebP نباشد */
export function sniffImage(buf) {
  if (!buf || buf.length < 12) return null;

  if (startsWith(buf, [0xff, 0xd8, 0xff])) return { mime: "image/jpeg", ext: "jpg" };
  if (startsWith(buf, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { mime: "image/png", ext: "png" };

  const gif = ascii(buf, 0, 6);
  if (gif === "GIF87a" || gif === "GIF89a") return { mime: "image/gif", ext: "gif" };

  if (ascii(buf, 0, 4) === "RIFF" && ascii(buf, 8, 12) === "WEBP") return { mime: "image/webp", ext: "webp" };

  return null;
}
