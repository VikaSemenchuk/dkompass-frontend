import {
  Baby,
  BriefcaseBusiness,
  Car,
  Compass,
  FileCheck2,
  FolderKanban,
  Globe,
  Home,
  House,
  Landmark,
  Radio,
  ShieldCheck,
  Trash2,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import type {
  ApiGraphResponse,
  ApiGraphService,
  ApiServiceDetail,
  ApiServiceDetails,
} from '../../api/catalogApi';
import i18n from '../../i18n';

export type ServiceStatus =
  | 'completed'
  | 'in_progress'
  | 'pending'
  | 'attention_required';

export type ServiceNodeKind = 'situation' | 'category' | 'group' | 'service';

export interface ServiceOnlineLink {
  title: string;
  uri: string;
}

export interface ServiceExtraSection {
  title: string;
  content: string;
}

export interface ServiceNode {
  id: string;
  mongoId?: string;
  kind: ServiceNodeKind;
  title: string;
  description: string;
  details: string;
  icon: LucideIcon;
  status: ServiceStatus;
  parentId?: string;
  previousStepId?: string;
  shortTitle?: string;
  documents?: readonly string[];
  intentExamples?: readonly string[];
  onlineLinks?: readonly ServiceOnlineLink[];
  extraSections?: readonly ServiceExtraSection[];
  fetchedAt?: string;
  detailsLoaded?: boolean;
}

export interface ServiceSubcategory {
  id: string;
  parentId: string;
  title: string;
  description: string;
  icon: LucideIcon;
  intentExamples?: readonly string[];
  serviceCount: number;
  nodes: ServiceNode[];
}

export interface ServiceCategory {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  icon: LucideIcon;
  accent: string;
  documents: readonly string[];
  serviceCount: number;
  subcategories: ServiceSubcategory[];
}

const SITUATION_ICONS: Record<string, { icon: LucideIcon; accent: string }> = {
  'situation.umzug-wohnen': { icon: House, accent: 'blue' },
  'situation.aufenthalt': { icon: ShieldCheck, accent: 'emerald' },
  'situation.arbeit': { icon: BriefcaseBusiness, accent: 'amber' },
  'situation.familie': { icon: Baby, accent: 'rose' },
  'situation.fahrzeug': { icon: Car, accent: 'violet' },
};

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  'category.meldung-wohnsitz': FileCheck2,
  'category.wohngeld': Landmark,
  'category.rundfunkbeitrag': Radio,
  'category.haushalt-weitere': Home,
};

type GroupTextKey =
  | 'map.groups.finanzen.title'
  | 'map.groups.finanzen.description'
  | 'map.groups.immobilien.title'
  | 'map.groups.immobilien.description'
  | 'map.groups.abfall.title'
  | 'map.groups.abfall.description'
  | 'map.groups.eu.title'
  | 'map.groups.eu.description';

interface ServiceGroupConfig {
  id: string;
  titleKey: GroupTextKey;
  descriptionKey: GroupTextKey;
  icon: LucideIcon;
  serviceIds: readonly string[];
}

const HAUSHALT_SERVICE_GROUPS: readonly ServiceGroupConfig[] = [
  {
    id: 'group.haushalt.finanzen',
    titleKey: 'map.groups.finanzen.title',
    descriptionKey: 'map.groups.finanzen.description',
    icon: Wallet,
    serviceIds: [
      'B100019.LB.102713899',
      'L100039.LB.288062960',
      'B100019.LB.581678',
      'B100019.LB.104579298',
    ],
  },
  {
    id: 'group.haushalt.immobilien',
    titleKey: 'map.groups.immobilien.title',
    descriptionKey: 'map.groups.immobilien.description',
    icon: House,
    serviceIds: [
      'B100019.LB.644070',
      'L100039.LB.229939678',
      'L100039.LB.345968810',
    ],
  },
  {
    id: 'group.haushalt.abfall',
    titleKey: 'map.groups.abfall.title',
    descriptionKey: 'map.groups.abfall.description',
    icon: Trash2,
    serviceIds: ['L100039.LB.314196503', 'L100039.LB.8964020'],
  },
  {
    id: 'group.haushalt.eu',
    titleKey: 'map.groups.eu.title',
    descriptionKey: 'map.groups.eu.description',
    icon: Globe,
    serviceIds: [
      'B100019.LB.102837924',
      'B100019.LB.103710701',
      'B100019.LB.102998738',
    ],
  },
];

