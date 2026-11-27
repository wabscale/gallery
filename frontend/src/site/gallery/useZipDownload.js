import { useState, useRef, useEffect, useCallback } from 'react';
import { downloadsAPI } from '../../services/api';

const POLL_MS = 2000;

// Async ZIP of the whole gallery: request, poll until ready, then download.
// status: idle | requesting | processing | ready | error
export const useZipDownload = (slug) => {
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const timerRef = useRef(null);

  const stop = () => clearInterval(timerRef.current);
  useEffect(() => stop, []);

  const poll = useCallback((taskId) => {
    timerRef.current = setInterval(async () => {
      try {
        const { data } = await downloadsAPI.checkStatus(taskId);
        if (data.status === 'ready') {
          stop();
          setStatus('ready');
          window.location.href = downloadsAPI.downloadFile(taskId);
          setTimeout(() => setStatus('idle'), 4000);
        }
      } catch (err) {
        stop();
        setStatus('error');
        setError(err.response?.data?.error || 'The download could not be prepared');
      }
    }, POLL_MS);
  }, []);

  const start = useCallback(async () => {
    setError('');
    setStatus('requesting');
    try {
      const { data } = await downloadsAPI.requestZip(slug);
      setStatus('processing');
      poll(data.task_id);
    } catch (err) {
      setStatus('error');
      setError(err.response?.data?.error || 'Failed to start download');
    }
  }, [slug, poll]);

  return { status, error, start, reset: () => { setStatus('idle'); setError(''); } };
};
