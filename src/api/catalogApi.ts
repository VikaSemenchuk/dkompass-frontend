export type CatalogLang = 'de' | 'en' | 'uk';

export interface ApiSituation {
  _id: string;
  key: string;
  name: string;
  description?: string;
  intentExamples?: string[];
}

export interface ApiCategory {
  _id: string;
  key: string;
  name: string;
  description?: string;
  intentExamples?: string[];
  situationId: string;
}

export interface ApiLink {
  title?: string;
  uri?: string;
}

export interface ApiAdditionalInfo {
  textKey?: string;
  textValue?: string;
}

export interface ApiServiceDetail {
  code?: string;
  title?: string;
  text?: string;
  filled?: boolean;
  xZufiCategory?: string;
  links?: ApiLink[];
  details?: ApiServiceDetail[];
  additionalInformation?: ApiAdditionalInfo[];
}

export interface ApiGraphService {
  _id: string;
  pvogId: string;
  name: string;
  teaser?: string;
  categoryIds: string[];
  previousStep?: string | string[] | null;
  mayBeRelevant?: string[];
  fetchedAt?: string;
}

export interface ApiTreeServiceNode {
  type: 'service';
  service: ApiGraphService;
}

export interface ApiTreeGroupNode {
  type: 'group';
  key: string;
  name: string;
  description?: string | null;
  children: ApiTreeNode[];
}

export type ApiTreeNode = ApiTreeGroupNode | ApiTreeServiceNode;

export interface ApiTreeCategory extends ApiCategory {
  children: ApiTreeNode[];
}

export interface ApiTreeSituation extends ApiSituation {
  categories: ApiTreeCategory[];
}

export interface ApiGraphResponse {
  lang: CatalogLang;
  isAiTranslated: boolean;
  translationMissing?: boolean;
  tree: ApiTreeSituation[];
}

export interface ApiServiceDetails extends ApiGraphService {
  description?: string;
  details?: ApiServiceDetail[];
  onlineServiceLinks?: ApiLink[];
  simple?: string;
  lang: CatalogLang;
  isAiTranslated: boolean;
  translationMissing?: boolean;
}

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5001'
).replace(/\/+$/, '');

async function requestJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = (await response.json()) as { error?: string };
      if (typeof body?.error === 'string' && body.error.trim()) {
        message = body.error;
      }
    } catch {
      // Ignore JSON parse failures on error responses
    }
    throw new Error(message);
  }

  return (await response.json()) as T;
}

export function fetchCatalogGraph(
  lang: CatalogLang = 'de',
  signal?: AbortSignal,
): Promise<ApiGraphResponse> {
  return requestJson<ApiGraphResponse>(
    `/api/graph?lang=${encodeURIComponent(lang)}`,
    signal,
  );
}

export function fetchServiceDetails(
  mongoId: string,
  lang: CatalogLang = 'de',
  signal?: AbortSignal,
): Promise<ApiServiceDetails> {
  return requestJson<ApiServiceDetails>(
    `/api/services/${encodeURIComponent(mongoId)}?lang=${encodeURIComponent(lang)}`,
    signal,
  );
}

export interface ApiSearchHit {
  _id: string;
  name: string;
  matchedIn: 'title' | 'teaser' | 'text';
  snippet?: string;
}

export interface ApiSearchResponse {
  lang: CatalogLang;
  query: string;
  results: ApiSearchHit[];
}

/** Deep search over the full card texts, done on the server. */
export function searchCatalog(
  query: string,
  lang: CatalogLang = 'de',
  signal?: AbortSignal,
): Promise<ApiSearchResponse> {
  return requestJson<ApiSearchResponse>(
    `/api/search?q=${encodeURIComponent(query)}&lang=${encodeURIComponent(lang)}`,
    signal,
  );
}
