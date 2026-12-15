import React, { useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Headphones,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  NotebookPen,
  Sparkles,
  X,
} from 'lucide-react';
import { FOLDER_LABELS, MATERIAL_TYPE_LABELS } from '../data/catalog';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { LearningMaterial } from '../types';
import {
  downloadMaterialFile,
  formatFileSize,
  formatShortDate,
  getMaterialDownloadUrl,
  parseVideoLink,
} from '../utils/media';
import { InAppPdfViewer } from './InAppPdfViewer';

interface MaterialViewerModalProps {
  material: LearningMaterial;
  isBookmarked: boolean;
  isCompleted: boolean;
  onToggleBookmark: (id: string) => void;
  onToggleCompleted: (id: string) => void;
  onAskAiAboutMaterial: (material: LearningMaterial) => void;
  onClose: () => void;
}

export const MaterialViewerModal: React.FC<MaterialViewerModalProps> = ({
  material,
  isBookmarked,
  isCompleted,
  onToggleBookmark,
  onToggleCompleted,
  onAskAiAboutMaterial,
  onClose,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [imageError, setImageError] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showPersonalNotes, setShowPersonalNotes] = useState(false);
  const [savedNotes, setSavedNotes] = useLocalStorage<Record<string, string>>(
    'primeed_personal_notes_v1',
    {}
  );

  const personalNote = savedNotes[material.id] || '';
  const updatePersonalNote = (next: string) => {
    setSavedNotes((prev) => ({
      ...prev,
      [material.id]: next,
    }));
  };

  const handleSpeedChange = (rate: number) => {
    setPlaybackRate(rate);
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
  };

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadMaterialFile(material);
    } finally {
      setDownloading(false);
    }
  };

  const handleCopyLink = async (urlToCopy: string) => {
    try {
      await navigator.clipboard.writeText(urlToCopy);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      setCopiedLink(false);
    }
  };

  const parsedLink =
    material.materialType === 'video_link' ? parseVideoLink(material.url) : null;
  const downloadHref = getMaterialDownloadUrl(material);

  return (
    <div
      className={`fixed inset-0 z-50 flex justify-center bg-slate-950/75 backdrop-blur-sm ${
        isFullscreen ? 'items-stretch p-0' : 'items-end sm:items-center p-0 sm:p-4'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="viewer-modal-title"
    >
      <div
        className={`flex flex-col overflow-hidden border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900 dark:festive:border-emerald-900/60 dark:festive:bg-[#0B1B14] ${
          isFullscreen
            ? 'h-[100dvh] max-h-[100dvh] w-full rounded-none border-0'
            : 'max-h-[95dvh] sm:max-h-[92dvh] w-full sm:max-w-4xl rounded-t-3xl sm:rounded-2xl'
        }`}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-2 border-b border-slate-100 px-4 py-3 sm:px-6 sm:py-4 dark:border-slate-800 dark:festive:border-emerald-900/40 pt-safe">
          <div className="min-w-0">
            <h2
              id="viewer-modal-title"
              className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-white truncate"
            >
              {material.title}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {material.subject} · {material.lecturerName} · {FOLDER_LABELS[material.folder]} ·{' '}
              {MATERIAL_TYPE_LABELS[material.materialType]}
              {material.topic ? ` · ${material.topic}` : ''}
              {material.fileSize > 0 ? ` · ${formatFileSize(material.fileSize)}` : ''} ·{' '}
              {formatShortDate(material.createdAtMs)}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => setIsFullscreen((v) => !v)}
              aria-label={isFullscreen ? 'Exit fullscreen view' : 'Fullscreen view'}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close viewer"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Media Viewport */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-3 sm:p-6 space-y-4">
          {material.materialType === 'pdf' && (
            <InAppPdfViewer
              url={material.url}
              title={material.title}
              isFullscreen={isFullscreen}
              onToggleFullscreen={() => setIsFullscreen((v) => !v)}
              onDownload={handleDownload}
              downloading={downloading}
            />
          )}

          {material.materialType === 'image' && (
            <div className="space-y-3">
              <div className="flex items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100 p-2 dark:border-slate-800 dark:bg-slate-950">
                {!imageError ? (
                  <img
                    src={material.url}
                    alt={material.title}
                    referrerPolicy="no-referrer"
                    onError={() => setImageError(true)}
                    className="max-h-[60vh] w-auto rounded-lg object-contain"
                  />
                ) : (
                  <div className="flex h-64 w-full flex-col items-center justify-center gap-2 text-slate-500 dark:text-slate-400">
                    <ImageIcon className="h-8 w-8" />
                    <span className="text-sm font-medium">{material.title}</span>
                  </div>
                )}
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={downloading}
                  onClick={handleDownload}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-medium text-white hover:bg-blue-700 festive:bg-[#14532D] festive:hover:bg-[#166534]"
                >
                  <Download className="h-4 w-4" />
                  <span>{downloading ? 'Saving...' : 'Download image'}</span>
                </button>
              </div>
            </div>
          )}

          {material.materialType === 'audio' && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-950">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                  <Headphones className="h-6 w-6" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {material.fileName || material.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Audio lecture recording
                  </p>
                </div>
              </div>

              <audio
                ref={audioRef}
                controls
                preload="metadata"
                src={material.url}
                className="mt-5 w-full"
              />

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Speed:
                  </span>
                  {[1, 1.25, 1.5, 2].map((rate) => (
                    <button
                      key={rate}
                      type="button"
                      onClick={() => handleSpeedChange(rate)}
                      className={`min-h-[36px] rounded-lg px-2.5 text-xs font-mono font-medium transition-colors ${
                        playbackRate === rate
                          ? 'bg-slate-900 text-white dark:bg-blue-600'
                          : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                      }`}
                    >
                      {rate}x
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={downloading}
                  onClick={handleDownload}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-xs font-medium text-white hover:bg-blue-700 festive:bg-[#14532D] festive:hover:bg-[#166534]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{downloading ? 'Saving...' : 'Download audio'}</span>
                </button>
              </div>
            </div>
          )}

          {material.materialType === 'video' && (
            <div className="space-y-3">
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-black dark:border-slate-800">
                <video
                  controls
                  playsInline
                  preload="metadata"
                  src={material.url}
                  className={`w-full ${isFullscreen ? 'max-h-[74dvh]' : 'max-h-[60dvh]'}`}
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={downloading}
                  onClick={handleDownload}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-medium text-white hover:bg-blue-700 festive:bg-[#14532D] festive:hover:bg-[#166534]"
                >
                  <Download className="h-4 w-4" />
                  <span>{downloading ? 'Saving...' : 'Download video'}</span>
                </button>
              </div>
            </div>
          )}

          {material.materialType === 'video_link' && parsedLink && (
            <div className="space-y-3">
              {parsedLink.kind === 'direct_video' && parsedLink.embedUrl ? (
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-black dark:border-slate-800">
                  <video
                    controls
                    playsInline
                    preload="metadata"
                    src={parsedLink.embedUrl}
                    className={`w-full ${isFullscreen ? 'max-h-[74dvh]' : 'max-h-[60dvh]'}`}
                  />
                </div>
              ) : parsedLink.embedUrl ? (
                <div className="space-y-2">
                  <div
                    className={`w-full overflow-hidden rounded-xl border border-slate-200 bg-black dark:border-slate-800 ${
                      isFullscreen ? 'h-[70dvh]' : 'aspect-video'
                    }`}
                  >
                    <iframe
                      src={parsedLink.embedUrl}
                      title={material.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="h-full w-full"
                    />
                  </div>
                  {parsedLink.kind === 'external' && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Playing inside Prime Ed. If a website restricts embedded playback, copy the lesson link below.
                    </p>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center dark:border-slate-800 dark:bg-slate-950">
                  <p className="text-sm font-medium text-slate-900 dark:text-white">
                    Embedded Lesson Link
                  </p>
                  <p className="mt-1 break-all text-xs text-slate-500 dark:text-slate-400">
                    {parsedLink.originalUrl}
                  </p>
                </div>
              )}

              <div className="flex flex-wrap justify-end gap-2">
                {downloadHref && (
                  <button
                    type="button"
                    disabled={downloading}
                    onClick={handleDownload}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <Download className="h-4 w-4" />
                    <span>{downloading ? 'Saving...' : 'Download video'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleCopyLink(parsedLink.originalUrl)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  {copiedLink ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                  <span>{copiedLink ? 'Link Copied' : 'Copy Link'}</span>
                </button>
              </div>
            </div>
          )}

          {material.description && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
              <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Lecturer Notes
              </h3>
              <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                {material.description}
              </p>
            </div>
          )}

          {/* Student Personal Study Notes */}
          {showPersonalNotes && (
            <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-4 dark:border-amber-900/50 dark:bg-amber-950/20">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="personal-lesson-note"
                  className="text-xs font-semibold text-slate-800 dark:text-amber-200"
                >
                  My Personal Study Notes (saved on this device)
                </label>
                {personalNote.length > 0 && (
                  <span className="text-[11px] font-mono text-slate-500">
                    {personalNote.length} chars
                  </span>
                )}
              </div>
              <textarea
                id="personal-lesson-note"
                rows={3}
                value={personalNote}
                onChange={(e) => updatePersonalNote(e.target.value)}
                placeholder="Write key formulas, page numbers, or revision reminders for this lesson..."
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-3 sm:px-6 dark:border-slate-800 pb-safe dark:festive:border-emerald-900/40">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleBookmark(material.id)}
              className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors ${
                isBookmarked
                  ? 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-300'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              <Bookmark className={`h-3.5 w-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
              <span>{isBookmarked ? 'Saved' : 'Save'}</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleCompleted(material.id)}
              className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors ${
                isCompleted
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{isCompleted ? 'Completed' : 'Complete'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowPersonalNotes((v) => !v)}
              className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors ${
                showPersonalNotes || personalNote.trim().length > 0
                  ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              <NotebookPen className="h-3.5 w-3.5" />
              <span>My Notes</span>
            </button>

            <button
              type="button"
              onClick={() => onAskAiAboutMaterial(material)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Ask AI</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] rounded-xl bg-slate-100 px-4 text-xs font-medium text-slate-800 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
