import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Bookmark,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Folder,
  FolderOpen,
  GraduationCap,
  LogIn,
  Moon,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
} from 'firebase/firestore';
import { AiTutorView } from './components/AiTutorView';
import { ChristmasSeasonBanner, ChristmasSnowOverlay } from './components/ChristmasDecor';
import { EditMaterialModal } from './components/EditMaterialModal';
import { InstallGuideView } from './components/InstallGuideView';
import { MaterialCard } from './components/MaterialCard';
import { MaterialViewerModal } from './components/MaterialViewerModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { UploadMaterialModal } from './components/UploadMaterialModal';
import {
  BUILT_IN_MATERIALS,
  getLecturerById,
  getLecturersBySubject,
  LECTURER_SUBFOLDERS,
  LECTURERS,
  PAST_PAPER_FOLDERS,
  SUBJECTS,
} from './data/catalog';
import { useLocalStorage } from './hooks/useLocalStorage';
import {
  ADMIN_EMAIL,
  auth,
  db,
  emailToGrantId,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutAccount,
} from './lib/firebase';
import {
  AppSection,
  LearningMaterial,
  LecturerInfo,
  MaterialFolder,
  MaterialOverride,
  MaterialType,
  SeasonThemePreference,
  SubjectName,
  ThemePreference,
} from './types';
import { downloadMaterialFile, getMaterialDownloadUrl } from './utils/media';

