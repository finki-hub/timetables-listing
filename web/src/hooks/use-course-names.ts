import { useEffect, useSyncExternalStore } from 'react';

import { useLanguage } from '@/hooks/use-language';
import {
  currentCourseNamer,
  loadCourseNames,
  subscribeCourseNames,
} from '@/lib/course-names';

// Loads the course names the language needs and returns the current namer,
// which changes with them.
export const useCourseNames = () => {
  const [language] = useLanguage();

  useEffect(() => {
    void loadCourseNames();
  }, [language]);

  return useSyncExternalStore(subscribeCourseNames, currentCourseNamer);
};
