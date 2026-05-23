export type UserRole = 'admin' | 'staff' | 'patient';

export interface AuthUser {
  email: string;
  id: string;
  name: string;
  role: UserRole;
  status: 'active' | 'inactive';
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface AuthSessionResponse {
  accessToken: string;
  user: AuthUser;
}

export interface CurrentUserResponse {
  user: AuthUser;
}
