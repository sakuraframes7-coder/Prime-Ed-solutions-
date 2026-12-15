import React, { useMemo, useState } from 'react';
import { Save, X } from 'lucide-react';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  getLecturersBySubject,
  getPastPaperFolderBySubject,
  PAST_PAPER_FOLDERS,
} from '../data/catalog';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { LearningMaterial, MaterialFolder, SubjectName } from '../types';

interface EditMaterialModalProps {
  material: LearningMaterial;
  onClose: () => void;
}

export const EditMaterialModal: React.FC<EditMaterialModalProps> = ({
  material,
  onClose,
}) => {
  const [destination, setDestination] = useState<'lecturer' | 'past_papers'>(
    material.folder === 'past_papers' ? 'past_papers' : 'lecturer'
  );
  const [lecturerSubject, setLecturerSubject] = useState<'Economics' | 'Accounting'>(
    material.subject === 'Accounting' ? 'Accounting' : 'Economics'
  );
  const lecturersForSubject = useMemo(
    () => getLecturersBySubject(lecturerSubject),
    [lecturerSubject]
  );

  const [lecturerId, setLecturerId] = useState<string>(() => {
    if (lecturersForSubject.some((l) => l.id === material.lecturerId)) {
      return material.lecturerId;
    }
    return lecturersForSubject[0].id;
  });
  const [lecturerFolder, setLecturerFolder] = useState<'theory' | 'revision'>(
    material.folder === 'revision' ? 'revision' : 'theory'
  );
  const [pastPaperSubject, setPastPaperSubject] = useState<SubjectName>(material.subject);

  const [title, setTitle] = useState(material.title);
  const [topic, setTopic] = useState(material.topic);
  const [description, setDescription] = useState(material.description);
  const [videoUrl, setVideoUrl] = useState(material.url);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleLecturerSubjectChange = (nextSubject: 'Economics' | 'Accounting') => {
    setLecturerSubject(nextSubject);
    const list = getLecturersBySubject(nextSubject);
    if (list.length > 0) {
      setLecturerId(list[0].id);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const currentUser = auth.currentUser;
    if (!currentUser) {
      setErrorMsg('You must be signed in with edit access.');
      return;
    }

    const trimmedTitle = title.trim().slice(0, 160);
    if (!trimmedTitle) {
      setErrorMsg('Please enter a title.');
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
      const chosen = lecturersForSubject.find((l) => l.id === lecturerId);
      if (!chosen) {
        setErrorMsg('Please select a valid lecturer.');
        return;
      }
      finalSubject = lecturerSubject;
      finalFolder = lecturerFolder;
      finalLecturerId = chosen.id;
      finalLecturerName = chosen.name.slice(0, 80);
    }

    setSaving(true);
    try {
      if (material.isBuiltIn) {
        const overrideRef = doc(db, 'material_overrides', material.id);
        try {
          await setDoc(overrideRef, {
            materialId: material.id,
            deleted: false,
            title: trimmedTitle,
            description: description.trim().slice(0, 1000),
            subject: finalSubject,
            folder: finalFolder,
            lecturerId: finalLecturerId,
            lecturerName: finalLecturerName,
            topic: topic.trim().slice(0, 100),
            updatedBy: currentUser.uid,
            updatedAt: serverTimestamp(),
          });
        } catch (fsErr) {
          handleFirestoreError(fsErr, OperationType.WRITE, `material_overrides/${material.id}`);
        }
      } else {
        let finalUrl = material.url;
        if (material.materialType === 'video_link') {
          const trimmedUrl = videoUrl.trim().slice(0, 1000);
          if (!/^https?:\/\/.+/i.test(trimmedUrl)) {
            throw new Error('Please enter a valid video URL starting with https:// or http://.');
          }
          finalUrl = trimmedUrl;
        }

        const docRef = doc(db, 'materials', material.id);
        try {
          await updateDoc(docRef, {
            title: trimmedTitle,
            description: description.trim().slice(0, 1000),
            subject: finalSubject,
            folder: finalFolder,
            lecturerId: finalLecturerId,
            lecturerName: finalLecturerName,
            materialType: material.materialType,
            url: finalUrl,
            fileName: material.fileName,
            fileSize: material.fileSize,
            mimeType: material.mimeType,
            topic: topic.trim().slice(0, 100),
            updatedAt: serverTimestamp(),
          });
        } catch (fsErr) {
          handleFirestoreError(fsErr, OperationType.UPDATE, `materials/${material.id}`);
        }
      }

      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save changes.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/65 p-0 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-modal-title"
    >
      <div className="max-h-[92vh] w-full sm:max-w-lg overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden dark:bg-slate-700" />
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="edit-modal-title"
              className="font-display text-lg font-semibold text-slate-900 dark:text-white"
            >
              Edit Material Details
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Update title, folder placement, topic, or notes.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close edit modal"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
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
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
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
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    {lecturersForSubject.map((lecturer) => (
                      <option key={lecturer.id} value={lecturer.id}>
                        {lecturer.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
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
          ) : (
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Past Papers Folder
              </label>
              <select
                value={pastPaperSubject}
                onChange={(e) => setPastPaperSubject(e.target.value as SubjectName)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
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
              Title
            </label>
            <input
              type="text"
              required
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Topic / Unit
            </label>
            <input
              type="text"
              maxLength={100}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          {!material.isBuiltIn && material.materialType === 'video_link' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Video Link URL
              </label>
              <input
                type="url"
                required
                maxLength={1000}
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-mono text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Notes for Students
            </label>
            <textarea
              rows={3}
              maxLength={1000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          {errorMsg && (
            <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
              {errorMsg}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="min-h-[44px] rounded-xl px-4 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              <span>{saving ? 'Saving...' : 'Save changes'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
