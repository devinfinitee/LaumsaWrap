"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Search } from "lucide-react";
import type { DirectoryStudent } from "@/types";
import { searchStudents } from "@/lib/actions/directory";
import { cn } from "@/lib/utils/text";

export function StudentCombobox({
  onSelect,
  disabled = false,
}: {
  onSelect: (student: DirectoryStudent | null, freeText?: string) => void;
  disabled?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<DirectoryStudent[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(-1);

  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const found = await searchStudents(term);
        setResults(found);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const onDocumentClick = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocumentClick);
    return () => document.removeEventListener("mousedown", onDocumentClick);
  }, []);

  const term = query.trim();
  const canUseFreeText =
    term.length >= 2 &&
    !results.some(
      (student) => student.full_name.toLowerCase() === term.toLowerCase(),
    );
  const optionCount = results.length + (canUseFreeText ? 1 : 0);

  function selectStudent(student: DirectoryStudent) {
    onSelect(student);
    setQuery("");
    setResults([]);
    setOpen(false);
    setActive(-1);
  }

  function selectFreeText() {
    if (term.length < 2) return;
    onSelect(null, term);
    setQuery("");
    setResults([]);
    setOpen(false);
    setActive(-1);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActive((index) => Math.min(index + 1, optionCount - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter") {
      if (active >= 0 && active < results.length) {
        event.preventDefault();
        selectStudent(results[active]!);
      } else if (canUseFreeText && (active === results.length || active === -1)) {
        event.preventDefault();
        selectFreeText();
      }
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-espresso/35"
          aria-hidden
        />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            active >= 0 ? `${listId}-option-${active}` : undefined
          }
          aria-label="Search for a friend"
          autoComplete="off"
          disabled={disabled}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder="Search by name"
          className="w-full rounded-xl border border-espresso/15 bg-white/70 py-2.5 pl-10 pr-3.5 text-[15px] placeholder:text-espresso/35 focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/15"
        />
      </div>

      {open && term.length >= 2 ? (
        <div className="absolute left-0 right-0 top-[calc(100%+0.4rem)] z-30 overflow-hidden rounded-xl border border-espresso/12 bg-paper shadow-[0_20px_50px_-20px_rgba(41,29,28,0.45)]">
          <ul id={listId} role="listbox" className="max-h-60 overflow-y-auto py-1">
            {loading ? (
              <li className="px-3 py-2.5 text-xs text-espresso/45">Searching…</li>
            ) : null}

            {!loading && results.length === 0 ? (
              <li className="px-3 py-2.5 text-xs leading-relaxed text-espresso/50">
                No directory match yet. You can still nominate by name.
              </li>
            ) : null}

            {results.map((student, index) => (
              <li
                key={student.id}
                id={`${listId}-option-${index}`}
                role="option"
                aria-selected={active === index}
                tabIndex={-1}
                onMouseDown={(event) => {
                  event.preventDefault();
                  selectStudent(student);
                }}
                onMouseEnter={() => setActive(index)}
                className={cn(
                  "cursor-pointer px-3 py-2.5",
                  active === index && "bg-espresso/6",
                )}
              >
                <p className="text-sm font-medium text-espresso">
                  {student.full_name}
                </p>
                {student.level_label ? (
                  <p className="text-[11px] text-espresso/45">
                    {student.level_label}
                  </p>
                ) : null}
              </li>
            ))}

            {canUseFreeText ? (
              <li
                id={`${listId}-option-${results.length}`}
                role="option"
                aria-selected={active === results.length}
                tabIndex={-1}
                onMouseDown={(event) => {
                  event.preventDefault();
                  selectFreeText();
                }}
                onMouseEnter={() => setActive(results.length)}
                className={cn(
                  "cursor-pointer border-t border-espresso/8 px-3 py-2.5",
                  active === results.length && "bg-espresso/6",
                )}
              >
                <p className="text-sm text-espresso">
                  Use “{term}”
                </p>
                <p className="text-[11px] text-espresso/45">
                  Nominate by name if they have not joined yet
                </p>
              </li>
            ) : null}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
