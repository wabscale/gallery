import { useState, useEffect, useCallback } from 'react';
import { inquiriesAPI } from '../../../services/api';

export const useInquiries = (status) => {
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await inquiriesAPI.list(status);
      setItems(response.data.inquiries);
      setUnread(response.data.unread);
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load inquiries');
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => { load(); }, [load]);

  const update = async (inquiry, changes) => {
    const response = await inquiriesAPI.update(inquiry.id, changes);
    const next = response.data;
    if (inquiry.is_read !== next.is_read && !next.is_archived) setUnread((n) => n + (next.is_read ? -1 : 1));
    // Archiving moves the message to the other tab.
    if ('is_archived' in changes) {
      setItems((prev) => prev.filter((i) => i.id !== inquiry.id));
      if (!next.is_read) setUnread((n) => n + (next.is_archived ? -1 : 1));
    } else {
      setItems((prev) => prev.map((i) => (i.id === inquiry.id ? next : i)));
    }
    return next;
  };

  const remove = async (inquiry) => {
    await inquiriesAPI.delete(inquiry.id);
    setItems((prev) => prev.filter((i) => i.id !== inquiry.id));
    if (!inquiry.is_read && !inquiry.is_archived) setUnread((n) => n - 1);
  };

  return { items, unread, loading, error, setError, update, remove, reload: load };
};
