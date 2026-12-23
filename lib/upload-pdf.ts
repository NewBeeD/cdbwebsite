import "server-only";
import { PDFDict, PDFDocument, PDFName } from "pdf-lib";
import { MAX_UPLOAD_BYTES, UploadProblem } from "./upload-images";

/**
 * A PDF to publish (a letter, a report): checked that it is one, and saved again without
 * its hidden details (author, the program and computer that made it, the XMP block), the
 * way cleanImage() strips a photo's EXIF. The pages are kept exactly.
 */
export async function cleanPdf(input: Buffer): Promise<Buffer> {
  if (input.length > MAX_UPLOAD_BYTES) throw new UploadProblem("The file is over 10 MB.");
  if (input.subarray(0, 5).toString("latin1") !== "%PDF-") {
    throw new UploadProblem("That file isn't a PDF. Save it as a PDF and try again.");
  }
  let pdf: PDFDocument;
  try {
    pdf = await PDFDocument.load(input, { updateMetadata: false });
  } catch {
    throw new UploadProblem(
      "That PDF couldn't be read (it may be locked with a password). Save a fresh copy and try again.",
    );
  }
  // Empty the document information (title, author, dates, software) and drop the XMP copy.
  const infoRef = pdf.context.trailerInfo.Info;
  const info = infoRef ? pdf.context.lookup(infoRef) : undefined;
  if (info instanceof PDFDict) for (const key of info.keys()) info.delete(key);
  pdf.catalog.delete(PDFName.of("Metadata"));
  return Buffer.from(await pdf.save({ useObjectStreams: true }));
}
