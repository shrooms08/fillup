// The Fill screen route (task 2): /fill?lang=hi&form=sample
// The language comes from the Start screen; with no valid value it is Hindi.
import FillScreen from "./fill-screen";
import { languageFromParam } from "../../lib/languages";

type PageProps = { searchParams: Promise<{ lang?: string; form?: string }> };

export default async function FillPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const language = languageFromParam(params.lang);
  return <FillScreen language={language} />;
}
