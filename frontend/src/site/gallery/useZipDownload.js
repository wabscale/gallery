import { useState, useRef, useEffect, useCallback } from 'react';
import { downloadsAPI } from '../../services/api';

const POLL_MS = 2000;

// Async ZIP of the whole gallery: request, poll until ready, then download.
// status: idle | requesting | processing | ready | error; progress 0-100 while processing
export const useZipDownload = (slug) => {
  const [status, setStatus] = useState('idle');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const timerRef = useRef(null);

  const stop = () => clearInterval(timerRef.current);
  useEffect(() => stop, []);

  const deliver = (taskId) => {
    setStatus('ready');
    setProgress(100);
    window.location.href = downloadsAPI.downloadFile(taskId);
    setTimeout(() => setStatus('idle'), 4000);
  };

  const poll = useCallback((taskId) => {
    timerRef.current = setInterval(async () => {
      try {
        const { data } = await downloadsAPI.checkStatus(taskId);
        setProgress(data.progress || 0);
        if (data.status === 'ready') {
          stop();
          deliver(taskId);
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
      // A pre-built archive is ready immediately; otherwise watch it being built.
      if (data.status === 'ready') {
        deliver(data.task_id);
        return;
      }
      setProgress(data.progress || 0);
      setStatus('processing');
      poll(data.task_id);
    } catch (err) {
      setStatus('error');
      setError(err.response?.data?.error || 'Failed to start download');
    }
  }, [slug, poll]);

  return { status, progress, error, start, reset: () => { setStatus('idle'); setError(''); } };
};
