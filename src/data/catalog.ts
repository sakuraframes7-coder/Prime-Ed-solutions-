import {
  LearningMaterial,
  LecturerInfo,
  MaterialFolder,
  MaterialType,
  PastPaperFolderInfo,
  SubjectName,
} from '../types';

export const SUBJECTS: {
  id: 'Economics' | 'Accounting';
  title: string;
  subtitle: string;
  coverImage: string;
}[] = [
  {
    id: 'Economics',
    title: 'Economics',
    subtitle: 'Theory and revision lessons by lecturer',
    coverImage: '/src/assets/images/subject_economics_1797356471958.jpg',
  },
  {
    id: 'Accounting',
    title: 'Accounting',
    subtitle: 'Theory, ACCA modules, and revision by lecturer',
    coverImage: '/src/assets/images/subject_accounting_1797356472010.jpg',
  },
];

export const LECTURERS: LecturerInfo[] = [
  {
    id: 'econ-kasun-liyanage',
    name: 'Kasun Liyanage',
    subject: 'Economics',
    coverImage: '/assets/aistudio/WhatsApp_Image_2026-12-15_at_23.18.08__1__3c1e7b6f.jpeg',
  },
  {
    id: 'econ-arshad-ismail',
    name: 'Arshad Ismail',
    subject: 'Economics',
    coverImage: '/assets/aistudio/WhatsApp_Image_2026-12-15_at_23.18.08__2__56c3cfa8.jpeg',
  },
  {
    id: 'econ-krishan-rathnayake',
    name: 'Krishan Rathnayake',
    subject: 'Economics',
    coverImage: '/assets/aistudio/WhatsApp_Image_2026-12-15_at_23.18.08_2ca543b3.jpeg',
  },
  {
    id: 'econ-dulip',
    name: 'Dulip',
    subject: 'Economics',
    tagline: 'Revise from beginning',
    coverImage: '/assets/aistudio/WhatsApp_Image_2026-12-15_at_23.33.41_3dece751.jpeg',
  },
  {
    id: 'acc-rohitha-munasinghe',
    name: 'Rohitha Munasinghe',
    subject: 'Accounting',
    coverImage: '/assets/aistudio/WhatsApp_Image_2026-12-15_at_23.18.59_bcbb1e92.jpeg',
  },
  {
    id: 'acc-althaf',
    name: 'Althaf',
    subject: 'Accounting',
    tagline: 'ACCA Lecturer',
    coverImage: '/assets/aistudio/WhatsApp_Image_2026-12-15_at_23.33.41__1__87aa785a.jpeg',
  },
  {
    id: 'acc-lakshitha-rathnayake',
    name: 'Lakshitha Rathnayake',
    subject: 'Accounting',
    coverImage: '/assets/aistudio/WhatsApp_Image_2026-12-15_at_23.18.07_4228f78c.jpeg',
  },
];

export const LECTURER_SUBFOLDERS: {
  id: Extract<MaterialFolder, 'theory' | 'revision'>;
  title: string;
  description: string;
}[] = [
  {
    id: 'theory',
    title: 'Theory',
    description: 'Core syllabus lectures, notes, and concept lessons',
  },
  {
    id: 'revision',
    title: 'Revision',
    description: 'Exam revision packs, recaps, and summary sessions',
  },
];

export const PAST_PAPER_FOLDERS: PastPaperFolderInfo[] = [
  {
    id: 'past-papers-economics',
    subject: 'Economics',
    title: 'Economics',
    subtitle: 'Past exam papers, marking schemes, and discussions',
  },
  {
    id: 'past-papers-accounting',
    subject: 'Accounting',
    title: 'Accounting',
    subtitle: 'Past exam papers, worked solutions, and papers',
  },
  {
    id: 'past-papers-business-studies',
    subject: 'Business Studies',
    title: 'Business Studies',
    subtitle: 'Past exam papers, case studies, and marking guides',
  },
];

export const MATERIAL_TYPE_LABELS: Record<MaterialType, string> = {
  pdf: 'PDF Document',
  image: 'Image',
  audio: 'Audio',
  video: 'Video',
  video_link: 'Video Link',
};

export const FOLDER_LABELS: Record<MaterialFolder, string> = {
  theory: 'Theory',
  revision: 'Revision',
  past_papers: 'Past Papers',
};

export function getLecturerById(id: string): LecturerInfo | undefined {
  return LECTURERS.find((lecturer) => lecturer.id === id);
}

