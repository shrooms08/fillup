// The built-in sample job application. Made-up form, no real people.
// Each field has a fixed format rule (its kind). Signature and declaration
// are never asked and never filled: the app leaves them for the person to do.

export type FieldKind = "name" | "date" | "phone" | "id" | "text" | "post" | "locked";

export type SampleField = {
  id: string;
  label: string;
  kind: FieldKind;
  // The question asked aloud in Hindi, and the English question shown under it.
  question_hi: string;
  question_en: string;
  // Hindi name of the field, used in the read-back sentence.
  label_hi: string;
  // Demo only (no Sarvam key): what the person would have said, as if spoken.
  demo_original: string;
  demo_english: string;
  // Shown instead of an answer for locked fields.
  locked_note?: string;
};

export const SAMPLE_FORM_TITLE = "Job application (sample)";

export const SAMPLE_FIELDS: SampleField[] = [
  {
    id: "full_name",
    label: "Full name",
    kind: "name",
    question_hi: "आपका पूरा नाम क्या है?",
    question_en: "What is your full name?",
    label_hi: "नाम",
    demo_original: "मेरा नाम प्रिया शर्मा है",
    demo_english: "My name is Priya Sharma",
  },
  {
    id: "date_of_birth",
    label: "Date of birth",
    kind: "date",
    question_hi: "आपकी जन्म तिथि क्या है?",
    question_en: "What is your date of birth?",
    label_hi: "जन्म तिथि",
    demo_original: "मेरी जन्म तिथि पंद्रह मार्च उन्नीस सौ अट्ठानवे है",
    demo_english: "My date of birth is 15 March 1998",
  },
  {
    id: "phone",
    label: "Phone number",
    kind: "phone",
    question_hi: "आपका मोबाइल नंबर क्या है?",
    question_en: "What is your mobile phone number?",
    label_hi: "मोबाइल नंबर",
    demo_original: "मेरा मोबाइल नंबर नौ आठ सात छह पाँच चार तीन दो एक शून्य है",
    demo_english: "My phone number is 98765 43210",
  },
  {
    id: "candidate_id",
    label: "Candidate ID number",
    kind: "id",
    question_hi: "आपका आईडी नंबर क्या है?",
    question_en: "What is your candidate ID number?",
    label_hi: "आईडी नंबर",
    demo_original: "मेरा आईडी नंबर सी ए एन चार आठ दो एक सात सात छह पाँच है",
    demo_english: "My candidate ID is CAN 48217765",
  },
  {
    id: "post",
    label: "Post applied for",
    kind: "post",
    question_hi: "आप किस पद के लिए आवेदन कर रहे हैं?",
    question_en: "Which post are you applying for?",
    label_hi: "पद",
    demo_original: "डेटा एंट्री क्लर्क",
    demo_english: "Data entry clerk",
  },
  {
    id: "signature",
    label: "Signature",
    kind: "locked",
    question_hi: "",
    question_en: "",
    label_hi: "हस्ताक्षर",
    demo_original: "",
    demo_english: "",
    locked_note: "Left empty. You sign this yourself.",
  },
  {
    id: "declaration",
    label: "Declaration",
    kind: "locked",
    question_hi: "",
    question_en: "",
    label_hi: "घोषणा",
    demo_original: "",
    demo_english: "",
    locked_note: "Left empty. Read it and agree to it yourself.",
  },
];

// The fields the app asks, in order (locked fields are never asked).
export const ASKED_FIELDS: SampleField[] = SAMPLE_FIELDS.filter((f) => f.kind !== "locked");
