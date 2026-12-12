import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, ChevronRight, Search, Check, X, Globe } from 'lucide-react';
import {
  Language,
  LanguageRegionId,
  LANGUAGE_REGIONS,
  LANGUAGES,
} from '../data/languages';

interface LanguageSelectorProps {
  selectedLanguage: Language;
  onSelectLanguage: (language: Language) => void;
}

const normalizeText = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  selectedLanguage,
  onSelectLanguage,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeRegionId, setActiveRegionId] = useState<LanguageRegionId>(
    selectedLanguage.regionId
  );
  const [mobileExpandedRegionId, setMobileExpandedRegionId] =
    useState<LanguageRegionId | null>(selectedLanguage.regionId);

  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const regionMap = useMemo(() => {
    const map = new Map<LanguageRegionId, Language[]>();
    for (const region of LANGUAGE_REGIONS) {
      map.set(region.id, []);
    }
    for (const lang of LANGUAGES) {
      const list = map.get(lang.regionId);
      if (list) {
        list.push(lang);
      }
    }
    return map;
  }, []);

  const regionLabels = useMemo(() => {
    const map = new Map<LanguageRegionId, string>();
    for (const region of LANGUAGE_REGIONS) {
      map.set(region.id, region.label);
    }
    return map;
  }, []);

  const filteredLanguages = useMemo(() => {
    const q = normalizeText(searchQuery);
    if (!q) return [];
    return LANGUAGES.filter((lang) => {
      const regionLabel = regionLabels.get(lang.regionId) || '';
      return (
        normalizeText(lang.name).includes(q) ||
        normalizeText(lang.nativeName).includes(q) ||
        normalizeText(lang.id).includes(q) ||
        normalizeText(lang.family).includes(q) ||
        normalizeText(regionLabel).includes(q)
      );
    });
  }, [searchQuery, regionLabels]);

  useEffect(() => {
    if (!isOpen) return;

    setActiveRegionId(selectedLanguage.regionId);
    setMobileExpandedRegionId(selectedLanguage.regionId);

    const focusTimer = setTimeout(() => {
      searchInputRef.current?.focus();
    }, 30);

    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      clearTimeout(focusTimer);
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, selectedLanguage.regionId]);

  const handleSelect = (lang: Language) => {
    onSelectLanguage(lang);
    setIsOpen(false);
    setSearchQuery('');
  };

  const activeRegionLanguages = regionMap.get(activeRegionId) || [];
  const activeRegionLabel = regionLabels.get(activeRegionId) || '';
  const isSearching = searchQuery.trim().length > 0;

  return (
    <div ref={containerRef} className="relative">
      <div className="flex items-center gap-2">
        <label
          htmlFor="language-selector-trigger"
          className="text-sm font-bold text-gray-800 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Idiomas
        </label>

        <button
          id="language-selector-trigger"
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
          aria-haspopup="listbox"
          className={`flex-1 min-w-0 flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-xl border text-left transition-all cursor-pointer ${
            isOpen
              ? 'bg-indigo-50/70 border-indigo-400 ring-2 ring-indigo-500/20 text-gray-900'
              : 'bg-gray-50 border-gray-200 hover:border-indigo-300 hover:bg-white text-gray-800'
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-sm leading-none shrink-0" aria-hidden="true">
              {selectedLanguage.flag}
            </span>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-gray-900 truncate leading-tight">
                {selectedLanguage.name}
              </div>
              <div className="text-[10px] text-gray-500 truncate leading-tight">
                {selectedLanguage.id} · {LANGUAGES.length} idiomas
              </div>
            </div>
          </div>
          <ChevronDown
            size={14}
            className={`text-gray-400 shrink-0 transition-transform duration-200 ${
              isOpen ? 'rotate-180 text-indigo-600' : ''
            }`}
          />
        </button>
      </div>

      {isOpen && (
        <div className="absolute left-0 right-0 top-full mt-2 z-50">
          <div className="relative bg-white rounded-2xl shadow-xl border border-gray-200">
            {/* Search Input Header */}
            <div className="p-2.5 border-b border-gray-100">
              <div className="relative flex items-center">
                <Search
                  size={15}
                  className="absolute left-3 text-gray-400 pointer-events-none"
                />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar idioma, país ou código..."
                  className="w-full pl-8 pr-8 py-2 text-sm bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400 focus:bg-white text-gray-800 placeholder:text-gray-400"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      searchInputRef.current?.focus();
                    }}
                    aria-label="Limpar busca"
                    className="absolute right-2.5 p-0.5 text-gray-400 hover:text-gray-600 rounded-md hover:bg-gray-100"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>

            {isSearching ? (
              /* Search Results List */
              <div className="max-h-72 overflow-y-auto p-1.5 space-y-0.5">
                {filteredLanguages.length > 0 ? (
                  filteredLanguages.map((lang) => {
                    const isSelected = lang.id === selectedLanguage.id;
                    return (
                      <button
                        key={lang.id}
                        type="button"
                        onClick={() => handleSelect(lang)}
                        className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors ${
                          isSelected
                            ? 'bg-indigo-50 text-indigo-800'
                            : 'hover:bg-gray-50 text-gray-800'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="text-base leading-none shrink-0">
                            {lang.flag}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs sm:text-sm font-semibold truncate">
                              {lang.name}
                            </div>
                            <div className="text-[11px] text-gray-500 truncate">
                              {lang.nativeName} · {lang.id}
                            </div>
                          </div>
                        </div>
                        {isSelected && (
                          <Check size={15} className="text-indigo-600 shrink-0" />
                        )}
                      </button>
                    );
                  })
                ) : (
                  <div className="py-6 px-3 text-center text-xs text-gray-500">
                    <Globe size={20} className="mx-auto mb-1.5 text-gray-300" />
                    Nenhum idioma encontrado para &ldquo;{searchQuery}&rdquo;.
                  </div>
                )}
              </div>
            ) : (
              /* Cascading Region -> Language Menu */
              <div className="p-1.5">
                <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                  Regiões e Idiomas
                </div>

                {/* Level 1: Regions */}
                <div className="space-y-0.5 max-h-80 overflow-y-auto lg:overflow-visible">
                  {LANGUAGE_REGIONS.map((region) => {
                    const regionLangs = regionMap.get(region.id) || [];
                    const isDesktopActive = activeRegionId === region.id;
                    const isMobileExpanded = mobileExpandedRegionId === region.id;
                    const containsSelected = selectedLanguage.regionId === region.id;

                    return (
                      <div key={region.id}>
                        <button
                          type="button"
                          onMouseEnter={() => setActiveRegionId(region.id)}
                          onClick={() => {
                            setActiveRegionId(region.id);
                            setMobileExpandedRegionId((prev) =>
                              prev === region.id ? null : region.id
                            );
                          }}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left transition-colors ${
                            isDesktopActive
                              ? 'lg:bg-indigo-50 lg:text-indigo-800'
                              : 'hover:bg-gray-50 text-gray-700'
                          } ${
                            isMobileExpanded
                              ? 'bg-indigo-50 text-indigo-800 lg:bg-transparent'
                              : ''
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                containsSelected ? 'bg-indigo-500' : 'bg-gray-300'
                              }`}
                            />
                            <span className="text-xs sm:text-sm font-semibold truncate">
                              {region.label}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[11px] font-medium text-gray-400">
                              {regionLangs.length}
                            </span>
                            <ChevronRight
                              size={14}
                              className={`text-gray-400 transition-transform ${
                                isMobileExpanded ? 'rotate-90 lg:rotate-0' : ''
                              } ${isDesktopActive ? 'lg:text-indigo-600' : ''}`}
                            />
                          </div>
                        </button>

                        {/* Mobile / Tablet Inline Cascading Submenu */}
                        {isMobileExpanded && (
                          <div className="lg:hidden pl-2.5 ml-3 my-1 border-l-2 border-indigo-100 space-y-0.5 max-h-56 overflow-y-auto">
                            {regionLangs.map((lang) => {
                              const isSelected = lang.id === selectedLanguage.id;
                              return (
                                <button
                                  key={lang.id}
                                  type="button"
                                  onClick={() => handleSelect(lang)}
                                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left transition-colors ${
                                    isSelected
                                      ? 'bg-indigo-50 text-indigo-800'
                                      : 'hover:bg-gray-50 text-gray-700'
                                  }`}
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span className="text-base leading-none shrink-0">
                                      {lang.flag}
                                    </span>
                                    <div className="min-w-0">
                                      <div className="text-xs font-semibold truncate">
                                        {lang.name}
                                      </div>
                                      <div className="text-[10px] text-gray-500 truncate">
                                        {lang.nativeName}
                                      </div>
                                    </div>
                                  </div>
                                  {isSelected && (
                                    <Check
                                      size={14}
                                      className="text-indigo-600 shrink-0"
                                    />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Left-Cascading Level 2 Panel */}
                <div className="hidden lg:block absolute right-full top-0 mr-2 w-72 bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden z-50">
                  <div className="px-3.5 py-2.5 bg-gray-50/80 border-b border-gray-100 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-gray-700 truncate">
                      {activeRegionLabel}
                    </span>
                    <span className="text-[11px] font-semibold text-indigo-600 shrink-0">
                      {activeRegionLanguages.length} opções
                    </span>
                  </div>
                  <div className="max-h-80 overflow-y-auto p-1.5 space-y-0.5">
                    {activeRegionLanguages.map((lang) => {
                      const isSelected = lang.id === selectedLanguage.id;
                      return (
                        <button
                          key={lang.id}
                          type="button"
                          onClick={() => handleSelect(lang)}
                          className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors ${
                            isSelected
                              ? 'bg-indigo-50 text-indigo-800'
                              : 'hover:bg-gray-50 text-gray-800'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="text-base leading-none shrink-0">
                              {lang.flag}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold truncate">
                                {lang.name}
                              </div>
                              <div className="text-[11px] text-gray-500 truncate">
                                {lang.nativeName} · {lang.id}
                              </div>
                            </div>
                          </div>
                          {isSelected && (
                            <Check size={14} className="text-indigo-600 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
