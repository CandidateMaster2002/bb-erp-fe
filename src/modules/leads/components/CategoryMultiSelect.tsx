import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Check } from 'lucide-react';

interface CategoryOption {
  id: number | string;
  name: string;
}

interface CategoryMultiSelectProps {
  groupName: string;
  options: CategoryOption[];
  selectedValues: string[];
  onChange: (nextValues: string[]) => void;
}

export const CategoryMultiSelect: React.FC<CategoryMultiSelectProps> = ({
  groupName,
  options,
  selectedValues,
  onChange,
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

  const toggleValue = (valId: string) => {
    if (selectedValues.includes(valId)) {
      onChange(selectedValues.filter((v) => v !== valId));
    } else {
      onChange([...selectedValues, valId]);
    }
  };

  const selectedNames = options
    .filter((o) => selectedValues.includes(String(o.id)))
    .map((o) => o.name);

  let buttonLabel = `${groupName} (All)`;
  if (selectedNames.length === 1) {
    buttonLabel = selectedNames[0];
  } else if (selectedNames.length === 2) {
    buttonLabel = `${selectedNames[0]}, ${selectedNames[1]}`;
  } else if (selectedNames.length > 2) {
    buttonLabel = `${selectedNames[0]} +${selectedNames.length - 1}`;
  }

  const hasSelection = selectedValues.length > 0;

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`inline-flex items-center justify-between gap-2 text-sm px-2.5 py-1.5 border rounded-md transition cursor-pointer ${
          hasSelection
            ? 'border-blue-500 bg-blue-50/70 text-blue-800 dark:bg-blue-950/40 dark:text-blue-200 dark:border-blue-700 font-medium'
            : 'border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-800 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-zinc-700/60'
        }`}
      >
        <span className="truncate max-w-[180px]">{buttonLabel}</span>
        <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute left-0 mt-1.5 w-56 rounded-lg bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 shadow-lg z-40 py-1">
          <div className="px-3 py-1.5 border-b border-gray-100 dark:border-zinc-800 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              {groupName}
            </span>
            {hasSelection && (
              <button
                type="button"
                onClick={() => onChange([])}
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
              return (
                <button
                  key={valId}
                  type="button"
                  onClick={() => toggleValue(valId)}
                  className={`w-full px-3 py-1.5 text-left text-sm flex items-center justify-between gap-2 transition cursor-pointer ${
                    checked
                      ? 'bg-blue-50 text-blue-800 dark:bg-blue-950/40 dark:text-blue-200 font-medium'
                      : 'text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-zinc-800'
                  }`}
                >
                  <span className="truncate">{opt.name}</span>
                  <span
                    className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                      checked
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'border-gray-300 dark:border-zinc-600'
                    }`}
                  >
                    {checked && <Check className="w-3 h-3" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
