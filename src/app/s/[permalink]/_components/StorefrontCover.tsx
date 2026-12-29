'use client';

import { useState } from 'react';
import Image from 'next/image';
import { CoverPlaceholder } from '@/components/ui/CoverPlaceholder';

// next/image throws while rendering for hosts missing from next.config.ts `images.remotePatterns`.
const COVER_HOSTS = ['i.discogs.com', 'img.discogs.com'];

function isServable(src: string): boolean {
  try {
    const url = new URL(src);
    return url.protocol === 'https:' && COVER_HOSTS.includes(url.hostname);
  } catch {
    return false;
  }
}

/** Covers go through the app's image route so that visitors never contact Discogs themselves. */
export function StorefrontCover({
  src,
  alt,
  labelColor,
}: {
  src: string | null;
  alt: string;
  labelColor: string;
}) {
  const [failed, setFailed] = useState(false);
  if (!src || failed || !isServable(src)) {
    return <CoverPlaceholder aspectRatio={1} labelColor={labelColor} />;
  }
  return (
    <div style={{ position: 'relative', aspectRatio: 1, background: 'var(--surface-2)' }}>
      <Image
        src={src}
        alt={alt}
        fill
        sizes="(max-width: 560px) 100vw, 300px"
        onError={() => setFailed(true)}
        style={{ objectFit: 'cover' }}
      />
    </div>
  );
}
