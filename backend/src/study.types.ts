import type { Token } from 'marked';

export type StudyToken = Token & { anchor?: string };
export type MarkdownSource = { readme: string; rawReadme: string };
export type Source = MarkdownSource & { repository: string };
export type StudyDocument = { title: string; tokens: StudyToken[]; source: MarkdownSource };
export type SkillDocument = Omit<StudyDocument, 'title'> & { id: string };

export interface StudyItem {
  id: string;
  label: string;
  body: StudyToken[];
  companion?: {
    checklist?: StudyToken[];
    checklistSource?: MarkdownSource;
    related?: { title: string; url: string }[];
    extra?: StudyToken[];
    extraDefinitions?: string[];
    source?: MarkdownSource;
    url?: string;
  };
}

export interface Chapter {
  id: string;
  label: string;
  body: StudyToken[];
  items: StudyItem[];
  companion?: {
    skill: string;
    skillUrl: string;
    referenceUrl?: string;
    topics?: StudyDocument[];
  };
}

export interface StudySnapshot {
  chapters: Chapter[];
  overview?: Chapter;
  intro: StudyToken[];
  definitions: string[];
  source: Source;
  updatedAt: string;
  skills?: SkillDocument[];
}
