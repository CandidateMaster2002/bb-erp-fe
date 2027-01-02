import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Check, X } from 'lucide-react';

interface CategoryOption {
  id: number | string;
  name: string;
}

interface CategoryMultiSelectProps {
  groupName: string;
  options: CategoryOption[];
  selectedValues: string[];
  excludedValues?: string[];
  onChange: (nextValues: string[]) => void;
  onExcludedChange?: (nextExcluded: string[]) => void;
}

export const CategoryMultiSelect: React.FC<CategoryMultiSelectProps> = ({
  groupName,
  options,
  selectedValues,
  excludedValues = [],
  onChange,
  onExcludedChange,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  const toggleInclude = (valId: string) => {
    if (selectedValues.includes(valId)) {
      onChange(selectedValues.filter((v) => v !== valId));
    } else {
      onChange([...selectedValues, valId]);
      if (onExcludedChange && excludedValues.includes(valId)) {
        onExcludedChange(excludedValues.filter((v) => v !== valId));
      }
    }
  };

  const toggleExclude = (valId: string) => {
    if (!onExcludedChange) return;
    if (excludedValues.includes(valId)) {
      onExcludedChange(excludedValues.filter((v) => v !== valId));
    } else {
      onExcludedChange([...excludedValues, valId]);
      if (selectedValues.includes(valId)) {
        onChange(selectedValues.filter((v) => v !== valId));
      }
    }
  };

  const handleClearAll = () => {
    onChange([]);
    if (onExcludedChange) {
      onExcludedChange([]);
    }
  };

  const selectedNames = options
    .filter((o) => selectedValues.includes(String(o.id)))
    .map((o) => o.name);

  const excludedNames = options
    .filter((o) => excludedValues.includes(String(o.id)))
    .map((o) => o.name);

  const formatList = (names: string[]) => {
    if (names.length === 1) return names[0];
    if (names.length === 2) return `${names[0]}, ${names[1]}`;
    if (names.length > 2) return `${names[0]} +${names.length - 1}`;
    return '';
  };

  const hasInclude = selectedNames.length > 0;
  const hasExclude = excludedNames.length > 0;
  const hasSelection = hasInclude || hasExclude;

  let buttonClass =
    'border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-800 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-zinc-700/60';
  if (hasInclude && !hasExclude) {
    buttonClass =
      'border-blue-500 bg-blue-50/70 text-blue-800 dark:bg-blue-950/40 dark:text-blue-200 dark:border-blue-700 font-medium';
  } else if (hasExclude && !hasInclude) {
    buttonClass =
      'border-rose-500 bg-rose-50/70 text-rose-800 dark:bg-rose-950/40 dark:text-rose-200 dark:border-rose-700 font-medium';
  } else if (hasInclude && hasExclude) {
    buttonClass =
      'border-blue-500 bg-blue-50/60 text-blue-900 dark:bg-blue-950/40 dark:text-blue-100 dark:border-blue-600 font-medium';
  }

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`inline-flex items-center justify-between gap-2 text-sm px-2.5 py-1.5 border rounded-md transition cursor-pointer ${buttonClass}`}
      >
        <span className="inline-flex items-center gap-1.5 truncate max-w-[220px]">
          {!hasSelection && <span>{groupName} (All)</span>}
          {hasInclude && <span className="truncate">{formatList(selectedNames)}</span>}
          {hasExclude && (
            <span
              className={`inline-flex items-center gap-0.5 truncate ${
                hasInclude ? 'text-rose-700 dark:text-rose-300 font-semibold text-xs px-1.5 py-0.5 rounded bg-rose-100/80 dark:bg-rose-900/50' : ''
              }`}
              title={`Excluding: ${excludedNames.join(', ')}`}
            >
              <X className="w-3 h-3 shrink-0" />
              <span className="truncate">{formatList(excludedNames)}</span>
            </span>
          )}
        </span>
        <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute left-0 mt-1.5 w-60 rounded-lg bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 shadow-lg z-40 py-1">
          <div className="px-3 py-1.5 border-b border-gray-100 dark:border-zinc-800 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              {groupName}
            </span>
            {hasSelection && (
              <button
                type="button"
                onClick={handleClearAll}
                className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                Clear (All)
              </button>
            )}
          </div>
          <div className="max-h-60 overflow-y-auto py-1">
            {options.map((opt) => {
              const valId = String(opt.id);
              const checked = selectedValues.includes(valId);
              const excluded = excludedValues.includes(valId);
              return (
                <div
                  key={valId}
                  className={`w-full px-3 py-1.5 text-sm flex items-center justify-between gap-2 transition ${
                    checked
                      ? 'bg-blue-50 text-blue-800 dark:bg-blue-950/40 dark:text-blue-200 font-medium'
                      : excluded
                      ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 font-medium'
                      : 'text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-zinc-800'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleInclude(valId)}
                    className="flex-1 text-left flex items-center justify-between gap-2 min-w-0 cursor-pointer"
                    title={checked ? `Remove ${opt.name}` : `Include only ${opt.name}`}
                  >
                    <span className={`truncate ${excluded ? 'line-through opacity-85' : ''}`}>
                      {opt.name}
                    </span>
                    <span
                      className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition ${
                        checked
                          ? 'bg-blue-600 border-blue-600 text-white'
                          : 'border-gray-300 dark:border-zinc-600'
                      }`}
                    >
                      {checked && <Check className="w-3 h-3" />}
                    </span>
                  </button>
                  {onExcludedChange && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleExclude(valId);
                      }}
                      className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition cursor-pointer ${
                        excluded
                          ? 'bg-rose-600 border-rose-600 text-white'
                          : 'border-gray-300 dark:border-zinc-600 text-gray-400 hover:text-rose-600 hover:border-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                      }`}
                      title={excluded ? `Stop excluding ${opt.name}` : `Exclude ${opt.name} (show all except this)`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          {onExcludedChange && (
            <div className="px-3 py-1 border-t border-gray-100 dark:border-zinc-800 flex items-center justify-between text-[10px] text-gray-400 dark:text-gray-500">
              <span className="inline-flex items-center gap-1">
                <Check className="w-2.5 h-2.5 text-blue-500" /> Include
              </span>
              <span className="inline-flex items-center gap-1">
                <X className="w-2.5 h-2.5 text-rose-500" /> Exclude (all except)
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
