import type { ServiceNode, ServiceStatus } from './serviceData';


export type StatusLabelKey =
  | 'map.status.completed'
  | 'map.status.inProgress'
  | 'map.status.attentionRequired'
  | 'map.status.pending';

export interface ServiceStatusStyle {
  labelKey: StatusLabelKey;
  chip: string;
  dot: string;
  card: string;
  cardIcon: string;
  cardTitle: string;
  cardDescription: string;
  cardTrack: string;
  cardFill: string;
  node: string;
  edge: string;
  edgeDash: boolean;
  edgeHalo?: string;
}

export const SERVICE_STATUS_STYLES: Record<ServiceStatus, ServiceStatusStyle> = {
  completed: {
    labelKey: 'map.status.completed',
    chip: 'border-background bg-background text-emerald-ink',
    dot: 'bg-teal-ink',
    card: 'border-teal-ink bg-teal-ink text-surface shadow-[0_2px_6px_color-mix(in_srgb,var(--emerald-ink)_12%,transparent),0_12px_28px_-12px_color-mix(in_srgb,var(--emerald-ink)_28%,transparent)] hover:-translate-y-0.5 hover:bg-foreground hover:shadow-[0_6px_16px_color-mix(in_srgb,var(--emerald-ink)_16%,transparent),0_16px_34px_-14px_color-mix(in_srgb,var(--emerald-ink)_32%,transparent)]',
    cardIcon: 'border-surface/20 bg-surface/10 text-surface',
    cardTitle: 'text-surface',
    cardDescription: 'text-surface/75',
    cardTrack: 'bg-surface/20',
    cardFill: 'bg-background',
    node: 'border-teal-ink bg-teal-ink text-surface shadow-[0_4px_16px_-4px_color-mix(in_srgb,var(--teal-ink)_30%,transparent)]',
    edge: 'var(--teal-ink)',
    edgeDash: false,
  },
  in_progress: {
    labelKey: 'map.status.inProgress',
    chip: 'border-teal-ink/15 bg-background/35 text-emerald-ink',
    dot: 'bg-background',
    card: 'border-teal-ink/20 bg-background/20 text-foreground shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent),0_10px_28px_-12px_color-mix(in_srgb,var(--teal-ink)_16%,transparent)] hover:-translate-y-0.5 hover:border-teal-ink/35 hover:bg-background/25',
    cardIcon: 'border-teal-ink/15 bg-surface text-teal-ink',
    cardTitle: 'text-emerald-ink',
    cardDescription: 'text-foreground/75',
    cardTrack: 'bg-teal-ink/12',
    cardFill: 'bg-teal-ink',
    node: 'border-teal-ink/25 bg-background/30 text-emerald-ink shadow-[0_4px_16px_-4px_color-mix(in_srgb,var(--teal-ink)_20%,transparent)]',
    edge: 'var(--teal-ink)',
    edgeDash: false,
  },
  attention_required: {
    labelKey: 'map.status.attentionRequired',
    chip: 'border-teal-ink/15 bg-amber-soft/60 text-emerald-ink',
    dot: 'bg-peach',
    card: 'border-teal-ink/15 bg-amber-soft/30 text-foreground shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent),0_8px_24px_-12px_color-mix(in_srgb,var(--emerald-ink)_8%,transparent)] hover:-translate-y-0.5 hover:border-teal-ink/30',
    cardIcon: 'border-teal-ink/10 bg-surface text-teal-ink',
    cardTitle: 'text-emerald-ink',
    cardDescription: 'text-foreground/75',
    cardTrack: 'bg-teal-ink/10',
    cardFill: 'bg-teal-ink',
    node: 'border-teal-ink/20 bg-amber-soft/50 text-emerald-ink shadow-[0_4px_14px_-4px_color-mix(in_srgb,var(--emerald-ink)_10%,transparent)]',
    edge: 'var(--teal-ink)',
    edgeDash: false,
  },
  pending: {
    labelKey: 'map.status.pending',
    chip: 'border-teal-ink/10 bg-background-soft text-foreground/60',
    dot: 'bg-teal-ink/25',
    card: 'border-teal-ink/10 bg-surface/80 text-foreground/65 shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_3%,transparent)] hover:-translate-y-0.5 hover:border-teal-ink/25 hover:bg-surface',
    cardIcon: 'border-teal-ink/10 bg-background-soft text-foreground/50',
    cardTitle: 'text-foreground/80',
    cardDescription: 'text-foreground/55',
    cardTrack: 'bg-teal-ink/10',
    cardFill: 'bg-teal-ink/60',
    node: 'border-teal-ink/15 bg-surface/90 text-foreground/55 shadow-[0_2px_10px_-4px_color-mix(in_srgb,var(--emerald-ink)_8%,transparent)]',
    edge: 'var(--teal-ink)',
    edgeDash: true,
  },
};

export const ICON_STROKE = { strokeWidth: 1.75, absoluteStrokeWidth: true } as const;
export const ICON_SIZE = { sm: 16, md: 20, lg: 24 } as const;

export function getServiceStatus(
  service: ServiceNode,
  completedStepIds: ReadonlySet<string>,
  inProgressStepIds?: ReadonlySet<string>,
): ServiceStatus {
  if (service.kind === 'service') {
    if (completedStepIds.has(service.id)) return 'completed';
    if (inProgressStepIds?.has(service.id)) return 'in_progress';
    return 'pending';
  }
  return service.status;
}

export function getServiceEdgeStatus(
  parent: ServiceNode,
  child: ServiceNode,
  completedStepIds: ReadonlySet<string>,
  inProgressStepIds?: ReadonlySet<string>,
): ServiceStatus {
  const parentStatus = getServiceStatus(
    parent,
    completedStepIds,
    inProgressStepIds,
  );
  const childStatus = getServiceStatus(
    child,
    completedStepIds,
    inProgressStepIds,
  );

  if (parentStatus === 'completed' || childStatus === 'completed') {
    return 'completed';
  }
  if (parentStatus === 'in_progress' || childStatus === 'in_progress') {
    return 'in_progress';
  }
  return 'pending';
}

export function getServiceDocuments(
  service: ServiceNode,
  categoryDocuments?: readonly string[],
): readonly string[] {
  return service.documents ?? categoryDocuments ?? [];
}

export function getShortServiceTitle(service: ServiceNode): string {
  return service.shortTitle ?? service.title;
}
