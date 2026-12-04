import { LocaleCodeType } from './locale';
import { ToastMessages } from './toast';
import type { MemberRoleUid } from './base';
import type { ApiUser } from './api';

/** User sebagaimana dikirim API (`UserResource`). */
export type UserType = ApiUser;

export type TokenProps = {
  toastMessages?: ToastMessages;
  locale?: LocaleCodeType;
  children?: React.ReactNode;
};

/** Sesi login yang disimpan di localStorage. */
export type TokenType = {
  access_token: string;
  /** epoch ms */
  expires_at: number;
  user: UserType | null;
};

export type TokenContextType = {
  token: TokenType;
  isSignedIn: () => boolean;
  isAdmin: () => boolean;
  isProjectOwner: (projectId: number) => boolean;
  isProjectManager: (projectId: number) => boolean;
  isProjectDeveloper: (projectId: number) => boolean;
  isProjectReporter: (projectId: number) => boolean;
  refreshProjectRoles: () => void;
  setToken: (token: TokenType) => void;
  storeTokenToLocalStorage: (token: TokenType) => void;
  removeTokenFromLocalStorage: () => void;
  /** Perbarui data user di sesi (mis. setelah ubah profil/avatar). */
  updateUser: (user: UserType) => void;
  /** Cabut token di server lalu hapus sesi lokal. */
  signOut: () => Promise<void>;
};

/** `GET /me/project-roles` */
export type ProjectRoleType = {
  project_id: number;
  is_owner: boolean;
  role: MemberRoleUid | null;
};

export type AuthMessages = {
  title: string;
  linkTitle: string;
  submitTitle: string;
  email: string;
  username: string;
  password: string;
  confirmPassword: string;
  invalidEmail: string;
  invalidPassword: string;
  usernameEmpty: string;
  passwordDoesNotMatch: string;
  EmailAlreadyExist: string;
  emailNotExist: string;
  signupError: string;
  signinError: string;
};

export type AdminMessages = {
  userManagement: string;
  avatar: string;
  id: string;
  email: string;
  username: string;
  role: string;
  noUsersFound: string;
  administrator: string;
  user: string;
  quitAdmin: string;
  quit: string;
  quitConfirm: string;
  close: string;
  roleChanged: string;
  lostAdminAuth: string;
  atLeast: string;
  resetPassword: string;
  reset: string;
  invalidPassword: string;
  passwordNotMatch: string;
};

export type AccountDropDownMessages = {
  account: string;
  profileSettings: string;
  signUp: string;
  signIn: string;
  signOut: string;
};

export type MemberType = {
  id: number | null;
  userId: number;
  projectId: number;
  role: number;
  User: UserType;
};
