import { DEMO_GUIDELINES } from '@/data/demo/guidelines';
import type { GuidelineDoc, GuidelineModalData, GuidelineSection, GuidelineSource, Specialty, SpecialtyCategory } from '@/types/guidelines';
import { GuidelineSearchService } from './search-service';

/** A guideline as the pages show it. */
export interface Guideline {
  id: number;
  title: string;
  source: GuidelineSource;
  specialty: Specialty;
  organization: string;
  year?: number;
  /** As the issuer writes it: "B", "2C", "Strong". */
  grade?: string;
  summary: string;
  detail: string;
  url?: string;
  keywords: string;
}

const SOURCE_NAMES: Record<GuidelineSource, string> = { USPSTF: 'USPSTF', NICE: 'NICE', NCI_PDQ: 'NCI PDQ', RxNorm: 'RxNorm', MANUAL: 'Other' };

const SPECIALTY_NAMES: Record<Specialty, string> = {
  All: 'All specialties',
  Cardiology: 'Cardiology',
  Endocrinology: 'Endocrinology',
  Pharmacology: 'Pharmacology',
  Oncology: 'Oncology',
  Pulmonology: 'Pulmonology',
  'Mental Health Conditions and Substance Abuse': 'Mental health',
  'Primary Care': 'Primary care',
  'Obstetric and Gynecologic Conditions': 'OB/GYN',
  Neurology: 'Neurology',
  Gastroenterology: 'Gastroenterology',
  'Infectious Disease': 'Infectious disease',
  Rheumatology: 'Rheumatology',
  'General Medicine': 'General medicine',
};

export const specialtyName = (specialty: Specialty) => SPECIALTY_NAMES[specialty] ?? specialty;

/** "B" and "2C" read as grades; "Strong" and "Label" already say what they are. */
export const gradeLabel = (grade: string) => (/^([A-DI]|\d[A-C])$/.test(grade) ? `Grade ${grade}` : grade);

/** Stored content may carry markup; the pages show it as plain lines. */
export function plainText(content: string): string {
  return content
    .replace(/<\/(p|li|h\d|div)>|<br\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/^#+\s*/gm, '')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

function toGuideline(doc: GuidelineDoc): Guideline {
  const meta = doc.metadata ?? {};
  const detail = plainText(doc.content);
  const year = Number(String(meta.publication_date ?? doc.last_updated ?? '').slice(0, 4));
  return {
    id: doc.id,
    title: doc.title,
    source: doc.source,
    specialty: doc.specialty,
    organization: meta.organization ?? SOURCE_NAMES[doc.source] ?? doc.source,
    year: year || undefined,
    grade: meta.grade,
    summary: meta.summary ?? detail.split('\n')[0],
    detail,
    url: meta.url,
    keywords: meta.keywords ?? '',
  };
}

/** The database's guidelines, or the bundled set when it holds none. */
export async function listGuidelines(): Promise<{ guidelines: Guideline[]; bundled: boolean }> {
  let docs: GuidelineDoc[] = [];
  try {
    docs = (await new GuidelineSearchService().getGuidelinesBySpecialty('All', 500)).guidelines;
  } catch (error) {
    console.warn('Could not read guidelines, using the bundled set:', error);
  }
  const bundled = docs.length === 0;
  return { guidelines: (bundled ? DEMO_GUIDELINES : docs).map(toGuideline), bundled };
}

export function toModalData(guideline: Guideline): GuidelineModalData {
  const section = (id: GuidelineSection['type'], title: string, content: string): GuidelineSection => ({ id, type: id, title, content, isExpanded: true });
  return {
    id: guideline.id,
    title: guideline.title,
    source: guideline.source,
    specialty: guideline.specialty,
    metadata: {
      organization: guideline.organization,
      publication_date: guideline.year ? String(guideline.year) : undefined,
      grade: guideline.grade,
      url: guideline.url,
    },
    sections: [
      section('key_recommendations', 'Recommendation', guideline.summary),
      // A record without its own summary would otherwise repeat its first line.
      ...(guideline.detail && guideline.detail !== guideline.summary ? [section('other', 'Detail', guideline.detail)] : []),
    ],
    breadcrumbs: [],
    fullContent: guideline.detail,
  };
}

export class GuidelineUIService {
  /** The advisor's specialty menu. */
  async getSpecialtyCategories(): Promise<SpecialtyCategory[]> {
    const { guidelines } = await listGuidelines();
    return (Object.keys(SPECIALTY_NAMES) as Specialty[]).map((id) => ({
      id,
      displayName: specialtyName(id),
      icon: '',
      description: specialtyName(id),
      guidelineCount: id === 'All' ? guidelines.length : guidelines.filter((g) => g.specialty === id).length,
      color: '',
    }));
  }
}
