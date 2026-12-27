// POST /api/pdf: fills the built-in sample fillable PDF with the confirmed answers.
// JSON body: { answers: { full_name, date_of_birth, phone, candidate_id, post } }
// Returns the filled PDF. Signature and declaration boxes are never touched.
// No key is needed: this runs on the server with pdf-lib only.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { parseAnswers, pdfValues, SAMPLE_PDF_PATH } from "../../../lib/pdf-fill";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Send the answers as JSON." }, { status: 400 });
  }
  const parsed = parseAnswers(body);
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });

  try {
    const template = await readFile(path.join(process.cwd(), SAMPLE_PDF_PATH));
    const doc = await PDFDocument.load(template);
    const form = doc.getForm();
    const font = await doc.embedFont(StandardFonts.Helvetica);

    const values = pdfValues(parsed.answers);
    for (const [name, value] of Object.entries(values)) {
      if (!value) continue; // skipped boxes stay empty
      form.getTextField(name).setText(value);
    }
    form.updateFieldAppearances(font);

    const bytes = await doc.save();
    return new Response(Buffer.from(bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="sample-job-application-filled.pdf"',
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("PDF fill failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "The PDF could not be filled. Please try again." }, { status: 500 });
  }
}
