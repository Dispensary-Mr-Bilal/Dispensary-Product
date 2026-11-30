'use client';
import React, { useState, useEffect, useRef, useMemo, useId, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Search, ChevronDown, Check, X, Loader2 } from 'lucide-react';

/**
 * Reusable, accessible, portal-backed SearchableSelect / Combobox.
 * Adheres strictly to approved DMS design system (Montserrat / Inter, #087F8C teal, 36px height).
 * Works inside Modals, Drawers, Tables, Forms without overflow clipping.
 */
export function SearchableSelect({
  label,
  required = false,
  error,
  value,
  onChange,
  options,
  children,
  placeholder = 'Select option...',
  searchPlaceholder = 'Search options...',
  name,
  id: customId,
  disabled = false,
  loading = false,
  allowClear = true,
  className = '',
  wrapperClassName = '',
  emptyMessage = 'No options available.',
  noResultsMessage = 'No matching results found.',
  autoFocus = false,
  helper,
  ...props
}) {
  const generatedId = useId();
  const selectId = customId || generatedId;
  const listboxId = `${selectId}-listbox`;

  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [mounted, setMounted] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 0, openUpwards: false });

  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const searchInputRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Normalize options from either `options` prop or `<option>` children
  const parsedOptions = useMemo(() => {
    if (Array.isArray(options)) {
      return options.map((opt) => {
        if (typeof opt === 'string' || typeof opt === 'number') {
          return { value: String(opt), label: String(opt), code: '' };
        }
        return {
          value: opt.value !== undefined ? String(opt.value) : '',
          label: opt.label !== undefined ? String(opt.label) : String(opt.name || opt.title || opt.value || ''),
          code: opt.code ? String(opt.code) : '',
          subtext: opt.subtext ? String(opt.subtext) : '',
          disabled: Boolean(opt.disabled),
        };
      });
    }

    if (children) {
      const extracted = [];
      React.Children.forEach(children, (child) => {
        if (React.isValidElement(child) && child.type === 'option') {
          const val = child.props.value !== undefined ? String(child.props.value) : '';
          const text = typeof child.props.children === 'string'
            ? child.props.children
            : Array.isArray(child.props.children)
            ? child.props.children.join('')
            : String(child.props.children || '');
          extracted.push({
            value: val,
            label: text,
            code: child.props['data-code'] || '',
            subtext: child.props['data-subtext'] || '',
            disabled: Boolean(child.props.disabled),
          });
        }
      });
      return extracted;
    }

    return [];
  }, [options, children]);

  // Find currently selected option
  const selectedOption = useMemo(() => {
    if (value === undefined || value === null || value === '') return null;
    return parsedOptions.find((opt) => String(opt.value) === String(value)) || null;
  }, [parsedOptions, value]);

  // Filter options based on search input (matching label, code, subtext, value)
  const filteredOptions = useMemo(() => {
    if (!searchTerm.trim()) {
      // Exclude placeholder-only options (empty value with placeholder-like label) when searching is active
      return parsedOptions;
    }
    const q = searchTerm.toLowerCase().trim();
    const tokens = q.split(/\s+/).filter(Boolean);

    return parsedOptions.filter((opt) => {
      // skip empty placeholder options during search
      if (opt.value === '' && (opt.label.startsWith('—') || opt.label.startsWith('--') || opt.label.toLowerCase().includes('select') || opt.label.toLowerCase().includes('choose'))) {
        return false;
      }
      const labelText = (opt.label || '').toLowerCase();
      const codeText = (opt.code || '').toLowerCase();
      const subText = (opt.subtext || '').toLowerCase();
      const valText = (opt.value || '').toLowerCase();
      const combined = `${labelText} ${codeText} ${subText} ${valText}`;

      return tokens.every((tok) => combined.includes(tok));
    });
  }, [parsedOptions, searchTerm]);

  // Update fixed position for floating portal
  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;

    // Default opening direction is ALWAYS downward directly below the field.
    // Only open upwards if opening downward is physically impossible (spaceBelow < 120 and spaceAbove > spaceBelow).
    const openUpwards = spaceBelow < 120 && spaceAbove > spaceBelow;

    // Viewport-safe max height ensuring options list never disappears outside the screen
    const availableHeight = openUpwards
      ? Math.max(120, spaceAbove - 16)
      : Math.max(120, spaceBelow - 16);
    const maxHeight = Math.min(280, availableHeight);

    setCoords({
      top: openUpwards ? Math.max(4, rect.top - 2) : rect.bottom + 2,
      left: Math.max(4, Math.min(rect.left, window.innerWidth - rect.width - 4)),
      width: Math.max(rect.width, 160),
      maxHeight,
      openUpwards,
    });
  }, []);

  // Reposition on scroll / resize while open
  useEffect(() => {
    if (!isOpen) return;
    updatePosition();

    const handleScrollOrResize = () => {
      updatePosition();
    };

    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);
    return () => {
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [isOpen, updatePosition]);

  // Click outside to close
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e) => {
      if (
        triggerRef.current &&
        !triggerRef.current.contains(e.target) &&
        menuRef.current &&
        !menuRef.current.contains(e.target)
      ) {
        setIsOpen(false);
        setSearchTerm('');
      }
    };

    document.addEventListener('mousedown', handleClickOutside, true);
    return () => document.removeEventListener('mousedown', handleClickOutside, true);
  }, [isOpen]);

  // Instant focus search input when dropdown opens (no delay)
  useEffect(() => {
    if (isOpen) {
      setHighlightedIndex(0);
      if (searchInputRef.current) {
        searchInputRef.current.focus();
      }
    } else {
      setSearchTerm('');
    }
  }, [isOpen]);

  // Scroll highlighted item into view
  useEffect(() => {
    if (!isOpen || !listRef.current) return;
    const items = listRef.current.querySelectorAll('[role="option"]');
    if (items[highlightedIndex]) {
      items[highlightedIndex].scrollIntoView({ block: 'nearest' });
    }
  }, [highlightedIndex, isOpen]);

  const handleSelect = (opt) => {
    if (opt.disabled) return;
    const selectedVal = opt.value;
    if (onChange) {
      // Support both event pattern (e.target.value) and direct value pattern
      const syntheticEvent = {
        target: {
          name: name || selectId,
          value: selectedVal,
          id: selectId,
        },
        stopPropagation: () => {},
        preventDefault: () => {},
      };
      onChange(syntheticEvent);
    }
    setIsOpen(false);
    setSearchTerm('');
    triggerRef.current?.focus();
  };

  const handleClear = (e) => {
    e.stopPropagation();
    if (disabled) return;
    if (onChange) {
      const syntheticEvent = {
        target: {
          name: name || selectId,
          value: '',
          id: selectId,
        },
        stopPropagation: () => {},
        preventDefault: () => {},
      };
      onChange(syntheticEvent);
    }
    setSearchTerm('');
  };

  const handleTriggerKeyDown = (e) => {
    if (disabled) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setIsOpen(true);
    }
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % Math.max(1, filteredOptions.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev - 1 + filteredOptions.length) % Math.max(1, filteredOptions.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredOptions[highlightedIndex]) {
        handleSelect(filteredOptions[highlightedIndex]);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
      setSearchTerm('');
      triggerRef.current?.focus();
    } else if (e.key === 'Tab') {
      setIsOpen(false);
    }
  };

  // Determine display label
  const displayLabel = selectedOption
    ? selectedOption.label
    : (parsedOptions.find(o => o.value === '')?.label || placeholder);

  const isPlaceholderShowing = !selectedOption;

  return (
    <div className={`relative ${wrapperClassName}`}>
      {/* Accessible Form Label */}
      {label && (
        <div className="flex items-center justify-between mb-1">
          <label
            htmlFor={selectId}
            className="form-label block text-[11.5px] font-medium text-[#102746] dark:text-slate-300"
          >
            {label}
            {required && <span className="text-[#FF8178] ml-0.5">*</span>}
          </label>
          {helper && <div className="text-[10.5px] text-[#657A9D]">{helper}</div>}
        </div>
      )}

      {/* Visually hidden input for standard HTML form submission / native required validation */}
      <input
        type="text"
        tabIndex={-1}
        aria-hidden="true"
        name={name || selectId}
        value={value ?? ''}
        required={required}
        onChange={() => {}}
        style={{
          position: 'absolute',
          opacity: 0,
          width: 0,
          height: 0,
          border: 0,
          padding: 0,
          margin: 0,
          pointerEvents: 'none',
        }}
      />

      {/* Combobox Trigger Button */}
      <button
        ref={triggerRef}
        id={selectId}
        type="button"
        role="combobox"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-controls={listboxId}
        aria-required={required}
        aria-invalid={Boolean(error)}
        disabled={disabled}
        onClick={() => {
          if (!disabled) {
            setIsOpen(!isOpen);
          }
        }}
        onKeyDown={handleTriggerKeyDown}
        className={`w-full min-h-[40px] h-10 px-3.5 text-xs sm:text-[13px] bg-white dark:bg-[#071629] border ${
          error
            ? 'border-[#FF8178] ring-1 ring-[#FF8178]/30'
            : isOpen
            ? 'border-[#087F8C] ring-2 ring-[#087F8C]/20'
            : 'border-[#E2EDF8] dark:border-navy-700 hover:border-[#087F8C]/60'
        } rounded-xl text-left flex items-center justify-between gap-2 outline-none disabled:opacity-60 disabled:cursor-not-allowed shadow-none ${className}`}
        {...props}
      >
        <span
          className={`truncate flex-1 font-normal ${
            isPlaceholderShowing
              ? 'text-[#657A9D]/70 dark:text-slate-500'
              : 'text-[#102746] dark:text-slate-100 font-medium'
          }`}
        >
          {displayLabel}
        </span>

        <div className="flex items-center gap-1.5 shrink-0 text-[#657A9D]">
          {loading && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#087F8C]" />}
          {allowClear && !required && !disabled && selectedOption && (
            <span
              role="button"
              tabIndex={-1}
              onClick={handleClear}
              className="p-0.5 rounded hover:bg-slate-100 dark:hover:bg-navy-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              title="Clear selection"
            >
              <X className="w-3.5 h-3.5" />
            </span>
          )}
          <ChevronDown
            className={`w-4 h-4 text-[#657A9D] shrink-0 ${
              isOpen ? 'rotate-180 text-[#087F8C]' : ''
            }`}
          />
        </div>
      </button>

      {/* Validation Error Message */}
      {error && <p className="text-[11px] text-[#FF8178] mt-1 font-medium">{error}</p>}

      {/* Portal Dropdown Menu (Escapes all modal / table / card overflow clipping) */}
      {isOpen && mounted && createPortal(
        <div
          ref={menuRef}
          id={listboxId}
          role="listbox"
          tabIndex={-1}
          style={{
            position: 'fixed',
            top: coords.openUpwards ? 'auto' : `${coords.top}px`,
            bottom: coords.openUpwards ? `${window.innerHeight - coords.top}px` : 'auto',
            left: `${coords.left}px`,
            width: `${coords.width}px`,
            maxHeight: `${coords.maxHeight || 280}px`,
            zIndex: 100005,
          }}
          className="bg-white dark:bg-[#102746] border border-[#E2EDF8] dark:border-[#1E3A63] rounded-xl shadow-[0_12px_36px_rgba(16,39,70,0.18)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.45)] overflow-hidden flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Dedicated Search Input Inside Dropdown */}
          <div className="p-2 border-b border-[#E2EDF8] dark:border-navy-800 bg-slate-50/90 dark:bg-navy-950/70 shrink-0">
            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 text-[#657A9D] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setHighlightedIndex(0);
                }}
                onKeyDown={handleSearchKeyDown}
                placeholder={searchPlaceholder}
                aria-label="Filter options"
                className="w-full pl-8 pr-7 py-1 text-xs bg-white dark:bg-[#071629] border border-[#E2EDF8] dark:border-navy-700 rounded-lg text-[#102746] dark:text-slate-100 placeholder-[#657A9D]/70 focus:outline-none focus:ring-1 focus:ring-[#087F8C] focus:border-[#087F8C]"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('');
                    searchInputRef.current?.focus();
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
                  title="Clear search"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {/* Option List Items */}
          <div
            ref={listRef}
            className="overflow-y-auto flex-1 divide-y divide-slate-100/80 dark:divide-navy-800/40 p-1"
          >
            {/* Empty State: catalog has 0 records */}
            {parsedOptions.length === 0 && (
              <div className="py-6 px-3 text-center text-xs text-[#657A9D] font-medium">
                {emptyMessage}
              </div>
            )}

            {/* No Results State: search filtered all items */}
            {parsedOptions.length > 0 && filteredOptions.length === 0 && (
              <div className="py-6 px-3 text-center text-xs text-[#657A9D] font-medium">
                {noResultsMessage}
              </div>
            )}

            {/* Filtered Option Items */}
            {filteredOptions.map((opt, idx) => {
              const isSelected = selectedOption && selectedOption.value === opt.value;
              const isHighlighted = idx === highlightedIndex;

              return (
                <div
                  key={`${opt.value}-${idx}`}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={opt.disabled}
                  onClick={() => handleSelect(opt)}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  className={`px-3 py-2 text-xs rounded-lg flex items-center justify-between cursor-pointer transition-colors ${
                    opt.disabled
                      ? 'opacity-40 cursor-not-allowed bg-transparent'
                      : isSelected
                      ? 'bg-[#087F8C]/15 text-[#087F8C] font-semibold dark:bg-[#087F8C]/25 dark:text-cyan-300'
                      : isHighlighted
                      ? 'bg-slate-100 dark:bg-navy-800 text-[#102746] dark:text-slate-100'
                      : 'text-[#102746] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-navy-900/50'
                  }`}
                >
                  <div className="min-w-0 flex-1 pr-2">
                    <div className="truncate font-medium">{opt.label}</div>
                    {(opt.code || opt.subtext) && (
                      <div className="text-[10.5px] text-[#657A9D] dark:text-slate-400 truncate mt-0.5">
                        {opt.code ? `Code: ${opt.code}` : ''}
                        {opt.code && opt.subtext ? ' • ' : ''}
                        {opt.subtext || ''}
                      </div>
                    )}
                  </div>
                  {isSelected && (
                    <Check className="w-4 h-4 text-[#087F8C] dark:text-cyan-400 shrink-0 ml-1.5" />
                  )}
                </div>
              );
            })}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

// Export Combobox as an alias
export const Combobox = SearchableSelect;
export default SearchableSelect;
