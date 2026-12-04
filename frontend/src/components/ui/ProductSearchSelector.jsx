import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Search, X, Package, Check, ChevronDown, RefreshCw, AlertCircle } from 'lucide-react';
import './ProductSearchSelector.css';

/**
 * ProductSearchSelector - An intuitive, searchable product selector with instant autocomplete,
 * detailed product info preview, stock badges, and keyboard navigation.
 */
export default function ProductSearchSelector({
  products = [],
  selectedProductId = '',
  onSelectProduct,
  label = 'Seleccionar Producto',
  required = false,
  placeholder = 'Escribe nombre, SKU, marca o código...',
  disabled = false,
  error = ''
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const containerRef = useRef(null);
  const inputRef = useRef(null);

  // Find currently selected product
  const selectedProduct = useMemo(() => {
    if (!selectedProductId) return null;
    return products.find(p => String(p.id) === String(selectedProductId)) || null;
  }, [products, selectedProductId]);

  // Filter products based on search term
  const filteredProducts = useMemo(() => {
    if (!searchQuery.trim()) {
      return products.slice(0, 30); // show top 30 initially
    }
    const q = searchQuery.toLowerCase().trim();
    return products.filter(p => {
      const matchName = p.name?.toLowerCase().includes(q);
      const matchSku = p.sku?.toLowerCase().includes(q);
      const matchCategory = p.categoryName?.toLowerCase()?.includes(q);
      const matchLocation = p.location?.toLowerCase()?.includes(q);
      return matchName || matchSku || matchCategory || matchLocation;
    });
  }, [products, searchQuery]);

  // Click outside to close
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Reset highlight index when filter changes
  useEffect(() => {
    setHighlightedIndex(0);
  }, [filteredProducts]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  const handleSelect = (prod) => {
    if (onSelectProduct) {
      onSelectProduct(prod ? prod.id : '');
    }
    setIsOpen(false);
    setSearchQuery('');
  };

  const handleKeyDown = (e) => {
    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'Enter') {
        setIsOpen(true);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex(prev => (prev + 1 < filteredProducts.length ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex(prev => (prev - 1 >= 0 ? prev - 1 : filteredProducts.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredProducts[highlightedIndex]) {
        handleSelect(filteredProducts[highlightedIndex]);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  const getStockClass = (stock, minStock = 0) => {
    if (stock <= 0) return 'empty';
    if (stock <= minStock) return 'low';
    return 'available';
  };

  const getStockLabel = (stock, minStock = 0) => {
    if (stock <= 0) return 'Agotado (0 uds)';
    if (stock <= minStock) return `Stock bajo: ${stock} uds`;
    return `${stock} uds disp.`;
  };

  const highlightMatch = (text, query) => {
    if (!query || !text) return text;
    const parts = text.split(new RegExp(`(${query.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')})`, 'gi'));
    return parts.map((part, i) =>
      part.toLowerCase() === query.toLowerCase() ? (
        <span key={i} className="pss-highlight">
          {part}
        </span>
      ) : (
        part
      )
    );
  };

  return (
    <div className="product-search-selector" ref={containerRef}>
      {label && (
        <div className="pss-label-container">
          <label className={`pss-label ${required ? 'required' : ''}`}>
            <Package size={14} />
            {label}
          </label>
        </div>
      )}

      {/* When a product is already selected and dropdown is closed */}
      {selectedProduct && !isOpen ? (
        <div className="pss-selected-card">
          <div className="pss-selected-main">
            <div className="pss-selected-icon-box">
              <Package size={20} />
            </div>
            <div className="pss-selected-info">
              <div className="pss-selected-name" title={selectedProduct.name}>
                {selectedProduct.name}
              </div>
              <div className="pss-selected-meta">
                <span className="pss-sku-badge">SKU: {selectedProduct.sku}</span>
                <span
                  className={`pss-stock-indicator ${getStockClass(
                    selectedProduct.stock,
                    selectedProduct.minimumStock
                  )}`}
                >
                  {getStockLabel(selectedProduct.stock, selectedProduct.minimumStock)}
                </span>
                {selectedProduct.location && (
                  <span className="text-secondary" style={{ fontSize: '11px' }}>
                    📍 {selectedProduct.location}
                  </span>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="pss-change-btn"
            onClick={() => {
              setIsOpen(true);
              setSearchQuery('');
            }}
            disabled={disabled}
            aria-label="Cambiar producto seleccionado"
          >
            <RefreshCw size={13} />
            Cambiar
          </button>
        </div>
      ) : (
        /* Search Box & Dropdown */
        <div className="pss-input-wrapper">
          <Search size={17} className="pss-search-icon" />
          <input
            ref={inputRef}
            type="text"
            className="pss-search-input"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              if (!isOpen) setIsOpen(true);
            }}
            onFocus={() => setIsOpen(true)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            disabled={disabled}
            autoComplete="off"
            aria-expanded={isOpen}
            aria-label={label}
          />
          {searchQuery && (
            <button
              type="button"
              className="pss-clear-search-btn"
              onClick={() => {
                setSearchQuery('');
                if (inputRef.current) inputRef.current.focus();
              }}
              aria-label="Borrar búsqueda"
            >
              <X size={15} />
            </button>
          )}

          {isOpen && (
            <div className="pss-dropdown" role="listbox">
              <div className="pss-results-count">
                {filteredProducts.length === 0
                  ? 'Sin resultados'
                  : `${filteredProducts.length} producto${
                      filteredProducts.length > 1 ? 's' : ''
                    } disponible${filteredProducts.length > 1 ? 's' : ''}`}
              </div>

              {filteredProducts.length === 0 ? (
                <div className="pss-empty-results">
                  <AlertCircle size={24} color="var(--text-muted)" />
                  <div>No encontramos productos que coincidan con <strong>"{searchQuery}"</strong></div>
                </div>
              ) : (
                filteredProducts.map((prod, index) => {
                  const isSelected = String(prod.id) === String(selectedProductId);
                  const isHighlighted = index === highlightedIndex;
                  const stockStatus = getStockClass(prod.stock, prod.minimumStock);

                  return (
                    <div
                      key={prod.id}
                      className={`pss-option-item ${isHighlighted ? 'highlighted' : ''}`}
                      onClick={() => handleSelect(prod)}
                      onMouseEnter={() => setHighlightedIndex(index)}
                      role="option"
                      aria-selected={isSelected}
                    >
                      <div className="pss-option-main">
                        <Package size={16} color="var(--text-muted)" style={{ flexShrink: 0 }} />
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
                          <div className="pss-option-name">
                            {highlightMatch(prod.name, searchQuery)}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px' }}>
                            <span className="pss-sku-badge">
                              SKU: {highlightMatch(prod.sku, searchQuery)}
                            </span>
                            {prod.location && (
                              <span className="text-secondary">📍 {prod.location}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
                        <span className={`pss-stock-indicator ${stockStatus}`}>
                          {getStockLabel(prod.stock, prod.minimumStock)}
                        </span>
                        {isSelected && <Check size={16} color="var(--color-primary-green)" />}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}

      {error && (
        <span style={{ fontSize: '12px', color: 'var(--color-danger-red)' }}>{error}</span>
      )}
    </div>
  );
}
