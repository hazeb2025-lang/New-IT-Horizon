import React, { useEffect, useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { CourseImageAttachment } from '../types/course';

interface CachedBlobEntry {
  url: string;
  refs: number;
  cleanupTimer?: number;
}

const imageBlobCache = new Map<string, CachedBlobEntry>();
const pendingImageLoads = new Map<string, Promise<string>>();

function loadAuthenticatedImageUrl(
  attachment: CourseImageAttachment,
  token: string,
  onUnauthorized?: () => void
): Promise<string> {
  const cacheKey = `${attachment.id}:${token}`;
  const existing = imageBlobCache.get(cacheKey);
  if (existing) {
    if (existing.cleanupTimer) {
      window.clearTimeout(existing.cleanupTimer);
      existing.cleanupTimer = undefined;
    }
    return Promise.resolve(existing.url);
  }

  const inflight = pendingImageLoads.get(cacheKey);
  if (inflight) {
    return inflight;
  }

  const promise = fetch(`/api/portal/images/${encodeURIComponent(attachment.id)}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'X-Requested-With': 'XMLHttpRequest',
    },
  })
    .then(async (res) => {
      if (res.status === 401) {
        onUnauthorized?.();
        throw new Error('انتهت صلاحية الجلسة');
      }
      if (!res.ok) {
        throw new Error('تعذر تحميل الصورة');
      }
      const buf = await res.arrayBuffer();
      const blob = new Blob([buf], { type: attachment.mimeType });
      const url = URL.createObjectURL(blob);
      imageBlobCache.set(cacheKey, { url, refs: 0 });
      return url;
    })
    .finally(() => {
      pendingImageLoads.delete(cacheKey);
    });

  pendingImageLoads.set(cacheKey, promise);
  return promise;
}

interface AuthenticatedCourseImageProps {
  attachment: CourseImageAttachment;
  token: string;
  className?: string;
  onUnauthorized?: () => void;
}

export const AuthenticatedCourseImage: React.FC<AuthenticatedCourseImageProps> = ({
  attachment,
  token,
  className = 'w-full h-full object-cover',
  onUnauthorized,
}) => {
  const [srcUrl, setSrcUrl] = useState<string | null>(() => {
    const entry = imageBlobCache.get(`${attachment.id}:${token}`);
    return entry?.url ?? null;
  });
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!token || !attachment.id) {
      setFailed(true);
      return;
    }

    const cacheKey = `${attachment.id}:${token}`;
    let active = true;
    let retained = false;
    setFailed(false);

    loadAuthenticatedImageUrl(attachment, token, onUnauthorized)
      .then((url) => {
        if (!active) return;
        const entry = imageBlobCache.get(cacheKey);
        if (entry) {
          if (entry.cleanupTimer) {
            window.clearTimeout(entry.cleanupTimer);
            entry.cleanupTimer = undefined;
          }
          entry.refs += 1;
          retained = true;
        }
        setSrcUrl(url);
      })
      .catch(() => {
        if (!active) return;
        setFailed(true);
      });

    return () => {
      active = false;
      if (retained) {
        const entry = imageBlobCache.get(cacheKey);
        if (entry) {
          entry.refs = Math.max(0, entry.refs - 1);
          if (entry.refs === 0) {
            entry.cleanupTimer = window.setTimeout(() => {
              const current = imageBlobCache.get(cacheKey);
              if (current && current.refs === 0) {
                URL.revokeObjectURL(current.url);
                imageBlobCache.delete(cacheKey);
              }
            }, 5000);
          }
        }
      }
    };
  }, [attachment, token]);

  if (failed) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-400">
        <ImageIcon className="w-5 h-5" aria-hidden="true" />
      </div>
    );
  }

  if (!srcUrl) {
    return (
      <div
        className="w-full h-full bg-slate-200/70 dark:bg-slate-800 animate-pulse"
        aria-hidden="true"
      />
    );
  }

  return (
    <img
      src={srcUrl}
      alt={attachment.name}
      loading="lazy"
      draggable={false}
      className={className}
    />
  );
};
