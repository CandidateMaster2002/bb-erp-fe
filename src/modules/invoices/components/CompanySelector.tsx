import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { SavedInvoiceCompany } from '../types';

interface CompanySelectorProps {
  label: string;
  companies: SavedInvoiceCompany[];
  onSelect: (company: SavedInvoiceCompany) => void;
  placeholder?: string;
}

export const CompanySelector: React.FC<CompanySelectorProps> = ({
  label,
  companies,
  onSelect,
  placeholder = 'Filter by name or GSTIN...',
}) => {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return companies;
    return companies.filter((c) => {
      const name = (c.companyName || '').toLowerCase();
      const contact = (c.contactName || '').toLowerCase();
      const gstin = (c.gstin || '').toLowerCase();
      return name.includes(q) || contact.includes(q) || gstin.includes(q);
    });
  }, [companies, query]);

  if (!companies || companies.length === 0) {
    return null;
  }

  return (
    <div className="p-2.5 rounded-lg bg-white dark:bg-zinc-800/80 border border-blue-200/80 dark:border-zinc-700 space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold text-blue-700 dark:text-blue-300">
          {label}
        </span>
        <span className="text-[10px] text-gray-400">
          {filtered.length} of {companies.length} saved
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={placeholder}
            className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-md border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 focus:ring-1 focus:ring-blue-500 outline-none"
          />
        </div>
        <select
          value=""
          onChange={(e) => {
            const selectedId = Number(e.target.value);
            const found = companies.find((c) => c.id === selectedId);
            if (found) {
              onSelect(found);
            }
          }}
          className="w-full px-2.5 py-1.5 text-xs rounded-md border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 focus:ring-1 focus:ring-blue-500 font-medium cursor-pointer"
        >
          <option value="">
            {filtered.length === 0
              ? 'No matching company'
              : `-- Select saved (${filtered.length}) --`}
          </option>
          {filtered.map((c) => {
            const displayName = c.companyName || c.contactName || 'Unnamed Company';
            const suffix = c.gstin ? ` · ${c.gstin}` : c.city ? ` · ${c.city}` : '';
            return (
              <option key={c.id} value={c.id}>
                {displayName}
                {suffix}
              </option>
            );
          })}
        </select>
      </div>
    </div>
  );
};