function htmlToText(value?: string): string {
  if (!value) return '';
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(value, 'text/html');
    return (doc.body.textContent ?? '').replace(/\s+/g, ' ').trim();
  }
  return value.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function shorten(value: string, limit = 160): string {
  if (value.length <= limit) return value;
  return `${value.slice(0, limit - 1).trimEnd()}…`;
}

function extractListItemsFromHtml(value?: string): string[] {
  if (!value) return [];
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(value, 'text/html');
    const items = Array.from(doc.querySelectorAll('li'))
      .map((li) => (li.textContent ?? '').replace(/\s+/g, ' ').trim())
      .filter(Boolean);
    if (items.length > 0) return items;
  }
  const plain = htmlToText(value);
  return plain ? [plain] : [];
}

function extractDetailText(detail: ApiServiceDetail): string {
  const parts: string[] = [];
  const mainText = htmlToText(detail.text);
  if (mainText) parts.push(mainText);

  if (Array.isArray(detail.details)) {
    for (const nested of detail.details) {
      if (nested.filled === false) continue;
      const nestedTitle = nested.title?.trim();
      const nestedText = extractDetailText(nested);
      if (nestedTitle && nestedText) {
        parts.push(`${nestedTitle}: ${nestedText}`);
      } else if (nestedTitle) {
        parts.push(nestedTitle);
      } else if (nestedText) {
        parts.push(nestedText);
      }
    }
  }

  if (Array.isArray(detail.additionalInformation)) {
    for (const info of detail.additionalInformation) {
      if (info.textKey && info.textValue) {
        parts.push(`${info.textKey}: ${info.textValue}`);
      }
    }
  }

  return parts.join(' · ');
}

function resolveFirstPreviousStep(
  previousStep: string | string[] | null | undefined,
  validServiceIds: ReadonlySet<string>,
  currentServiceId: string,
): string | undefined {
  if (!previousStep) return undefined;
  const candidates = Array.isArray(previousStep) ? previousStep : [previousStep];
  return candidates.find(
    (id) => Boolean(id) && id !== currentServiceId && validServiceIds.has(id),
  );
}

function buildGraphServiceNode(
  service: ApiGraphService,
  categoryKey: string,
  categoryServiceIds: ReadonlySet<string>,
): ServiceNode {
  const previousStepId = resolveFirstPreviousStep(
    service.previousStep,
    categoryServiceIds,
    service.pvogId,
  );
  const plainTeaser = htmlToText(service.teaser);

  return {
    id: service.pvogId,
    mongoId: service._id,
    kind: 'service',
    title: service.name,
    description: shorten(plainTeaser, 120),
    details: plainTeaser,
    icon: CATEGORY_ICONS[categoryKey] ?? FileCheck2,
    status: previousStepId ? 'pending' : 'in_progress',
    parentId: previousStepId ?? categoryKey,
    previousStepId,
    fetchedAt: service.fetchedAt,
    detailsLoaded: false,
  };
}

