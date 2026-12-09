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
  ApiTreeNode,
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
  'situation.migration-integration': { icon: ShieldCheck, accent: 'emerald' },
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

const GROUP_ICONS: Record<string, LucideIcon> = {
  'group.haushalt.finanzen': Wallet,
  'group.haushalt.immobilien': House,
  'group.haushalt.abfall': Trash2,
  'group.haushalt.eu': Globe,
};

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
    status: 'pending',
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

function collectServices(children: ApiTreeNode[]): ApiGraphService[] {
  return children.flatMap((child) =>
    child.type === 'service' ? [child.service] : collectServices(child.children),
  );
}

// Turns the tree from the backend into flat ServiceNode list.
// Groups can contain other groups, so this function calls itself.
function buildNodes(
  children: ApiTreeNode[],
  parentId: string,
  categoryKey: string,
  categoryServiceIds: ReadonlySet<string>,
): ServiceNode[] {
  return children.flatMap((child): ServiceNode[] => {
    if (child.type === 'group') {
      const description = child.description ?? '';
      const groupNode: ServiceNode = {
        id: child.key,
        kind: 'group',
        title: child.name,
        description,
        details: description,
        icon: GROUP_ICONS[child.key] ?? FolderKanban,
        status: 'pending',
        parentId,
        shortTitle: child.name,
      };

      return [
        groupNode,
        ...buildNodes(child.children, child.key, categoryKey, categoryServiceIds),
      ];
    }

    const serviceNode = buildGraphServiceNode(
      child.service,
      categoryKey,
      categoryServiceIds,
    );

    return [{ ...serviceNode, parentId: serviceNode.previousStepId ?? parentId }];
  });
}

export function buildServiceCategoriesFromGraph(
  graph: ApiGraphResponse,
): ServiceCategory[] {
  return graph.tree.map((situation) => {
    const meta = SITUATION_ICONS[situation.key] ?? {
      icon: Compass,
      accent: 'blue',
    };

    const subcategories: ServiceSubcategory[] = situation.categories.map(
      (category) => {
        const categoryServices = collectServices(category.children);
        const categoryServiceIds = new Set(
          categoryServices.map((service) => service.pvogId),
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
          status: 'pending',
          shortTitle: category.name,
          intentExamples: category.intentExamples,
        };

        return {
          id: category.key,
          parentId: situation.key,
          title: category.name,
          description: categoryDescription,
          icon,
          intentExamples: category.intentExamples,
          serviceCount: categoryServices.length,
          nodes: [
            rootNode,
            ...buildNodes(
              category.children,
              category.key,
              category.key,
              categoryServiceIds,
            ),
          ],
        };
      },
    );

    const totalServiceCount = subcategories.reduce(
      (sum, subcategory) => sum + subcategory.serviceCount,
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
