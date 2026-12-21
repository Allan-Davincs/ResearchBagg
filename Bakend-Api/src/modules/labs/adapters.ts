import type { Env } from '../../config/env.js';

export interface NormalizedLabsItem {
  externalId: string;
  kind: 'dataset' | 'research' | 'document';
  title: string;
  description: string;
  authors: string;
  license: string;
  licenseSummary: string;
  originalUrl: string;
  topic: string;
  region: string;
  year: string;
  sizeLabel?: string | null;
  format?: string | null;
  citation: string;
}

export interface SourceAdapter {
  key: string;
  search(query: string, limit: number): Promise<NormalizedLabsItem[]>;
}

function stripHtml(value: string) {
  return value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

async function fetchJson(url: string, timeoutMs: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json', 'User-Agent': 'ResearchBag-Labs/1.0' },
    });
    if (!response.ok) throw new Error(`Source responded with ${response.status}`);
    return (await response.json()) as unknown;
  } finally {
    clearTimeout(timer);
  }
}

function reconstructAbstract(index: Record<string, number[]> | null | undefined) {
  if (!index) return '';
  const words: string[] = [];
  for (const [word, positions] of Object.entries(index)) {
    for (const position of positions) words[position] = word;
  }
  return words.filter(Boolean).join(' ');
}

export class OpenAlexAdapter implements SourceAdapter {
  key = 'openalex';
  constructor(private env: Env) {}

  async search(query: string, limit: number) {
    const params = new URLSearchParams({
      search: query || 'research',
      'per-page': String(limit),
      filter: 'is_oa:true',
    });
    if (this.env.LABS_OPENALEX_MAILTO) params.set('mailto', this.env.LABS_OPENALEX_MAILTO);
    const data = (await fetchJson(`https://api.openalex.org/works?${params}`, this.env.LABS_REQUEST_TIMEOUT_MS)) as {
      results?: {
        id: string;
        display_name?: string;
        publication_year?: number;
        abstract_inverted_index?: Record<string, number[]>;
        authorships?: { author?: { display_name?: string } }[];
        open_access?: { oa_url?: string | null };
        primary_location?: { license?: string | null; landing_page_url?: string | null };
        primary_topic?: { display_name?: string };
        doi?: string | null;
      }[];
    };
    return (data.results ?? []).map<NormalizedLabsItem>((work) => {
      const id = work.id.split('/').pop() ?? work.id;
      const authors = (work.authorships ?? [])
        .map((item) => item.author?.display_name)
        .filter(Boolean)
        .slice(0, 8)
        .join(', ');
      const license = work.primary_location?.license ?? 'See original source';
      const url = work.open_access?.oa_url || work.primary_location?.landing_page_url || work.doi || work.id;
      const title = work.display_name ?? 'Untitled work';
      return {
        externalId: id,
        kind: 'research',
        title,
        description: reconstructAbstract(work.abstract_inverted_index).slice(0, 4000),
        authors,
        license,
        licenseSummary: 'Metadata from OpenAlex. Check the original source for the license of the full text.',
        originalUrl: url,
        topic: work.primary_topic?.display_name ?? '',
        region: '',
        year: work.publication_year ? String(work.publication_year) : '',
        citation: `${authors || 'Unknown authors'} (${work.publication_year ?? 'n.d.'}). ${title}. Retrieved via ResearchBag Labs / OpenAlex.`,
      };
    });
  }
}

export class WorldBankAdapter implements SourceAdapter {
  key = 'world_bank';
  constructor(private env: Env) {}

  async search(query: string, limit: number) {
    const params = new URLSearchParams({
      format: 'json',
      rows: String(limit),
      qterm: query || 'data',
    });
    const data = (await fetchJson(
      `https://search.worldbank.org/api/v2/wds?${params}`,
      this.env.LABS_REQUEST_TIMEOUT_MS,
    )) as {
      documents?: Record<string, { id?: string; display_title?: string; abstracts?: { cdata?: string }; url?: string; docdt?: string; count?: string; docty?: string; pdfurl?: string }>;
    };
    return Object.values(data.documents ?? {})
      .filter((doc) => doc.id && doc.display_title)
      .slice(0, limit)
      .map<NormalizedLabsItem>((doc) => {
        const title = stripHtml(doc.display_title ?? '');
        const year = doc.docdt ? doc.docdt.slice(0, 4) : '';
        return {
          externalId: String(doc.id),
          kind: 'research',
          title,
          description: stripHtml(doc.abstracts?.cdata ?? '').slice(0, 4000),
          authors: 'World Bank',
          license: 'CC BY 4.0',
          licenseSummary: 'World Bank open data and publications are reusable with attribution. Confirm the license on the original page.',
          originalUrl: doc.url ?? doc.pdfurl ?? 'https://documents.worldbank.org',
          topic: doc.docty ?? '',
          region: doc.count ?? '',
          year,
          citation: `World Bank (${year || 'n.d.'}). ${title}. Retrieved via ResearchBag Labs.`,
        };
      });
  }
}

export function createAdapters(env: Env): SourceAdapter[] {
  const adapters: SourceAdapter[] = [];
  if (env.LABS_OPENALEX_ENABLED) adapters.push(new OpenAlexAdapter(env));
  if (env.LABS_WORLD_BANK_ENABLED) adapters.push(new WorldBankAdapter(env));
  return adapters;
}
