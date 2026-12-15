export type SubjectName = 'Economics' | 'Accounting' | 'Business Studies';

export type MaterialFolder = 'theory' | 'revision' | 'past_papers';

export type MaterialType = 'pdf' | 'image' | 'audio' | 'video' | 'video_link';

export interface LecturerInfo {
  id: string;
  name: string;
  subject: 'Economics' | 'Accounting';
  tagline?: string;
  coverImage?: string;
}

export interface PastPaperFolderInfo {
  id: string;
  subject: SubjectName;
  title: string;
  subtitle: string;
}

export interface LearningMaterial {
  id: string;
  title: string;
  description: string;
  subject: SubjectName;
  folder: MaterialFolder;
  lecturerId: string;
  lecturerName: string;
  materialType: MaterialType;
  url: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  topic: string;
  uploadedBy: string;
  createdAtMs: number;
  updatedAtMs: number;
  isBuiltIn?: boolean;
}

export interface MaterialOverride {
  materialId: string;
  deleted: boolean;
  title: string;
  description: string;
  subject: SubjectName;
  folder: MaterialFolder;
  lecturerId: string;
  lecturerName: string;
  topic: string;
  updatedBy: string;
  updatedAtMs: number;
}

export interface UserBookmark {
  materialId: string;
  userId: string;
  completed: boolean;
}

export interface AccessGrant {
  id: string;
  email: string;
  label: string;
  grantedBy: string;
  createdAtMs: number;
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  subject?: string;
  contextTitle?: string;
  createdAtMs: number;
}

export interface AiQuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export type AppSection = 'library' | 'past_papers' | 'ai_tutor' | 'saved' | 'install';

export type ThemePreference = 'system' | 'light' | 'dark';

export type SeasonThemePreference = 'christmas' | 'classic';
