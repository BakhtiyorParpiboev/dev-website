import { useEffect, useId, useState, type FormEvent } from "react";
import type { PlaygroundWord, PlaygroundWordInput } from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { usePreferences } from "@/lib/preferences";

export const NAME_MAX = 60;
export const DESCRIPTION_MAX = 1000;

const inputCls = "w-full rounded-xl border border-input bg-card px-3.5 py-2.5 text-[15px] outline-none transition-shadow focus:border-[hsl(var(--green))] focus:shadow-[0_0_0_3px_hsl(var(--green)/0.12)]";

type Props = {
  open: boolean;
  /** The word being edited, or null when adding. */
  word: PlaygroundWord | null;
  pending: boolean;
  /** A translated server or validation error to show inline. */
  error: string;
  onSubmit: (input: PlaygroundWordInput) => void;
  onClose: () => void;
};

export function WordDialog({ open, word, pending, error, onSubmit, onClose }: Props) {
  const { t } = usePreferences();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [localError, setLocalError] = useState("");
  const nameId = useId(), descriptionId = useId(), errorId = useId();

  useEffect(() => {
    if (!open) return;
    setName(word?.name ?? "");
    setDescription(word?.description ?? "");
    setLocalError("");
  }, [open, word]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (pending) return;
    const input = { name: name.trim().replace(/\s+/g, " "), description: description.trim() };
    if (!input.name) { setLocalError(t("Enter a name.")); return; }
    if (!input.description) { setLocalError(t("Enter a description.")); return; }
    setLocalError("");
    onSubmit(input);
  };

  const shown = localError || error;
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next && !pending) onClose(); }}>
      <DialogContent className="word-dialog max-w-lg rounded-3xl">
        <DialogHeader>
          <DialogTitle className="text-2xl font-medium tracking-tight">{word ? t("Edit word") : t("Add a word")}</DialogTitle>
          <DialogDescription>{word ? t("Update the name or description of this bubble.") : t("Add a software engineering term you've learned. It appears as a new bubble.")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="mt-2 space-y-5" aria-describedby={shown ? errorId : undefined}>
          <div>
            <div className="mb-2 flex items-baseline justify-between gap-3">
              <label htmlFor={nameId} className="text-[13px] font-medium">{t("Name")}</label>
              <span className="font-mono text-[11px] text-muted-foreground">{name.length}/{NAME_MAX}</span>
            </div>
            <input id={nameId} data-testid="input-word-name" autoComplete="off" required maxLength={NAME_MAX} className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder={t("e.g. Idempotency")} />
          </div>
          <div>
            <div className="mb-2 flex items-baseline justify-between gap-3">
              <label htmlFor={descriptionId} className="text-[13px] font-medium">{t("Description")}</label>
              <span className="font-mono text-[11px] text-muted-foreground">{description.length}/{DESCRIPTION_MAX}</span>
            </div>
            <textarea id={descriptionId} data-testid="input-word-description" required rows={5} maxLength={DESCRIPTION_MAX} className={`${inputCls} resize-y`} value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t("What it means, in your own words.")} />
          </div>
          {shown && <p id={errorId} role="alert" className="text-sm text-destructive">{shown}</p>}
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button type="button" disabled={pending} onClick={onClose} className="rounded-full border border-border px-5 py-2.5 text-sm hover:bg-secondary disabled:opacity-60">{t("Cancel")}</button>
            <button type="submit" data-testid="button-save-word" disabled={pending} className="rounded-full bg-foreground px-5 py-2.5 text-sm font-medium text-background disabled:opacity-60">
              {pending ? t("Saving…") : word ? t("Save changes") : t("Add word")}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
