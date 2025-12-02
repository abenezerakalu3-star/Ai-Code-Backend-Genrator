// Declare JSZip globally since we loaded it via CDN
declare global {
  interface Window {
    JSZip: any;
  }
}

export interface UploadedFile {
  path: string;
  content: string | null; // null if binary or too large
  base64?: string; // For binary files like images
}

export interface GeneratedFile {
  path: string;
  code: string;
  language: string;
}

export enum AppState {
  IDLE = 'IDLE',
  ANALYZING = 'ANALYZING', // Unzipping and reading
  GENERATING = 'GENERATING', // Calling AI
  COMPLETE = 'COMPLETE',
  ERROR = 'ERROR'
}

export interface BackendConfig {
  framework: 'express' | 'flask' | 'fastapi';
  database: 'postgresql' | 'mongodb' | 'mysql' | 'none';
}

export interface GitHubConfig {
  token: string;
  repoName: string;
  private: boolean;
}