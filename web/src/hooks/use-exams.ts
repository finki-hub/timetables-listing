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
  const [sessions, setSessions] = useState(loading<ExamSessionOption[]>([]));
  const [chosenId, setChosenId] = useState<null | number>(null);
  const [exams, setExams] = useState(loading<Exam[]>([]));
  const sessionId = chosenId ?? sessions.value[0]?.id ?? null;

  useEffect(() => {
    const controller = new AbortController();

    const loadSessions = async () => {
      try {
        const value = await fetchExamSessionOptions(controller.signal);
        setSessions({ error: false, isLoading: false, value });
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
      setExams(loading([]));
      try {
        const value = await fetchExams(sessionId, controller.signal);
        setExams({ error: false, isLoading: false, value });
      } catch {
        if (!controller.signal.aborted) {
          setExams({ error: true, isLoading: false, value: [] });
        }
      }
    };

    void loadExams();
    return () => {
      controller.abort();
    };
  }, [sessionId]);

  return { exams, sessionId, sessions, setSessionId: setChosenId };
};

export { useExams };
