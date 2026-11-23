"use client";
import { useRef } from "react";

type Option = { value: string; label: string };
type Props = {
  label: string;
  placeholder: string;
  searchPlaceholder: string;
  value: string;
  query: string;
  options: Option[];
  total: number;
  page: number;
  pages: number;
  onChange: (value: string) => void;
  onQuery: (value: string) => void;
  onPage: (page: number) => void;
  extra?: Option;
};

export function SearchSelect({
  label,
  placeholder,
  searchPlaceholder,
  value,
  query,
  options,
  total,
  page,
  pages,
  onChange,
  onQuery,
  onPage,
  extra,
}: Props) {
  const dropdown = useRef<HTMLDetailsElement>(null);
  const selected =
    extra?.value === value ? extra : options.find((option) => option.value === value);
  function choose(next: string) {
    onChange(next);
    if (dropdown.current) dropdown.current.open = false;
  }
  return (
    <label className="search-select-label">
      {label}
      <details className="search-select" ref={dropdown}>
        <summary>
          <span>{selected?.label || placeholder}</span>
          <i aria-hidden="true" />
        </summary>
        <div className="search-select-menu">
          <input
            type="search"
            value={query}
            onChange={(event) => onQuery(event.target.value)}
            onClick={(event) => event.stopPropagation()}
            placeholder={searchPlaceholder}
            aria-label={`Caută în ${label.toLocaleLowerCase("ro")}`}
          />
          <div className="search-select-options" role="listbox" aria-label={label}>
            {extra && (
              <button
                type="button"
                role="option"
                aria-selected={value === extra.value}
                onClick={() => choose(extra.value)}
              >
                {extra.label}
              </button>
            )}
            {options.map((option) => (
              <button
                type="button"
                role="option"
                aria-selected={value === option.value}
                key={option.value}
                onClick={() => choose(option.value)}
              >
                {option.label}
              </button>
            ))}
            {!options.length && <p>Niciun rezultat.</p>}
          </div>
          <div className="search-select-pager">
            <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}>
              Înapoi
            </button>
            <span>
              {total} rezultate · {page}/{pages}
            </span>
            <button
              type="button"
              disabled={page >= pages}
              onClick={() => onPage(page + 1)}
            >
              Înainte
            </button>
          </div>
        </div>
      </details>
    </label>
  );
}