export function mergeServiceDetails(
  node: ServiceNode,
  details: ApiServiceDetails,
): ServiceNode {
  const visibleDetails = (details.details ?? []).filter(
    (detail) => detail && detail.filled !== false,
  );

  const kurzinfo = visibleDetails.find((d) => d.code === '24');
  const docsDetail = visibleDetails.find((d) => d.code === '08');
  const documents = docsDetail ? extractListItemsFromHtml(docsDetail.text) : [];

  const extraSections: ServiceExtraSection[] = [];
  for (const code of ['09', '98', '97'] as const) {
    const detail = visibleDetails.find((d) => d.code === code);
    if (!detail) continue;
    const content = extractDetailText(detail);
    if (content) {
      extraSections.push({
        title: i18n.t(`map.details.sections.${code}`),
        content,
      });
    }
  }

  const onlineLinks: ServiceOnlineLink[] = (details.onlineServiceLinks ?? [])
    .filter((link): link is { title?: string; uri: string } =>
      Boolean(link?.uri && /^https?:\/\//i.test(link.uri)),
    )
    .map((link) => ({
      title: link.title || i18n.t('map.details.openOnlineService'),
      uri: link.uri,
    }));

  const plainTeaser = htmlToText(details.teaser);
  const plainDescription = htmlToText(details.description);
  const plainKurzinfo = htmlToText(kurzinfo?.text);

  return {
    ...node,
    title: details.name || node.title,
    description:
      shorten(plainTeaser || plainKurzinfo || plainDescription, 120) ||
      node.description,
    details: plainDescription || plainKurzinfo || plainTeaser || node.details,
    documents,
    onlineLinks,
    extraSections,
    fetchedAt: details.fetchedAt ?? node.fetchedAt,
    detailsLoaded: true,
  };
}

export function buildServiceCategoriesFromGraph(
  graph: ApiGraphResponse,
): ServiceCategory[] {
  const { situations, categories, services } = graph;

  return situations.map((situation) => {
    const meta = SITUATION_ICONS[situation.key] ?? {
      icon: Compass,
      accent: 'blue',
    };

    const childCategories = categories.filter(
      (category) => String(category.situationId) === String(situation._id),
    );

    const subcategories: ServiceSubcategory[] = childCategories.map(
      (category) => {
        const categoryServices = services.filter(
          (service) => String(service.categoryId) === String(category._id),
        );
        const categoryServiceIds = new Set(
          categoryServices.map((s) => s.pvogId),
        );
        const icon = CATEGORY_ICONS[category.key] ?? FolderKanban;
        const categoryDescription = category.description ?? '';

        const rootNode: ServiceNode = {
          id: category.key,
          kind: 'category',
          title: category.name,
          description: shorten(categoryDescription, 120),
          details: categoryDescription,
          icon,
          status: 'in_progress',
          shortTitle: category.name,
          intentExamples: category.intentExamples,
        };

        const serviceNodes = categoryServices.map((service) =>
          buildGraphServiceNode(service, category.key, categoryServiceIds),
        );

        let nodes: ServiceNode[] = [rootNode, ...serviceNodes];

        if (category.key === 'category.haushalt-weitere') {
          const groupByServiceId = new Map<string, string>();
          for (const group of HAUSHALT_SERVICE_GROUPS) {
            for (const serviceId of group.serviceIds) {
              groupByServiceId.set(serviceId, group.id);
            }
          }

          const groupNodes: ServiceNode[] = HAUSHALT_SERVICE_GROUPS.map(
            (group) => ({
              id: group.id,
              kind: 'group',
              title: i18n.t(group.titleKey),
              description: i18n.t(group.descriptionKey),
              details: i18n.t(group.descriptionKey),
              icon: group.icon,
              status: 'in_progress',
              parentId: category.key,
              shortTitle: i18n.t(group.titleKey),
            }),
          );

          const groupedServiceNodes = serviceNodes.map((serviceNode) => {
            if (serviceNode.previousStepId) return serviceNode;
            const groupId = groupByServiceId.get(serviceNode.id);
            return groupId ? { ...serviceNode, parentId: groupId } : serviceNode;
          });

          nodes = [rootNode, ...groupNodes, ...groupedServiceNodes];
        }

        return {
          id: category.key,
          parentId: situation.key,
          title: category.name,
          description: categoryDescription,
          icon,
          intentExamples: category.intentExamples,
          serviceCount: serviceNodes.length,
          nodes,
        };
      },
    );

    const totalServiceCount = subcategories.reduce(
      (sum, sub) => sum + sub.serviceCount,
      0,
    );

    return {
      id: situation.key,
      title: situation.name,
      subtitle:
        subcategories.length > 0
          ? i18n.t('map.navigator.subtitle', {
              areas: subcategories.length,
              services: totalServiceCount,
            })
          : i18n.t('map.navigator.situationFallback'),
      description: situation.description ?? '',
      icon: meta.icon,
      accent: meta.accent,
      documents: [],
      serviceCount: totalServiceCount,
      subcategories,
    };
  });
}
