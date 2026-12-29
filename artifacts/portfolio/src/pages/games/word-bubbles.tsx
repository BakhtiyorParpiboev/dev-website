import { lazy, Suspense, useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import {
  getListPlaygroundWordsQueryKey, useCreatePlaygroundWord, useDeletePlaygroundWord,
  useListPlaygroundWords, useUpdatePlaygroundWord,
  type PlaygroundWord, type PlaygroundWordInput,
} from "@workspace/api-client-react";
import { PublicShell } from "@/components/site";
import { ErrorBoundary } from "@/components/error-boundary";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { BubbleArena, type ArenaMode } from "@/components/playground/bubble-arena";
import { WordDialog } from "@/components/playground/word-dialog";
import { useToast } from "@/hooks/use-toast";
import { usePreferences } from "@/lib/preferences";
import { translations, type Message } from "@/lib/translations";
import { useSeo } from "@/lib/seo";
import { getLevel } from "@/lib/playground/levels";
import { matchWords } from "@/lib/playground/search";

const OwnerGate = lazy(() => import("@/components/playground/owner-gate"));

function serverMessage(error: unknown): Message | undefined {
  const message = (error as { data?: { error?: unknown } } | undefined)?.data?.error;
  return typeof message === "string" && Object.hasOwn(translations, message) ? message as Message : undefined;
}
const statusOf = (error: unknown) => (error as { status?: number } | undefined)?.status;

function Stats({ count, burst }: { count: number; burst: number }) {
  const { t, language } = usePreferences();
  const level = getLevel(count);
  const remaining = level.next ? level.next.min - count : 0;
  return (
    <div className="game-stats">
      <p className="game-count" data-testid="text-word-count">
        <strong>{count.toLocaleString(language)}</strong> {count === 1 ? t("word") : t("words")}
      </p>
      <div className={`game-level bubble-color-${level.color}`} data-testid="text-level">
        <span className="game-level-number">{t("Lv")} {level.level}</span>
        <span className="game-level-body">
          <span className="game-level-title">{t(level.title)}</span>
          <span
            className="game-level-bar"
            role="progressbar"
            aria-label={t("Progress to the next level")}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(level.progress * 100)}
            aria-valuetext={level.next ? `${remaining} ${t("more to")} ${t(level.next.title)}` : t("Top level reached")}
          >
            <span style={{ width: `${Math.round(level.progress * 100)}%` }} />
          </span>
          <span className="game-level-next">{level.next ? `${remaining.toLocaleString(language)} ${t("more to")} ${t(level.next.title)}` : t("Top level reached")}</span>
        </span>
        {burst > 0 && <span key={burst} className="level-burst" aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <i key={i} style={{ "--i": i } as React.CSSProperties} />)}</span>}
      </div>
    </div>
  );
}

