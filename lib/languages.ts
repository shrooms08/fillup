// The languages the person can speak in, shown on the Start screen.
// Only Hindi is wired up. Tamil and Bengali are shown as "coming soon" (demo).
// sarvamCode is the BCP-47 code sent to Sarvam (speech to text, text to speech, chat).

export type LanguageId = "hi" | "ta" | "bn";

export type LanguageOption = {
  id: LanguageId;
  name: string; // English name
  native: string; // name in its own script
  sarvamCode: string; // BCP-47 code for Sarvam
  ready: boolean; // false: shown in the picker as "coming soon" (demo)
};

export const LANGUAGES: LanguageOption[] = [
  { id: "hi", name: "Hindi", native: "हिन्दी", sarvamCode: "hi-IN", ready: true },
  { id: "ta", name: "Tamil", native: "தமிழ்", sarvamCode: "ta-IN", ready: false },
  { id: "bn", name: "Bengali", native: "বাংলা", sarvamCode: "bn-IN", ready: false },
];

// The language for a ?lang= value. Anything that is not a ready language gets Hindi.
export function languageFromParam(value: string | null | undefined): LanguageOption {
  const found = LANGUAGES.find((l) => l.id === value && l.ready);
  return found ?? LANGUAGES[0];
}

// A short note for the chat step, so the model knows which language the answer was in.
export function chatLanguageNote(sarvamCode: string): string {
  const lang = LANGUAGES.find((l) => l.sarvamCode === sarvamCode);
  return lang
    ? `The person answers in ${lang.name} (${lang.sarvamCode}). The spoken words are in that language.`
    : "";
}
