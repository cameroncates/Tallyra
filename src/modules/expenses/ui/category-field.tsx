"use client";

import { Check, Ellipsis, Search } from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type Ref,
} from "react";
import { keepInView } from "@/shared/lib/scroll";
import { INPUT_CLASS_NAME, LABEL_CLASS_NAME } from "@/shared/ui/form-field";
import {
  FLOATING_PANEL_CLASS_NAME,
  useFloatingPanel,
} from "@/shared/ui/use-floating-panel";
import {
  EXPENSE_CATEGORY_IDS,
  expenseCategoryLabel,
  categoryTiles,
  lastTileAfterPicking,
  searchExpenseCategories,
  type ExpenseCategoryId,
} from "../domain/categories";
import { CategoryIcon } from "./category-icon";

const TILE_CLASS_NAME =
  "border-border text-ink-soft hover:bg-surface-muted flex min-h-[76px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border px-1 py-2 text-center text-xs leading-tight font-medium transition-colors";

const SELECTED_TILE_CLASS_NAME =
  "has-checked:border-accent has-checked:bg-accent-soft has-checked:text-ink has-focus-visible:outline-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-2";

interface CategoryFieldProps {
  value: ExpenseCategoryId | undefined;
  onChange: (category: ExpenseCategoryId) => void;
  /** Name of the radio group. */
  name: string;
  error?: string;
  errorId: string;
  /** Receives the first radio, so the form can focus the field when it's invalid. */
  ref?: Ref<HTMLInputElement>;
}

/**
 * The most common categories as a grid of tiles, and every category behind "Other":
 * a searchable list in a floating panel. A category picked from that list replaces the
 * last tile, so the choice always stays visible; only "Other" itself selects that tile.
 */
export function CategoryField({
  value,
  onChange,
  name,
  error,
  errorId,
  ref,
}: CategoryFieldProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const fieldId = useId();
  const panelId = `${fieldId}-panel`;
  const listboxId = `${fieldId}-list`;
  const optionId = (category: ExpenseCategoryId) => `${fieldId}-${category}`;

  // The last tile shows a category picked from the full list, so the choice stays
  // visible; it keeps that category while the form is open, even if a tile is picked.
  const [lastTile, setLastTile] = useState(() => lastTileAfterPicking(value));
  // The category can also be set from outside (e.g. a name suggestion). When it isn't
  // on a tile yet, it takes the last one, adjusted during render rather than in an effect.
  const nextLastTile = lastTileAfterPicking(value, lastTile);
  if (nextLastTile !== lastTile) {
    setLastTile(nextLastTile);
  }
  const tiles = useMemo(() => categoryTiles(nextLastTile), [nextLastTile]);
  const isOtherSelected = value === "other";

  const results = useMemo(() => searchExpenseCategories(query), [query]);
  const activeCategory = results[activeIndex];

  const close = useCallback((options?: { restoreFocus?: boolean }) => {
    setIsOpen(false);
    if (options?.restoreFocus) {
      triggerRef.current?.focus();
    }
  }, []);

  useFloatingPanel({
    isOpen,
    onClose: close,
    triggerRef,
    panelRef,
    initialFocus: () => searchRef.current,
  });

  const activeOptionId = activeCategory ? optionId(activeCategory) : undefined;

  // Keep the highlighted option in view while moving through the list with the keyboard.
  useEffect(() => {
    const list = listRef.current;
    const option = activeOptionId
      ? document.getElementById(activeOptionId)
      : null;
    if (isOpen && list && option) {
      keepInView(list, option);
    }
  }, [isOpen, activeOptionId]);

  function open() {
    setQuery("");
    setActiveIndex(value ? EXPENSE_CATEGORY_IDS.indexOf(value) : 0);
    setIsOpen(true);
  }

  function choose(category: ExpenseCategoryId) {
    onChange(category);
    close({ restoreFocus: true });
  }

  function handleSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (results.length === 0) {
      return;
    }
    const last = results.length - 1;
    const moves: Record<string, number> = {
      ArrowDown: Math.min(activeIndex + 1, last),
      ArrowUp: Math.max(activeIndex - 1, 0),
      Home: 0,
      End: last,
    };
    if (event.key in moves) {
      event.preventDefault();
      setActiveIndex(moves[event.key] ?? 0);
    } else if (event.key === "Enter" && activeCategory) {
      event.preventDefault();
      choose(activeCategory);
    }
  }

  return (
    <fieldset
      aria-describedby={error ? errorId : undefined}
      className="flex flex-col gap-2"
    >
      <legend className={`${LABEL_CLASS_NAME} mb-2`}>Category</legend>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {tiles.map((category, index) => (
          <label
            key={category}
            className={`${TILE_CLASS_NAME} ${SELECTED_TILE_CLASS_NAME}`}
          >
            <input
              ref={index === 0 ? ref : undefined}
              type="radio"
              name={name}
              value={category}
              checked={value === category}
              onChange={() => onChange(category)}
              className="sr-only"
            />
            <CategoryIcon category={category} size="small" />
            {expenseCategoryLabel(category)}
          </label>
        ))}

        <button
          ref={triggerRef}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          aria-controls={panelId}
          data-selected={isOtherSelected}
          onClick={() => (isOpen ? close() : open())}
          className={`${TILE_CLASS_NAME} data-[selected=true]:border-accent data-[selected=true]:bg-accent-soft data-[selected=true]:text-ink aria-expanded:border-accent`}
        >
          <span
            aria-hidden="true"
            className="bg-surface-muted text-ink-soft flex size-8 items-center justify-center rounded-lg"
          >
            <Ellipsis className="size-4" />
          </span>
          Other
          <span className="sr-only">
            {isOtherSelected
              ? ", selected. See all categories"
              : ", see all categories"}
          </span>
        </button>
      </div>

      {error ? (
        <p id={errorId} role="alert" className="text-attention text-sm">
          {error}
        </p>
      ) : null}

      <div
        ref={panelRef}
        id={panelId}
        popover="manual"
        role="dialog"
        aria-label="All categories"
        data-open={isOpen}
        className={`${FLOATING_PANEL_CLASS_NAME} w-80`}
      >
        <div className="relative">
          <Search
            aria-hidden="true"
            className="text-muted pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2"
          />
          <input
            ref={searchRef}
            type="search"
            role="combobox"
            aria-label="Search categories"
            aria-expanded={isOpen}
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={activeOptionId}
            autoComplete="off"
            placeholder="Search categories"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleSearchKeyDown}
            className={`${INPUT_CLASS_NAME} pl-10`}
          />
        </div>

        {results.length > 0 ? (
          <ul
            ref={listRef}
            id={listboxId}
            role="listbox"
            aria-label="Categories"
            className="mt-2 max-h-72 overflow-y-auto overscroll-contain"
          >
            {results.map((category, index) => (
              <li
                key={category}
                id={optionId(category)}
                role="option"
                aria-selected={index === activeIndex}
                onClick={() => choose(category)}
                onPointerMove={() => setActiveIndex(index)}
                className="aria-selected:bg-surface-muted flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2 py-1.5 text-[15px]"
              >
                <CategoryIcon category={category} size="small" />
                <span className="flex-1">{expenseCategoryLabel(category)}</span>
                {category === value ? (
                  <>
                    <Check className="text-accent size-4" aria-hidden="true" />
                    <span className="sr-only">, current</span>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p
            id={listboxId}
            role="status"
            className="text-muted px-2 py-6 text-center text-sm"
          >
            No category matches “{query}”.
          </p>
        )}
      </div>
    </fieldset>
  );
}
