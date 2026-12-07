export const MAX_RESUME_BYTES = 2 * 1024 * 1024;
const MAX_SOURCE_BYTES = 25 * 1024 * 1024;
const MAX_DOCX_EXPANDED_BYTES = 32 * 1024 * 1024;
const MAX_DOCX_ENTRIES = 4096;

const resumeTypes: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

function extensionOf(filename: string) {
  return filename.split(".").pop()?.toLowerCase() ?? "";
}

async function optimizePdf(file: File): Promise<File> {
  const { PDFDocument } = await import("pdf-lib");
  const document = await PDFDocument.load(await file.arrayBuffer());
  const bytes = await document.save({
    addDefaultPage: false,
    useObjectStreams: true,
  });
  return new File([bytes], file.name, { type: resumeTypes.pdf, lastModified: file.lastModified });
}

async function optimizeDocx(file: File): Promise<File> {
  const { unzipSync, zipSync } = await import("fflate");
  const bytes = new Uint8Array(await file.arrayBuffer());
  validateDocxArchiveSize(bytes);
  const archive = unzipSync(bytes);
  if (!archive["[Content_Types].xml"] || !archive["word/document.xml"]) {
    throw new Error("Não foi possível optimizar este DOCX. Guarde novamente o documento e tente outra vez.");
  }
  const compressedBytes = zipSync(archive, { level: 9 });
  return new File([compressedBytes], file.name, { type: resumeTypes.docx, lastModified: file.lastModified });
}

function validateDocxArchiveSize(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const searchStart = Math.max(0, bytes.length - 65_557);
  let endOfCentralDirectory = -1;
  for (let offset = bytes.length - 22; offset >= searchStart; offset -= 1) {
    if (view.getUint32(offset, true) === 0x06054b50) {
      endOfCentralDirectory = offset;
      break;
    }
  }
  if (endOfCentralDirectory < 0) {
    throw new Error("O ficheiro DOCX não contém um arquivo válido.");
  }

  const entryCount = view.getUint16(endOfCentralDirectory + 10, true);
  const centralDirectorySize = view.getUint32(endOfCentralDirectory + 12, true);
  const centralDirectoryOffset = view.getUint32(endOfCentralDirectory + 16, true);
  const centralDirectoryEnd = centralDirectoryOffset + centralDirectorySize;
  if (
    entryCount === 0xffff ||
    entryCount > MAX_DOCX_ENTRIES ||
    centralDirectorySize === 0xffffffff ||
    centralDirectoryOffset === 0xffffffff ||
    centralDirectoryEnd > endOfCentralDirectory
  ) {
    throw new Error("O DOCX é demasiado complexo para ser optimizado automaticamente.");
  }

  let expandedBytes = 0;
  let offset = centralDirectoryOffset;
  for (let entry = 0; entry < entryCount; entry += 1) {
    if (offset + 46 > centralDirectoryEnd || view.getUint32(offset, true) !== 0x02014b50) {
      throw new Error("O arquivo DOCX está danificado.");
    }
    expandedBytes += view.getUint32(offset + 24, true);
    if (expandedBytes > MAX_DOCX_EXPANDED_BYTES) {
      throw new Error("O DOCX expande para um tamanho demasiado grande para ser optimizado.");
    }
    offset += 46 + view.getUint16(offset + 28, true) + view.getUint16(offset + 30, true) + view.getUint16(offset + 32, true);
  }
  if (offset > centralDirectoryEnd) {
    throw new Error("O arquivo DOCX está danificado.");
  }
}

export async function prepareResumeFile(file: File): Promise<File> {
  const extension = extensionOf(file.name);
  if (!resumeTypes[extension]) {
    throw new Error("Seleccione um CV em PDF, DOC ou DOCX.");
  }
  if (file.size <= MAX_RESUME_BYTES) return file;
  if (file.size > MAX_SOURCE_BYTES) {
    throw new Error("O CV excede 25 MB e não pode ser optimizado no navegador. Reduza o tamanho do ficheiro e tente novamente.");
  }

  if (extension === "doc") {
    throw new Error("Este ficheiro DOC excede 2 MB e não pode ser compactado com segurança. Guarde-o como DOCX ou exporte um PDF reduzido e tente novamente.");
  }

  let optimized: File;
  try {
    optimized = extension === "pdf" ? await optimizePdf(file) : await optimizeDocx(file);
  } catch (error) {
    if (error instanceof Error && (
      error.message.startsWith("Não foi possível optimizar") ||
      error.message.startsWith("O arquivo DOCX") ||
      error.message.startsWith("O ficheiro DOCX") ||
      error.message.startsWith("O DOCX")
    )) throw error;
    throw new Error("Não foi possível compactar o CV automaticamente. Reduza o tamanho do ficheiro e tente novamente.");
  }

  if (optimized.size > MAX_RESUME_BYTES) {
    throw new Error("O CV continua acima de 2 MB após a optimização. Reduza o tamanho do ficheiro e tente novamente.");
  }
  return optimized.size < file.size ? optimized : file;
}

export async function resumeToBase64(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const chunks: string[] = [];
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    chunks.push(String.fromCharCode(...bytes.subarray(offset, offset + 0x8000)));
  }
  return btoa(chunks.join(""));
}
