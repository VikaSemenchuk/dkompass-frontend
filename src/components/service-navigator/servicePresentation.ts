import type { ServiceNode, ServiceStatus } from './serviceData';

/**
 * Visual language per status — built exclusively on the tokens in index.css.
 * Status is never conveyed by colour alone: every state also differs in
 * surface treatment (filled / tinted / dashed outline) and carries a label.
 *
 *  completed   → solid teal-ink slab, mint accents, emerald-ink hard shadow
 *  in_progress → mint (brand) slab with teal-ink outline — the focal state
 *  attention   → amber slab with teal-ink outline
 *  pending     → white card with a dashed teal-ink outline, faint shadow
 */
export interface ServiceStatusStyle {
  label: string;
  /** Status chip (cards, overlay, legend). */
  chip: string;
  /** Solid swatch colour for dots and legend markers. */
  dot: string;
  /** Desktop tree card surface (border, background, text, shadow colour). */
  card: string;
  cardIcon: string;
  cardTitle: string;
  cardDescription: string;
  /** Progress bar track / fill used inside a card of this status. */
  cardTrack: string;
  cardFill: string;
  /** Mobile round node button. */
  node: string;
  /** Edge stroke colour, dash flag and optional under-glow colour. */
  edge: string;
  edgeDash: boolean;
  edgeHalo?: string;
}

const FAINT_INK_SHADOW =
  '[--ink-shadow:color-mix(in_srgb,var(--teal-ink)_28%,transparent)]';

export const SERVICE_STATUS_STYLES: Record<ServiceStatus, ServiceStatusStyle> = {
  completed: {
    label: 'Completed',
    chip: 'border-background bg-background text-emerald-ink',
    dot: 'bg-teal-ink',
    card: 'border-teal-ink bg-teal-ink text-cream [--ink-shadow:var(--emerald-ink)]',
    cardIcon: 'border-background bg-teal-ink text-background',
    cardTitle: 'text-surface',
    cardDescription: 'text-cream',
    cardTrack: 'border-background bg-teal-ink',
    cardFill: 'bg-background',
    node: 'border-teal-ink bg-teal-ink text-background [--ink-shadow:var(--emerald-ink)]',
    edge: 'var(--teal-ink)',
    edgeDash: false,
  },
  in_progress: {
    label: 'In progress',
    chip: 'border-teal-ink bg-teal-ink text-background-soft',
    dot: 'bg-background',
    card: 'border-teal-ink bg-background text-emerald-ink',
    cardIcon: 'border-teal-ink bg-surface text-teal-ink',
    cardTitle: 'text-emerald-ink',
    cardDescription: 'text-foreground',
    cardTrack: 'border-teal-ink bg-surface',
    cardFill: 'bg-teal-ink',
    node: 'border-teal-ink bg-background text-emerald-ink',
    edge: 'var(--teal-ink)',
    edgeDash: false,
    edgeHalo: 'var(--background)',
  },
  attention_required: {
    label: 'Action needed',
    chip: 'border-teal-ink bg-amber-pill text-emerald-ink',
    dot: 'bg-amber-pill',
    card: 'border-teal-ink bg-amber-soft text-emerald-ink',
    cardIcon: 'border-teal-ink bg-surface text-emerald-ink',
    cardTitle: 'text-emerald-ink',
    cardDescription: 'text-foreground',
    cardTrack: 'border-teal-ink bg-surface',
    cardFill: 'bg-teal-ink',
    node: 'border-teal-ink bg-amber-pill text-emerald-ink',
    edge: 'var(--teal-ink)',
    edgeDash: false,
    edgeHalo: 'var(--amber-pill)',
  },
  pending: {
    label: 'Up next',
    chip: 'border-dashed border-teal-ink bg-surface text-teal-ink',
    dot: 'bg-surface',
    card: `border-dashed border-teal-ink bg-surface text-foreground ${FAINT_INK_SHADOW}`,
    cardIcon: 'border-teal-ink bg-background-soft text-teal-ink',
    cardTitle: 'text-emerald-ink',
    cardDescription: 'text-teal-ink',
    cardTrack: 'border-teal-ink bg-background-soft',
    cardFill: 'bg-teal-ink',
    node: `border-dashed border-teal-ink bg-surface text-teal-ink ${FAINT_INK_SHADOW}`,
    edge: 'var(--teal-ink)',
    edgeDash: true,
  },
};

/** Shared icon contract: one family (lucide), one optical stroke, three sizes. */
export const ICON_STROKE = { strokeWidth: 2, absoluteStrokeWidth: true } as const;
export const ICON_SIZE = { sm: 16, md: 20, lg: 24 } as const;

export function getServiceStatus(
  service: ServiceNode,
  completedStepIds: ReadonlySet<string>,
): ServiceStatus {
  if (completedStepIds.has(service.id)) return 'completed';
  if (service.previousStepId && completedStepIds.has(service.previousStepId)) {
    return 'in_progress';
  }
  return service.status;
}

export function getServiceEdgeStatus(
  parent: ServiceNode,
  child: ServiceNode,
  completedStepIds: ReadonlySet<string>,
): ServiceStatus {
  const parentStatus = getServiceStatus(parent, completedStepIds);
  const childStatus = getServiceStatus(child, completedStepIds);

  if (parentStatus === 'completed' || childStatus === 'completed') return 'completed';
  if (parentStatus === 'pending' && childStatus === 'pending') return 'pending';
  return 'in_progress';
}

export function getServiceDocuments(
  service: ServiceNode,
  categoryDocuments?: readonly string[],
): readonly string[] {
  return service.documents ?? categoryDocuments ?? [];
}

export function getShortServiceTitle(service: ServiceNode): string {
  return service.shortTitle ?? service.title.split(/\s+/).slice(0, 2).join(' ');
}
