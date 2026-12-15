import React, { useMemo, useState } from 'react';
import { Upload, X } from 'lucide-react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import {
  getLecturersBySubject,
  getPastPaperFolderBySubject,
  PAST_PAPER_FOLDERS,
} from '../data/catalog';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { MaterialFolder, MaterialType, SubjectName } from '../types';

interface UploadMaterialModalProps {
  defaultDestination?: 'lecturer' | 'past_papers';
  defaultSubject?: SubjectName;
  defaultLecturerId?: string;
  defaultFolder?: MaterialFolder;
  onClose: () => void;
}

const ACCEPT_BY_TYPE: Record<Exclude<MaterialType, 'video_link'>, string> = {
  pdf: 'application/pdf,.pdf',
  image: 'image/*',
  audio: 'audio/*',
  video: 'video/*',
};

export const UploadMaterialModal: React.FC<UploadMaterialModalProps> = ({
  defaultDestination = 'lecturer',
  defaultSubject = 'Economics',
  defaultLecturerId,
  defaultFolder = 'theory',
  onClose,
}) => {
  const [destination, setDestination] = useState<'lecturer' | 'past_papers'>(defaultDestination);

  const initialLecturerSubject: 'Economics' | 'Accounting' =
    defaultSubject === 'Accounting' ? 'Accounting' : 'Economics';

  const [lecturerSubject, setLecturerSubject] = useState<'Economics' | 'Accounting'>(
    initialLecturerSubject
  );
  const lecturersForSubject = useMemo(
    () => getLecturersBySubject(lecturerSubject),
    [lecturerSubject]
  );

  const [lecturerId, setLecturerId] = useState<string>(() => {
    if (
      defaultLecturerId &&
      getLecturersBySubject(initialLecturerSubject).some((l) => l.id === defaultLecturerId)
    ) {
      return defaultLecturerId;
    }
    return getLecturersBySubject(initialLecturerSubject)[0].id;
  });

  const [lecturerFolder, setLecturerFolder] = useState<'theory' | 'revision'>(
    defaultFolder === 'revision' ? 'revision' : 'theory'
  );

  const [pastPaperSubject, setPastPaperSubject] = useState<SubjectName>(defaultSubject);

  const [materialType, setMaterialType] = useState<MaterialType>('pdf');
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('');
  const [description, setDescription] = useState('');
  const [videoLinkUrl, setVideoLinkUrl] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleLecturerSubjectChange = (nextSubject: 'Economics' | 'Accounting') => {
    setLecturerSubject(nextSubject);
    const list = getLecturersBySubject(nextSubject);
    if (list.length > 0) {
      setLecturerId(list[0].id);
    }
  };

  const handleTypeChange = (nextType: MaterialType) => {
    setMaterialType(nextType);
    setSelectedFile(null);
    setErrorMsg('');
  };

  const uploadFileToServer = async (
    file: File,
    idToken: string
  ): Promise<{ url: string; fileName: string; fileSize: number; mimeType: string }> => {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      const formData = new FormData();
      formData.append('file', file);

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          setUploadProgress(Math.round((event.loaded / event.total) * 100));
        }
      };

      xhr.onload = () => {
        try {
          const parsed = JSON.parse(xhr.responseText) as {
            url?: string;
            fileName?: string;
            fileSize?: number;
            mimeType?: string;
            error?: string;
          };
          if (xhr.status >= 200 && xhr.status < 300 && parsed.url) {
            resolve({
              url: parsed.url,
              fileName: parsed.fileName || file.name,
              fileSize: parsed.fileSize ?? file.size,
              mimeType: parsed.mimeType || file.type || 'application/octet-stream',
            });
          } else {
            reject(new Error(parsed.error || 'File upload failed.'));
          }
        } catch {
          reject(new Error('Unexpected upload response from server.'));
        }
      };

      xhr.onerror = () => reject(new Error('Network error while uploading file.'));

      xhr.open('POST', '/api/upload');
      xhr.setRequestHeader('Authorization', `Bearer ${idToken}`);
      xhr.send(formData);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const currentUser = auth.currentUser;
    if (!currentUser) {
      setErrorMsg('You must be signed in with upload access.');
      return;
    }

    const trimmedTitle = title.trim().slice(0, 160);
    if (!trimmedTitle) {
      setErrorMsg('Please enter a title for this material.');
      return;
    }

    let finalSubject: SubjectName;
    let finalFolder: MaterialFolder;
    let finalLecturerId: string;
    let finalLecturerName: string;

    if (destination === 'past_papers') {
      const ppFolder = getPastPaperFolderBySubject(pastPaperSubject);
      if (!ppFolder) {
        setErrorMsg('Please select a valid Past Papers folder.');
        return;
      }
      finalSubject = ppFolder.subject;
      finalFolder = 'past_papers';
      finalLecturerId = ppFolder.id;
      finalLecturerName = 'Past Papers';
    } else {
      const chosenLecturer = lecturersForSubject.find((l) => l.id === lecturerId);
      if (!chosenLecturer) {
        setErrorMsg('Please select a valid lecturer.');
        return;
      }
      finalSubject = lecturerSubject;
      finalFolder = lecturerFolder;
      finalLecturerId = chosenLecturer.id;
      finalLecturerName = chosenLecturer.name.slice(0, 80);
    }

    let finalUrl = '';
    let finalFileName = '';
    let finalFileSize = 0;
    let finalMimeType = '';

    setSubmitting(true);
    setUploadProgress(0);

    try {
      if (materialType === 'video_link') {
        const trimmedUrl = videoLinkUrl.trim().slice(0, 1000);
        if (!/^https?:\/\/.+/i.test(trimmedUrl)) {
          throw new Error('Please enter a valid video URL starting with https:// or http://.');
        }
        finalUrl = trimmedUrl;
        finalMimeType = 'text/url';
      } else {
        if (!selectedFile) {
          throw new Error('Please choose a file to upload.');
        }
        const idToken = await currentUser.getIdToken();
        const uploaded = await uploadFileToServer(selectedFile, idToken);
        finalUrl = uploaded.url.slice(0, 1000);
        finalFileName = uploaded.fileName.slice(0, 200);
        finalFileSize = uploaded.fileSize;
        finalMimeType = uploaded.mimeType.slice(0, 120);
      }

      const payload = {
        title: trimmedTitle,
        description: description.trim().slice(0, 1000),
        subject: finalSubject,
        folder: finalFolder,
        lecturerId: finalLecturerId,
        lecturerName: finalLecturerName,
        materialType,
        url: finalUrl,
        fileName: finalFileName,
        fileSize: finalFileSize,
        mimeType: finalMimeType,
        topic: topic.trim().slice(0, 100),
        uploadedBy: currentUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      try {
        await addDoc(collection(db, 'materials'), payload);
      } catch (fsErr) {
        handleFirestoreError(fsErr, OperationType.CREATE, 'materials');
      }

      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to upload material.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/65 p-0 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-modal-title"
    >
      <div className="max-h-[92vh] w-full sm:max-w-lg overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden dark:bg-slate-700" />
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="upload-modal-title"
              className="font-display text-lg font-semibold text-slate-900 dark:text-white"
            >
              Upload Learning Material
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Publish PDFs, images, audio, videos, or video links into a folder.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close upload modal"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Destination Switcher */}
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Destination Section
            </label>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setDestination('lecturer')}
                className={`min-h-[38px] rounded-lg px-3 text-xs font-medium transition-colors ${
                  destination === 'lecturer'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                }`}
              >
                Lecturer Folder
              </button>
              <button
                type="button"
                onClick={() => setDestination('past_papers')}
                className={`min-h-[38px] rounded-lg px-3 text-xs font-medium transition-colors ${
                  destination === 'past_papers'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                }`}
              >
                Past Papers
              </button>
            </div>
          </div>

          {destination === 'lecturer' ? (
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Subject
                  </label>
                  <select
                    value={lecturerSubject}
                    onChange={(e) =>
                      handleLecturerSubjectChange(e.target.value as 'Economics' | 'Accounting')
                    }
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    <option value="Economics">Economics</option>
                    <option value="Accounting">Accounting</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Lecturer
                  </label>
                  <select
                    value={lecturerId}
                    onChange={(e) => setLecturerId(e.target.value)}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    {lecturersForSubject.map((lecturer) => (
                      <option key={lecturer.id} value={lecturer.id}>
                        {lecturer.name}
                        {lecturer.tagline ? ` (${lecturer.tagline})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Lecturer Folder
                </label>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  {(['theory', 'revision'] as const).map((folderId) => (
                    <button
                      key={folderId}
                      type="button"
                      onClick={() => setLecturerFolder(folderId)}
                      className={`min-h-[42px] rounded-xl border px-3 text-xs font-medium capitalize transition-colors ${
                        lecturerFolder === folderId
                          ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-300'
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400'
                      }`}
                    >
                      {folderId}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Past Papers Folder
              </label>
              <select
                value={pastPaperSubject}
                onChange={(e) => setPastPaperSubject(e.target.value as SubjectName)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                {PAST_PAPER_FOLDERS.map((folder) => (
                  <option key={folder.id} value={folder.subject}>
                    {folder.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Material Format
            </label>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5 sm:grid-cols-5">
              {(
                [
                  { id: 'pdf', label: 'PDF' },
                  { id: 'image', label: 'Image' },
                  { id: 'audio', label: 'Audio' },
                  { id: 'video', label: 'Video' },
                  { id: 'video_link', label: 'Link' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleTypeChange(item.id)}
                  className={`min-h-[40px] rounded-xl border px-2 text-xs font-medium transition-colors ${
                    materialType === item.id
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-300'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Title
            </label>
            <input
              type="text"
              required
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., 2024 A/L Economics Paper 1 & Marking Scheme"
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Topic / Year (optional)
            </label>
            <input
              type="text"
              maxLength={100}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., Unit 2 · 2024 Paper · ACCA F3"
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          {materialType === 'video_link' ? (
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Video URL (YouTube, Vimeo, Google Drive, or direct MP4)
              </label>
              <input
                type="url"
                required
                maxLength={1000}
                value={videoLinkUrl}
                onChange={(e) => setVideoLinkUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          ) : (
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Select {materialType.toUpperCase()} File (max 150 MB)
              </label>
              <label className="mt-1.5 flex min-h-[96px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-center transition-colors hover:border-blue-500 hover:bg-blue-50/40 dark:border-slate-700 dark:bg-slate-950 dark:hover:border-blue-500">
                <Upload className="h-5 w-5 text-slate-400" aria-hidden="true" />
                <span className="mt-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                  {selectedFile ? selectedFile.name : 'Tap to choose file from device'}
                </span>
                {selectedFile && (
                  <span className="mt-0.5 text-[11px] font-mono text-slate-500">
                    {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                  </span>
                )}
                <input
                  type="file"
                  accept={ACCEPT_BY_TYPE[materialType]}
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </label>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Notes for Students (optional)
            </label>
            <textarea
              rows={3}
              maxLength={1000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Key instructions or summary for students..."
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          {submitting && materialType !== 'video_link' && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-medium text-slate-600 dark:text-slate-400">
                <span>Uploading file...</span>
                <span className="font-mono tabular-nums">{uploadProgress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full bg-blue-600 transition-all duration-150"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          {errorMsg && (
            <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
              {errorMsg}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="min-h-[44px] rounded-xl px-4 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
            >
              <span>{submitting ? 'Publishing...' : 'Publish material'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
