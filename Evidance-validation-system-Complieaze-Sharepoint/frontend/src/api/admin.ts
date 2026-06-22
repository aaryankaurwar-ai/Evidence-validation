import api from './client';
import { User, Invitation, UploadSession } from '../types';

export const adminApi = {
  getUsers: (params?: Record<string, string | number>) =>
    api.get<{ users: User[]; total: number; pages: number }>('/admin/users', { params }),

  getAllUsersSimple: () =>
    api.get<{ users: { id: string; name: string; email: string }[] }>('/admin/users/all'),

  inviteUser: (email: string, role: string) =>
    api.post('/admin/users/invite', { email, role }),

  updateUser: (userId: string, data: Partial<User>) =>
    api.put<{ user: User }>(`/admin/users/${userId}`, data),

  deleteUser: (userId: string) =>
    api.delete(`/admin/users/${userId}`),

  getInvitations: () =>
    api.get<{ invitations: Invitation[] }>('/admin/invitations'),

  deleteInvitation: (invitationId: string) =>
    api.delete(`/admin/invitations/${invitationId}`),

  getAllSessions: (params?: Record<string, string | number>) =>
    api.get<{ sessions: UploadSession[]; total: number; pages: number }>('/admin/sessions', { params }),

  getSessionDetail: (sessionId: string) =>
    api.get(`/admin/sessions/${sessionId}`),

  getStats: () =>
    api.get('/admin/stats'),
};
