import { STORAGE_CONFIG, uploadImage } from "./blob-storage";

async function optimizeImage(file: File): Promise<File> {
  if (file.type === "image/gif") return file;
  if (file.size > STORAGE_CONFIG.maxFileSize) {
    throw new Error(`A imagem original não pode exceder ${STORAGE_CONFIG.maxFileSize / 1024 / 1024} MB.`);
  }
  if (typeof createImageBitmap !== "function") {
    throw new Error("Este navegador não suporta a optimização de imagens. Carregue um GIF ou tente outro navegador.");
  }
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Não foi possível preparar a imagem para optimização.");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => result ? resolve(result) : reject(new Error("Não foi possível converter a imagem para WebP.")), "image/webp", 0.82);
    });
    const stem = file.name.replace(/\.[^.]+$/, "") || "imagem";
    return new File([blob], `${stem}.webp`, { type: "image/webp", lastModified: Date.now() });
  } finally {
    bitmap.close();
  }
}

export async function uploadOptimizedContentImage(file: File): Promise<string> {
  const preparedFile = await optimizeImage(file);
  const uploaded = await uploadImage(preparedFile, "content");
  return uploaded.url;
}
