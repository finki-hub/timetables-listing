import { useEffect, useState } from 'react';

import {
  type Exam,
  type ExamSessionOption,
  fetchExams,
  fetchExamSessionOptions,
} from '@/lib/exams';

type Loaded<Value> = {
  error: boolean;
  isLoading: boolean;
  value: Value;
};

const loading = <Value>(value: Value): Loaded<Value> => ({
  error: false,
  isLoading: true,
  value,
});

// Loads the sessions with exams, then the exams of the chosen session (the
// newest one until another is chosen).
const useExams = () => {
  type SessionExams = {
    error: boolean;
    sessionId: number;
    value: Exam[];
  };
  const [sessions, setSessions] = useState(loading<ExamSessionOption[]>([]));
  const [chosenId, setChosenId] = useState<null | number>(null);
  // The exams of the session last loaded: those of another session count as
  // still loading, so a newly chosen session never shows the previous one's.
  const [loaded, setLoaded] = useState<null | SessionExams>(null);
  const sessionId = chosenId ?? sessions.value[0]?.id ?? null;

  useEffect(() => {
    const controller = new AbortController();

    const loadSessions = async () => {
      try {
        const value = await fetchExamSessionOptions(controller.signal);
        if (!controller.signal.aborted) {
          setSessions({ error: false, isLoading: false, value });
        }
      } catch {
        if (!controller.signal.aborted) {
          setSessions({ error: true, isLoading: false, value: [] });
        }
      }
    };

    void loadSessions();
    return () => {
      controller.abort();
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    const loadExams = async () => {
      if (sessionId === null) {
        return;
      }
      try {
        const value = await fetchExams(sessionId, controller.signal);
        if (!controller.signal.aborted) {
          setLoaded({ error: false, sessionId, value });
        }
      } catch {
        if (!controller.signal.aborted) {
          setLoaded({ error: true, sessionId, value: [] });
        }
      }
    };

    void loadExams();
    return () => {
      controller.abort();
    };
  }, [sessionId]);

  const exams: Loaded<Exam[]> =
    // eslint-disable-next-line @typescript-eslint/prefer-optional-chain -- sonarjs/different-types-comparison wrongly rejects the optional chain.
    loaded !== null && loaded.sessionId === sessionId
      ? { error: loaded.error, isLoading: false, value: loaded.value }
      : loading([]);

  return { exams, sessionId, sessions, setSessionId: setChosenId };
};

export { useExams };
