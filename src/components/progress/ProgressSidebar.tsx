import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Check,
  ChevronDown,
  Clock,
  Compass,
  ListChecks,
  Settings,
  User,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import type { UserStepStatus } from '../../api/progressApi';
import { ProfileBanner } from '../settings/ProfileBanner';
import { useAuth } from '../../auth/useAuth';
import { useProfile } from '../../profile/useProfile';
import {
  getInitials,
  rememberNudgeDismissed,
  wasNudgeDismissed,
} from '../settings/profile';
import { SettingsModal } from '../settings/SettingsModal';
import type {
  ServiceCategory,
  ServiceNode,
  ServiceSubcategory,
} from '../service-navigator/serviceData';
import {
  ICON_SIZE,
  ICON_STROKE,
  SERVICE_STATUS_STYLES,
} from '../service-navigator/servicePresentation';
import i18n from '../../i18n';

export type ProgressStatusFilter = 'all' | 'in_progress' | 'completed';
type CabinetTab = 'services' | 'checklists';

export interface TrackedServiceItem {
  service: ServiceNode;
  category: ServiceCategory;
  subcategory: ServiceSubcategory;
  status: 'in_progress' | 'completed';
  updatedAt: string | null;
}

const SIDEBAR_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

function formatStepDate(value: string | null, locale: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(date);
}

export interface ProgressSidebarProps {
  items: readonly TrackedServiceItem[];
  activeSubcategoryId: string | null;
  selectedNodeId: string | null;
  statusFilter: ProgressStatusFilter;
  onChangeStatusFilter: (filter: ProgressStatusFilter) => void;
  onSelectSubcategoryBranch: (categoryId: string, subcategoryId: string) => void;
  onSelectItem: (item: TrackedServiceItem) => void;
  onChangeStepStatus: (stepId: string, nextStatus: UserStepStatus) => void;
}

