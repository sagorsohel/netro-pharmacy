import React from 'react';
import { ChevronLeft, ChevronRight, MoreHorizontal } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';

export interface PaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems?: number;
  itemsPerPage?: number;
  noun?: string;
  onPageChange: (page: number) => void;
  onLimitChange?: (limit: number) => void;
  limits?: number[];
  className?: string;
  /** keep the page buttons visible even when everything fits on one page */
  alwaysShowPages?: boolean;
}

/**
 * Global Pagination component with smart ellipsis (1 2 3 4 ... 78),
 * Next / Prev buttons, item count summary, and optional shadcn rows-per-page selector.
 */
export const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalPages,
  totalItems,
  itemsPerPage = 10,
  noun = 'records',
  onPageChange,
  onLimitChange,
  limits = [5, 10, 20, 50],
  className = '',
  alwaysShowPages = true,
}) => {
  const safeTotalPages = Math.max(1, totalPages || 1);

  if (totalItems === 0 || (!alwaysShowPages && safeTotalPages <= 1)) {
    return null;
  }

  // Generate page numbers with smart ellipsis: 1 2 3 4 ... 78
  const getPageNumbers = (): (number | 'ellipsis-left' | 'ellipsis-right')[] => {
    const pages: (number | 'ellipsis-left' | 'ellipsis-right')[] = [];

    if (safeTotalPages <= 7) {
      for (let i = 1; i <= safeTotalPages; i++) pages.push(i);
      return pages;
    }

    // Near start: 1 2 3 4 ... N
    if (currentPage <= 3) {
      pages.push(1, 2, 3, 4, 'ellipsis-right', safeTotalPages);
      return pages;
    }

    // Near end: 1 ... N-3 N-2 N-1 N
    if (currentPage >= safeTotalPages - 2) {
      pages.push(
        1,
        'ellipsis-left',
        safeTotalPages - 3,
        safeTotalPages - 2,
        safeTotalPages - 1,
        safeTotalPages
      );
      return pages;
    }

    // Middle: 1 ... p-1 p p+1 ... N
    pages.push(
      1,
      'ellipsis-left',
      currentPage - 1,
      currentPage,
      currentPage + 1,
      'ellipsis-right',
      safeTotalPages
    );
    return pages;
  };

  const pages = getPageNumbers();
  const startItem = totalItems !== undefined ? (currentPage - 1) * itemsPerPage + 1 : null;
  const endItem = totalItems !== undefined ? Math.min(currentPage * itemsPerPage, totalItems) : null;

  return (
    <div
      className={`px-4 py-3 bg-slate-50/70 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 select-none font-sans text-xs ${className}`}
    >
      {/* Left: Item Summary + Rows Per Page */}
      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 font-medium">
        {totalItems !== undefined && (
          <span>
            Showing <strong className="text-slate-800">{startItem}–{endItem}</strong> of{' '}
            <strong className="text-slate-800">{totalItems}</strong> {noun}
          </span>
        )}

        {onLimitChange && (
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400">Rows:</span>
            <Select
              value={String(itemsPerPage)}
              onValueChange={(val) => onLimitChange(Number(val))}
            >
              <SelectTrigger className="w-28 h-8 bg-white text-[11px] font-bold">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {limits.map((lim) => (
                  <SelectItem key={lim} value={String(lim)}>
                    {lim} / page
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {/* Right: Prev | 1 2 3 4 ... 78 | Next */}
      {(safeTotalPages > 1 || alwaysShowPages) && (
        <div className="flex items-center gap-1 bg-white p-1 rounded-2xl border border-slate-200/80 shadow-2xs">
          {/* Previous Button */}
          <button
            type="button"
            onClick={() => onPageChange(Math.max(1, currentPage - 1))}
            disabled={currentPage <= 1}
            title="Previous Page"
            className="h-8 px-2.5 rounded-xl flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-dark hover:bg-slate-100 disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Prev</span>
          </button>

          {/* Page Number Pills */}
          {pages.map((p) => {
            if (p === 'ellipsis-left' || p === 'ellipsis-right') {
              return (
                <span
                  key={p}
                  className="h-8 w-7 flex items-center justify-center text-slate-400 text-xs font-bold"
                >
                  <MoreHorizontal className="h-3.5 w-3.5" />
                </span>
              );
            }

            const isActive = currentPage === p;
            return (
              <button
                key={p}
                type="button"
                onClick={() => onPageChange(p)}
                className={`h-8 min-w-8 px-2.5 rounded-xl text-xs font-bold font-mono transition-all cursor-pointer ${
                  isActive
                    ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/25'
                    : 'text-slate-600 hover:text-dark hover:bg-slate-100'
                }`}
              >
                {p}
              </button>
            );
          })}

          {/* Next Button */}
          <button
            type="button"
            onClick={() => onPageChange(Math.min(safeTotalPages, currentPage + 1))}
            disabled={currentPage >= safeTotalPages}
            title="Next Page"
            className="h-8 px-2.5 rounded-xl flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-dark hover:bg-slate-100 disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <span className="hidden sm:inline">Next</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

export default Pagination;
