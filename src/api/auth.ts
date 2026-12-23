import { request } from './client';
import type { LoginRequest, MessageResponse, Profile, SessionResponse, SignupRequest, ValidResponse } from '../types/auth';

export const authApi = {
  login: (data: LoginRequest) => request<SessionResponse>('POST', '/auth/login', data),
  signup: (data: SignupRequest) => request<MessageResponse>('POST', '/auth/signup', data),
  logout: () => request<void>('POST', '/auth/logout'),
  verifyEmail: (token: string) => request<MessageResponse>('POST', '/auth/verify-email', { token }),
  resendVerification: (email: string) => request<MessageResponse>('POST', '/auth/resend-verification', { email }),
  forgotPassword: (email: string) => request<MessageResponse>('POST', '/auth/forgot-password', { email }),
  // Only checks the link; it stays usable until the new password is saved.
  validateResetToken: (token: string) => request<ValidResponse>('POST', '/auth/reset-password/validate', { token }),
  resetPassword: (token: string, newPassword: string) =>
    request<MessageResponse>('PATCH', '/auth/reset-password', { token, newPassword }),
  // Logged in: change the password by giving the current one. The server logs out the other devices.
  changePassword: (currentPassword: string, newPassword: string) =>
    request<MessageResponse>('PATCH', '/auth/reset-password', { currentPassword, newPassword }, { auth: true }),
  // Ends every session of this account, this browser's included.
  logoutAll: () => request<void>('POST', '/auth/logout-all', undefined, { auth: true }),
  me: () => request<Profile>('GET', '/users/me', undefined, { auth: true }),
};
