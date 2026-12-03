import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookMarked,
  BookOpen,
  Check,
  Columns2,
  Copy,
  ExternalLink,
  History,
  Library,
  Scale,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import { apiRequest } from '../../services/apiClient';
import type {
  PolicyResultCard,
  PolicySearchCategory,
  PolicySearchResponse,
} from '../../types/admin';
import { EnterprisePopup } from '../common/EnterprisePopup';
import { StatusMarker } from '../common/StatusMarker';

const CATEGORIES: { key: PolicySearchCategory; labelEn: string; labelAm: string }[] = [
  { key: 'All', labelEn: 'All Frameworks', labelAm: 'ሁሉም ማዕቀፎች' },
  { key: 'FederalPolicies', labelEn: 'Federal Policies', labelAm: 'የፌዴራል ፖሊሲዎች' },
  { key: 'PublicEnterprises', labelEn: 'Public Enterprises', labelAm: 'የመንግሥት ልማት ድርጅቶች' },
  { key: 'CivilServiceHR', labelEn: 'Civil Service & HR', labelAm: 'ሲቪል ሰርቪስ እና HR' },
  { key: 'DelegationAuthority', labelEn: 'Delegation of Authority', labelAm: 'የሥልጣን ውክልና' },
  { key: 'OrgGovernance', labelEn: 'Org Governance', labelAm: 'ድርጅታዊ አስተዳደር' },
  { key: 'PerformanceBsc', labelEn: 'Performance & BSC', labelAm: 'አፈጻጸም እና BSC' },
  { key: 'ProcurementFinance', labelEn: 'Procurement & Finance', labelAm: 'ግዥ እና ፋይናንስ' },
  { key: 'DigitalSecurity', labelEn: 'Digital & Security', labelAm: 'ዲጂታል እና ደህንነት' },
  { key: 'RecordsDataProtection', labelEn: 'Records & Data Protection', labelAm: 'መረጃ እና ግላዊነት' },
  { key: 'ProclamationsDirectives', labelEn: 'Proclamations & Directives', labelAm: 'አዋጆች እና መመሪያዎች' },
];

const SUGGESTED_QUERIES = [
  'Ethiopian Federal Civil Servants Proclamation 1064/2017 performance evaluation and probation',
  'Ethiopian Public Enterprises Proclamation No. 25/1992 delegation of authority and governance',
  'Ethiopian Civil Service Commission Balanced Scorecard BSC implementation directive',
  'Ethiopian Personal Data Protection Proclamation 1321/2024 employee records compliance',
  'Ethiopian Federal Government Procurement and Property Administration accountability',
];

