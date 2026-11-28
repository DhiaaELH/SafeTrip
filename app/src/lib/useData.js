// Load data from the server; reload when the screen comes back into view,
// and optionally every few seconds while it is visible.
import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { get } from './api';

export function useData(path, { interval } = {}) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const pathRef = useRef(path);
  pathRef.current = path;

  const reload = useCallback(async () => {
    if (!pathRef.current) return null;
    try {
      const r = await get(pathRef.current);
      setData(r);
      setError(null);
      return r;
    } catch (e) {
      setError(e.code || 'generic');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      reload();
      if (!interval) return undefined;
      const timer = setInterval(reload, interval);
      return () => clearInterval(timer);
    }, [reload, interval, path]),
  );

  return { data, error, loading, reload, setData };
}
