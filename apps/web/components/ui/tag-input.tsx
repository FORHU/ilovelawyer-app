"use client";

import { useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Plus, X } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip";
import { cn } from "@workspace/ui/lib/utils";
import { addTags } from "@/lib/tag-list";

interface TagInputProps {
  label: React.ReactNode;
  helperText?: React.ReactNode;
  value: string[];
  onChange: (next: string[]) => void;
  /** Most tags allowed; the input hides once it's reached. */
  max: number;
  maxTagLength: number;
  /** Drops characters a tag can't hold as they're typed or pasted (e.g. digits in a language). */
  keep?: (raw: string) => string;
  placeholder?: string;
  /** Accessible name and tooltip for a tag's remove button, e.g. `Remove ${tag}`. */
  removeLabel: (tag: string) => string;
  /** Tags to add with one press, shown above the box: only those the list doesn't have yet. */
  suggestions?: readonly string[];
  /** Accessible name and tooltip for a suggestion, e.g. `Add ${tag}`. */
  addLabel?: (tag: string) => string;
}

/** An added tag and a suggested one look the same, but for the "x" or the "+". */
const CHIP = "inline-flex h-7 items-center gap-1 rounded-full bg-muted pl-3 pr-1 dark:bg-white/10 text-[13px] text-foreground";

/**
 * A list of short free-text values as removable chips, laid out like TextField (label above,
 * helper below it). Enter or a comma adds what's typed, as does leaving the field; Backspace in
 * an empty field removes the last chip; a pasted comma-separated list becomes several. Suggestions
 * sit above the box as chips with a "+".
 */
export function TagInput({ label, helperText, value, onChange, max, maxTagLength, placeholder, removeLabel, suggestions = [], addLabel, keep = (raw) => raw }: TagInputProps) {
  const inputId = useId();
  const helperId = `${inputId}-helper`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState("");
  const full = value.length >= max;

  const commit = (raw: string) => {
    const next = addTags(value, raw, { max, maxLength: maxTagLength });
    if (next !== value) onChange(next);
    setDraft("");
  };

  const addSuggestion = (tag: string, e: React.MouseEvent<HTMLButtonElement>) => {
    const beside = (e.currentTarget.nextElementSibling ?? e.currentTarget.previousElementSibling) as HTMLElement | null;
    const fromKeyboard = e.detail === 0;
    // What's half typed goes in first, as on leaving the field. Flushed, so that a blur from the focus
    // moving below sees the new list.
    flushSync(() => commit(`${draft},${tag}`));
    // The pressed chip is gone: the keyboard goes on from the one beside it, or from the input.
    if (fromKeyboard) (beside ?? inputRef.current)?.focus();
  };

  const remove = (tag: string) => {
    onChange(value.filter((t) => t !== tag));
    inputRef.current?.focus();
  };

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={inputId} className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
        {label}
      </label>
      {helperText && (
        <p id={helperId} className="text-xs break-keep text-muted-foreground">
          {helperText}
        </p>
      )}
      {suggestions.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {suggestions.map((tag) => (
            <Tooltip key={tag}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  // Keeps the focus where it is: a blur would add the draft and could move this chip mid-click.
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => addSuggestion(tag, e)}
                  aria-label={addLabel?.(tag)}
                  className={cn(CHIP, "group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/20")}
                >
                  {tag}
                  <span className="rounded-full p-1 text-muted-foreground transition-colors group-hover:bg-foreground/10 group-hover:text-foreground">
                    <Plus className="h-3 w-3" aria-hidden="true" />
                  </span>
                </button>
              </TooltipTrigger>
              <TooltipContent>{addLabel?.(tag) ?? tag}</TooltipContent>
            </Tooltip>
          ))}
        </div>
      )}
      {/* Clicking the box's empty space focuses the input, as in a single text field. */}
      <div
        onClick={() => inputRef.current?.focus()}
        className={cn(
          "flex min-h-[46px] w-full cursor-text flex-wrap items-center gap-1.5 rounded-xl border border-border bg-transparent px-2 py-1.5 transition-colors",
          "hover:border-foreground/30 focus-within:border-foreground focus-within:ring-2 focus-within:ring-foreground/5",
        )}
      >
        {value.map((tag) => (
          <span key={tag} className={CHIP}>
            {tag}
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    remove(tag);
                  }}
                  aria-label={removeLabel(tag)}
                  className="cursor-pointer rounded-full p-1 text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/20"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </TooltipTrigger>
              <TooltipContent>{removeLabel(tag)}</TooltipContent>
            </Tooltip>
          </span>
        ))}
        {!full && (
          <input
            ref={inputRef}
            id={inputId}
            value={draft}
            maxLength={maxTagLength}
            placeholder={value.length === 0 ? placeholder : undefined}
            aria-describedby={helperText ? helperId : undefined}
            onChange={(e) => {
              // A comma typed (or pasted mid-word) ends the tag.
              if (e.target.value.includes(",")) commit(e.target.value.split(",").map(keep).join(","));
              else setDraft(keep(e.target.value));
            }}
            onPaste={(e) => {
              const pasted = e.clipboardData.getData("text");
              if (!pasted.includes(",")) return;
              e.preventDefault();
              commit((draft + pasted).split(",").map(keep).join(","));
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                // Never submits the surrounding form; adds the tag instead.
                e.preventDefault();
                commit(draft);
              } else if (e.key === "Backspace" && draft === "" && value.length > 0) {
                onChange(value.slice(0, -1));
              }
            }}
            onBlur={() => commit(draft)}
            className="h-8 min-w-[10ch] flex-1 bg-transparent px-1 text-base outline-none sm:text-sm"
          />
        )}
      </div>
    </div>
  );
}
