import { spell } from "@/lib/content/spell";
import { titled } from "@/lib/metadata";

export function generateMetadata({ params }: { params: { lemma: string } }) {
  let word = params.lemma;
  try {
    word = decodeURIComponent(word);
  } catch {
    // A broken address: the page itself says that there is no such word.
  }
  word = spell(word.toLowerCase()).slice(0, 40);
  return titled(word, `What “${word}” means in Turkish, with example sentences.`);
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
