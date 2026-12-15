import React, { useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Download,
  FileText,
  Headphones,
  Image as ImageIcon,
  Link2,
  Pencil,
  Play,
  Trash2,
  Video,
} from 'lucide-react';
import { FOLDER_LABELS, MATERIAL_TYPE_LABELS } from '../data/catalog';
import { LearningMaterial, MaterialType } from '../types';
import {
  downloadMaterialFile,
  formatFileSize,
  formatShortDate,
  getMaterialDownloadUrl,
} from '../utils/media';

interface MaterialCardProps {
  material: LearningMaterial;
  isBookmarked: boolean;
  isCompleted: boolean;
  canEdit: boolean;
  onOpen: (material: LearningMaterial) => void;
  onEdit: (material: LearningMaterial) => void;
  onToggleBookmark: (materialId: string) => void;
  onToggleCompleted: (materialId: string) => void;
  onDelete: (material: LearningMaterial) => Promise<void>;
}

function getTypeIcon(type: MaterialType) {
  switch (type) {
    case 'pdf':
      return FileText;
    case 'image':
      return ImageIcon;
    case 'audio':
      return Headphones;
    case 'video':
      return Video;
    case 'video_link':
      return Link2;
  }
}

function getTypeColorClass(type: MaterialType) {
  switch (type) {
    case 'pdf':
      return 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-400';
    case 'image':
      return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400';
    case 'audio':
      return 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400';
    case 'video':
      return 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-400';
    case 'video_link':
      return 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-400';
  }
}

export const MaterialCard: React.FC<MaterialCardProps> = ({
  material,
  isBookmarked,
  isCompleted,
  canEdit,
  onOpen,
  onEdit,
  onToggleBookmark,
  onToggleCompleted,
  onDelete,
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const Icon = getTypeIcon(material.materialType);
  const canDownload = Boolean(getMaterialDownloadUrl(material));

  const handleConfirmDelete = async () => {
    setDeleting(true);
    try {
      await onDelete(material);
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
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

  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700 festive:border-stone-200/90 festive:hover:border-emerald-700/40 dark:festive:border-emerald-900/50 dark:festive:bg-[#0D2118]">
      <div>
        <div className="flex items-start gap-3.5">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${getTypeColorClass(
              material.materialType
            )}`}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>

          <div className="min-w-0 flex-1">
            <button
              type="button"
              onClick={() => onOpen(material)}
              className="text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 rounded-md"
            >
              <h3 className="font-display text-base font-semibold leading-snug text-slate-900 group-hover:text-blue-600 dark:text-white dark:group-hover:text-blue-400 festive:group-hover:text-emerald-800 dark:festive:group-hover:text-amber-300">
                {material.title}
              </h3>
            </button>

            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                {material.lecturerName}
              </span>
              <span aria-hidden="true">·</span>
              <span>{material.subject}</span>
              <span aria-hidden="true">·</span>
              <span>{FOLDER_LABELS[material.folder]}</span>
              <span aria-hidden="true">·</span>
              <span>{MATERIAL_TYPE_LABELS[material.materialType]}</span>
              {material.topic && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{material.topic}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {material.description && (
          <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {material.description}
          </p>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800 dark:festive:border-emerald-900/40">
        <div className="flex items-center gap-2 text-xs text-slate-400 dark:text-slate-500">
          <span className="font-mono tabular-nums">
            {formatShortDate(material.createdAtMs)}
          </span>
          {material.fileSize > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {formatFileSize(material.fileSize)}
              </span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => onToggleBookmark(material.id)}
            aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark material'}
            className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl transition-colors ${
              isBookmarked
                ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400 festive:bg-amber-50 festive:text-amber-700 dark:festive:bg-amber-950/50 dark:festive:text-amber-300'
                : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-300'
            }`}
          >
            <Bookmark className={`h-4 w-4 ${isBookmarked ? 'fill-current' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => onToggleCompleted(material.id)}
            aria-label={isCompleted ? 'Mark as unread' : 'Mark as completed'}
            className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl transition-colors ${
              isCompleted
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
                : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-300'
            }`}
          >
            <CheckCircle2 className="h-4 w-4" />
          </button>

          {canDownload && (
            <button
              type="button"
              disabled={downloading}
              onClick={handleDownload}
              aria-label={`Download ${material.title}`}
              title="Download file"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white festive:text-emerald-800 dark:festive:text-emerald-300"
            >
              <Download className="h-4 w-4" />
            </button>
          )}

          {canEdit && !confirmDelete && (
            <>
              <button
                type="button"
                onClick={() => onEdit(material)}
                aria-label={`Edit ${material.title}`}
                title="Edit material"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <Pencil className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                aria-label={`Delete ${material.title}`}
                title="Delete material"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:text-slate-500 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </>
          )}

          {canEdit && confirmDelete && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="min-h-[38px] rounded-lg bg-rose-600 px-2.5 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-50 whitespace-nowrap"
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDelete(false)}
                className="min-h-[38px] rounded-lg px-2 text-xs font-medium text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => onOpen(material)}
            className="ml-1 inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-700 festive:bg-[#14532D] festive:hover:bg-[#166534] dark:festive:bg-red-700 dark:festive:hover:bg-red-600 whitespace-nowrap shrink-0"
          >
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span>Open</span>
          </button>
        </div>
      </div>
    </article>
  );
};
