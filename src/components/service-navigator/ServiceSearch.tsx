import { Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { searchCatalog, type CatalogLang } from '../../api/catalogApi';
import { HighlightedText } from './HighlightedText';
import { getSearchWords, normalizeText as normalize } from './searchText';
import type { ServiceCategory } from './serviceData';

const MAX_RESULTS = 8;

interface SearchItem {
  id: string;
  mongoId?: string;
  title: string;
  categoryTitle: string;
  haystack: string;
}

interface DeepResult {
  id: string;
  title: string;
  categoryTitle: string;
  snippet?: string;
}

type DeepState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'done'; results: DeepResult[] };

export interface ServiceSearchProps {
  categories: readonly ServiceCategory[];
  onSelect: (serviceId: string, query: string) => void;
  className?: string;
}

export function ServiceSearch({
  categories,
  onSelect,
  className = '',
}: ServiceSearchProps) {
  const { t, i18n } = useTranslation();
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [deep, setDeep] = useState<DeepState>({ status: 'idle' });
  const rootRef = useRef<HTMLDivElement>(null);
  const deepAbortRef = useRef<AbortController | null>(null);

  
  const items = useMemo<SearchItem[]>(() => {
    const result: SearchItem[] = [];
    for (const category of categories) {
      for (const subcategory of category.subcategories) {
        for (const node of subcategory.nodes) {
          if (node.kind !== 'service') continue;
          result.push({
            id: node.id,
            mongoId: node.mongoId,
            title: node.title,
            categoryTitle: category.title,
            haystack: normalize(`${node.title} ${node.description}`),
          });
        }
      }
    }
    return result;
  }, [categories]);

  // Every typed word must appear somewhere in the title or teaser.
  const results = useMemo(() => {
    const words = normalize(query).split(/\s+/).filter(Boolean);
    if (words.length === 0) return [];
    return items
      .filter((item) => words.every((word) => item.haystack.includes(word)))
      .slice(0, MAX_RESULTS);
  }, [items, query]);

  useEffect(() => {
    if (!isOpen) return;
    const handleMouseDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    document.addEventListener('mousedown', handleMouseDown);
    return () => document.removeEventListener('mousedown', handleMouseDown);
  }, [isOpen]);

  // Cancel a running server request when the component goes away.
  useEffect(() => () => deepAbortRef.current?.abort(), []);

  const resetDeep = () => {
    deepAbortRef.current?.abort();
    setDeep({ status: 'idle' });
  };

  const choose = (serviceId: string) => {
    onSelect(serviceId, query.trim());
    setQuery('');
    setIsOpen(false);
    resetDeep();
  };

  const runDeepSearch = () => {
    const trimmed = query.trim();
    if (trimmed.length < 2) return;

    deepAbortRef.current?.abort();
    const controller = new AbortController();
    deepAbortRef.current = controller;
    setDeep({ status: 'loading' });

    searchCatalog(trimmed, i18n.language as CatalogLang, controller.signal)
      .then((response) => {
        const byMongoId = new Map(
          items.filter((item) => item.mongoId).map((item) => [item.mongoId, item]),
        );
        const found: DeepResult[] = [];
        for (const hit of response.results) {
          const item = byMongoId.get(hit._id);
          // Skip services that are not part of the loaded map tree.
          if (item) {
            found.push({
              id: item.id,
              title: item.title,
              categoryTitle: item.categoryTitle,
              snippet: hit.snippet,
            });
          }
        }
        setDeep({ status: 'done', results: found });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setDeep({ status: 'error' });
      });
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      setIsOpen(false);
      return;
    }
    if (results.length === 0) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((current) => (current + 1) % results.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((current) => (current - 1 + results.length) % results.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      choose(results[Math.min(activeIndex, results.length - 1)].id);
    }
  };

  const searchWords = useMemo(() => getSearchWords(query), [query]);
  const hasQuery = query.trim().length > 0;
  const showList = isOpen && hasQuery;
  // Results already shown above are not repeated in the server section.
  const shownIds = new Set(results.map((item) => item.id));
  const deepOnly =
    deep.status === 'done'
      ? deep.results.filter((item) => !shownIds.has(item.id))
      : [];

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <div className="flex min-h-9 items-center gap-2 rounded-full border border-teal-ink/15 bg-surface px-3 text-sm text-foreground focus-within:border-teal-ink/40">
        <Search size={16} className="shrink-0 text-teal-ink" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveIndex(0);
            setIsOpen(true);
            resetDeep();
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={t('map.navigator.searchPlaceholder')}
          aria-label={t('map.navigator.searchLabel')}
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-foreground/45 sm:text-sm [&::-webkit-search-cancel-button]:hidden"
        />
        {hasQuery && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setIsOpen(false);
              resetDeep();
            }}
            aria-label={t('map.navigator.searchClear')}
            className="shrink-0 rounded-full p-0.5 text-foreground/55 hover:text-foreground focus-visible:outline-2 focus-visible:outline-teal-ink"
          >
            <X size={14} aria-hidden="true" />
          </button>
        )}
      </div>

      {showList && (
        <div className="absolute left-0 right-0 top-full z-50 mt-2 max-h-96 overflow-y-auto rounded-2xl border border-teal-ink/15 bg-surface p-1.5 shadow-lg">
          <ul role="listbox">
            {results.length === 0 ? (
              <li className="px-3 py-2 text-xs text-foreground/60">
                {t('map.navigator.searchNoResults')}
              </li>
            ) : (
              results.map((item, index) => (
                <li key={item.id} role="option" aria-selected={index === activeIndex}>
                  <ResultButton
                    title={item.title}
                    categoryTitle={item.categoryTitle}
                    words={searchWords}
                    isActive={index === activeIndex}
                    onClick={() => choose(item.id)}
                    onMouseEnter={() => setActiveIndex(index)}
                  />
                </li>
              ))
            )}
          </ul>

          <div className="mt-1 border-t border-teal-ink/10 pt-1.5">
            {deep.status === 'idle' && (
              <button
                type="button"
                onClick={runDeepSearch}
                disabled={query.trim().length < 2}
                className="w-full rounded-xl px-3 py-2 text-left text-xs font-semibold text-teal-ink hover:bg-background-soft disabled:opacity-50"
              >
                {t('map.navigator.searchDeep')}
              </button>
            )}
            {deep.status === 'loading' && (
              <p role="status" className="px-3 py-2 text-xs text-foreground/60">
                {t('map.navigator.searchLoading')}
              </p>
            )}
            {deep.status === 'error' && (
              <div role="alert" className="px-3 py-2 text-xs text-foreground/70">
                <p>{t('map.navigator.searchError')}</p>
                <button
                  type="button"
                  onClick={runDeepSearch}
                  className="mt-1 font-semibold text-teal-ink underline"
                >
                  {t('map.navigator.retry')}
                </button>
              </div>
            )}
            {deep.status === 'done' && (
              <>
                <p className="px-3 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-wide text-foreground/50">
                  {t('map.navigator.searchDeepTitle')}
                </p>
                {deepOnly.length === 0 ? (
                  <p className="px-3 py-2 text-xs text-foreground/60">
                    {t('map.navigator.searchDeepEmpty')}
                  </p>
                ) : (
                  <ul>
                    {deepOnly.map((item) => (
                      <li key={item.id}>
                        <ResultButton
                          title={item.title}
                          categoryTitle={item.categoryTitle}
                          snippet={item.snippet}
                          words={searchWords}
                          isActive={false}
                          onClick={() => choose(item.id)}
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ResultButton({
  title,
  categoryTitle,
  snippet,
  words,
  isActive,
  onClick,
  onMouseEnter,
}: {
  title: string;
  categoryTitle: string;
  snippet?: string;
  words: string[];
  isActive: boolean;
  onClick: () => void;
  onMouseEnter?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      className={`flex w-full flex-col rounded-xl px-3 py-2 text-left ${
        isActive ? 'bg-background-soft' : 'hover:bg-background-soft'
      }`}
    >
      <span className="line-clamp-2 text-xs font-semibold text-emerald-ink sm:text-sm">
        <HighlightedText text={title} words={words} />
      </span>
      {snippet && (
        <span className="mt-0.5 line-clamp-3 text-[11px] leading-snug text-foreground/70">
          <HighlightedText text={snippet} words={words} />
        </span>
      )}
      <span className="mt-0.5 text-[11px] text-foreground/45">{categoryTitle}</span>
    </button>
  );
}
