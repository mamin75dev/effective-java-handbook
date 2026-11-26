import { useEffect, useState } from 'react';

export function useApi(url, delay = 0) {
  const [result, setResult] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const response = await fetch(url, {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]),
        });
        if (!response.ok) throw new Error('Request failed with HTTP ' + response.status);
        const data = await response.json();
        if (!controller.signal.aborted) setResult({ url, data });
      } catch (error) {
        if (!controller.signal.aborted) setResult({ url, error });
      }
    };
    const timer = delay ? setTimeout(load, delay) : undefined;
    if (!delay) void load();
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [url, delay]);

  return result?.url === url ? result : { loading: true };
}
