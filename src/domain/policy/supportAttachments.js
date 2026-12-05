export const SUPPORT_ATTACHMENT_ACCEPT = 'image/png,image/jpeg';
export function validateSupportFiles(files, existingCount = 0) {
  if (files.length + existingCount > 5) return 'Cada solicitud admite hasta 5 capturas.';
  for (const file of files) {
    if (!['image/png', 'image/jpeg'].includes(file.type)) return 'Adjunta capturas PNG o JPEG.';
    if (!file.size || file.size > 5 * 1024 * 1024) return 'Cada captura debe ocupar entre 1 byte y 5 MB.';
  }
  return '';
}