export function ProgressSidebar({
  items,
  activeSubcategoryId,
  selectedNodeId,
  statusFilter,
  onChangeStatusFilter,
  onSelectSubcategoryBranch,
  onSelectItem,
  onChangeStepStatus,
}: ProgressSidebarProps) {
  const { t } = useTranslation();
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [cabinetTab, setCabinetTab] = useState<CabinetTab>('services');
  const [openSubcategoryIds, setOpenSubcategoryIds] = useState<
    ReadonlySet<string>
  >(() => new Set());
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const { user } = useAuth();
  const userId = user?.id ?? '';
  const { profile, isReady, saveProfile, clearProfile } = useProfile();
  const initials = getInitials(profile.displayName);
  const [isNudgeDismissed, setIsNudgeDismissed] = useState(() =>
    wasNudgeDismissed(userId),
  );

  const inProgressCount = useMemo(
    () => items.filter((item) => item.status === 'in_progress').length,
    [items],
  );
  const completedCount = useMemo(
    () => items.filter((item) => item.status === 'completed').length,
    [items],
  );
  const visibleItems = useMemo(() => {
    if (statusFilter === 'all') return items;
    return items.filter((item) => item.status === statusFilter);
  }, [items, statusFilter]);

  const groupedSubcategories = useMemo(() => {
    const groupsMap = new Map<
      string,
      {
        subcategory: ServiceSubcategory;
        items: TrackedServiceItem[];
      }
    >();

    for (const item of visibleItems) {
      const existing = groupsMap.get(item.subcategory.id);
      if (existing) {
        existing.items.push(item);
      } else {
        groupsMap.set(item.subcategory.id, {
          subcategory: item.subcategory,
          items: [item],
        });
      }
    }

    for (const group of groupsMap.values()) {
      group.items.sort((a, b) => {
        if (a.status === b.status) return 0;
        return a.status === 'in_progress' ? -1 : 1;
      });
    }

    return Array.from(groupsMap.values());
  }, [visibleItems]);

  return (
    <aside
      aria-label={t('progress.cabinet.title')}
      className="flex w-[304px] shrink-0 flex-col md:sticky md:top-20 xl:w-[320px]"
    >
      {isSettingsOpen && (
        <SettingsModal
          profile={profile}
          onSaveProfile={saveProfile}
          onClearProfile={clearProfile}
          onClose={() => setIsSettingsOpen(false)}
        />
      )}

      <section className="flex flex-col overflow-hidden rounded-3xl border border-teal-ink/15 bg-surface shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent),0_12px_32px_-12px_color-mix(in_srgb,var(--emerald-ink)_8%,transparent)]">
        <div className="flex items-center gap-3 px-4 py-3.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-teal-ink/15 bg-background/35 text-teal-ink">
            {initials ? (
              <span aria-hidden="true" className="text-sm font-bold">
                {initials}
              </span>
            ) : (
              <User size={18} {...ICON_STROKE} aria-hidden="true" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-bold leading-tight tracking-[-0.015em] text-emerald-ink">
              {t('progress.cabinet.title')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsSettingsOpen(true)}
            aria-label={t('settings.open')}
            title={t('settings.open')}
            disabled={!isReady}
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-teal-ink/15 bg-sky-pill text-teal-ink transition-colors duration-150 hover:bg-sky-pill/70 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
          >
            <Settings size={16} {...ICON_STROKE} aria-hidden="true" />
          </button>
        </div>

        <div className="mx-4 h-px bg-teal-ink/10" aria-hidden="true" />

        <ProfileBanner
          profile={profile}
          // Kompi waits until we know whether the user already has a name.
          isNudgeDismissed={isNudgeDismissed || !isReady}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onDismissNudge={() => {
            rememberNudgeDismissed(userId);
            setIsNudgeDismissed(true);
          }}
        />

        <div className="px-3.5 pt-3">
          <div
            role="tablist"
            aria-label={t('progress.cabinet.title')}
            className="grid grid-cols-2 gap-1 rounded-2xl border border-teal-ink/10 bg-background-soft p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={cabinetTab === 'services'}
              onClick={() => setCabinetTab('services')}
              className={`min-h-8 cursor-pointer rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink ${
                cabinetTab === 'services'
                  ? 'bg-teal-ink text-surface shadow-[0_1px_4px_color-mix(in_srgb,var(--teal-ink)_22%,transparent)]'
                  : 'text-foreground/75 hover:text-emerald-ink'
              }`}
            >
              {t('progress.cabinet.servicesTab')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={cabinetTab === 'checklists'}
              onClick={() => setCabinetTab('checklists')}
              className={`min-h-8 cursor-pointer rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink ${
                cabinetTab === 'checklists'
                  ? 'bg-teal-ink text-surface shadow-[0_1px_4px_color-mix(in_srgb,var(--teal-ink)_22%,transparent)]'
                  : 'text-foreground/75 hover:text-emerald-ink'
              }`}
            >
              {t('progress.cabinet.checklistsTab')}
            </button>
          </div>
        </div>

        {cabinetTab === 'services' ? (
          <div className="flex flex-col px-3.5 pb-3.5 pt-3">
            <div
              role="group"
              aria-label={t('progress.filters.aria')}
              className="mb-3 flex flex-wrap items-center gap-1.5"
            >
              {(
                [
                  {
                    key: 'all' as const,
                    label: t('progress.filters.all'),
                    count: items.length,
                  },
                  {
                    key: 'in_progress' as const,
                    label: t('map.status.inProgress'),
                    count: inProgressCount,
                  },
                  {
                    key: 'completed' as const,
                    label: t('map.status.completed'),
                    count: completedCount,
                  },
                ] as const
              ).map((pill) => {
                const active = statusFilter === pill.key;
                return (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => onChangeStatusFilter(pill.key)}
                    aria-pressed={active}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink ${
                      active
                        ? 'border-teal-ink/35 bg-background/30 text-emerald-ink'
                        : 'border-teal-ink/15 bg-background-soft text-foreground/70 hover:border-teal-ink/30 hover:text-emerald-ink'
                    }`}
                  >
                    <span>{pill.label}</span>
                    <span className="tabular-nums text-teal-ink">
                      {pill.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {groupedSubcategories.length === 0 ? (
              <div className="rounded-2xl border border-teal-ink/10 bg-background-soft/80 p-4 text-center">
                <p className="text-xs font-semibold text-emerald-ink">
                  {items.length === 0
                    ? t('progress.empty.title')
                    : t('progress.empty.filteredTitle')}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-foreground/65">
                  {items.length === 0
                    ? t('progress.empty.description')
                    : t('progress.empty.filteredDescription')}
                </p>
                {items.length > 0 && statusFilter !== 'all' ? (
                  <button
                    type="button"
                    onClick={() => onChangeStatusFilter('all')}
                    className="mt-3 inline-flex cursor-pointer items-center gap-1 rounded-full border border-teal-ink/20 bg-surface px-3 py-1 text-[11px] font-semibold text-emerald-ink transition-colors hover:border-teal-ink/35"
                  >
                    {t('progress.filters.resetFilters')}
                  </button>
                ) : (
                  <Link
                    to="/map"
                    className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-teal-ink/20 bg-teal-ink px-3.5 py-1.5 text-[11px] font-semibold text-surface transition-colors hover:bg-emerald-ink"
                  >
                    <Compass size={12} {...ICON_STROKE} aria-hidden="true" />
                    <span>{t('progress.empty.openMap')}</span>
                  </Link>
                )}
              </div>
            ) : (
              <ul className="flex max-h-[calc(100vh-17rem)] flex-col gap-1.5 overflow-y-auto pr-0.5 [scrollbar-width:thin]">
                {groupedSubcategories.map(({ subcategory, items: groupItems }) => {
                  const SubIcon = subcategory.icon;
                  const isOpen = openSubcategoryIds.has(subcategory.id);
                  const hasSelectedCard = groupItems.some(
                    (item) => item.service.id === selectedNodeId,
                  );
                  const isActiveBranch =
                    activeSubcategoryId === subcategory.id || hasSelectedCard;

                  return (
                    <li key={subcategory.id}>
                      <button
                        type="button"
                        onClick={() => {
                          const willOpen = !isOpen;
                          setOpenSubcategoryIds((current) => {
                            const next = new Set(current);
                            if (willOpen) {
                              next.add(subcategory.id);
                            } else {
                              next.delete(subcategory.id);
                            }
                            return next;
                          });
                          if (willOpen && groupItems[0]) {
                            onSelectSubcategoryBranch(
                              groupItems[0].category.id,
                              subcategory.id,
                            );
                          }
                        }}
                        aria-expanded={isOpen}
                        className={`flex w-full cursor-pointer items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink ${
                          isActiveBranch
                            ? 'border-teal-ink/25 bg-background/20 text-emerald-ink'
                            : isOpen
                              ? 'border-teal-ink/20 bg-surface text-emerald-ink'
                              : 'border-teal-ink/10 bg-background-soft/75 text-foreground/80 hover:border-teal-ink/25 hover:bg-background-soft hover:text-emerald-ink'
                        }`}
                      >
                        <SubIcon
                          size={16}
                          {...ICON_STROKE}
                          aria-hidden="true"
                          className={`shrink-0 ${
                            isActiveBranch || isOpen
                              ? 'text-teal-ink'
                              : 'text-foreground/60'
                          }`}
                        />
                        <span className="min-w-0 flex-1 truncate text-xs font-semibold">
                          {subcategory.title}
                        </span>
                        <span className="shrink-0 rounded-full border border-teal-ink/15 bg-surface px-1.5 py-0.5 text-[10.5px] font-semibold tabular-nums text-teal-ink">
                          {groupItems.length}
                        </span>
                        <ChevronDown
                          size={14}
                          {...ICON_STROKE}
                          aria-hidden="true"
                          className={`shrink-0 text-foreground/45 transition-transform duration-300 motion-reduce:transition-none ${
                            isOpen ? 'rotate-180 text-teal-ink' : ''
                          }`}
                        />
                      </button>

                      <AnimatePresence initial={false}>
                        {isOpen && (
                          <motion.div
                            key={`accordion-${subcategory.id}`}
                            initial={
                              prefersReducedMotion
                                ? false
                                : { height: 0, opacity: 0 }
                            }
                            animate={{
                              height: 'auto',
                              opacity: 1,
                              transition: prefersReducedMotion
                                ? { duration: 0 }
                                : {
                                    height: {
                                      duration: 0.34,
                                      ease: SIDEBAR_EASE,
                                    },
                                    opacity: { duration: 0.26, delay: 0.05 },
                                  },
                            }}
                            exit={
                              prefersReducedMotion
                                ? undefined
                                : {
                                    height: 0,
                                    opacity: 0,
                                    transition: {
                                      height: {
                                        duration: 0.28,
                                        ease: SIDEBAR_EASE,
                                      },
                                      opacity: { duration: 0.18 },
                                    },
                                  }
                            }
                            className="overflow-hidden"
                          >
                            <ul className="flex flex-col gap-2 pb-1.5 pl-2 pr-1 pt-2">
                              {groupItems.map((item) => {
                                const isSelected =
                                  selectedNodeId === item.service.id;
                                const isCompleted = item.status === 'completed';
                                const formattedDate = formatStepDate(
                                  item.updatedAt,
                                  i18n.language,
                                );
                                const statusStyle =
                                  SERVICE_STATUS_STYLES[item.status];

                                const cardClass = isCompleted
                                  ? isSelected
                                    ? 'border-[color-mix(in_srgb,var(--peach)_82%,var(--emerald-ink))] bg-teal-ink text-surface ring-2 ring-[color-mix(in_srgb,var(--peach)_82%,var(--emerald-ink))] ring-offset-2 ring-offset-surface shadow-[0_4px_14px_-4px_color-mix(in_srgb,var(--peach)_35%,transparent)]'
                                    : 'border-teal-ink/80 bg-teal-ink/75 text-surface hover:border-teal-ink hover:bg-teal-ink/90'
                                  : isSelected
                                    ? 'border-[color-mix(in_srgb,var(--peach)_82%,var(--emerald-ink))] bg-background/35 text-emerald-ink ring-2 ring-[color-mix(in_srgb,var(--peach)_82%,var(--emerald-ink))] ring-offset-2 ring-offset-surface shadow-[0_4px_14px_-6px_color-mix(in_srgb,var(--peach)_30%,transparent)]'
                                    : 'border-teal-ink/20 bg-background/20 text-emerald-ink hover:border-teal-ink/35 hover:bg-background/30';

                                return (
                                  <li key={item.service.id}>
                                    <div
                                      className={`flex w-full items-stretch rounded-2xl border transition-all duration-150 ${cardClass}`}
                                    >
                                      <div className="flex shrink-0 items-start py-3 pl-3">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            onChangeStepStatus(
                                              item.service.id,
                                              isCompleted
                                                ? 'in_progress'
                                                : 'completed',
                                            )
                                          }
                                          aria-pressed={isCompleted}
                                          aria-label={
                                            isCompleted
                                              ? t('map.details.moveToInProgress')
                                              : t('map.details.markCompleted')
                                          }
                                          title={
                                            isCompleted
                                              ? t('map.details.moveToInProgress')
                                              : t('map.details.markCompleted')
                                          }
                                          className={`flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink ${
                                            isCompleted
                                              ? 'border-background bg-background text-emerald-ink hover:bg-surface'
                                              : 'border-teal-ink/45 bg-surface/80 text-transparent hover:border-teal-ink hover:bg-background/35 hover:text-teal-ink'
                                          }`}
                                        >
                                          <Check
                                            size={13}
                                            strokeWidth={isCompleted ? 2.5 : 2.25}
                                            aria-hidden="true"
                                          />
                                        </button>
                                      </div>

                                      <button
                                        type="button"
                                        id={`progress-card-${item.service.id}`}
                                        onClick={() => onSelectItem(item)}
                                        aria-pressed={isSelected}
                                        className="flex min-w-0 flex-1 cursor-pointer flex-col rounded-r-2xl py-3 pl-2.5 pr-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
                                      >
                                        <div className="flex items-center justify-between gap-2">
                                          <span
                                            className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                              isCompleted
                                                ? 'border-background/85 bg-background/90 text-emerald-ink'
                                                : statusStyle.chip
                                            }`}
                                          >
                                            <span
                                              aria-hidden="true"
                                              className="h-1.5 w-1.5 rounded-full bg-teal-ink"
                                            />
                                            {t(statusStyle.labelKey)}
                                          </span>

                                          {formattedDate && (
                                            <span
                                              className={`inline-flex items-center gap-1 text-[10.5px] font-medium ${
                                                isCompleted
                                                  ? 'text-surface/80'
                                                  : 'text-foreground/55'
                                              }`}
                                            >
                                              <Clock
                                                size={10}
                                                {...ICON_STROKE}
                                                aria-hidden="true"
                                              />
                                              <span>{formattedDate}</span>
                                            </span>
                                          )}
                                        </div>

                                        <span
                                          className={`mt-2 line-clamp-2 text-[13px] font-semibold leading-snug ${
                                            isCompleted
                                              ? isSelected
                                                ? 'text-surface/90 line-through decoration-background/80 decoration-[1.5px]'
                                                : 'text-surface/75 line-through decoration-background/70 decoration-[1.5px]'
                                              : 'text-emerald-ink'
                                          }`}
                                        >
                                          {item.service.title}
                                        </span>
                                      </button>
                                    </div>
                                  </li>
                                );
                              })}
                            </ul>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ) : (
          <div className="px-3.5 pb-4 pt-3">
            <div className="rounded-2xl border border-teal-ink/10 bg-background-soft/80 p-4 text-center">
              <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl border border-teal-ink/15 bg-background/25 text-teal-ink">
                <ListChecks
                  size={ICON_SIZE.sm}
                  {...ICON_STROKE}
                  aria-hidden="true"
                />
              </span>
              <p className="mt-3 text-xs font-bold text-emerald-ink">
                {t('progress.cabinet.checklistsSoonTitle')}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-foreground/70">
                {t('progress.cabinet.checklistsSoonDescription')}
              </p>
            </div>
          </div>
        )}
      </section>
    </aside>
  );
}
