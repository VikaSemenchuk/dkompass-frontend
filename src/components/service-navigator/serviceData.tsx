import {
  Baby,
  BriefcaseBusiness,
  Car,
  Compass,
  FileCheck2,
  FolderKanban,
  Home,
  House,
  Landmark,
  Radio,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';
import l1SituationsJson from '../../../examples/json-ready-demo/l1_user_situations.json';
import l2CategoriesJson from '../../../examples/json-ready-demo/l2_umzug_wohnen.json';
import l3ServicesJson from '../../../examples/json-ready-demo/l3_umzug_wohnen_services.json';

export type ServiceStatus =
  | 'completed'
  | 'in_progress'
  | 'pending'
  | 'attention_required';

export type ServiceNodeKind = 'situation' | 'category' | 'service';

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

interface RawSituation {
  id: string;
  name: string;
  description: string;
  intentExamples?: string[];
}

interface RawCategory {
  id: string;
  name: string;
  description: string;
  intentExamples?: string[];
  parentId: string;
}

interface RawLink {
  title?: string;
  uri?: string;
}

interface RawAdditionalInfo {
  textKey?: string;
  textValue?: string;
}

interface RawServiceDetail {
  code?: string;
  title?: string;
  text?: string;
  filled?: boolean;
  xZufiCategory?: string;
  links?: RawLink[];
  details?: RawServiceDetail[];
  additionalInformation?: RawAdditionalInfo[];
}

interface RawService {
  id: string;
  name: string;
  description?: string;
  teaser?: string;
  parentId: string;
  previousStep: string | string[] | null;
  details?: RawServiceDetail[];
  onlineServiceLinks?: RawLink[];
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

function extractDetailText(detail: RawServiceDetail): string {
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
): string | undefined {
  if (!previousStep) return undefined;
  const candidates = Array.isArray(previousStep) ? previousStep : [previousStep];
  return candidates.find((id) => Boolean(id) && validServiceIds.has(id));
}

function buildServiceNode(
  service: RawService,
  categoryServiceIds: ReadonlySet<string>,
): ServiceNode {
  const previousStepId = resolveFirstPreviousStep(
    service.previousStep,
    categoryServiceIds,
  );
  const visibleDetails = (service.details ?? []).filter(
    (detail) => detail && detail.filled !== false,
  );

  const kurzinfo = visibleDetails.find((d) => d.code === '24');
  const docsDetail = visibleDetails.find((d) => d.code === '08');
  const documents = docsDetail ? extractListItemsFromHtml(docsDetail.text) : [];

  const extraSections: ServiceExtraSection[] = [];
  for (const code of ['09', '98', '97']) {
    const detail = visibleDetails.find((d) => d.code === code);
    if (!detail) continue;
    const content = extractDetailText(detail);
    if (content) {
      extraSections.push({
        title: detail.title || detail.xZufiCategory || 'Details',
        content,
      });
    }
  }

  const onlineLinks: ServiceOnlineLink[] = (service.onlineServiceLinks ?? [])
    .filter((link): link is { title?: string; uri: string } =>
      Boolean(link?.uri && /^https?:\/\//i.test(link.uri)),
    )
    .map((link) => ({
      title: link.title || 'Online-Dienst öffnen',
      uri: link.uri,
    }));

  const plainTeaser = htmlToText(service.teaser);
  const plainDescription = htmlToText(service.description);
  const plainKurzinfo = htmlToText(kurzinfo?.text);

  return {
    id: service.id,
    kind: 'service',
    title: service.name,
    description: shorten(plainTeaser || plainKurzinfo || plainDescription, 120),
    details: plainDescription || plainKurzinfo || plainTeaser,
    icon: CATEGORY_ICONS[service.parentId] ?? FileCheck2,
    status: previousStepId ? 'pending' : 'in_progress',
    parentId: previousStepId ?? service.parentId,
    previousStepId,
    documents,
    onlineLinks,
    extraSections,
  };
}

function buildCategories(): ServiceCategory[] {
  const situations = l1SituationsJson as RawSituation[];
  const categories = l2CategoriesJson as RawCategory[];
  const services = l3ServicesJson as RawService[];

  return situations.map((situation) => {
    const meta = SITUATION_ICONS[situation.id] ?? {
      icon: Compass,
      accent: 'blue',
    };

    const childCategories = categories.filter(
      (category) => category.parentId === situation.id,
    );

    const subcategories: ServiceSubcategory[] = childCategories.map(
      (category) => {
        const categoryServices = services.filter(
          (service) => service.parentId === category.id,
        );
        const categoryServiceIds = new Set(categoryServices.map((s) => s.id));
        const icon = CATEGORY_ICONS[category.id] ?? FolderKanban;

        const rootNode: ServiceNode = {
          id: category.id,
          kind: 'category',
          title: category.name,
          description: shorten(category.description, 120),
          details: category.description,
          icon,
          status: 'in_progress',
          shortTitle: category.name,
          intentExamples: category.intentExamples,
        };

        const serviceNodes = categoryServices.map((service) =>
          buildServiceNode(service, categoryServiceIds),
        );

        return {
          id: category.id,
          parentId: category.parentId,
          title: category.name,
          description: category.description,
          icon,
          intentExamples: category.intentExamples,
          serviceCount: serviceNodes.length,
          nodes: [rootNode, ...serviceNodes],
        };
      },
    );

    const totalServiceCount = subcategories.reduce(
      (sum, sub) => sum + sub.serviceCount,
      0,
    );

    return {
      id: situation.id,
      title: situation.name,
      subtitle:
        subcategories.length > 0
          ? `${subcategories.length} Bereiche · ${totalServiceCount} Dienste`
          : 'Lebenslage',
      description: situation.description,
      icon: meta.icon,
      accent: meta.accent,
      documents: [],
      serviceCount: totalServiceCount,
      subcategories,
    };
  });
}

export const SERVICE_CATEGORIES: ServiceCategory[] = buildCategories();
