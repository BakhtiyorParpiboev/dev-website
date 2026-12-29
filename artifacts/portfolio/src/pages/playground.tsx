import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";
import { useListPlaygroundWords } from "@workspace/api-client-react";
import { PublicShell, Reveal } from "@/components/site";
import { BubblePreview } from "@/components/playground/bubble-preview";
import { usePreferences } from "@/lib/preferences";
import { useSeo } from "@/lib/seo";
import { GAMES } from "@/lib/playground/games";

function WordBubblesTile() {
  const { t } = usePreferences();
  const q = useListPlaygroundWords();
  const words = q.data ?? [];
  return (
    <span className="game-tile-icon" aria-hidden="true">
      {q.isLoading ? <span className="game-tile-note">{t("Loading…")}</span>
        : q.isError ? <span className="game-tile-note">{t("Preview unavailable")}</span>
        : words.length === 0 ? <span className="game-tile-note">{t("No words yet")}</span>
        : <BubblePreview words={words} />}
    </span>
  );
}

function WordCount() {
  const { t, language } = usePreferences();
  const q = useListPlaygroundWords();
  if (!q.data) return null;
  const count = q.data.length;
  return <span className="game-tile-meta">{count.toLocaleString(language)} {count === 1 ? t("word") : t("words")}</span>;
}

export default function Playground() {
  const { t } = usePreferences();
  useSeo({
    title: t("Playground"),
    description: t("Small games by Parpiboev Bakhtiyor, software engineer, built for learning and fun."),
    path: "/playground",
  });

  return (
    <PublicShell>
      <section aria-labelledby="playground-title" className="collection-page playground-page">
        <header className="collection-header rise">
          <div className="collection-topline">
            <p className="eyebrow">{t("Games")}</p>
            <Link href="/" className="collection-back"><ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" /> {t("Back home")}</Link>
          </div>
          <h1 id="playground-title">{t("Playground")}<span>.</span></h1>
          <div className="collection-intro"><p>{t("Small games I build for learning and fun. Pick one to play.")}</p></div>
        </header>
        <ul className="game-grid">
          {GAMES.map((game, i) => (
            <Reveal as="li" key={game.slug} delay={i * 60}>
              <Link href={game.path} data-testid={`link-game-${game.slug}`} className="game-tile">
                {game.slug === "word-bubbles" ? <WordBubblesTile /> : <span className="game-tile-icon" aria-hidden="true" />}
                <span className="game-tile-name">{t(game.title)}</span>
                {game.slug === "word-bubbles" && <WordCount />}
                <span className="sr-only">{t(game.description)}</span>
              </Link>
            </Reveal>
          ))}
        </ul>
      </section>
    </PublicShell>
  );
}
