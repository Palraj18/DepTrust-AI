import { Fragment, useMemo, useState } from 'react';
import { ArrowUpDown, ChevronDown, ChevronRight, Eye, HelpCircle, Search } from 'lucide-react';
import { Input, NativeSelect } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { NeutralPill } from '@/components/ui/Badge';
import { ConceptTooltip, InfoTooltip } from '@/components/ui/Tooltip';
import { PrimaryCategoryBadge, SeverityBadge } from '@/components/results/StatusBadges';
import { PackageDetailDrawer } from '@/components/results/PackageDetailDrawer';
import {
  FINDING_TYPE_LABELS,
  getPlainSummaryForPackage,
  getPrimaryObservationCategory,
  sortFindingsBySeverity,
} from '@/utils/classification';

export function FindingsTable({ results = [] }) {
  const [search, setSearch] = useState('');
  const [ecosystemFilter, setEcosystemFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('priority');
  const [sortDir, setSortDir] = useState('asc');
  const [expandedKeys, setExpandedKeys] = useState(() => new Set());
  const [selectedPkg, setSelectedPkg] = useState(null);

  const toggleExpand = (key) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = results.filter((item) => {
      const dep = item.dependency || {};
      if (ecosystemFilter !== 'all' && dep.ecosystem !== ecosystemFilter) return false;

      const cat = getPrimaryObservationCategory(item);
      if (statusFilter === 'action_needed' && cat.key === 'verified_no_match') return false;
      if (statusFilter === 'vulnerable' && cat.key !== 'known_vulnerability' && cat.key !== 'reported_malicious') return false;
      if (statusFilter === 'not_found' && cat.key !== 'package_not_found' && cat.key !== 'version_not_found') return false;
      if (statusFilter === 'needs_review' && !['suspicious_indicator', 'unsupported', 'uncertain'].includes(cat.key)) return false;
      if (statusFilter === 'found_clean' && cat.key !== 'verified_no_match') return false;

      if (!q) return true;
      const inName = (dep.name || '').toLowerCase().includes(q);
      const inReq = (dep.requested || '').toLowerCase().includes(q);
      const inAdv = (item.vulnerabilities?.advisories || []).some(
        (a) =>
          (a.advisory_id || '').toLowerCase().includes(q) ||
          (a.aliases || []).some((al) => al.toLowerCase().includes(q))
      );
      const inFindings = (item.findings || []).some(
        (f) =>
          (f.finding_type || '').toLowerCase().includes(q) ||
          (f.explanation || '').toLowerCase().includes(q)
      );
      return inName || inReq || inAdv || inFindings;
    });

    return [...filtered].sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'priority') {
        cmp = getPrimaryObservationCategory(a).priority - getPrimaryObservationCategory(b).priority;
      } else if (sortBy === 'name') {
        cmp = (a.dependency?.name || '').localeCompare(b.dependency?.name || '');
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [results, search, ecosystemFilter, statusFilter, sortBy, sortDir]);

  const handleSort = (column) => {
    if (sortBy === column) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(column);
      setSortDir('asc');
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative lg:col-span-2">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search package name, CVE/GHSA ID, or issue..."
            aria-label="Search packages"
            className="pl-9"
          />
        </div>

        <NativeSelect
          value={ecosystemFilter}
          onChange={(e) => setEcosystemFilter(e.target.value)}
          aria-label="Filter by package source"
        >
          <option value="all">All Sources (npm & PyPI)</option>
          <option value="npm">npm only</option>
          <option value="PyPI">PyPI only</option>
        </NativeSelect>

        <NativeSelect
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
        >
          <option value="all">All Statuses</option>
          <option value="action_needed">Action / Review Needed</option>
          <option value="vulnerable">Confirmed Security Issues or Malicious</option>
          <option value="not_found">Not Found</option>
          <option value="needs_review">Needs Review</option>
          <option value="found_clean">Found • No Matched Advisories</option>
        </NativeSelect>
      </div>

      {/* Mobile Cards (< md) */}
      <div className="space-y-3 md:hidden">
        {filteredAndSorted.length === 0 ? (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center text-xs text-[var(--text-muted)]">
            No packages match the current filters.
          </div>
        ) : (
          filteredAndSorted.map((item, idx) => {
            const dep = item.dependency || {};
            const summary = getPlainSummaryForPackage(item);
            return (
              <div
                key={`mobile-${dep.name}-${idx}`}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <NeutralPill className="font-mono text-[10px]">{dep.ecosystem}</NeutralPill>
                      <span className="font-mono text-sm font-semibold text-[var(--text-primary)] truncate">
                        {dep.name}
                      </span>
                    </div>
                    <p className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)] inline-flex items-center gap-1 flex-wrap">
                      <span>Requested: {dep.requested || 'No exact version specified'}</span>
                      {!dep.requested && <ConceptTooltip concept="no_exact_version_specified" />}
                    </p>
                    {item.ml && (
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        Naming-pattern explanation in View Details
                      </p>
                    )}
                  </div>
                  <PrimaryCategoryBadge pkgResult={item} />
                </div>

                <div className="text-xs space-y-1">
                  <p className="font-medium text-[var(--text-primary)]">{summary.headline}</p>
                  <p className="text-[var(--text-secondary)]">Next: {summary.nextStep}</p>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={() => setSelectedPkg(item)}
                >
                  <Eye className="h-3.5 w-3.5" />
                  View Details
                </Button>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Table */}
      <div role="region" aria-label="Package findings table" tabIndex={0} className="hidden md:block dt-table-wrap">
        <table className="dt-table">
          <thead>
            <tr>
              <th className="w-10" aria-label="Expand details" />
              <th>
                <button
                  type="button"
                  onClick={() => handleSort('name')}
                  className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] cursor-pointer"
                >
                  Package
                  <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                </button>
              </th>
              <th>
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleSort('priority')}
                    className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    Status
                    <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                  <InfoTooltip label="Sorted by priority: Reported Malicious > Confirmed Security Issues > Not Found > Needs Review — Version Unknown / Needs Review > Found • No Matched Advisories.">
                    <span tabIndex={0} aria-label="Status sort explanation" className="text-[var(--text-muted)] hover:text-[var(--accent-primary)] cursor-help">
                      <HelpCircle className="h-3 w-3" aria-hidden="true" />
                    </span>
                  </InfoTooltip>
                </div>
              </th>
              <th>What Was Found</th>
              <th className="hidden xl:table-cell">Recommended Next Step</th>
              <th className="text-right">Details</th>
            </tr>
          </thead>
          <tbody>
            {filteredAndSorted.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-[var(--text-muted)]">
                  No packages match the current filters.
                </td>
              </tr>
            ) : (
              filteredAndSorted.map((item, idx) => {
                const dep = item.dependency || {};
                const rowKey = `${dep.ecosystem}:${dep.name}:${dep.requested}:${dep.reference_kind}:${idx}`;
                const expanded = expandedKeys.has(rowKey);
                const summary = getPlainSummaryForPackage(item);
                const sortedFindings = sortFindingsBySeverity(item.findings || []);

                return (
                  <Fragment key={rowKey}>
                    <tr className="transition-colors">
                      <td>
                        <button
                          type="button"
                          onClick={() => toggleExpand(rowKey)}
                          aria-expanded={expanded}
                          aria-label={`Toggle summary for ${dep.name}`}
                          className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-surface-elevated)] cursor-pointer"
                        >
                          {expanded ? (
                            <ChevronDown className="h-4 w-4" />
                          ) : (
                            <ChevronRight className="h-4 w-4" />
                          )}
                        </button>
                      </td>

                      <td>
                        <div className="flex flex-col gap-0.5">
                          <div className="flex items-center gap-2">
                            <NeutralPill className="font-mono text-[10px]">{dep.ecosystem}</NeutralPill>
                            <span className="font-mono font-semibold text-[var(--text-primary)]">
                              {dep.name}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] text-[var(--text-muted)] inline-flex items-center gap-1">
                            <span>{dep.requested || 'No exact version specified'}</span>
                            {!dep.requested && <ConceptTooltip concept="no_exact_version_specified" />}
                          </span>
                          {item.ml && (
                            <span className="text-[11px] text-[var(--text-secondary)]">
                              Naming-pattern explanation in View Details
                            </span>
                          )}
                        </div>
                      </td>

                      <td>
                        <div className="inline-flex items-center gap-1.5">
                          <PrimaryCategoryBadge pkgResult={item} />
                          {summary.isVersionUnknown && (
                            <ConceptTooltip concept="needs_review_version_unknown" />
                          )}
                        </div>
                      </td>

                      <td className="max-w-sm">
                        <p className="text-[var(--text-primary)] leading-snug">{summary.headline}</p>
                        <p className="mt-1 text-[11px] text-[var(--text-secondary)] xl:hidden">
                          {summary.nextStep}
                        </p>
                      </td>

                      <td className="max-w-sm hidden xl:table-cell">
                        <p className="text-[var(--text-secondary)] leading-snug">{summary.nextStep}</p>
                      </td>

                      <td className="text-right">
                        <Button variant="outline" size="sm" onClick={() => setSelectedPkg(item)}>
                          <Eye className="h-3.5 w-3.5" />
                          View Details
                        </Button>
                      </td>
                    </tr>

                    {expanded && (
                      <tr className="bg-[var(--bg-surface-elevated)]/35">
                        <td colSpan={6} className="px-6 py-4">
                          <div className="space-y-2.5">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                              Key Observations ({sortedFindings.length})
                            </p>
                            <div className="grid gap-2 md:grid-cols-2">
                              {sortedFindings.map((f, fIdx) => (
                                <div
                                  key={`${f.rule_id}-${fIdx}`}
                                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 space-y-1"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                      <SeverityBadge severity={f.severity} />
                                      <span className="font-medium text-[var(--text-primary)]">
                                        {FINDING_TYPE_LABELS[f.finding_type] || f.finding_type}
                                      </span>
                                    </div>
                                  </div>
                                  <p className="text-[var(--text-secondary)] leading-relaxed">
                                    {f.explanation}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <PackageDetailDrawer
        pkgResult={selectedPkg}
        open={Boolean(selectedPkg)}
        onOpenChange={(open) => {
          if (!open) setSelectedPkg(null);
        }}
      />
    </div>
  );
}
