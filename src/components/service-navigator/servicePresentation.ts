import type { ServiceNode, ServiceStatus } from './serviceData';

export const SERVICE_STATUS_STYLES: Record<
  ServiceStatus,
  {
    label: string;
    text: string;
    badge: string;
    icon: string;
    button: string;
    card: string;
    cardIcon: string;
    cardTitle: string;
    cardChevron: string;
    cardDescription: string;
    cardStatus: string;
    edge: string;
    edgeDash: boolean;
  }
> = {
  completed: {
    label: 'Completed',
    text: 'text-teal-ink',
    badge: 'border-teal-ink bg-white text-teal-ink',
    icon: 'bg-teal-ink text-white',
    button: 'border-teal-ink bg-teal-ink text-white shadow-[0_6px_0_var(--emerald-ink)]',
    card: 'border border-teal-ink bg-teal-ink text-white shadow-md hover:bg-emerald-ink hover:shadow-lg',
    cardIcon: 'border-white/30 bg-white/10 text-white',
    cardTitle: 'text-white',
    cardChevron: 'text-white',
    cardDescription: 'text-white',
    cardStatus:
      'inline-flex items-center rounded-full border border-peach bg-peach px-4 py-0.5 font-semibold text-teal-ink',
    edge: 'var(--teal-ink)',
    edgeDash: false,
  },
  in_progress: {
    label: 'In progress',
    text: 'text-forest',
    badge: 'border-mint bg-mint/25 text-emerald-ink',
    icon: 'bg-mint text-emerald-ink',
    button: 'border-mint bg-white text-black shadow-[0_6px_0_var(--background)]',
    card: 'border-2 border-teal-ink bg-white text-black shadow-md shadow-teal-ink/10 hover:bg-neutral-50 hover:shadow-lg hover:shadow-teal-ink/15',
    cardIcon: 'border-mint bg-mint/20 text-black',
    cardTitle: 'text-black',
    cardChevron: 'text-black',
    cardDescription: 'text-neutral-700',
    cardStatus:
      'inline-flex items-center gap-1.5 rounded-full bg-teal-ink px-4 py-1 font-semibold text-background-soft',
    edge: 'var(--background)',
    edgeDash: false,
  },
  attention_required: {
    label: 'Action needed',
    text: 'text-amber-700',
    badge: 'border-amber-600 bg-white text-amber-700',
    icon: 'bg-amber-400 text-amber-950',
    button: 'border-black bg-white text-amber-700 shadow-[0_6px_0_#d97706]',
    card: 'border border-amber-500 bg-white text-black shadow-md hover:bg-neutral-50 hover:shadow-lg',
    cardIcon: 'border-amber-500 bg-amber-50 text-amber-900',
    cardTitle: 'text-black',
    cardChevron: 'text-black',
    cardDescription: 'text-neutral-700',
    cardStatus: 'font-medium text-amber-700',
    edge: 'var(--background)',
    edgeDash: false,
  },
  pending: {
    label: 'Up next',
    text: 'text-neutral-500',
    badge: 'border-neutral-300 bg-white text-neutral-600',
    icon: 'bg-neutral-400 text-white',
    button: 'border-neutral-300 bg-white text-neutral-500 shadow-[0_6px_0_#d4d4d4]',
    card: 'border border-neutral-300 bg-white text-neutral-600 shadow-sm hover:border-neutral-400 hover:bg-neutral-50 hover:shadow-md',
    cardIcon: 'border-neutral-200 bg-neutral-50 text-neutral-500',
    cardTitle: 'text-neutral-700',
    cardChevron: 'text-neutral-400',
    cardDescription: 'text-neutral-500',
    cardStatus: 'font-medium text-neutral-500',
    edge: '#334155',
    edgeDash: true,
  },
};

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
