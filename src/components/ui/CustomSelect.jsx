import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "../../hooks/useAuth";

export const CustomSelect = ({
  label,
  value,
  onChange,
  options = [],
  placeholder = "Selecione...",
  disabled = false,
  className = "",
  emptyLabel = "Nenhum item encontrado",
  showSearch = false,
  multiple = false,
  showSelectedValues = true,
}) => {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [menuPosition, setMenuPosition] = useState(null);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  const isGlobalAdmin = Number(user?.role_id) === 1;
  const visibleOptions = useMemo(
    () => (!isGlobalAdmin && label === "Função *"
      ? options.filter((option) => Number(option.value) !== 1)
      : options),
    [isGlobalAdmin, label, options],
  );

  const menuMinWidth = useMemo(() => {
    const labels = [placeholder, ...visibleOptions.map((option) => option.label)];
    const maxLength = Math.max(0, ...labels.map((item) => String(item || "").length));
    return Math.min(Math.max(240, Math.round(maxLength * 7.2 + 72)), 720);
  }, [visibleOptions, placeholder]);

  useEffect(() => {
    const handlePointerDown = (event) => {
      if (
        rootRef.current?.contains(event.target) ||
        menuRef.current?.contains(event.target)
      ) {
        return;
      }
      setOpen(false);
      setSearchTerm("");
    };

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, []);

  useEffect(() => {
    if (!open || !triggerRef.current) return undefined;

    const updatePosition = () => {
      const rect = triggerRef.current.getBoundingClientRect();
      // No celular (principalmente iOS) a área visível é menor que innerHeight
      // por causa das barras do navegador e do teclado.
      const viewport = window.visualViewport;
      const alturaVisivel = viewport ? viewport.height + viewport.offsetTop : window.innerHeight;
      const larguraVisivel = viewport ? viewport.width + viewport.offsetLeft : window.innerWidth;
      const viewportPadding = 12;
      const gap = 8;
      const width = Math.min(
        Math.max(rect.width, menuMinWidth),
        larguraVisivel - viewportPadding * 2,
      );
      const left = Math.max(
        viewportPadding,
        Math.min(rect.left, larguraVisivel - width - viewportPadding),
      );

      const spaceBelow = Math.max(0, alturaVisivel - rect.bottom - viewportPadding - gap);
      const spaceAbove = Math.max(0, rect.top - viewportPadding - gap);
      const optionCount = Math.max(0, visibleOptions.length - (multiple ? visibleOptions.filter((option) => option.value === "").length : 0));
      const alturaConteudo = Math.min(
        380,
        Math.max(48, optionCount * 44 + (showSearch ? 60 : 0) + (multiple ? 58 : 0) + 12),
      );
      // Abre para baixo se o conteúdo cabe (ou se embaixo há mais espaço);
      // senão abre para cima, colado no campo.
      const openAbove = spaceBelow < Math.min(alturaConteudo, 220) && spaceAbove > spaceBelow;
      const maxHeight = Math.max(120, Math.min(380, openAbove ? spaceAbove : spaceBelow));
      // Para cima, ancora pela parte de baixo do menu: ele fica encostado no
      // campo mesmo quando tem menos opções que a altura máxima.
      const posicaoVertical = openAbove
        ? { bottom: Math.max(viewportPadding, window.innerHeight - rect.top + gap), top: undefined }
        : { top: rect.bottom + gap, bottom: undefined };

      setMenuPosition({ ...posicaoVertical, left, width, maxHeight });
    };

    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    window.visualViewport?.addEventListener("resize", updatePosition);

    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
      window.visualViewport?.removeEventListener("resize", updatePosition);
    };
  }, [open, menuMinWidth, visibleOptions, showSearch, multiple]);

  const selectedValues = multiple ? (Array.isArray(value) ? value : []) : null;

  const getDisplayLabel = () => {
    if (multiple) {
      if (!selectedValues?.length) return placeholder;
      if (selectedValues.length === 1) {
        return visibleOptions.find((option) => option.value === selectedValues[0])?.label ?? placeholder;
      }
      return `${selectedValues.length} itens selecionados`;
    }
    return visibleOptions.find((option) => option.value === value)?.label ?? placeholder;
  };

  const handleOptionClick = (optionValue) => {
    if (multiple) {
      if (optionValue === "") return;
      const current = Array.isArray(value) ? value : [];
      onChange(
        current.includes(optionValue)
          ? current.filter((item) => item !== optionValue)
          : [...current, optionValue],
      );
      return;
    }

    onChange(optionValue);
    setOpen(false);
    setSearchTerm("");
  };

  const filteredOptions = showSearch
    ? visibleOptions.filter(
        (option) =>
          option.value === "" ||
          option.label.toLowerCase().includes(searchTerm.toLowerCase()),
      )
    : visibleOptions;

  const displayedOptions = multiple
    ? filteredOptions.filter((option) => option.value !== "")
    : filteredOptions;

  const searchHeight = showSearch ? 60 : 0;
  const footerHeight = multiple ? 58 : 0;
  const listMaxHeight = Math.max(120, menuPosition?.maxHeight - searchHeight - footerHeight || 120);

  if (label === "Filtrar escola" && !isGlobalAdmin) return null;

  return (
    <div ref={rootRef} className={`relative flex flex-col gap-2 ${className}`}>
      {label && (
        <label className="text-sm font-semibold leading-5 text-slate-700 dark:text-slate-400">
          {label}
        </label>
      )}

      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label || placeholder}
        onKeyDown={(event) => { if (event.key === "Escape" && open) { event.preventDefault(); setOpen(false); } }}
        onClick={() => {
          if (!open) setSearchTerm("");
          setOpen((previous) => !previous);
        }}
        className={`flex h-12 w-full items-center justify-between rounded-xl border border-slate-300 bg-slate-50 px-3 text-left text-base leading-5 text-slate-900 outline-none transition-colors focus:border-slate-400 focus-visible:ring-2 focus-visible:ring-green-600/25 dark:border-slate-700 dark:bg-slate-950 dark:text-white ${
          disabled ? "cursor-not-allowed bg-slate-100 text-slate-400 dark:bg-slate-800" : ""
        }`}
      >
        <span className="min-w-0 overflow-hidden text-ellipsis whitespace-nowrap">
          {getDisplayLabel()}
        </span>
        <span className="ml-2 shrink-0 text-slate-500">▾</span>
      </button>

      {multiple && showSelectedValues && selectedValues?.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {selectedValues.map((valueItem) => {
            const option = visibleOptions.find((item) => item.value === valueItem);
            return (
              <span
                key={valueItem}
                className="flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800"
              >
                {option?.label ?? valueItem}
                <button
                  type="button"
                  onClick={() => handleOptionClick(valueItem)}
                  className="ml-0.5 text-green-600 hover:text-green-900"
                  aria-label={`Remover ${option?.label}`}
                >
                  ×
                </button>
              </span>
            );
          })}
        </div>
      )}

      {open && !disabled && menuPosition && typeof document !== "undefined" && createPortal(
        <div
          ref={menuRef}
          role="listbox"
          aria-label={label || placeholder}
          className="fixed z-[10050] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          style={{
            top: menuPosition.top,
            bottom: menuPosition.bottom,
            left: menuPosition.left,
            width: menuPosition.width,
            maxHeight: menuPosition.maxHeight,
          }}
          onMouseDown={(event) => event.stopPropagation()}
          onWheel={(event) => event.stopPropagation()}
        >
          {showSearch && (
            <div className="border-b border-slate-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-900">
              <input
                autoFocus
                type="text"
                placeholder="Pesquisar..."
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2 py-2 text-sm outline-none focus:border-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          )}

          <div
            className="overflow-y-auto overscroll-contain"
            style={{
              maxHeight: listMaxHeight,
              WebkitOverflowScrolling: "touch",
              scrollbarGutter: displayedOptions.length > 8 ? "stable" : "auto",
              touchAction: "pan-y",
            }}
          >
            {displayedOptions.length > 0 ? (
              displayedOptions.map((option) => {
                const isSelected = multiple && selectedValues?.includes(option.value);
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="option"
                    aria-selected={multiple ? Boolean(isSelected) : option.value === value}
                    onClick={() => handleOptionClick(option.value)}
                    className={`flex w-full items-center gap-2 px-3 py-3 text-left text-slate-900 transition hover:bg-slate-100 dark:text-white dark:hover:bg-slate-800 ${
                      isSelected ? "bg-green-50 dark:bg-green-950" : ""
                    }`}
                  >
                    {multiple && (
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          isSelected
                            ? "border-green-600 bg-green-600 text-white"
                            : "border-slate-300"
                        }`}
                      >
                        {isSelected && "✓"}
                      </span>
                    )}
                    <span className="min-w-0 truncate">{option.label}</span>
                  </button>
                );
              })
            ) : (
              <div className="px-3 py-3 text-sm text-slate-500">{emptyLabel}</div>
            )}
          </div>

          {multiple && (
            <div className="border-t border-slate-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setSearchTerm("");
                }}
                className="w-full rounded-xl bg-green-700 py-2 text-sm font-semibold text-white transition hover:bg-green-800"
              >
                Confirmar
              </button>
            </div>
          )}
        </div>,
        document.body,
      )}
    </div>
  );
};
