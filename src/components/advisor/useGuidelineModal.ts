'use client';

import { useState } from 'react';
import type { GuidelineModalData } from '@/types/guidelines';
import { convertReferenceToModalData, isGuidelineBookmarked, toggleGuidelineBookmark } from '@/services/guidelines/guidelineModalService';
import type { GuidelineReference } from './chat-types';

/** The window a cited guideline opens in. */
export function useGuidelineModal() {
  const [data, setData] = useState<GuidelineModalData | null>(null);
  const [bookmarked, setBookmarked] = useState(false);

  const open = async (reference: GuidelineReference) => {
    try {
      const next = await convertReferenceToModalData(reference);
      setBookmarked(await isGuidelineBookmarked(reference.id));
      setData(next);
    } catch (error) {
      console.error('Error opening guideline:', error);
    }
  };
  const toggleBookmark = async () => {
    if (!data) return;
    try {
      setBookmarked(await toggleGuidelineBookmark(data.id.toString()));
    } catch (error) {
      console.error('Error toggling bookmark:', error);
    }
  };

  return { data, bookmarked, open, close: () => setData(null), toggleBookmark };
}
