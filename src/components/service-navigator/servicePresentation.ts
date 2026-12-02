import type { ServiceNode, ServiceStatus } from './serviceData';

export const SERVICE_STATUS_STYLES: Record<
  ServiceStatus,
  {
    label: string;
    text: string;
    badge: string;
    icon: string;
    button: string;
    edge: string;
    edgeDash: boolean;
  }
> = {
  completed: {
    label: 'Completed',
    text: 'text-emerald-700',
    badge: 'border-emerald-600 bg-white text-emerald-700',
    icon: 'bg-emerald-400 text-emerald-950',
    button: 'border-black bg-white text-emerald-700 shadow-[0_6px_0_#10b981]',
    edge: '#10b981',
    edgeDash: false,
  },
  in_progress: {
    label: 'In progress',
    text: 'text-sky-700',
    badge: 'border-sky-600 bg-white text-sky-700',
    icon: 'bg-sky-400 text-sky-950',
    button: 'border-black bg-white text-sky-700 shadow-[0_6px_0_#0ea5e9]',
    edge: '#0ea5e9',
    edgeDash: false,
  },
  attention_required: {
    label: 'Action needed',
    text: 'text-amber-700',
    badge: 'border-amber-600 bg-white text-amber-700',
    icon: 'bg-amber-400 text-amber-950',
    button: 'border-black bg-white text-amber-700 shadow-[0_6px_0_#d97706]',
    edge: '#0ea5e9',
    edgeDash: false,
  },
  pending: {
    label: 'Up next',
    text: 'text-black',
    badge: 'border-black bg-white text-black',
    icon: 'bg-black text-white',
    button: 'border-black bg-white text-black shadow-[0_6px_0_#000000]',
    edge: '#334155',
    edgeDash: true,
  },
};

export function getServiceStatus(
  service: ServiceNode,
  completedStepIds: ReadonlySet<string>,
): ServiceStatus {
  return completedStepIds.has(service.id) ? 'completed' : service.status;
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
  return (
    service.documents ??
    categoryDocuments ?? [
      'Passport or national ID',
      'Proof of address or registration',
      'Relevant forms for this service',
    ]
  );
}

export function getShortServiceTitle(service: ServiceNode): string {
  return service.shortTitle ?? service.title.split(/\s+/).slice(0, 2).join(' ');
}
