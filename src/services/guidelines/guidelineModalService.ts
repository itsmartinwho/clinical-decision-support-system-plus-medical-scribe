import { GuidelineModalData, GuidelineSource, Specialty } from '@/types/guidelines';
import { toModalData } from './guidelineUIService';
import { readFavourites, toggleFavourite } from './favourites';

interface GuidelineReference {
  id: string;
  title: string;
  source: 'USPSTF' | 'NICE' | 'NCI_PDQ' | 'RxNorm';
  url?: string;
  summary?: string;
  grade?: string;
  specialty?: string;
}

const ORGANIZATIONS: Record<GuidelineSource, string> = { USPSTF: 'USPSTF', NICE: 'NICE', NCI_PDQ: 'NCI PDQ', RxNorm: 'RxNorm', MANUAL: 'Other' };

/** A cited reference as the guideline panel shows it: only what the reference itself says. */
export async function convertReferenceToModalData(reference: GuidelineReference): Promise<GuidelineModalData> {
  return toModalData({
    id: parseInt(reference.id, 10) || 0,
    title: reference.title,
    source: reference.source,
    specialty: (reference.specialty as Specialty) || 'General Medicine',
    organization: ORGANIZATIONS[reference.source],
    grade: reference.grade,
    summary: reference.summary ?? '',
    detail: '',
    url: reference.url,
    keywords: '',
  });
}

export async function isGuidelineBookmarked(guidelineId: string): Promise<boolean> {
  return readFavourites().includes(parseInt(guidelineId, 10) || 0);
}

/** Returns whether it is bookmarked now. */
export async function toggleGuidelineBookmark(guidelineId: string): Promise<boolean> {
  const id = parseInt(guidelineId, 10) || 0;
  return toggleFavourite(id).includes(id);
}
