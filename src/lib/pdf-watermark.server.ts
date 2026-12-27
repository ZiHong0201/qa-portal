import { degrees, ParseSpeeds, PDFDocument, type PDFFont, rgb, StandardFonts } from "pdf-lib";

/** How strongly the name shows: readable on a white page, no bar to reading under it. */
const OPACITY = 0.18;
/** The slant on the page as it is read, in degrees. */
const SLANT = 35;
/** Where the name sits down the page, as shares of its height. */
const ROWS = [0.23, 0.5, 0.77];

/**
 * Only what the PDF's built-in font can draw. It has the Latin letters and
 * nothing else, and refuses a whole line over one character it lacks.
 */
function drawable(text: string, font: PDFFont): string {
  const known = new Set(font.getCharacterSet());
  return Array.from(text.normalize("NFC"))
    .filter((c) => known.has(c.codePointAt(0)!))
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * The name to put on a student's copy. One written only in Chinese, say, would
 * come out blank in the PDF's font, so the email they log in with stands in.
 */
export function nameForPdf(name: string | null | undefined, email: string | null | undefined): string {
  const latin = (name ?? "").replace(/[^A-Za-zÀ-ÖØ-öø-ÿ]/g, "");
  return latin.length >= 2 ? name! : (email ?? "");
}

/**
 * A copy of a PDF with `text` slanted across every page, three times over, so
 * that a cropped photo of a page still carries it.
 *
 * Throws if the file cannot be read, a password-protected one included.
 */
export async function watermarkPdf(file: ArrayBuffer | Uint8Array, text: string): Promise<Uint8Array> {
  // Without these two settings pdf-lib stops for breath every few objects,
  // which is for keeping a browser page responsive and only slows a server.
  const pdf = await PDFDocument.load(file, { updateMetadata: false, parseSpeed: ParseSpeeds.Fastest });
  const font = await pdf.embedFont(StandardFonts.HelveticaBold);
  const line = drawable(text, font);

  for (const page of pdf.getPages()) {
    // The part of the page that shows; scans are often cropped or turned.
    const box = page.getCropBox();
    const turned = ((page.getRotation().angle % 360) + 360) % 360;
    const sideways = turned % 180 !== 0;
    const width = sideways ? box.height : box.width;
    const height = sideways ? box.width : box.height;

    // As big as fits across the page on the slant, up to a limit for short names.
    const slant = (SLANT * Math.PI) / 180;
    const size = Math.min(width / 16, (width * 0.85) / Math.cos(slant) / font.widthOfTextAtSize(line, 1));
    const textWidth = font.widthOfTextAtSize(line, size);

    // Everything is worked out as the page is read, then turned with the page.
    const turn = (turned * Math.PI) / 180;
    const angle = slant + turn;
    for (const row of ROWS) {
      const down = (0.5 - row) * height;
      const centreX = box.x + box.width / 2 - down * Math.sin(turn);
      const centreY = box.y + box.height / 2 + down * Math.cos(turn);
      const halfW = textWidth / 2;
      const halfH = size * 0.35;
      page.drawText(line, {
        x: centreX - halfW * Math.cos(angle) + halfH * Math.sin(angle),
        y: centreY - halfW * Math.sin(angle) - halfH * Math.cos(angle),
        size,
        font,
        color: rgb(0.35, 0.35, 0.35),
        opacity: OPACITY,
        rotate: degrees(SLANT + turned),
      });
    }
  }
  return pdf.save({ objectsPerTick: Infinity });
}
