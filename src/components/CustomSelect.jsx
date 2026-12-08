import React, { useState, useRef, useEffect, useLayoutEffect, useId, useMemo } from 'react';
import { createPortal } from 'react-dom';
import '../styles/CustomSelect.css';
import { capitalizeText } from '../utils/capitalizeText';
import { initialHighlight, isTypeaheadKey, moveHighlight, rankOptions } from '../utils/selectSearch';

// Long lists (sizes) start with the search box; short ones only show it once
// the attendant starts typing.
const SEARCH_THRESHOLD = 10;

const CustomSelect = ({
  options,
  value,
  onChange,
  placeholder,
  label,
  disabled,
  error,
  isMulti = false,
  ariaLabel,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [typedSearch, setTypedSearch] = useState(false);
  const [highlight, setHighlight] = useState(-1);
  const selectRef = useRef(null);
  const controlRef = useRef(null);
  const searchRef = useRef(null);
  const optionRefs = useRef([]);
  const [position, setPosition] = useState({ top: 0, left: 0, width: 0 });
  const baseId = useId();
  const listboxId = `${baseId}-listbox`;
  const optionId = (index) => `${baseId}-opt-${index}`;

  const showSearchInput = options.length > SEARCH_THRESHOLD || typedSearch;

  const selectedOptions = isMulti && Array.isArray(value)
    ? options.filter(option => value.includes(option.value))
    : [];
  const selectedOption = !isMulti && value ? options.find(option => option.value === value) : null;

  const filteredOptions = useMemo(() => rankOptions(options, searchTerm), [options, searchTerm]);
  // Parents often rebuild `options` on every render; the highlight resets only
  // when the visible list really changes, not when an ArrowDown re-renders.
  const listSignature = filteredOptions.map((o) => String(o.value)).join('\u0001');

  const isSelected = (option) => (isMulti
    ? Array.isArray(value) && value.includes(option.value)
    : option.value === value);

  // A new search or a reopened list starts on the best match (or the current
  // choice), so Enter takes what the attendant most likely means.
  useEffect(() => {
    if (!isOpen) return;
    setHighlight(initialHighlight(filteredOptions, searchTerm, isMulti ? undefined : value));
    // value is read only to seed the highlight; picking must not reset it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, listSignature, searchTerm]);

  const open = (initialTerm = '') => {
    if (disabled) return;
    setSearchTerm(initialTerm);
    setTypedSearch(Boolean(initialTerm));
    setIsOpen(true);
  };

  const close = ({ refocus = false } = {}) => {
    setIsOpen(false);
    setSearchTerm('');
    setTypedSearch(false);
    setHighlight(-1);
    if (refocus) controlRef.current?.focus({ preventScroll: true });
  };

  const handleSelect = (option) => {
    if (disabled || !option) return;

    if (isMulti) {
      const currentValues = Array.isArray(value) ? value : [];
      const newValues = currentValues.includes(option.value)
        ? currentValues.filter(v => v !== option.value)
        : [...currentValues, option.value];
      onChange(newValues);
    } else {
      onChange(option.value);
      // Back on the control, so Tab goes on to the next field.
      close({ refocus: true });
    }
  };

  // Keys shared by the control and the search box while the list is open.
  // Returns true when the key was handled here.
  const handleOpenKey = (e) => {
    switch (e.key) {
      case 'ArrowDown':
      case 'ArrowUp':
        e.preventDefault();
        setHighlight((i) => moveHighlight(i, e.key === 'ArrowDown' ? 1 : -1, filteredOptions.length));
        return true;
      case 'Home':
      case 'End':
        if (e.target === searchRef.current) return false;
        e.preventDefault();
        setHighlight(e.key === 'Home' ? moveHighlight(0, 0, filteredOptions.length) : filteredOptions.length - 1);
        return true;
      case 'Enter':
        // preventDefault keeps the OS wizard from also taking this Enter (see formKeyboard).
        e.preventDefault();
        handleSelect(filteredOptions[highlight]);
        return true;
      case 'Escape':
        e.preventDefault();
        e.stopPropagation();
        close({ refocus: true });
        return true;
      case 'Tab':
        // The search box lives in a portal at the end of <body>; Tab from there
        // would leave the form. Back on the control, Tab goes to the next field.
        close({ refocus: true });
        return true;
      default:
        return false;
    }
  };

  const handleControlKeyDown = (e) => {
    if (disabled) return;
    if (!isOpen) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        open();
      } else if (isTypeaheadKey(e)) {
        // The first digit opens the list already filtered by it.
        e.preventDefault();
        open(e.key);
      }
      return;
    }
    if (handleOpenKey(e)) return;
    if (e.key === ' ' && !showSearchInput) {
      e.preventDefault();
      handleSelect(filteredOptions[highlight]);
      return;
    }
    // Keys typed before the search box takes focus still go into the search.
    if (isTypeaheadKey(e)) {
      e.preventDefault();
      setTypedSearch(true);
      setSearchTerm((t) => t + e.key);
    } else if (e.key === 'Backspace' && searchTerm) {
      e.preventDefault();
      setSearchTerm((t) => t.slice(0, -1));
    }
  };

  const handleSearchKeyDown = (e) => {
    handleOpenKey(e);
  };

  // Focus the search box in the same commit it appears, so a fast "52" lands in
  // it whole; caret at the end so the prefilled digit is kept.
  useLayoutEffect(() => {
    if (!isOpen || !showSearchInput) return;
    const input = searchRef.current;
    if (!input || document.activeElement === input) return;
    input.focus({ preventScroll: true });
    const end = input.value.length;
    input.setSelectionRange?.(end, end);
  }, [isOpen, showSearchInput]);

  useEffect(() => {
    if (!isOpen || highlight < 0) return;
    optionRefs.current[highlight]?.scrollIntoView?.({ block: 'nearest' });
  }, [isOpen, highlight]);

  useEffect(() => {
    const calculatePosition = () => {
      if (selectRef.current) {
        const rect = selectRef.current.getBoundingClientRect();
        const viewportHeight = window.innerHeight;
        const dropdownHeight = Math.min(options.length * 40 + (showSearchInput ? 50 : 0), 300); // Altura estimada do dropdown

        // Verificar se há espaço suficiente abaixo
        const spaceBelow = viewportHeight - rect.bottom;
        const spaceAbove = rect.top;

        let top;
        if (spaceBelow >= dropdownHeight || spaceBelow > spaceAbove) {
          // Posicionar abaixo
          top = rect.bottom + window.scrollY;
        } else {
          // Posicionar acima
          top = rect.top + window.scrollY - dropdownHeight;
        }

        setPosition({
          top: top,
          left: rect.left + window.scrollX,
          width: rect.width,
        });
      }
    };

    if (isOpen) {
      calculatePosition();
      window.addEventListener('resize', calculatePosition);
      window.addEventListener('scroll', calculatePosition);
    }

    return () => {
      window.removeEventListener('resize', calculatePosition);
      window.removeEventListener('scroll', calculatePosition);
    };
  }, [isOpen, options.length, showSearchInput]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleClickOutside = (event) => {
      if (selectRef.current && !selectRef.current.contains(event.target) && !event.target.closest('.custom-select-portal-wrapper')) {
        setIsOpen(false);
        setSearchTerm('');
        setTypedSearch(false);
        setHighlight(-1);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const shownValue = isMulti
    ? (selectedOptions.length > 0 ? selectedOptions.map((o) => capitalizeText(o.label)).join(', ') : '')
    : (selectedOption ? capitalizeText(selectedOption.label) : '');
  const accessibleName = ariaLabel || label || placeholder || 'Selecionar opção';

  return (
    <div className="custom-select-container" ref={selectRef}>
      {label && <label className="custom-select-label">{label}</label>}
      <div
        ref={controlRef}
        role="combobox"
        tabIndex={disabled ? -1 : 0}
        aria-label={shownValue ? `${accessibleName}: ${shownValue}` : accessibleName}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-disabled={disabled || undefined}
        aria-invalid={error ? true : undefined}
        aria-activedescendant={isOpen && !showSearchInput && highlight >= 0 ? optionId(highlight) : undefined}
        className={`custom-select-control ${isOpen ? 'open' : ''} ${disabled ? 'disabled' : ''} ${error ? 'error' : ''}`}
        onClick={() => { if (disabled) return; if (isOpen) close(); else open(); }}
        onKeyDown={handleControlKeyDown}
      >
        <div className="custom-select-value">
          {isMulti ? (
            selectedOptions.length > 0 ? (
              <div className="custom-select-multi-values">
                {selectedOptions.map((option, index) => (
                  <span key={option.value} className="custom-select-multi-tag">
                    {capitalizeText(option.label)}
                    {index < selectedOptions.length - 1 && ', '}
                  </span>
                ))}
              </div>
            ) : (placeholder || 'Selecione opções')
          ) : (
            selectedOption ? capitalizeText(selectedOption.label) : (placeholder || 'Selecione uma opção')
          )}
        </div>
        <div className={`custom-select-arrow ${isOpen ? 'open' : ''}`} aria-hidden="true"><i className={`bi ${isOpen ? 'bi-chevron-up' : 'bi-chevron-down'}`}></i></div>
      </div>

      {isOpen && createPortal(
        <div
          className="custom-select-portal-wrapper"
          style={{
            position: 'absolute',
            top: position.top,
            left: position.left,
            width: position.width,
            zIndex: 9999999,
          }}
        >
          <div className="custom-select-menu" style={{ position: "relative", top: "10px"}}>
            {showSearchInput && (
              <div style={{ backgroundColor: "var(--background-inputs)", padding: "2px 0", position: "sticky", top: "-1px" }}>
                <input
                  ref={searchRef}
                  type="text"
                  className="custom-select-search"
                  placeholder="Buscar..."
                  aria-label={`Buscar em ${accessibleName}`}
                  role="combobox"
                  aria-autocomplete="list"
                  aria-expanded="true"
                  aria-controls={listboxId}
                  aria-activedescendant={highlight >= 0 ? optionId(highlight) : undefined}
                  autoComplete="off"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  disabled={disabled}
                />
              </div>
            )}

            <div id={listboxId} role="listbox" aria-label={accessibleName} aria-multiselectable={isMulti || undefined}>
              {filteredOptions.length > 0 ? (
                filteredOptions.map((option, index) => (
                  <div
                    key={option.value}
                    id={optionId(index)}
                    ref={(el) => { optionRefs.current[index] = el; }}
                    role="option"
                    aria-selected={isSelected(option)}
                    className={`custom-select-option ${isSelected(option) ? 'selected' : ''} ${index === highlight ? 'highlighted' : ''} ${disabled ? 'disabled' : ''}`}
                    // mousedown would blur the control before click; keep focus where it is.
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setHighlight(index)}
                    onClick={() => handleSelect(option)}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
                  >
                    <span className="custom-select-option-value">{capitalizeText(option.label)}</span>
                    {isSelected(option) && <span className="custom-select-option-value-selected" aria-hidden="true"><i className="bi bi-check-lg"></i></span>}
                  </div>
                ))
              ) : (
                <div className="custom-select-no-options" role="status">Nenhuma opção encontrada</div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default CustomSelect;