export default function WordBubbles() {
  const { t } = usePreferences();
  useSeo({
    title: t("Word Bubbles"),
    description: t("A playful glossary of software engineering terms by Parpiboev Bakhtiyor. Tap a bubble to see what it means."),
    path: "/playground/word-bubbles",
  });
  const q = useListPlaygroundWords();
  const words = useMemo(() => q.data ?? [], [q.data]);
  const qc = useQueryClient();
  const { toast } = useToast();

  // Owner controls: Clerk loads after the game first renders.
  const [loadOwner, setLoadOwner] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setLoadOwner(true), 0);
    return () => window.clearTimeout(id);
  }, []);
  const onOwnerChange = useCallback((owner: boolean) => setIsOwner(owner), []);

  const [mode, setMode] = useState<ArenaMode>("play");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<{ word: PlaygroundWord | null } | null>(null);
  const [dialogError, setDialogError] = useState("");
  const [toDelete, setToDelete] = useState<PlaygroundWord | null>(null);
  const [burst, setBurst] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);
  const searchId = useId();

  const create = useCreatePlaygroundWord();
  const update = useUpdatePlaygroundWord();
  const del = useDeletePlaygroundWord();
  const refresh = () => qc.invalidateQueries({ queryKey: getListPlaygroundWordsQueryKey() });

  const matches = useMemo(() => matchWords(words, query), [words, query]);
  const effectiveMode: ArenaMode = isOwner ? mode : "play";

  useEffect(() => {
    if (!isOwner) {
      setDialog(null);
      setToDelete(null);
    }
    if (!isOwner || words.length === 0) setMode("play");
  }, [isOwner, words.length]);
  useEffect(() => { if (expandedId !== null && !words.some((w) => w.id === expandedId)) setExpandedId(null); }, [words, expandedId]);

  // Esc leaves edit/delete mode when no dialog is open.
  useEffect(() => {
    if (effectiveMode === "play" || dialog || toDelete) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) { event.preventDefault(); setMode("play"); }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [effectiveMode, dialog, toDelete]);

  const switchMode = (next: ArenaMode) => {
    setExpandedId(null);
    setMode((current) => (current === next ? "play" : next));
  };

  const handleAuthError = (error: unknown) => {
    const status = statusOf(error);
    if (status === 401 || status === 403) {
      setIsOwner(false);
      setDialog(null);
      const message = serverMessage(error);
      toast({ title: t("Couldn't save"), description: message ? t(message) : t("Sign in as the owner to edit words."), variant: "destructive" });
      return true;
    }
    return false;
  };

  const save = (input: PlaygroundWordInput) => {
    if (!isOwner || !dialog) return;
    setDialogError("");
    const editing = dialog.word;
    const onError = (error: unknown) => {
      if (handleAuthError(error)) return;
      if (statusOf(error) === 404) {
        setDialog(null);
        toast({ title: t("Word not found."), description: t("It may have been deleted. The list has been refreshed.") });
        void refresh();
        return;
      }
      const message = serverMessage(error);
      setDialogError(message ? t(message) : t("Couldn't save the word. Please try again."));
    };
    if (editing) {
      update.mutate({ id: editing.id, data: input }, {
        onSuccess: () => { void refresh(); setDialog(null); toast({ title: t("Saved") }); },
        onError,
      });
    } else {
      const before = getLevel(words.length);
      create.mutate({ data: input }, {
        onSuccess: () => {
          void refresh();
          setDialog(null);
          const after = getLevel(words.length + 1);
          if (after.level > before.level) {
            setBurst((n) => n + 1);
            toast({ title: t("Level up!"), description: t("You're now a {title}.").replace("{title}", () => t(after.title)) });
          } else {
            toast({ title: t("Word added") });
          }
        },
        onError,
      });
    }
  };

  const confirmDelete = () => {
    if (!isOwner || !toDelete) return;
    const word = toDelete;
    del.mutate({ id: word.id }, {
      onSuccess: () => { void refresh(); toast({ title: t("Deleted") }); },
      onError: (error) => {
        if (handleAuthError(error)) return;
        if (statusOf(error) === 404) { void refresh(); toast({ title: t("Word not found."), description: t("It may have been deleted. The list has been refreshed.") }); return; }
        const message = serverMessage(error);
        toast({ title: t("Couldn't delete"), description: message ? t(message) : undefined, variant: "destructive" });
      },
    });
    setToDelete(null);
  };

  const pick = (word: PlaygroundWord) => {
    if (effectiveMode === "edit") { setDialogError(""); setDialog({ word }); }
    else if (effectiveMode === "delete") setToDelete(word);
  };

  const pending = create.isPending || update.isPending;

  return (
    <PublicShell>
      {loadOwner && (
        <ErrorBoundary FallbackComponent={() => null}>
          <Suspense fallback={null}><OwnerGate onChange={onOwnerChange} /></Suspense>
        </ErrorBoundary>
      )}
      <section aria-labelledby="game-title" className="game-page">
        <header className="game-header rise">
          <div className="collection-topline">
            <p className="eyebrow">{t("Playground")}</p>
            <Link href="/playground" className="collection-back"><ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" /> {t("Back to Playground")}</Link>
          </div>
          <h1 id="game-title" className="game-title">{t("Word Bubbles")}</h1>
          <p className="game-intro">{t("Software engineering terms I've learned, floating as bubbles. Tap one to see what it means.")}</p>
        </header>

        <div className="game-hud">
          <Stats count={words.length} burst={burst} />
          <div className="game-actions">
            <div className="game-search">
              <label htmlFor={searchId} className="sr-only">{t("Search words")}</label>
              <Search aria-hidden="true" className="game-search-icon h-4 w-4" />
              <input
                ref={searchRef}
                id={searchId}
                type="search"
                data-testid="input-search-words"
                placeholder={t("Search words")}
                value={query}
                autoComplete="off"
                disabled={!words.length}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Escape" && query) { e.preventDefault(); e.stopPropagation(); setQuery(""); } }}
              />
              {query && (
                <button type="button" className="game-search-clear" aria-label={t("Clear search")} onClick={() => { setQuery(""); searchRef.current?.focus(); }}>
                  <X aria-hidden="true" className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            {isOwner && (
              <div className="game-owner-tools" role="toolbar" aria-label={t("Owner tools")}>
                <button type="button" data-testid="button-add-word" className="game-tool" onClick={() => { setMode("play"); setDialogError(""); setDialog({ word: null }); }}>
                  <Plus aria-hidden="true" className="h-4 w-4" /> {t("Add")}
                </button>
                <button type="button" data-testid="button-edit-mode" className="game-tool" aria-pressed={mode === "edit"} disabled={!words.length} onClick={() => switchMode("edit")}>
                  <Pencil aria-hidden="true" className="h-4 w-4" /> {t("Edit")}
                </button>
                <button type="button" data-testid="button-delete-mode" className="game-tool is-danger" aria-pressed={mode === "delete"} disabled={!words.length} onClick={() => switchMode("delete")}>
                  <Trash2 aria-hidden="true" className="h-4 w-4" /> {t("Delete")}
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="game-status" aria-live="polite">
          {effectiveMode !== "play" ? (
            <div className={`game-mode-banner ${effectiveMode === "delete" ? "is-danger" : ""}`}>
              <span>{effectiveMode === "edit" ? t("Edit mode: tap a bubble to edit it.") : t("Delete mode: tap a bubble to delete it.")}</span>
              <button type="button" data-testid="button-done-mode" onClick={() => setMode("play")}><Check aria-hidden="true" className="h-4 w-4" /> {t("Done")}</button>
            </div>
          ) : matches && matches.size === 0 ? (
            <p className="game-no-match">{t("No matching words")}</p>
          ) : matches ? (
            <p className="sr-only">{matches.size} {matches.size === 1 ? t("word") : t("words")}</p>
          ) : null}
        </div>

        {q.isLoading ? (
          <div className="bubble-arena is-placeholder" aria-busy="true">
            <p role="status" className="sr-only">{t("Loading words…")}</p>
            <div className="game-skeletons" aria-hidden="true">{[88, 120, 72, 104, 96].map((s, i) => <Skeleton key={i} className="rounded-full" style={{ width: s, height: s }} />)}</div>
          </div>
        ) : q.isError ? (
          <div className="bubble-arena is-placeholder">
            <div className="game-empty">
              <p className="text-lg font-medium">{t("Words couldn't load.")}</p>
              <button type="button" onClick={() => q.refetch()} className="link-underline mt-2 text-foreground" data-testid="button-retry">{t("Try again")}</button>
            </div>
          </div>
        ) : words.length === 0 ? (
          <div className="bubble-arena is-placeholder">
            <div className="game-empty">
              <p className="text-lg font-medium">{t("No words have been added yet.")}</p>
              <p className="mt-2 text-muted-foreground">{isOwner ? t("Add your first word to blow the first bubble.") : t("New words will float in here soon.")}</p>
              {isOwner && (
                <button type="button" className="game-tool mt-5" onClick={() => { setDialogError(""); setDialog({ word: null }); }}>
                  <Plus aria-hidden="true" className="h-4 w-4" /> {t("Add a word")}
                </button>
              )}
            </div>
          </div>
        ) : (
          <BubbleArena
            words={words}
            mode={effectiveMode}
            matches={matches}
            expandedId={effectiveMode === "play" ? expandedId : null}
            onExpand={setExpandedId}
            onPick={pick}
            label={t("Word bubbles")}
          />
        )}
        <p className="game-hint">{t("Tip: use Tab to move between bubbles, Enter to open one and Esc to close it.")}</p>
      </section>

      <WordDialog
        open={!!dialog}
        word={dialog?.word ?? null}
        pending={pending}
        error={dialogError}
        onSubmit={save}
        onClose={() => setDialog(null)}
      />

      <AlertDialog open={!!toDelete} onOpenChange={(open) => { if (!open) setToDelete(null); }}>
        <AlertDialogContent className="rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("Delete “{title}”?").replace("{title}", () => toDelete?.name ?? "")}</AlertDialogTitle>
            <AlertDialogDescription>{t("This removes the bubble for everyone. This can't be undone.")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full">{t("Cancel")}</AlertDialogCancel>
            <AlertDialogAction data-testid="button-confirm-delete-word" className="rounded-full bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={confirmDelete}>{t("Delete")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PublicShell>
  );
}
