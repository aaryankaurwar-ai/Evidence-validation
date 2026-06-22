import api from './client';
import { User } from '../types';

export const authApi = {
  getMicrosoftLoginUrl: () =>
    api.post<{ auth_url: string; state: string }>('/auth/microsoft/login'),

  acceptInvitation: (token: string, name: string) =>
    api.post('/auth/accept-invitation', { token, name }),

  me: () => api.get<{ user: User }>('/auth/me'),

  logout: () => api.post('/auth/logout'),
};
