import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import {
  UserPlus, Edit, Trash2, Mail, Shield, User as UserIcon,
  AlertCircle, CheckCircle, Clock
} from 'lucide-react';
import { Sidebar } from '../../components/Layout/Sidebar';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { adminApi } from '../../api/admin';
import { User } from '../../types';

interface InviteFormData {
  email: string;
  role: 'user' | 'admin';
}

interface EditUserData {
  name: string;
  role: 'user' | 'admin';
  is_active: boolean;
}

export default function AdminUsers() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'users' | 'invitations'>('users');
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [inviteData, setInviteData] = useState<InviteFormData>({ email: '', role: 'user' });
  const [editData, setEditData] = useState<EditUserData>({ name: '', role: 'user', is_active: true });
  const [inviteError, setInviteError] = useState('');
  const [inviteSuccess, setInviteSuccess] = useState(false);

  const { data: usersData } = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => adminApi.getUsers(),
    select: r => r.data,
  });

  const { data: invitationsData } = useQuery({
    queryKey: ['admin-invitations'],
    queryFn: () => adminApi.getInvitations(),
    select: r => r.data,
  });

  const inviteMutation = useMutation({
    mutationFn: () => adminApi.inviteUser(inviteData.email, inviteData.role),
    onSuccess: () => {
      setInviteSuccess(true);
      setInviteData({ email: '', role: 'user' });
      queryClient.invalidateQueries({ queryKey: ['admin-invitations'] });
    },
    onError: (err: any) => {
      setInviteError(err.response?.data?.error || 'Failed to send invitation');
    },
  });

  const updateUserMutation = useMutation({
    mutationFn: (data: { userId: string } & EditUserData) =>
      adminApi.updateUser(data.userId, { name: data.name, role: data.role, is_active: data.is_active }),
    onSuccess: () => {
      setEditingUser(null);
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
  });

  const deactivateMutation = useMutation({
    mutationFn: (userId: string) => adminApi.deleteUser(userId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-users'] }),
  });

  const deleteInvitationMutation = useMutation({
    mutationFn: (id: string) => adminApi.deleteInvitation(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-invitations'] }),
  });

  const users = usersData?.users || [];
  const invitations = invitationsData?.invitations || [];

  const openEditModal = (user: User) => {
    setEditingUser(user);
    setEditData({ name: user.name || '', role: user.role, is_active: user.is_active });
  };

  const closeInviteModal = () => {
    setShowInviteModal(false);
    setInviteError('');
    setInviteSuccess(false);
  };

  return (
    <div className="flex h-screen bg-[#F8FAFC]">
      <Sidebar admin />
      <main className="flex-1 overflow-y-auto p-8">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-gray-900">User Management</h1>
          <Button
            onClick={() => { setShowInviteModal(true); setInviteError(''); setInviteSuccess(false); }}
            leftIcon={<UserPlus className="h-4 w-4" />}
          >
            Invite User
          </Button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mb-4 border-b border-gray-200">
          {(['users', 'invitations'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors capitalize ${
                activeTab === tab
                  ? 'border-[#1B4B8A] text-[#1B4B8A]'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              {tab}
              {tab === 'invitations' && invitations.filter(i => i.status === 'pending').length > 0 && (
                <span className="ml-1.5 bg-amber-100 text-amber-700 text-xs px-1.5 py-0.5 rounded-full">
                  {invitations.filter(i => i.status === 'pending').length}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Users Table */}
        {activeTab === 'users' && (
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  {['Name', 'Email', 'Role', 'Status', 'Last Login', 'Sessions', 'Actions'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {users.map(user => (
                  <tr key={user.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-8 w-8 rounded-full bg-[#1B4B8A] flex items-center justify-center text-white text-xs font-semibold flex-shrink-0">
                          {user.name?.[0]?.toUpperCase() || user.email[0].toUpperCase()}
                        </div>
                        <span className="font-medium text-gray-900">{user.name || '—'}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-gray-600 font-mono text-xs">{user.email}</td>
                    <td className="px-4 py-3">
                      <Badge variant={user.role === 'admin' ? 'primary' : 'neutral'}>
                        {user.role === 'admin'
                          ? <Shield className="h-3 w-3 mr-1 inline" />
                          : <UserIcon className="h-3 w-3 mr-1 inline" />}
                        {user.role}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={user.is_active ? 'success' : 'danger'}>
                        {user.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-gray-500 text-xs">
                      {user.last_login ? format(new Date(user.last_login), 'dd MMM yyyy') : 'Never'}
                    </td>
                    <td className="px-4 py-3 text-gray-700">{user.session_count || 0}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => openEditModal(user)}
                          className="p-1.5 text-gray-400 hover:text-[#1B4B8A] hover:bg-blue-50 rounded-lg transition-colors"
                          title="Edit"
                        >
                          <Edit className="h-4 w-4" />
                        </button>
                        {user.is_active && (
                          <button
                            onClick={() => {
                              if (confirm(`Deactivate ${user.email}?`)) {
                                deactivateMutation.mutate(user.id);
                              }
                            }}
                            className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                            title="Deactivate"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {users.length === 0 && (
              <div className="p-8 text-center text-gray-400">No users found</div>
            )}
          </div>
        )}

        {/* Invitations Table */}
        {activeTab === 'invitations' && (
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  {['Email', 'Role', 'Invited By', 'Sent Date', 'Expires', 'Status', 'Actions'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {invitations.map(inv => (
                  <tr key={inv.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-900">{inv.email}</td>
                    <td className="px-4 py-3">
                      <Badge variant={inv.role === 'admin' ? 'primary' : 'neutral'}>{inv.role}</Badge>
                    </td>
                    <td className="px-4 py-3 text-gray-500">{inv.inviter_name || '—'}</td>
                    <td className="px-4 py-3 text-gray-500 text-xs">
                      {format(new Date(inv.created_at), 'dd MMM yyyy')}
                    </td>
                    <td className="px-4 py-3 text-gray-500 text-xs">
                      {format(new Date(inv.expires_at), 'dd MMM yyyy')}
                    </td>
                    <td className="px-4 py-3">
                      {inv.status === 'pending' && <Badge variant="warning"><Clock className="h-3 w-3 mr-1 inline" />Pending</Badge>}
                      {inv.status === 'accepted' && <Badge variant="success"><CheckCircle className="h-3 w-3 mr-1 inline" />Accepted</Badge>}
                      {inv.status === 'expired' && <Badge variant="danger"><AlertCircle className="h-3 w-3 mr-1 inline" />Expired</Badge>}
                    </td>
                    <td className="px-4 py-3">
                      {inv.status === 'pending' && (
                        <button
                          onClick={() => {
                            if (confirm(`Revoke invitation for ${inv.email}?`)) {
                              deleteInvitationMutation.mutate(inv.id);
                            }
                          }}
                          className="text-xs text-red-500 hover:underline"
                        >
                          Revoke
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {invitations.length === 0 && (
              <div className="p-8 text-center text-gray-400">No invitations found</div>
            )}
          </div>
        )}
      </main>

      {/* Invite Modal */}
      <Modal isOpen={showInviteModal} onClose={closeInviteModal} title="Invite User">
        {inviteSuccess ? (
          <div className="text-center py-4">
            <div className="w-14 h-14 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="h-8 w-8 text-green-600" />
            </div>
            <p className="font-semibold text-gray-900 mb-1">Invitation sent!</p>
            <p className="text-sm text-gray-500 mb-6">
              An invitation email has been sent to the user via Microsoft.
            </p>
            <Button className="w-full" onClick={closeInviteModal}>Done</Button>
          </div>
        ) : (
          <div className="space-y-4">
            {inviteError && (
              <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-lg p-3">
                <AlertCircle className="h-4 w-4 text-red-500 flex-shrink-0" />
                <p className="text-red-700 text-sm">{inviteError}</p>
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  type="email"
                  value={inviteData.email}
                  onChange={(e) => setInviteData(p => ({ ...p, email: e.target.value }))}
                  placeholder="user@company.com"
                  className="w-full pl-9 pr-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#1B4B8A]"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Role</label>
              <select
                value={inviteData.role}
                onChange={(e) => setInviteData(p => ({ ...p, role: e.target.value as any }))}
                className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#1B4B8A] bg-white"
              >
                <option value="user">User</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div className="flex gap-3 pt-2">
              <Button variant="secondary" className="flex-1" onClick={closeInviteModal}>
                Cancel
              </Button>
              <Button
                className="flex-1"
                loading={inviteMutation.isPending}
                onClick={() => inviteMutation.mutate()}
                disabled={!inviteData.email}
              >
                Send Invitation
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Edit User Modal */}
      <Modal isOpen={!!editingUser} onClose={() => setEditingUser(null)} title="Edit User">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Name</label>
            <input
              type="text"
              value={editData.name}
              onChange={(e) => setEditData(p => ({ ...p, name: e.target.value }))}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#1B4B8A]"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Role</label>
            <select
              value={editData.role}
              onChange={(e) => setEditData(p => ({ ...p, role: e.target.value as any }))}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#1B4B8A] bg-white"
            >
              <option value="user">User</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setEditData(p => ({ ...p, is_active: !p.is_active }))}
              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                editData.is_active ? 'bg-[#1B4B8A]' : 'bg-gray-200'
              }`}
            >
              <span className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                editData.is_active ? 'translate-x-4' : 'translate-x-0.5'
              }`} />
            </button>
            <label className="text-sm text-gray-700">
              {editData.is_active ? 'Active' : 'Inactive'}
            </label>
          </div>
          <div className="flex gap-3 pt-2">
            <Button variant="secondary" className="flex-1" onClick={() => setEditingUser(null)}>
              Cancel
            </Button>
            <Button
              className="flex-1"
              loading={updateUserMutation.isPending}
              onClick={() => updateUserMutation.mutate({ userId: editingUser!.id, ...editData })}
            >
              Save Changes
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
