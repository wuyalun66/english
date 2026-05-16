import PracticeShell from "@/components/practice/practice-shell";
import { getVocabularyCollections } from "@/lib/vocabulary.server";

export const metadata = {
  title: "练习 | English Daily",
};

export default function PracticePage() {
  const collections = getVocabularyCollections();

  return (
    <main className="page-shell">
      <section className="practice-page-section">
        <PracticeShell collections={collections} />
      </section>
    </main>
  );
}