export function getLecturersBySubject(subject: 'Economics' | 'Accounting'): LecturerInfo[] {
  return LECTURERS.filter((lecturer) => lecturer.subject === subject);
}

export function getPastPaperFolderById(id: string): PastPaperFolderInfo | undefined {
  return PAST_PAPER_FOLDERS.find((folder) => folder.id === id);
}

export function getPastPaperFolderBySubject(subject: SubjectName): PastPaperFolderInfo | undefined {
  return PAST_PAPER_FOLDERS.find((folder) => folder.subject === subject);
}

export const BUILT_IN_MATERIALS: LearningMaterial[] = [
  {
    id: 'builtin-past-paper-acc-2026-em',
    title: '2026 A/L Accounting Past Paper (English Medium)',
    description:
      'GCE Advanced Level Examination 2026 — Accounting Paper I & II (33 E I & II), English Medium (24 pages).',
    subject: 'Accounting',
    folder: 'past_papers',
    lecturerId: 'past-papers-accounting',
    lecturerName: 'GCE A/L Examination',
    materialType: 'pdf',
    url: '/assets/aistudio/2026_Accounting_Full_EM_90b32a60.pdf',
    fileName: '2026-AL-Accounting-Past-Paper-English-Medium.pdf',
    fileSize: 9499014,
    mimeType: 'application/pdf',
    topic: '2026 A/L',
    uploadedBy: 'prime-ed-library',
    createdAtMs: Date.UTC(2026, 0, 15),
    updatedAtMs: Date.UTC(2026, 0, 15),
    isBuiltIn: true,
  },
  {
    id: 'builtin-past-paper-acc-2018-em',
    title: '2018 A/L Accounting Past Paper (English Medium)',
    description:
      'GCE Advanced Level Examination August 2018 — Accounting Paper I & II (33 E I & II), English Medium (24 pages).',
    subject: 'Accounting',
    folder: 'past_papers',
    lecturerId: 'past-papers-accounting',
    lecturerName: 'GCE A/L Examination',
    materialType: 'pdf',
    url: '/assets/aistudio/2018-AL-Accounting-Past-Paper-English-Medium-Past-Papers-wiki_bf286bb3.pdf',
    fileName: '2018-AL-Accounting-Past-Paper-English-Medium.pdf',
    fileSize: 1525094,
    mimeType: 'application/pdf',
    topic: '2018 A/L',
    uploadedBy: 'prime-ed-library',
    createdAtMs: Date.UTC(2018, 7, 1),
    updatedAtMs: Date.UTC(2018, 7, 1),
    isBuiltIn: true,
  },
  {
    id: 'builtin-past-paper-acc-2016-em',
    title: '2016 A/L Accounting Past Paper (English Medium)',
    description:
      'GCE Advanced Level Examination August 2016 — Accounting Paper I & II (33 E I & II), English Medium (18 pages).',
    subject: 'Accounting',
    folder: 'past_papers',
    lecturerId: 'past-papers-accounting',
    lecturerName: 'GCE A/L Examination',
    materialType: 'pdf',
    url: '/assets/aistudio/2016-AL-Accounting-Past-Paper-English-Medium-Past-Papers-wiki_618afbad.pdf',
    fileName: '2016-AL-Accounting-Past-Paper-English-Medium.pdf',
    fileSize: 1385889,
    mimeType: 'application/pdf',
    topic: '2016 A/L',
    uploadedBy: 'prime-ed-library',
    createdAtMs: Date.UTC(2016, 7, 1),
    updatedAtMs: Date.UTC(2016, 7, 1),
    isBuiltIn: true,
  },
  {
    id: 'builtin-rohitha-theory-01-intro-master',
    title: 'Lesson 01: Introduction & Environment of Accounting (Master Notes)',
    description:
      'G.C.E. A/L Accounting comprehensive study tute covering definitions, primary objectives, stakeholders, classifications, accounting environment, and the accounting cycle (2 pages).',
    subject: 'Accounting',
    folder: 'theory',
    lecturerId: 'acc-rohitha-munasinghe',
    lecturerName: 'Rohitha Munasinghe',
    materialType: 'pdf',
    url: '/assets/aistudio/lesson_01_introduction_to_accounting_expanded_cd87daba.pdf',
    fileName: 'Lesson-01-Introduction-to-Accounting-Master-Notes.pdf',
    fileSize: 7048,
    mimeType: 'application/pdf',
    topic: 'Lesson 01',
    uploadedBy: 'prime-ed-library',
    createdAtMs: Date.UTC(2026, 2, 10),
    updatedAtMs: Date.UTC(2026, 2, 10),
    isBuiltIn: true,
  },
  {
    id: 'builtin-rohitha-theory-02-intro-tute-1',
    title: 'Introduction to Accounting (Tute 1 — A/L 2026)',
    description:
      'Complete Lesson 01 tutorial covering business organizations, accounting process, stakeholder decisions, and foundational practice exercises for A/L 2026 (20 pages).',
    subject: 'Accounting',
    folder: 'theory',
    lecturerId: 'acc-rohitha-munasinghe',
    lecturerName: 'Rohitha Munasinghe',
    materialType: 'pdf',
    url: '/assets/aistudio/Introduction_to_ACC_tute_1_for_AL2026_7208c7d1.pdf',
    fileName: 'Introduction-to-Accounting-Tute-1-AL2026.pdf',
    fileSize: 641979,
    mimeType: 'application/pdf',
    topic: 'Lesson 01 · Tute 1',
    uploadedBy: 'prime-ed-library',
    createdAtMs: Date.UTC(2026, 2, 9),
    updatedAtMs: Date.UTC(2026, 2, 9),
    isBuiltIn: true,
  },
  {
    id: 'builtin-rohitha-theory-03-accounting-equation',
    title: 'Accounting Equation Questions (Part 1)',
    description:
      'Worked exercises and structured problem sets on assets, liabilities, equity, and transaction effects on the accounting equation (6 pages).',
    subject: 'Accounting',
    folder: 'theory',
    lecturerId: 'acc-rohitha-munasinghe',
    lecturerName: 'Rohitha Munasinghe',
    materialType: 'pdf',
    url: '/assets/aistudio/Accounting_equation_1_1__434bd3cb.pdf',
    fileName: 'Accounting-Equation-Questions-Part-1.pdf',
    fileSize: 1368269,
    mimeType: 'application/pdf',
    topic: 'Accounting Equation',
    uploadedBy: 'prime-ed-library',
    createdAtMs: Date.UTC(2026, 2, 8),
    updatedAtMs: Date.UTC(2026, 2, 8),
    isBuiltIn: true,
  },
  {
    id: 'builtin-rohitha-theory-04-principles-concepts',
    title: 'Accounting Principles and Concepts',
    description:
      'Summary guide to fundamental accounting concepts, conventions, qualitative characteristics, and recognition principles (3 pages).',
    subject: 'Accounting',
    folder: 'theory',
    lecturerId: 'acc-rohitha-munasinghe',
    lecturerName: 'Rohitha Munasinghe',
    materialType: 'pdf',
    url: '/assets/aistudio/accounting_principles_and_concepts_a1d778b5.pdf',
    fileName: 'Accounting-Principles-and-Concepts.pdf',
    fileSize: 598036,
    mimeType: 'application/pdf',
    topic: 'Accounting Concepts',
    uploadedBy: 'prime-ed-library',
    createdAtMs: Date.UTC(2026, 2, 7),
    updatedAtMs: Date.UTC(2026, 2, 7),
    isBuiltIn: true,
  },
  {
    id: 'builtin-rohitha-theory-05-concepts-conventions-slides',
    title: 'Accounting Concepts and Conventions (Slides)',
    description:
      'Detailed lecture slide deck explaining entity, going concern, accrual, prudence, materiality, consistency, and SLFRS conceptual framework principles (24 pages).',
    subject: 'Accounting',
    folder: 'theory',
    lecturerId: 'acc-rohitha-munasinghe',
    lecturerName: 'Rohitha Munasinghe',
    materialType: 'pdf',
    url: '/assets/aistudio/AccountingConceptsandConventions_6c641d4c.pdf',
    fileName: 'Accounting-Concepts-and-Conventions-Slides.pdf',
    fileSize: 865900,
    mimeType: 'application/pdf',
    topic: 'Concepts & Conventions',
    uploadedBy: 'prime-ed-library',
    createdAtMs: Date.UTC(2026, 2, 6),
    updatedAtMs: Date.UTC(2026, 2, 6),
    isBuiltIn: true,
  },
  {
    id: 'builtin-rohitha-theory-06-manufacturing-accounts',
    title: 'Chapter 07: Manufacturing Accounts',
    description:
      'Prime cost, factory overheads, work-in-progress adjustments, and manufacturing statement preparation with worked A/L questions (12 pages).',
    subject: 'Accounting',
    folder: 'theory',
    lecturerId: 'acc-rohitha-munasinghe',
    lecturerName: 'Rohitha Munasinghe',
    materialType: 'pdf',
    url: '/assets/aistudio/MANUFACTURING_ACCOUNT__2__5189b001.pdf',
    fileName: 'Chapter-07-Manufacturing-Accounts.pdf',
    fileSize: 346154,
    mimeType: 'application/pdf',
    topic: 'Chapter 07',
    uploadedBy: 'prime-ed-library',
    createdAtMs: Date.UTC(2026, 2, 5),
    updatedAtMs: Date.UTC(2026, 2, 5),
    isBuiltIn: true,
  },
  {
    id: 'builtin-rohitha-theory-07-partnership-accounting',
    title: 'Partnership Accounting (Complete Tute 1)',
    description:
      'Comprehensive tute covering partnership agreements, profit appropriation, current and capital accounts, goodwill adjustments, admission, and retirement (17 pages).',
    subject: 'Accounting',
    folder: 'theory',
    lecturerId: 'acc-rohitha-munasinghe',
    lecturerName: 'Rohitha Munasinghe',
    materialType: 'pdf',
    url: '/assets/aistudio/Complete_Partnership_tute_1__e07cd3da.pdf',
    fileName: 'Partnership-Accounting-Complete-Tute-1.pdf',
    fileSize: 838186,
    mimeType: 'application/pdf',
    topic: 'Partnership Accounting',
    uploadedBy: 'prime-ed-library',
    createdAtMs: Date.UTC(2026, 2, 4),
    updatedAtMs: Date.UTC(2026, 2, 4),
    isBuiltIn: true,
  },
  {
    id: 'builtin-rohitha-theory-08-incomplete-records',
    title: 'Competency Level 9: Incomplete Records (Tute 4)',
    description:
      'Single-entry systems, statement of affairs, control account reconstructions, and missing figure calculations for A/L Accounting (9 pages).',
    subject: 'Accounting',
    folder: 'theory',
    lecturerId: 'acc-rohitha-munasinghe',
    lecturerName: 'Rohitha Munasinghe',
    materialType: 'pdf',
    url: '/assets/aistudio/Incomplete_records__Tute_4_AL_25__1__b3d8a86c.pdf',
    fileName: 'Competency-Level-9-Incomplete-Records-Tute-4.pdf',
    fileSize: 502137,
    mimeType: 'application/pdf',
    topic: 'Incomplete Records',
    uploadedBy: 'prime-ed-library',
    createdAtMs: Date.UTC(2026, 2, 3),
    updatedAtMs: Date.UTC(2026, 2, 3),
    isBuiltIn: true,
  },
  {
    id: 'builtin-rohitha-theory-09-company-accounts',
    title: 'Company Accounts & Leases (Edited Tute)',
    description:
      'Limited liability company financial statements, share issues, reserves, dividends, and SLFRS 16 lease accounting exercises (8 pages).',
    subject: 'Accounting',
    folder: 'theory',
    lecturerId: 'acc-rohitha-munasinghe',
    lecturerName: 'Rohitha Munasinghe',
    materialType: 'pdf',
    url: '/assets/aistudio/COMPANY_ACCOUNTS_EDITED_TUTE_45bfe00c.pdf',
    fileName: 'Company-Accounts-and-Leases-Edited-Tute.pdf',
    fileSize: 226163,
    mimeType: 'application/pdf',
    topic: 'Company Accounts',
    uploadedBy: 'prime-ed-library',
    createdAtMs: Date.UTC(2026, 2, 2),
    updatedAtMs: Date.UTC(2026, 2, 2),
    isBuiltIn: true,
  },
  {
    id: 'builtin-rohitha-theory-10-cash-flow-statements',
    title: 'Chapter 12: Cash Flow Statements (LKAS 7)',
    description:
      'Operating, investing, and financing cash flow preparation using direct and indirect methods under LKAS 7 with exam practice questions (12 pages).',
    subject: 'Accounting',
    folder: 'theory',
    lecturerId: 'acc-rohitha-munasinghe',
    lecturerName: 'Rohitha Munasinghe',
    materialType: 'pdf',
    url: '/assets/aistudio/Cash_flow_statements_final_1__597fa79d.pdf',
    fileName: 'Chapter-12-Cash-Flow-Statements-LKAS-7.pdf',
    fileSize: 483799,
    mimeType: 'application/pdf',
    topic: 'Chapter 12',
    uploadedBy: 'prime-ed-library',
    createdAtMs: Date.UTC(2026, 2, 1),
    updatedAtMs: Date.UTC(2026, 2, 1),
    isBuiltIn: true,
  },
];
