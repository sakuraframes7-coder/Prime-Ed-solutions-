import { LearningMaterial } from '../types';

export interface ParsedVideoLink {
  kind: 'youtube' | 'vimeo' | 'gdrive' | 'direct_video' | 'external';
  embedUrl?: string;
  originalUrl: string;
}

export function parseVideoLink(rawUrl: string): ParsedVideoLink {
  const trimmed = rawUrl.trim();
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();

    // YouTube (inline playback inside app on Android/iOS)
    if (host.includes('youtube.com') || host.includes('youtu.be')) {
      let videoId = '';
      if (host.includes('youtu.be')) {
        videoId = parsed.pathname.split('/').filter(Boolean)[0] || '';
      } else if (parsed.pathname.startsWith('/shorts/')) {
        videoId = parsed.pathname.split('/')[2] || '';
      } else if (parsed.pathname.startsWith('/live/')) {
        videoId = parsed.pathname.split('/')[2] || '';
      } else if (parsed.pathname.startsWith('/embed/')) {
        videoId = parsed.pathname.split('/')[2] || '';
      } else {
        videoId = parsed.searchParams.get('v') || '';
      }
      if (videoId && /^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
        return {
          kind: 'youtube',
          embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&playsinline=1&modestbranding=1`,
          originalUrl: trimmed,
        };
      }
    }

    // Vimeo
    if (host.includes('vimeo.com')) {
      const match = parsed.pathname.match(/\/(\d+)/);
      if (match?.[1]) {
        return {
          kind: 'vimeo',
          embedUrl: `https://player.vimeo.com/video/${match[1]}?playsinline=1`,
          originalUrl: trimmed,
        };
      }
    }

    // Google Drive preview
    if (host.includes('drive.google.com')) {
      const fileMatch = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
      if (fileMatch?.[1]) {
        return {
          kind: 'gdrive',
          embedUrl: `https://drive.google.com/file/d/${fileMatch[1]}/preview`,
          originalUrl: trimmed,
        };
      }
    }

    // Direct MP4 / WebM / MOV URLs
    if (/\.(mp4|webm|m4v|mov)(\?.*)?$/i.test(parsed.pathname)) {
      return {
        kind: 'direct_video',
        embedUrl: trimmed,
        originalUrl: trimmed,
      };
    }

    // Attempt in-app embed for other HTTPS educational links
    if (parsed.protocol === 'https:') {
      return {
        kind: 'external',
        embedUrl: trimmed,
        originalUrl: trimmed,
      };
    }

    return { kind: 'external', originalUrl: trimmed };
  } catch {
    return { kind: 'external', originalUrl: trimmed };
  }
}

export function isLocalFileUrl(url: string): boolean {
  return url.startsWith('/uploads/') || url.startsWith('/assets/aistudio/');
}

export function getSuggestedFileName(material: LearningMaterial): string {
  if (material.fileName && material.fileName.trim()) {
    return material.fileName.trim();
  }
  const safeTitle = material.title
    .replace(/[^a-zA-Z0-9._ -]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 80);
  const ext = material.materialType === 'pdf' ? '.pdf' : '';
  return `${safeTitle || 'prime-ed-material'}${ext}`;
}

export function getMaterialDownloadUrl(material: LearningMaterial): string | null {
  if (material.materialType === 'video_link') {
    const parsed = parseVideoLink(material.url);
    if (parsed.kind === 'direct_video' && parsed.embedUrl) {
      return parsed.embedUrl;
    }
    if (parsed.kind === 'gdrive') {
      const match = material.url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
      if (match?.[1]) {
        return `https://drive.google.com/uc?export=download&id=${match[1]}`;
      }
    }
    return null;
  }

  if (isLocalFileUrl(material.url)) {
    const name = getSuggestedFileName(material);
    return `/api/download?url=${encodeURIComponent(material.url)}&name=${encodeURIComponent(name)}`;
  }

  return material.url;
}

export async function downloadMaterialFile(material: LearningMaterial): Promise<boolean> {
  const downloadHref = getMaterialDownloadUrl(material);
  const fileName = getSuggestedFileName(material);

  if (!downloadHref) {
    return false;
  }

  // Trigger attachment download in-app without leaving the PWA or opening external tabs
  if (isLocalFileUrl(material.url) && navigator.onLine) {
    const link = document.createElement('a');
    link.href = downloadHref;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    return true;
  }

  // Fallback for cached offline files or direct external media URLs (stays in-app via Blob)
  try {
    const response = await fetch(material.url);
    if (!response.ok) throw new Error('Fetch failed');
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
    return true;
  } catch {
    const link = document.createElement('a');
    link.href = downloadHref;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    return true;
  }
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatShortDate(ms: number): string {
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(ms));
}
