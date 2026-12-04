export type AuthRole = 'student' | 'supervisor';

export interface AuthUser {
  id: string;
  role: AuthRole;
  displayName: string;
  username?: string;
  email?: string;
}

export interface AuthSession {
  token: string;
  user: AuthUser;
}

export interface RegisteredStudentSummary {
  id: string;
  username: string;
  displayName: string;
  createdAt: string;
}