interface GuestBookmarkState {
  bookmarkedIds: string[];
  completedIds: string[];
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

function getInitialFilters(): {
  section: AppSection;
  subject: 'All' | 'Economics' | 'Accounting';
} {
  if (typeof window === 'undefined') {
    return { section: 'library', subject: 'All' };
  }
  const params = new URLSearchParams(window.location.search);
  const view = params.get('view');
  const subjectParam = params.get('subject');
  if (view === 'past-papers') return { section: 'past_papers', subject: 'All' };
  if (view === 'saved') return { section: 'saved', subject: 'All' };
  if (view === 'ai') return { section: 'ai_tutor', subject: 'All' };
  if (subjectParam === 'Economics' || subjectParam === 'Accounting') {
    return { section: 'library', subject: subjectParam };
  }
  return { section: 'library', subject: 'All' };
}

export default function App() {
  const initial = useMemo(() => getInitialFilters(), []);
  const [section, setSection] = useState<AppSection>(initial.section);
  const [selectedSubject, setSelectedSubject] = useState<'All' | 'Economics' | 'Accounting'>(
    initial.subject
  );
  const [selectedLecturerId, setSelectedLecturerId] = useState<string>('all');
  const [selectedLecturerFolder, setSelectedLecturerFolder] = useState<
    'none' | 'theory' | 'revision'
  >('none');
  const [selectedPastPaperSubject, setSelectedPastPaperSubject] = useState<
    'All' | SubjectName
  >('All');

  const [selectedType, setSelectedType] = useState<'all' | MaterialType>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [hasAdminDoc, setHasAdminDoc] = useState(false);
  const [hasAccessGrant, setHasAccessGrant] = useState(false);
  const [authError, setAuthError] = useState('');

  const [cachedMaterials, setCachedMaterials] = useLocalStorage<LearningMaterial[]>(
    'primeed_materials_cache_v1',
    []
  );
  const [materials, setMaterials] = useState<LearningMaterial[]>(cachedMaterials);
  const [overrides, setOverrides] = useState<Record<string, MaterialOverride>>({});
  const [materialsLoading, setMaterialsLoading] = useState(true);

  const [guestState, setGuestState] = useLocalStorage<GuestBookmarkState>(
    'primeed_guest_bookmarks_v1',
    { bookmarkedIds: [], completedIds: [] }
  );
  const [cloudBookmarks, setCloudBookmarks] = useState<Record<string, { completed: boolean }>>({});
  const [recentMaterialIds, setRecentMaterialIds] = useLocalStorage<string[]>(
    'primeed_recent_ids_v1',
    []
  );

  const [theme, setTheme] = useLocalStorage<ThemePreference>('primeed_theme_v1', 'system');
  const [seasonTheme, setSeasonTheme] = useLocalStorage<SeasonThemePreference>(
    'primeed_season_theme_dec2026',
    'christmas'
  );
  const [holidayBannerDismissed, setHolidayBannerDismissed] = useLocalStorage<boolean>(
    'primeed_xmas_banner_dismissed_v1',
    false
  );

  const [activeViewer, setActiveViewer] = useState<LearningMaterial | null>(null);
  const [editingMaterial, setEditingMaterial] = useState<LearningMaterial | null>(null);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [aiContextMaterial, setAiContextMaterial] = useState<LearningMaterial | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const isPrimaryOwner = Boolean(
    user &&
      user.emailVerified &&
      user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );

  const canEdit = Boolean(
    user && user.emailVerified && (isPrimaryOwner || hasAdminDoc || hasAccessGrant)
  );

  // Sync light/dark and Christmas seasonal theme to document root
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const applyTheme = () => {
      const isDark = theme === 'dark' || (theme === 'system' && media.matches);
      const isFestive = seasonTheme === 'christmas';
      document.documentElement.classList.toggle('dark', isDark);
      document.documentElement.classList.toggle('festive', isFestive);
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) {
        if (isFestive) {
          metaTheme.setAttribute('content', isDark ? '#07130E' : '#0F3D26');
        } else {
          metaTheme.setAttribute('content', isDark ? '#0B1120' : '#F8FAFC');
        }
      }
    };
    applyTheme();
    media.addEventListener('change', applyTheme);
    return () => media.removeEventListener('change', applyTheme);
  }, [theme, seasonTheme]);

  // Desktop keyboard shortcuts (Esc to close modals, Ctrl+K / '/' to focus search)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeViewer) setActiveViewer(null);
        else if (editingMaterial) setEditingMaterial(null);
        else if (showUploadModal) setShowUploadModal(false);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        if (searchInputRef.current) {
          e.preventDefault();
          searchInputRef.current.focus();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeViewer, editingMaterial, showUploadModal]);

  const toggleQuickTheme = () => {
    const isCurrentlyDark = document.documentElement.classList.contains('dark');
    setTheme(isCurrentlyDark ? 'light' : 'dark');
  };

  // Auth listener + access grant subscription
  useEffect(() => {
    let grantUnsub: (() => void) | null = null;

    const authUnsub = onAuthStateChanged(auth, async (nextUser) => {
      if (grantUnsub) {
        grantUnsub();
        grantUnsub = null;
      }

      setUser(nextUser);
      setHasAdminDoc(false);
      setHasAccessGrant(false);
      setAuthReady(true);

      if (
        nextUser &&
        nextUser.emailVerified &&
        nextUser.email &&
        nextUser.email.toLowerCase() !== ADMIN_EMAIL.toLowerCase()
      ) {
        try {
          const adminSnap = await getDoc(doc(db, 'admins', nextUser.uid));
          setHasAdminDoc(adminSnap.exists());
        } catch {
          setHasAdminDoc(false);
        }

        const grantId = emailToGrantId(nextUser.email);
        grantUnsub = onSnapshot(
          doc(db, 'access_grants', grantId),
          (snap) => {
            if (snap.exists()) {
              const data = snap.data();
              setHasAccessGrant(
                typeof data.email === 'string' &&
                  data.email.toLowerCase() === nextUser.email?.toLowerCase()
              );
            } else {
              setHasAccessGrant(false);
            }
          },
          () => {
            setHasAccessGrant(false);
          }
        );
      }
    });

    return () => {
      authUnsub();
      if (grantUnsub) grantUnsub();
    };
  }, []);

  // Firestore materials listener
  useEffect(() => {
    const q = query(
      collection(db, 'materials'),
      where('subject', 'in', ['Economics', 'Accounting', 'Business Studies']),
      limit(150)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: LearningMaterial[] = snapshot.docs.map((d) => {
          const data = d.data();
          const rawFolder = data.folder;
          const folder: MaterialFolder =
            rawFolder === 'revision' || rawFolder === 'past_papers' ? rawFolder : 'theory';
          const rawSubject = data.subject;
          const subject: SubjectName =
            rawSubject === 'Accounting'
              ? 'Accounting'
              : rawSubject === 'Business Studies'
              ? 'Business Studies'
              : 'Economics';

          return {
            id: d.id,
            title: String(data.title || ''),
            description: String(data.description || ''),
            subject,
            folder,
            lecturerId: String(data.lecturerId || ''),
            lecturerName: String(data.lecturerName || ''),
            materialType: (data.materialType || 'pdf') as MaterialType,
            url: String(data.url || ''),
            fileName: String(data.fileName || ''),
            fileSize: typeof data.fileSize === 'number' ? data.fileSize : 0,
            mimeType: String(data.mimeType || ''),
            topic: String(data.topic || ''),
            uploadedBy: String(data.uploadedBy || ''),
            createdAtMs: toMillis(data.createdAt),
            updatedAtMs: toMillis(data.updatedAt),
          };
        });
        list.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setMaterials(list);
        setCachedMaterials(list);
        setMaterialsLoading(false);
      },
      (error) => {
        setMaterialsLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'materials');
      }
    );

    return unsubscribe;
  }, [setCachedMaterials]);

  // Firestore material_overrides listener (for edits/deletes of built-in materials)
  useEffect(() => {
    const q = query(
      collection(db, 'material_overrides'),
      where('subject', 'in', ['Economics', 'Accounting', 'Business Studies']),
      limit(150)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const next: Record<string, MaterialOverride> = {};
        snapshot.docs.forEach((d) => {
          const data = d.data();
          const rawFolder = data.folder;
          const folder: MaterialFolder =
            rawFolder === 'revision' || rawFolder === 'past_papers' ? rawFolder : 'theory';
          const rawSubject = data.subject;
          const subject: SubjectName =
            rawSubject === 'Accounting'
              ? 'Accounting'
              : rawSubject === 'Business Studies'
              ? 'Business Studies'
              : 'Economics';

          next[d.id] = {
            materialId: String(data.materialId || d.id),
            deleted: Boolean(data.deleted),
            title: String(data.title || ''),
            description: String(data.description || ''),
            subject,
            folder,
            lecturerId: String(data.lecturerId || ''),
            lecturerName: String(data.lecturerName || ''),
            topic: String(data.topic || ''),
            updatedBy: String(data.updatedBy || ''),
            updatedAtMs: toMillis(data.updatedAt),
          };
        });
        setOverrides(next);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'material_overrides');
      }
    );

    return unsubscribe;
  }, []);

  // Signed-in student bookmarks listener
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setCloudBookmarks({});
      return;
    }

    const path = `users/${user.uid}/bookmarks`;
    const q = query(collection(db, path), where('userId', '==', user.uid), limit(150));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const next: Record<string, { completed: boolean }> = {};
        snapshot.docs.forEach((d) => {
          const data = d.data();
          next[d.id] = { completed: Boolean(data.completed) };
        });
        setCloudBookmarks(next);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );

    return unsubscribe;
  }, [authReady, user]);

  const handleSignIn = async () => {
    setAuthError('');
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in was cancelled or failed.');
    }
  };

  const handleSignOut = async () => {
    setAuthError('');
    await signOutAccount();
  };

  const isBookmarked = (materialId: string): boolean => {
    if (user?.emailVerified) return materialId in cloudBookmarks;
    return guestState.bookmarkedIds.includes(materialId);
  };

  const isCompleted = (materialId: string): boolean => {
    if (user?.emailVerified) return Boolean(cloudBookmarks[materialId]?.completed);
    return guestState.completedIds.includes(materialId);
  };

  const handleOpenMaterial = (material: LearningMaterial) => {
    setActiveViewer(material);
    setRecentMaterialIds((prev) =>
      [material.id, ...prev.filter((id) => id !== material.id)].slice(0, 4)
    );
  };

  const handleToggleBookmark = async (materialId: string) => {
    if (user?.emailVerified) {
      const path = `users/${user.uid}/bookmarks`;
      const ref = doc(db, path, materialId);
      const currentlyBookmarked = materialId in cloudBookmarks;
      try {
        if (currentlyBookmarked) {
          await deleteDoc(ref);
        } else {
          await setDoc(ref, {
            materialId,
            userId: user.uid,
            completed: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `${path}/${materialId}`);
      }
      return;
    }

    setGuestState((prev) => {
      const exists = prev.bookmarkedIds.includes(materialId);
      return {
        ...prev,
        bookmarkedIds: exists
          ? prev.bookmarkedIds.filter((id) => id !== materialId)
          : [materialId, ...prev.bookmarkedIds],
      };
    });
  };

  const handleToggleCompleted = async (materialId: string) => {
    if (user?.emailVerified) {
      const path = `users/${user.uid}/bookmarks`;
      const ref = doc(db, path, materialId);
      const exists = materialId in cloudBookmarks;
      const nextCompleted = !cloudBookmarks[materialId]?.completed;
      try {
        if (exists) {
          await setDoc(
            ref,
            {
              completed: nextCompleted,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
        } else {
          await setDoc(ref, {
            materialId,
            userId: user.uid,
            completed: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `${path}/${materialId}`);
      }
      return;
    }

    setGuestState((prev) => {
      const exists = prev.completedIds.includes(materialId);
      return {
        ...prev,
        completedIds: exists
          ? prev.completedIds.filter((id) => id !== materialId)
          : [materialId, ...prev.completedIds],
      };
    });
  };

  const handleDeleteMaterial = async (material: LearningMaterial) => {
    if (!canEdit || !user) return;

    if (material.isBuiltIn) {
      const overridePath = `material_overrides/${material.id}`;
      try {
        await setDoc(doc(db, 'material_overrides', material.id), {
          materialId: material.id,
          deleted: true,
          title: material.title.slice(0, 160),
          description: material.description.slice(0, 1000),
          subject: material.subject,
          folder: material.folder,
          lecturerId: material.lecturerId,
          lecturerName: material.lecturerName.slice(0, 80),
          topic: material.topic.slice(0, 100),
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, overridePath);
      }
      return;
    }

    const docPath = `materials/${material.id}`;
    try {
      await deleteDoc(doc(db, 'materials', material.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, docPath);
    }

    if (material.url.startsWith('/uploads/')) {
      const filename = material.url.slice('/uploads/'.length);
      try {
        const idToken = await user.getIdToken();
        await fetch(`/api/upload/${encodeURIComponent(filename)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${idToken}` },
        });
      } catch {
        // Firestore doc already deleted; ignore file cleanup error
      }
    }
  };

  const selectSubjectView = (subject: 'All' | 'Economics' | 'Accounting') => {
    setSection('library');
    setSelectedSubject(subject);
    setSelectedLecturerId('all');
    setSelectedLecturerFolder('none');
  };

  const selectLecturerView = (
    subject: 'Economics' | 'Accounting',
    lecturerId: string,
    folder: 'none' | 'theory' | 'revision' = 'none'
  ) => {
    setSection('library');
    setSelectedSubject(subject);
    setSelectedLecturerId(lecturerId);
    setSelectedLecturerFolder(folder);
  };

  const selectPastPapersView = (subject: 'All' | SubjectName = 'All') => {
    setSection('past_papers');
    setSelectedPastPaperSubject(subject);
  };

  const allMaterials = useMemo(() => {
    const existingIds = new Set(materials.map((m) => m.id));
    const adjustedBuiltIns: LearningMaterial[] = [];

    for (const item of BUILT_IN_MATERIALS) {
      if (existingIds.has(item.id)) continue;
      const ov = overrides[item.id];
      if (ov?.deleted) continue;
      if (ov) {
        adjustedBuiltIns.push({
          ...item,
          title: ov.title || item.title,
          description: ov.description ?? item.description,
          subject: ov.subject || item.subject,
          folder: ov.folder || item.folder,
          lecturerId: ov.lecturerId || item.lecturerId,
          lecturerName: ov.lecturerName || item.lecturerName,
          topic: ov.topic ?? item.topic,
          updatedAtMs: ov.updatedAtMs || item.updatedAtMs,
        });
      } else {
        adjustedBuiltIns.push(item);
      }
    }

    const merged = [...materials, ...adjustedBuiltIns];
    merged.sort((a, b) => b.createdAtMs - a.createdAtMs);
    return merged;
  }, [materials, overrides]);

  const recentMaterials = useMemo(() => {
    const byId = new Map(allMaterials.map((m) => [m.id, m]));
    return recentMaterialIds
      .map((id) => byId.get(id))
      .filter((m): m is LearningMaterial => Boolean(m));
  }, [allMaterials, recentMaterialIds]);

  const completedTotalCount = useMemo(
    () => allMaterials.filter((m) => isCompleted(m.id)).length,
    [allMaterials, cloudBookmarks, guestState, user]
  );

  const countsByLecturer = useMemo(() => {
    const map: Record<string, { total: number; theory: number; revision: number }> = {};
    allMaterials.forEach((m) => {
      if (m.folder === 'past_papers') return;
      if (!map[m.lecturerId]) {
        map[m.lecturerId] = { total: 0, theory: 0, revision: 0 };
      }
      map[m.lecturerId].total += 1;
      if (m.folder === 'revision') {
        map[m.lecturerId].revision += 1;
      } else {
        map[m.lecturerId].theory += 1;
      }
    });
    return map;
  }, [allMaterials]);

  const countsBySubject = useMemo(() => {
    const map: Record<'Economics' | 'Accounting', number> = { Economics: 0, Accounting: 0 };
    allMaterials.forEach((m) => {
      if (m.folder !== 'past_papers' && (m.subject === 'Economics' || m.subject === 'Accounting')) {
        map[m.subject] += 1;
      }
    });
    return map;
  }, [allMaterials]);

  const pastPaperCountsBySubject = useMemo(() => {
    const map: Record<SubjectName, number> = {
      Economics: 0,
      Accounting: 0,
      'Business Studies': 0,
    };
    allMaterials.forEach((m) => {
      if (m.folder === 'past_papers') {
        map[m.subject] = (map[m.subject] || 0) + 1;
      }
    });
    return map;
  }, [allMaterials]);

  const filteredMaterials = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allMaterials.filter((m) => {
      if (section === 'saved' && !isBookmarked(m.id) && !isCompleted(m.id)) {
        return false;
      }
      if (section === 'library') {
        if (m.folder === 'past_papers') return false;
        if (selectedSubject !== 'All' && m.subject !== selectedSubject) return false;
        if (selectedLecturerId !== 'all' && m.lecturerId !== selectedLecturerId) return false;
        if (selectedLecturerFolder !== 'none' && m.folder !== selectedLecturerFolder) return false;
      }
      if (section === 'past_papers') {
        if (m.folder !== 'past_papers') return false;
        if (selectedPastPaperSubject !== 'All' && m.subject !== selectedPastPaperSubject) {
          return false;
        }
      }
      if (selectedType !== 'all' && m.materialType !== selectedType) return false;
      if (
        q &&
        !m.title.toLowerCase().includes(q) &&
        !m.lecturerName.toLowerCase().includes(q) &&
        !m.topic.toLowerCase().includes(q) &&
        !m.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [
    allMaterials,
    section,
    selectedSubject,
    selectedLecturerId,
    selectedLecturerFolder,
    selectedPastPaperSubject,
    selectedType,
    searchQuery,
    cloudBookmarks,
    guestState,
    user,
  ]);

  const activeLecturer =
    selectedLecturerId !== 'all' ? getLecturerById(selectedLecturerId) : undefined;

  const displayedLecturersForFolderGrid = useMemo(() => {
    if (selectedSubject === 'All') return LECTURERS;
    return getLecturersBySubject(selectedSubject);
  }, [selectedSubject]);

  const headerTitle =
    section === 'install'
      ? 'Install & Access'
      : section === 'ai_tutor'
      ? 'AI Study Tutor'
      : section === 'saved'
      ? 'Saved & Progress'
      : section === 'past_papers'
      ? selectedPastPaperSubject === 'All'
        ? 'Past Papers'
        : `${selectedPastPaperSubject} Past Papers`
      : activeLecturer
      ? activeLecturer.name
      : selectedSubject === 'All'
      ? 'Lecturers & Subjects'
      : selectedSubject;

  const renderLecturerFolderCard = (lecturer: LecturerInfo) => {
    const counts = countsByLecturer[lecturer.id] || { total: 0, theory: 0, revision: 0 };
    return (
      <button
        key={lecturer.id}
        type="button"
        onClick={() => selectLecturerView(lecturer.subject, lecturer.id, 'none')}
        className="group relative block overflow-hidden rounded-2xl border border-slate-200 bg-white text-left transition-all active:scale-[0.98] hover:border-blue-400 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-500 festive:border-stone-200 festive:hover:border-emerald-700 dark:festive:border-emerald-900/60 dark:festive:hover:border-amber-400/70"
      >
        <div className="relative h-56 w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
          {lecturer.coverImage ? (
            <img
              src={lecturer.coverImage}
              alt={lecturer.name}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-800 to-slate-900 text-white">
              <span className="font-display text-3xl font-bold tracking-tight">
                {getInitials(lecturer.name)}
              </span>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/25 to-transparent" />
          <div className="absolute top-3 left-3 flex items-center gap-1.5 rounded-lg bg-slate-950/65 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
            <Folder className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            <span>{lecturer.subject}</span>
          </div>
          <div className="absolute inset-x-0 bottom-0 p-4">
            <h3 className="font-display text-base font-semibold text-white">
              {lecturer.name}
            </h3>
            <p className="mt-0.5 text-xs text-slate-200">
              {lecturer.tagline ? `${lecturer.tagline} · ` : ''}
              <span className="font-mono tabular-nums">{counts.total}</span> items
            </p>
          </div>
        </div>
      </button>
    );
  };

  return (
    <div className="min-h-[100dvh] overflow-x-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 festive:bg-[#FAF7F2] dark:festive:bg-[#07130E]">
      {seasonTheme === 'christmas' && <ChristmasSnowOverlay />}

      <div className="relative z-10 flex min-h-[100dvh]">
        {/* Desktop Sidebar (PC / Laptop / Tablets) */}
        <aside className="hidden md:flex md:w-64 lg:w-72 md:flex-col md:fixed md:inset-y-0 border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 festive:border-stone-200 dark:festive:border-emerald-900/50 dark:festive:bg-[#0B1B14]">
          <div className="flex h-16 items-center gap-3 border-b border-slate-100 px-5 dark:border-slate-800 dark:festive:border-emerald-900/40">
            <img
              src="/icon.svg"
              alt="Prime Ed Solutions"
              className="h-8 w-8 rounded-lg"
              referrerPolicy="no-referrer"
            />
            <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
              Prime Ed Solutions
            </span>
          </div>

          <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => selectSubjectView('All')}
                className={`flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors whitespace-nowrap ${
                  section === 'library' && selectedSubject === 'All' && selectedLecturerId === 'all'
                    ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 festive:bg-emerald-50 festive:text-emerald-900 dark:festive:bg-emerald-950/70 dark:festive:text-amber-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
                }`}
              >
                <BookOpen className="h-4 w-4 shrink-0" />
                <span>Lecturers</span>
              </button>

              <button
                type="button"
                onClick={() => selectPastPapersView('All')}
                className={`flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors whitespace-nowrap ${
                  section === 'past_papers'
                    ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 festive:bg-emerald-50 festive:text-emerald-900 dark:festive:bg-emerald-950/70 dark:festive:text-amber-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
                }`}
              >
                <FileSpreadsheet className="h-4 w-4 shrink-0" />
                <span>Past Papers</span>
              </button>

              <button
                type="button"
                onClick={() => setSection('ai_tutor')}
                className={`flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors whitespace-nowrap ${
                  section === 'ai_tutor'
                    ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 festive:bg-emerald-50 festive:text-emerald-900 dark:festive:bg-emerald-950/70 dark:festive:text-amber-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
                }`}
              >
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>AI Study Tutor</span>
              </button>

              <button
                type="button"
                onClick={() => setSection('saved')}
                className={`flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors whitespace-nowrap ${
                  section === 'saved'
                    ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 festive:bg-emerald-50 festive:text-emerald-900 dark:festive:bg-emerald-950/70 dark:festive:text-amber-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
                }`}
              >
                <Bookmark className="h-4 w-4 shrink-0" />
                <span>Saved &amp; Progress</span>
              </button>

              <button
                type="button"
                onClick={() => setSection('install')}
                className={`flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors whitespace-nowrap ${
                  section === 'install'
                    ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 festive:bg-emerald-50 festive:text-emerald-900 dark:festive:bg-emerald-950/70 dark:festive:text-amber-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
                }`}
              >
                <Settings className="h-4 w-4 shrink-0" />
                <span>Install &amp; Access</span>
              </button>
            </div>

            {/* Subjects & Lecturers Directory */}
            {SUBJECTS.map((subj) => (
              <div key={subj.id}>
                <button
                  type="button"
                  onClick={() => selectSubjectView(subj.id)}
                  className={`flex w-full items-center justify-between px-3 py-1.5 text-xs font-semibold transition-colors ${
                    section === 'library' &&
                    selectedSubject === subj.id &&
                    selectedLecturerId === 'all'
                      ? 'text-blue-600 dark:text-blue-400 festive:text-emerald-800 dark:festive:text-amber-300'
                      : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  <span>{subj.title}</span>
                  <span className="font-mono tabular-nums">{countsBySubject[subj.id]}</span>
                </button>
                <div className="mt-1 space-y-0.5">
                  {getLecturersBySubject(subj.id).map((lecturer) => {
                    const active =
                      section === 'library' && selectedLecturerId === lecturer.id;
                    const counts = countsByLecturer[lecturer.id]?.total || 0;
                    return (
                      <button
                        key={lecturer.id}
                        type="button"
                        onClick={() => selectLecturerView(subj.id, lecturer.id, 'none')}
                        className={`flex min-h-[38px] w-full items-center justify-between gap-2 rounded-xl px-3 text-left text-xs font-medium transition-colors ${
                          active
                            ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 festive:bg-emerald-50 festive:text-emerald-900 dark:festive:bg-emerald-950/70 dark:festive:text-amber-300'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
                        }`}
                      >
                        <span className="truncate">{lecturer.name}</span>
                        <span className="font-mono text-[11px] tabular-nums text-slate-400">
                          {counts}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Account & Theme Footer */}
          <div className="border-t border-slate-100 p-3.5 dark:border-slate-800 dark:festive:border-emerald-900/40">
            <div className="flex items-center justify-between gap-2">
              {user ? (
                <button
                  type="button"
                  onClick={() => setSection('install')}
                  className="flex min-w-0 items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {canEdit ? (
                    <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                  ) : (
                    <UserIcon className="h-4 w-4 shrink-0 text-slate-500" />
                  )}
                  <span className="truncate text-xs font-medium text-slate-700 dark:text-slate-300">
                    {isPrimaryOwner
                      ? 'Owner'
                      : canEdit
                      ? 'Editor'
                      : user.displayName || user.email}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/40 festive:text-emerald-800 dark:festive:text-amber-300 whitespace-nowrap"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  <span>Sign in</span>
                </button>
              )}

              <button
                type="button"
                onClick={toggleQuickTheme}
                aria-label="Toggle color theme"
                className="flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <Sun className="hidden h-4 w-4 dark:block" />
                <Moon className="block h-4 w-4 dark:hidden" />
              </button>
            </div>
          </div>
        </aside>

        {/* Main Content Column */}
        <div className="flex flex-1 flex-col md:pl-64 lg:pl-72">
          {/* Top Bar */}
          <header className="sticky top-0 z-30 flex h-12 md:h-16 pt-safe items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 sm:px-6 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90 festive:border-stone-200 festive:bg-[#FAF7F2]/90 dark:festive:border-emerald-900/50 dark:festive:bg-[#0B1B14]/90">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/icon.svg"
                alt=""
                className="h-6 w-6 rounded-md md:hidden"
                referrerPolicy="no-referrer"
              />
              <h1 className="font-display text-sm sm:text-base md:text-lg font-semibold tracking-tight text-slate-900 dark:text-white truncate">
                <span className="md:hidden">Prime Ed · </span>
                {headerTitle}
              </h1>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {canEdit && (
                <button
                  type="button"
                  onClick={() => setShowUploadModal(true)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-blue-600 px-3 sm:px-3.5 text-xs sm:text-sm font-medium text-white transition-colors hover:bg-blue-700 festive:bg-[#B91C1C] festive:hover:bg-[#991B1B] whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Upload</span>
                </button>
              )}

              {!user && (
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 md:hidden dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 whitespace-nowrap"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  <span>Sign in</span>
                </button>
              )}

              <PWAInstallButton compact />

              <button
                type="button"
                onClick={toggleQuickTheme}
                aria-label="Toggle color theme"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 md:hidden dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Sun className="hidden h-4 w-4 dark:block" />
                <Moon className="block h-4 w-4 dark:hidden" />
              </button>
            </div>
          </header>

          {/* Workspace Viewport */}
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 pb-[calc(5.25rem+env(safe-area-inset-bottom))] sm:px-6 md:py-8 md:pb-10">
            {authError && (
              <div
                role="alert"
                className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
              >
                {authError}
              </div>
            )}

            {section === 'install' ? (
              <InstallGuideView
                user={user}
                isPrimaryOwner={isPrimaryOwner}
                canEdit={canEdit}
                onSignIn={handleSignIn}
                onSignOut={handleSignOut}
                theme={theme}
                onChangeTheme={setTheme}
                seasonTheme={seasonTheme}
                onChangeSeasonTheme={setSeasonTheme}
                materialCount={allMaterials.length}
              />
            ) : section === 'ai_tutor' ? (
              <AiTutorView
                initialContextMaterial={aiContextMaterial}
                onClearContextMaterial={() => setAiContextMaterial(null)}
              />
            ) : (
              <div className="space-y-6">
                {/* Christmas December Seasonal Banner on Home Library */}
                {seasonTheme === 'christmas' &&
                  !holidayBannerDismissed &&
                  section === 'library' &&
                  selectedLecturerId === 'all' &&
                  searchQuery.trim().length === 0 && (
                    <ChristmasSeasonBanner
                      onOpenAiTutor={() => setSection('ai_tutor')}
                      onDismiss={() => setHolidayBannerDismissed(true)}
                    />
                  )}

                {/* Saved & Completed Progress Summary */}
                {section === 'saved' && (
                  <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900 dark:festive:border-emerald-900/50 dark:festive:bg-[#0D2118]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <CheckCircle2 className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
                        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                          Study Completion Progress
                        </h2>
                      </div>
                      <span className="font-mono text-xs sm:text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {completedTotalCount} / {allMaterials.length} completed
                      </span>
                    </div>
                    <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full bg-emerald-600 transition-all duration-300"
                        style={{
                          width: `${
                            allMaterials.length > 0
                              ? Math.round((completedTotalCount / allMaterials.length) * 100)
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                  </section>
                )}

                {/* LIBRARY SECTION */}
                {section === 'library' && selectedLecturerId === 'all' && (
                  <>
                    {/* Continue Studying Strip (Recently Opened) */}
                    {recentMaterials.length > 0 && searchQuery.trim().length === 0 && (
                      <section className="space-y-2.5">
                        <h2 className="font-display text-sm font-semibold text-slate-700 dark:text-slate-300">
                          Continue Studying
                        </h2>
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                          {recentMaterials.map((item) => {
                            const hasDownload = Boolean(getMaterialDownloadUrl(item));
                            return (
                              <div
                                key={item.id}
                                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 dark:festive:border-emerald-900/40 dark:festive:bg-[#0D2118]"
                              >
                                <button
                                  type="button"
                                  onClick={() => handleOpenMaterial(item)}
                                  className="min-w-0 flex-1 text-left"
                                >
                                  <p className="truncate text-xs font-semibold text-slate-900 hover:text-emerald-700 dark:text-white dark:hover:text-amber-300">
                                    {item.title}
                                  </p>
                                  <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                                    {item.lecturerName} · {item.subject}
                                  </p>
                                </button>
                                {hasDownload && (
                                  <button
                                    type="button"
                                    onClick={() => downloadMaterialFile(item)}
                                    aria-label={`Download ${item.title}`}
                                    className="flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
                                  >
                                    <Download className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </section>
                    )}

                    {/* Subject Switcher + Global Quick Search */}
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-1 overflow-x-auto rounded-xl bg-slate-200/70 p-1 dark:bg-slate-800/80">
                        {(['All', 'Economics', 'Accounting'] as const).map((subj) => (
                          <button
                            key={subj}
                            type="button"
                            onClick={() => selectSubjectView(subj)}
                            className={`min-h-[38px] rounded-lg px-4 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                              selectedSubject === subj
                                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                            }`}
                          >
                            {subj === 'All' ? 'All Subjects' : subj}
                          </button>
                        ))}
                      </div>

                      <div className="relative flex-1 sm:max-w-xs">
                        <Search
                          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                          aria-hidden="true"
                        />
                        <input
                          ref={searchInputRef}
                          type="search"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Search all lessons or PDFs..."
                          aria-label="Search all learning materials"
                          className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                        />
                      </div>
                    </div>

                    {/* Lecturer Portrait Folder Grid */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                      {displayedLecturersForFolderGrid.map(renderLecturerFolderCard)}
                    </div>
                  </>
                )}

                {/* INSIDE A SPECIFIC LECTURER FOLDER -> THEORY & REVISION SUBFOLDERS */}
                {section === 'library' && activeLecturer && (
                  <div className="space-y-5">
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900 dark:festive:border-emerald-900/50 dark:festive:bg-[#0D2118]">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                          <button
                            type="button"
                            onClick={() => selectSubjectView(activeLecturer.subject)}
                            aria-label="Back to lecturers"
                            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                          >
                            <ArrowLeft className="h-4 w-4" />
                          </button>

                          {activeLecturer.coverImage ? (
                            <img
                              src={activeLecturer.coverImage}
                              alt={activeLecturer.name}
                              referrerPolicy="no-referrer"
                              className="h-14 w-14 shrink-0 rounded-xl object-cover object-top border border-slate-200 dark:border-slate-700"
                            />
                          ) : (
                            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-slate-900 font-display text-lg font-bold text-white">
                              {getInitials(activeLecturer.name)}
                            </div>
                          )}

                          <div className="min-w-0">
                            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white truncate">
                              {activeLecturer.name}
                            </h2>
                            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                              {activeLecturer.subject}
                              {activeLecturer.tagline ? ` · ${activeLecturer.tagline}` : ''} ·{' '}
                              <span className="font-mono tabular-nums">
                                {countsByLecturer[activeLecturer.id]?.total || 0}
                              </span>{' '}
                              items
                            </p>
                          </div>
                        </div>

                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => setShowUploadModal(true)}
                            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-xs font-medium text-white hover:bg-blue-700 festive:bg-[#B91C1C] festive:hover:bg-[#991B1B] whitespace-nowrap"
                          >
                            <Plus className="h-4 w-4" />
                            <span>
                              Upload to{' '}
                              {selectedLecturerFolder === 'revision'
                                ? 'Revision'
                                : selectedLecturerFolder === 'theory'
                                ? 'Theory'
                                : activeLecturer.name}
                            </span>
                          </button>
                        )}
                      </div>

                      {/* Two Sub-folders: Theory & Revision */}
                      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {LECTURER_SUBFOLDERS.map((sub) => {
                          const active = selectedLecturerFolder === sub.id;
                          const folderCount =
                            countsByLecturer[activeLecturer.id]?.[sub.id] || 0;
                          return (
                            <button
                              key={sub.id}
                              type="button"
                              onClick={() => setSelectedLecturerFolder(sub.id)}
                              className={`flex items-center justify-between rounded-xl border p-4 text-left transition-colors ${
                                active
                                  ? 'border-blue-600 bg-blue-50 text-blue-900 dark:border-blue-500 dark:bg-blue-950/50 dark:text-white festive:border-emerald-700 festive:bg-emerald-50 festive:text-emerald-950 dark:festive:border-amber-400 dark:festive:bg-emerald-950/70'
                                  : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800'
                              }`}
                            >
                              <div className="flex items-center gap-3.5 min-w-0">
                                <div
                                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                                    sub.id === 'theory'
                                      ? 'bg-blue-100 text-blue-600 dark:bg-blue-950/70 dark:text-blue-400 festive:bg-emerald-100 festive:text-emerald-800'
                                      : 'bg-amber-100 text-amber-600 dark:bg-amber-950/70 dark:text-amber-400'
                                  }`}
                                >
                                  <FolderOpen className="h-5 w-5" />
                                </div>
                                <div className="min-w-0">
                                  <div className="font-display text-base font-semibold">
                                    {sub.title}
                                  </div>
                                  <div className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                                    {sub.description}
                                  </div>
                                </div>
                              </div>
                              <span className="ml-3 font-mono text-sm font-semibold tabular-nums shrink-0">
                                {folderCount}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* PAST PAPERS SECTION -> 3 FOLDERS (ECONOMICS, ACCOUNTING, BUSINESS STUDIES) */}
                {section === 'past_papers' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                          Past Papers Archive
                        </h2>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          Download exam papers, marking schemes, and discussions across Economics, Accounting, and Business Studies.
                        </p>
                      </div>

                      {selectedPastPaperSubject !== 'All' && (
                        <button
                          type="button"
                          onClick={() => setSelectedPastPaperSubject('All')}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                        >
                          <ArrowLeft className="h-3.5 w-3.5" />
                          <span>All Past Papers</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                      {PAST_PAPER_FOLDERS.map((folder) => {
                        const isSelected = selectedPastPaperSubject === folder.subject;
                        const count = pastPaperCountsBySubject[folder.subject] || 0;
                        return (
                          <button
                            key={folder.id}
                            type="button"
                            onClick={() =>
                              setSelectedPastPaperSubject(
                                isSelected ? 'All' : folder.subject
                              )
                            }
                            className={`flex flex-col justify-between rounded-2xl border p-5 text-left transition-colors ${
                              isSelected
                                ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/40 festive:border-emerald-700 festive:bg-emerald-50/70 dark:festive:border-amber-400 dark:festive:bg-emerald-950/60'
                                : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700 dark:festive:border-emerald-900/50 dark:festive:bg-[#0D2118]'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
                                <FolderOpen className="h-5 w-5" />
                              </div>
                              <span className="font-mono text-xs font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                                {count} items
                              </span>
                            </div>
                            <div className="mt-4">
                              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                                {folder.title}
                              </h3>
                              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                                {folder.subtitle}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Search, Format Filters & Materials List */}
                {(section !== 'library' ||
                  (activeLecturer && selectedLecturerFolder !== 'none') ||
                  searchQuery.trim().length > 0) && (
                  <>
                    {/* Search & Format Filter Toolbar */}
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      {(section !== 'library' || activeLecturer) && (
                        <div className="relative flex-1 sm:max-w-sm">
                          <Search
                            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                            aria-hidden="true"
                          />
                          <input
                            ref={searchInputRef}
                            type="search"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search lessons, topics, or lecturers..."
                            aria-label="Search learning materials"
                            className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500"
                          />
                        </div>
                      )}

                      <div className="flex items-center gap-1 overflow-x-auto rounded-xl bg-slate-200/70 p-1 dark:bg-slate-800/80">
                        {(
                          [
                            { id: 'all', label: 'All' },
                            { id: 'pdf', label: 'PDFs' },
                            { id: 'image', label: 'Images' },
                            { id: 'audio', label: 'Audio' },
                            { id: 'video', label: 'Videos' },
                            { id: 'video_link', label: 'Links' },
                          ] as const
                        ).map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setSelectedType(item.id)}
                            className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                              selectedType === item.id
                                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                            }`}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Materials Grid */}
                    {materialsLoading && allMaterials.length === 0 ? (
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        {[1, 2, 3, 4].map((skeleton) => (
                          <div
                            key={skeleton}
                            className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                          />
                        ))}
                      </div>
                    ) : filteredMaterials.length === 0 ? (
                      <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900">
                        <GraduationCap
                          className="mx-auto h-8 w-8 text-slate-400 dark:text-slate-500"
                          aria-hidden="true"
                        />
                        <h3 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-white">
                          {section === 'saved'
                            ? 'No saved or completed materials yet'
                            : 'No learning materials uploaded here yet'}
                        </h3>
                        <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                          {section === 'saved'
                            ? 'Bookmark or complete any lecture PDF, audio, image, or video to keep it handy here.'
                            : canEdit
                            ? 'Upload a PDF, image, audio recording, video, or video link to publish it to this folder.'
                            : 'Materials uploaded by the lecturer or administrator will appear here automatically.'}
                        </p>
                        {canEdit && (section === 'library' || section === 'past_papers') && (
                          <button
                            type="button"
                            onClick={() => setShowUploadModal(true)}
                            className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-medium text-white hover:bg-blue-700 festive:bg-[#B91C1C] festive:hover:bg-[#991B1B]"
                          >
                            <Plus className="h-4 w-4" />
                            <span>Upload to this folder</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        {filteredMaterials.map((material) => (
                          <MaterialCard
                            key={material.id}
                            material={material}
                            isBookmarked={isBookmarked(material.id)}
                            isCompleted={isCompleted(material.id)}
                            canEdit={canEdit}
                            onOpen={handleOpenMaterial}
                            onEdit={setEditingMaterial}
                            onToggleBookmark={handleToggleBookmark}
                            onToggleCompleted={handleToggleCompleted}
                            onDelete={handleDeleteMaterial}
                          />
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Mobile Bottom Tab Bar (Android & iOS Thumb Zone) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 inset-x-0 z-40 grid h-14 pb-safe grid-cols-5 border-t border-slate-200 bg-white/95 backdrop-blur-md md:hidden dark:border-slate-800 dark:bg-slate-900/95 festive:border-stone-200 festive:bg-[#FAF7F2]/95 dark:festive:border-emerald-900/50 dark:festive:bg-[#0B1B14]/95"
      >
        <button
          type="button"
          onClick={() => selectSubjectView('All')}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 transition-colors ${
            section === 'library'
              ? 'text-blue-600 dark:text-blue-400 festive:text-emerald-800 dark:festive:text-amber-300'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <BookOpen className="h-4 w-4" />
          <span className="text-[10px] font-medium">Lecturers</span>
        </button>

        <button
          type="button"
          onClick={() => selectPastPapersView('All')}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 transition-colors ${
            section === 'past_papers'
              ? 'text-blue-600 dark:text-blue-400 festive:text-emerald-800 dark:festive:text-amber-300'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <FileSpreadsheet className="h-4 w-4" />
          <span className="text-[10px] font-medium">Papers</span>
        </button>

        <button
          type="button"
          onClick={() => setSection('ai_tutor')}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 transition-colors ${
            section === 'ai_tutor'
              ? 'text-blue-600 dark:text-blue-400 festive:text-emerald-800 dark:festive:text-amber-300'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Sparkles className="h-4 w-4" />
          <span className="text-[10px] font-medium">Ask AI</span>
        </button>

        <button
          type="button"
          onClick={() => setSection('saved')}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 transition-colors ${
            section === 'saved'
              ? 'text-blue-600 dark:text-blue-400 festive:text-emerald-800 dark:festive:text-amber-300'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Bookmark className="h-4 w-4" />
          <span className="text-[10px] font-medium">Saved</span>
        </button>

        <button
          type="button"
          onClick={() => setSection('install')}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 transition-colors ${
            section === 'install'
              ? 'text-blue-600 dark:text-blue-400 festive:text-emerald-800 dark:festive:text-amber-300'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Settings className="h-4 w-4" />
          <span className="text-[10px] font-medium">App</span>
        </button>
      </nav>

      {activeViewer && (
        <MaterialViewerModal
          material={activeViewer}
          isBookmarked={isBookmarked(activeViewer.id)}
          isCompleted={isCompleted(activeViewer.id)}
          onToggleBookmark={handleToggleBookmark}
          onToggleCompleted={handleToggleCompleted}
          onAskAiAboutMaterial={(mat) => {
            setAiContextMaterial(mat);
            setActiveViewer(null);
            setSection('ai_tutor');
          }}
          onClose={() => setActiveViewer(null)}
        />
      )}

      {editingMaterial && (
        <EditMaterialModal
          material={editingMaterial}
          onClose={() => setEditingMaterial(null)}
        />
      )}

      {showUploadModal && (
        <UploadMaterialModal
          defaultDestination={section === 'past_papers' ? 'past_papers' : 'lecturer'}
          defaultSubject={
            section === 'past_papers'
              ? selectedPastPaperSubject === 'All'
                ? 'Economics'
                : selectedPastPaperSubject
              : selectedSubject === 'All'
              ? 'Economics'
              : selectedSubject
          }
          defaultLecturerId={selectedLecturerId === 'all' ? undefined : selectedLecturerId}
          defaultFolder={
            section === 'past_papers'
              ? 'past_papers'
              : selectedLecturerFolder === 'revision'
              ? 'revision'
              : 'theory'
          }
          onClose={() => setShowUploadModal(false)}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