function getSafeHttpUrl(rawUrl?: string): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export const PolicySearchPanel: React.FC = () => {
  const { dict, lang, pushToast } = useAdmin();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<PolicySearchCategory>('All');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([
    'Proclamation 1064/2017 performance evaluation',
    'Public Enterprises Proclamation 25/1992',
    'Acting delegation authority directives Ethiopia',
  ]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [response, setResponse] = useState<PolicySearchResponse | null>(null);

  // Reference Library & Modals
  const [activeTab, setActiveTab] = useState<'results' | 'library'>('results');
  const [savedLibrary, setSavedLibrary] = useState<PolicyResultCard[]>([]);
  const [summaryModalCard, setSummaryModalCard] = useState<PolicyResultCard | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  const loadLibrary = useCallback(async () => {
    try {
      const list = await apiRequest<PolicyResultCard[]>('/api/policies/saved');
      setSavedLibrary(list);
    } catch {
      // non-fatal
    }
  }, []);

  useEffect(() => {
    loadLibrary();
  }, [loadLibrary]);

  const executeSearch = async (overrideQuery?: string, overrideCat?: PolicySearchCategory) => {
    const q = (overrideQuery ?? query).trim();
    const cat = overrideCat ?? category;
    if (q.length < 3) {
      setSearchError(
        lang === 'am'
          ? 'እባክዎ ቢያንስ 3 ፊደላትን ያስገቡ'
          : 'Please enter at least 3 characters to search Ethiopian policy frameworks.'
      );
      return;
    }
    setShowSuggestions(false);
    setSearchError('');
    setSearching(true);
    setActiveTab('results');
    try {
      const data = await apiRequest<PolicySearchResponse>('/api/policies/search', {
        method: 'POST',
        body: JSON.stringify({ query: q, category: cat }),
      });
      setResponse(data);
      setRecentSearches((prev) => [q, ...prev.filter((item) => item !== q)].slice(0, 5));
    } catch (err) {
      setSearchError((err as Error).message || 'Policy search failed.');
    } finally {
      setSearching(false);
    }
  };

  const handleSaveToLibrary = async (card: PolicyResultCard) => {
    try {
      const saved = await apiRequest<PolicyResultCard>('/api/policies/saved', {
        method: 'POST',
        body: JSON.stringify(card),
      });
      setSavedLibrary((prev) => {
        if (prev.some((p) => p.id === saved.id || p.title === saved.title)) return prev;
        return [saved, ...prev];
      });
      pushToast({
        title: dict.policySearch.savedLabel,
        message: card.title,
        kind: 'success',
      });
    } catch (err) {
      pushToast({ title: 'Save Failed', message: (err as Error).message, kind: 'error' });
    }
  };

  const handleRemoveFromLibrary = async (id: string) => {
    try {
      await apiRequest(`/api/policies/saved/${id}`, { method: 'DELETE' });
      setSavedLibrary((prev) => prev.filter((p) => p.id !== id));
      setCompareIds((prev) => prev.filter((cid) => cid !== id));
      pushToast({ title: 'Removed', message: 'Removed from Reference Library', kind: 'info' });
    } catch (err) {
      pushToast({ title: 'Delete Failed', message: (err as Error).message, kind: 'error' });
    }
  };

  const handleCopyCitation = async (card: PolicyResultCard) => {
    const safeUrl = getSafeHttpUrl(card.sourceUrl);
    const citationText = [
      card.title,
      card.proclamationNumber ? `(${card.proclamationNumber})` : '',
      `Issued by: ${card.issuingAuthority}`,
      card.effectiveDate ? `Effective: ${card.effectiveDate}` : '',
      safeUrl ? `Source: ${safeUrl}` : '',
      `Retrieved: ${card.retrievalDate}`,
    ]
      .filter(Boolean)
      .join(' · ');
    try {
      await navigator.clipboard.writeText(citationText);
      pushToast({
        title: dict.policySearch.copyCitation,
        message: 'Formatted citation copied to clipboard',
        kind: 'success',
      });
    } catch {
      pushToast({
        title: 'Clipboard Unavailable',
        message: citationText,
        kind: 'info',
      });
    }
  };

  const toggleCompare = (cardId: string) => {
    setCompareIds((prev) =>
      prev.includes(cardId) ? prev.filter((id) => id !== cardId) : [...prev, cardId].slice(-3)
    );
  };

  const allAvailableCards = [
    ...(response?.results || []),
    ...savedLibrary.filter((s) => !(response?.results || []).some((r) => r.id === s.id)),
  ];
  const compareCards = allAvailableCards.filter((c) => compareIds.includes(c.id));

  const displayedCards = activeTab === 'library' ? savedLibrary : response?.results || [];

  const filteredSuggestions = SUGGESTED_QUERIES.filter(
    (s) => !query.trim() || s.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <section className="rounded-xl border border-slate-200/90 bg-white p-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
            <Scale className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">{dict.policySearch.title}</h2>
            <p className="mt-0.5 text-xs text-slate-500">{dict.policySearch.subtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('results')}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
              activeTab === 'results'
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Search className="h-3.5 w-3.5" />
            Results {response ? `(${response.results.length})` : ''}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('library')}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
              activeTab === 'library'
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Library className="h-3.5 w-3.5" />
            {dict.policySearch.savedLibrary} ({savedLibrary.length})
          </button>
          {compareIds.length >= 2 && (
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1 text-xs font-medium text-white hover:bg-slate-800"
            >
              <Columns2 className="h-3.5 w-3.5" />
              {dict.policySearch.compareSelected} ({compareIds.length})
            </button>
          )}
        </div>
      </div>

      {/* Search Bar & Autocomplete */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          executeSearch();
        }}
        className="relative mt-4 flex flex-col gap-2 sm:flex-row"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onFocus={() => setShowSuggestions(true)}
            onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={dict.policySearch.placeholder}
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              aria-label={dict.policySearch.clear}
              onClick={() => {
                setQuery('');
                setSearchError('');
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}

          {showSuggestions && filteredSuggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-full z-20 mt-1 rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
              {filteredSuggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setQuery(s);
                    executeSearch(s);
                  }}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-emerald-50 hover:text-emerald-800"
                >
                  <Sparkles className="h-3 w-3 shrink-0 text-emerald-600" />
                  <span className="truncate">{s}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={searching}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          <Search className="h-3.5 w-3.5" />
          {searching ? dict.policySearch.searching : dict.policySearch.searchBtn}
        </button>
      </form>

      {/* 10 Category Filter Controls */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {CATEGORIES.map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => {
              setCategory(c.key);
              if (query.trim().length >= 3) {
                executeSearch(query, c.key);
              }
            }}
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
              category === c.key
                ? 'border-emerald-400 bg-emerald-50 text-emerald-800'
                : 'border-slate-200 bg-slate-50/70 text-slate-600 hover:border-slate-300 hover:bg-white'
            }`}
          >
            {lang === 'am' ? c.labelAm : c.labelEn}
          </button>
        ))}
      </div>

      {/* Recent Searches */}
      {recentSearches.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="inline-flex items-center gap-1 font-medium text-slate-400">
            <History className="h-3 w-3" />
            {dict.policySearch.recentSearches}:
          </span>
          {recentSearches.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => {
                setQuery(item);
                executeSearch(item);
              }}
              className="rounded border border-slate-200 bg-white px-2 py-0.5 text-slate-600 hover:border-emerald-300 hover:text-emerald-700"
            >
              {item}
            </button>
          ))}
        </div>
      )}

      {/* Advisory Disclaimer */}
      <div className="mt-3 flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
        <span>{dict.policySearch.advisoryNote}</span>
      </div>

      {/* Loading Indicator */}
      {searching && (
        <div className="mt-4 flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50/60 p-4 text-xs font-medium text-emerald-800">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
          <span>{dict.policySearch.searching}</span>
        </div>
      )}

      {/* Error State */}
      {searchError && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
          {searchError}
        </div>
      )}

      {/* Overview Answer + Citations when Results active */}
      {activeTab === 'results' && response && !searching && (
        <div className="mt-4 space-y-3">
          <div className="rounded-lg border border-emerald-200 bg-[#F2FBF7] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-emerald-800">
              <span>Grounded Synthesis · {response.category}</span>
              <span className="font-mono-tabular text-slate-500">
                Retrieved {response.retrievedAtGc.slice(0, 10)}
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-800">{response.overviewAnswer}</p>
            {response.limitationNotice && (
              <p className="mt-2 rounded border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800">
                {response.limitationNotice}
              </p>
            )}
          </div>

          {response.groundingCitations.length > 0 && (
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              <div className="text-[11px] font-semibold text-slate-700">
                Google Search Grounding Sources ({response.groundingCitations.length})
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {response.groundingCitations.map((cit) => {
                  const safeUrl = getSafeHttpUrl(cit.url);
                  if (!safeUrl) return null;
                  return (
                    <a
                      key={cit.url}
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        cit.isOfficialEthiopianSource
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300'
                      }`}
                    >
                      <ExternalLink className="h-3 w-3 shrink-0" />
                      <span className="max-w-[220px] truncate">{cit.title}</span>
                      <span className="text-slate-400">({cit.publisher})</span>
                    </a>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Result Cards / Reference Library Grid */}
      {displayedCards.length > 0 && !searching && (
        <div className="mt-4 grid grid-cols-1 gap-3.5 lg:grid-cols-2">
          {displayedCards.map((card) => {
            const safeUrl = getSafeHttpUrl(card.sourceUrl);
            const isSaved = savedLibrary.some(
              (s) => s.id === card.id || s.title.toLowerCase() === card.title.toLowerCase()
            );
            const isCompared = compareIds.includes(card.id);

            return (
              <article
                key={card.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-medium text-emerald-700">
                        {card.documentType}
                        {card.proclamationNumber ? ` · ${card.proclamationNumber}` : ''}
                      </div>
                      <h3 className="mt-0.5 text-sm font-bold text-slate-900">{card.title}</h3>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {card.issuingAuthority}
                        {card.effectiveDate ? ` · Effective ${card.effectiveDate}` : ''}
                        {` · Retrieved ${card.retrievalDate}`}
                      </div>
                    </div>

                    {card.verificationStatus === 'VerifiedOfficial' ? (
                      <StatusMarker label={dict.policySearch.officialSource} tone="success" icon="check" />
                    ) : card.verificationStatus === 'VerifiedSecondary' ? (
                      <StatusMarker label={dict.policySearch.secondarySource} tone="info" icon="check" />
                    ) : (
                      <StatusMarker label={dict.policySearch.unverifiedNotice} tone="warning" icon="warn" />
                    )}
                  </div>

                  <p className="text-xs leading-relaxed text-slate-700">{card.summary}</p>

                  {card.relevantArticles.length > 0 && (
                    <div className="text-[11px] text-slate-600">
                      <span className="font-semibold text-slate-800">Articles: </span>
                      {card.relevantArticles.join(' · ')}
                    </div>
                  )}

                  {card.conflictOrSupersededNote && (
                    <div className="rounded border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800">
                      {card.conflictOrSupersededNote}
                    </div>
                  )}

                  {card.epdmsRelevance.length > 0 && (
                    <div className="rounded-lg bg-slate-50 p-2.5 text-[11px]">
                      <div className="font-semibold text-slate-800">{dict.policySearch.epdmsImpact}</div>
                      <ul className="mt-1 space-y-1 text-slate-600">
                        {card.epdmsRelevance.slice(0, 3).map((rel, i) => (
                          <li key={i}>
                            <span className="font-medium text-slate-800">{rel.area}: </span>
                            {rel.explanation}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {/* Card Actions */}
                <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
                  {safeUrl && (
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-emerald-300 hover:text-emerald-700"
                    >
                      <ExternalLink className="h-3 w-3" />
                      {dict.policySearch.viewOriginal}
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => setSummaryModalCard(card)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-emerald-300 hover:text-emerald-700"
                  >
                    <BookOpen className="h-3 w-3" />
                    {dict.policySearch.aiSummaryBtn}
                  </button>

                  {activeTab === 'library' ? (
                    <button
                      type="button"
                      onClick={() => handleRemoveFromLibrary(card.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50/60 px-2.5 py-1 text-[11px] font-medium text-red-700 hover:bg-red-100"
                    >
                      <Trash2 className="h-3 w-3" />
                      {dict.common.delete}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isSaved}
                      onClick={() => handleSaveToLibrary(card)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
                        isSaved
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:text-emerald-700'
                      }`}
                    >
                      {isSaved ? <Check className="h-3 w-3" /> : <BookMarked className="h-3 w-3" />}
                      {isSaved ? dict.policySearch.savedLabel : dict.policySearch.saveBtn}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleCopyCitation(card)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-emerald-300 hover:text-emerald-700"
                  >
                    <Copy className="h-3 w-3" />
                    {dict.policySearch.copyCitation}
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleCompare(card.id)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
                      isCompared
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
                    }`}
                  >
                    <Columns2 className="h-3 w-3" />
                    {isCompared ? 'Selected' : 'Compare'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {activeTab === 'library' && savedLibrary.length === 0 && (
        <div className="mt-4 rounded-lg border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
          Your Reference Library is empty. Search Ethiopian proclamations or directives above and save relevant legal frameworks here.
        </div>
      )}

      {/* Read AI Summary Popup */}
      <EnterprisePopup
        open={Boolean(summaryModalCard)}
        onClose={() => setSummaryModalCard(null)}
        title={summaryModalCard?.title || 'Policy Summary'}
        subtitle={
          summaryModalCard
            ? `${summaryModalCard.documentType} · ${summaryModalCard.issuingAuthority}`
            : ''
        }
        size="lg"
        footer={
          <button
            type="button"
            onClick={() => setSummaryModalCard(null)}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
          >
            {dict.common.close}
          </button>
        }
      >
        {summaryModalCard && (
          <div className="space-y-4 text-xs text-slate-700">
            <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 sm:grid-cols-4">
              <div>
                <div className="text-[11px] text-slate-500">Number</div>
                <div className="font-semibold text-slate-900">
                  {summaryModalCard.proclamationNumber || '—'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Publication Date</div>
                <div className="font-semibold text-slate-900">
                  {summaryModalCard.publicationDate || '—'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Effective Date</div>
                <div className="font-semibold text-slate-900">
                  {summaryModalCard.effectiveDate || '—'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Retrieved</div>
                <div className="font-mono-tabular font-semibold text-slate-900">
                  {summaryModalCard.retrievalDate}
                </div>
              </div>
            </div>

            <div>
              <h4 className="font-bold text-slate-900">Grounded Summary</h4>
              <p className="mt-1 leading-relaxed">{summaryModalCard.summary}</p>
            </div>

            {summaryModalCard.relevantArticles.length > 0 && (
              <div>
                <h4 className="font-bold text-slate-900">Referenced Articles & Sections</h4>
                <ul className="mt-1 list-disc pl-5">
                  {summaryModalCard.relevantArticles.map((art, i) => (
                    <li key={i}>{art}</li>
                  ))}
                </ul>
              </div>
            )}

            {summaryModalCard.epdmsRelevance.length > 0 && (
              <div>
                <h4 className="font-bold text-slate-900">{dict.policySearch.epdmsImpact}</h4>
                <div className="mt-1.5 space-y-2">
                  {summaryModalCard.epdmsRelevance.map((rel, idx) => (
                    <div key={idx} className="rounded-lg border border-slate-200 p-2.5">
                      <div className="font-semibold text-emerald-800">{rel.area}</div>
                      <div className="mt-0.5 text-slate-600">{rel.explanation}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </EnterprisePopup>

      {/* Compare Legal Frameworks Side-by-Side Popup */}
      <EnterprisePopup
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
        title="Compare Legal & Policy Frameworks"
        subtitle={`Comparing ${compareCards.length} instruments across EPDMS governance scope`}
        size="xl"
        footer={
          <button
            type="button"
            onClick={() => setCompareOpen(false)}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
          >
            {dict.common.close}
          </button>
        }
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {compareCards.map((c) => (
            <div key={c.id} className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs">
              <div className="font-semibold text-emerald-700">
                {c.documentType} {c.proclamationNumber ? `· ${c.proclamationNumber}` : ''}
              </div>
              <h4 className="text-sm font-bold text-slate-900">{c.title}</h4>
              <div className="text-[11px] text-slate-500">
                {c.issuingAuthority} {c.effectiveDate ? `· Effective ${c.effectiveDate}` : ''}
              </div>
              <p className="leading-relaxed text-slate-700">{c.summary}</p>
              {c.conflictOrSupersededNote && (
                <div className="rounded border border-amber-200 bg-amber-50 p-2 text-[11px] text-amber-800">
                  {c.conflictOrSupersededNote}
                </div>
              )}
              <div className="border-t border-slate-200 pt-2">
                <div className="font-semibold text-slate-800">EPDMS Scope Impact</div>
                <ul className="mt-1 space-y-1 text-[11px] text-slate-600">
                  {c.epdmsRelevance.map((r, i) => (
                    <li key={i}>
                      <strong>{r.area}:</strong> {r.explanation}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      </EnterprisePopup>
    </section>
  );
};
