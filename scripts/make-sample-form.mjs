// Builds the built-in sample fillable PDF: public/forms/sample-job-application.pdf.
// Run once with: npm run make-sample-pdf
// The field names match the ids in lib/sample-form.ts, so the server can fill them.
// Made-up form, no real people.
import fs from "node:fs/promises";
import path from "node:path";
import pkg from "pdf-lib";

const { PDFDocument, StandardFonts, rgb } = pkg;

const OUT = path.join("public", "forms", "sample-job-application.pdf");

const TEXT_FIELDS = [
  { id: "full_name", label: "Full name" },
  { id: "date_of_birth", label: "Date of birth (DD/MM/YYYY)" },
  { id: "phone", label: "Mobile phone number (10 digits)" },
  { id: "candidate_id", label: "Candidate ID number" },
  { id: "post", label: "Post applied for" },
];

const doc = await PDFDocument.create();
doc.setTitle("Job application (sample)");
const page = doc.addPage([595, 842]);
const font = await doc.embedFont(StandardFonts.Helvetica);
const bold = await doc.embedFont(StandardFonts.HelveticaBold);
const line = rgb(0.62, 0.69, 0.62);

page.drawText("Job application (sample)", { x: 60, y: 780, size: 20, font: bold });
page.drawText("Made-up sample form. Fill in the boxes. You sign and submit it yourself.", {
  x: 60,
  y: 758,
  size: 10,
  font,
});

const form = doc.getForm();
let y = 700;
for (const f of TEXT_FIELDS) {
  page.drawText(f.label, { x: 60, y: y + 32, size: 11, font: bold });
  const box = form.createTextField(f.id);
  box.addToPage(page, { x: 60, y, width: 475, height: 24, borderColor: line, borderWidth: 1 });
  y -= 70;
}

// Signature: left empty on purpose. The person signs it themselves.
page.drawText("Signature (you sign here)", { x: 60, y: 362, size: 11, font: bold });
const signature = form.createTextField("signature");
signature.addToPage(page, { x: 60, y: 290, width: 475, height: 60, borderColor: line, borderWidth: 1 });

// Declaration: left unticked on purpose. The person agrees to it themselves.
page.drawText("Declaration", { x: 60, y: 240, size: 11, font: bold });
const declaration = form.createCheckBox("declaration");
declaration.addToPage(page, { x: 60, y: 206, width: 16, height: 16, borderColor: line, borderWidth: 1 });
page.drawText("I confirm that the details above are correct. (Left for you to tick.)", {
  x: 84,
  y: 209,
  size: 10,
  font,
});

form.updateFieldAppearances(font);
const bytes = await doc.save();
await fs.mkdir(path.dirname(OUT), { recursive: true });
await fs.writeFile(OUT, bytes);
console.log(`Wrote ${OUT} (${bytes.length} bytes)`);
