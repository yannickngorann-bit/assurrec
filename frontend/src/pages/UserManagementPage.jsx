import React, { useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import { canEdit } from '../utils/auth';

const UserManagementPage = () => {
  const userCanEdit = canEdit();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [formMsg, setFormMsg] = useState({ type: '', text: '' });
  const [form, setForm] = useState({ nom: '', password: '', role: 'USER' });
  const [roles, setRoles] = useState(['ADMIN','AGENT','REPORTING']);
  const [creating, setCreating] = useState(false);
  const [resetUser, setResetUser] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({ nom: '', role: 'USER' });
  const [filterRole, setFilterRole] = useState('ALL');
  const [toasts, setToasts] = useState([]);

  let role = '';
  try { role = (localStorage.getItem('role') || sessionStorage.getItem('role') || '').toUpperCase(); } catch {}
  const isAdmin = role === 'ADMIN';

  const fetchUsers = async () => {
    setLoading(true); setError('');
    try {
      const { data } = await api.get('/utilisateurs');
      setUsers(data);
    } catch (e) {
      const msg = e.response?.data?.message || 'Erreur chargement utilisateurs';
      setError(msg);
      addToast({ type: 'error', text: msg });
    } finally { setLoading(false); }
  };

  const fetchRoles = async () => {
    try {
      const { data } = await api.get('/utilisateurs/roles');
      if (Array.isArray(data) && data.length) {
        // Union simple avec les rôles par défaut pour garantir la complétude
        const set = new Set([...roles, ...data]);
        setRoles(Array.from(set));
      }
    } catch(e) {
      // fallback silencieux
    }
  };

  useEffect(() => {
    if (isAdmin) { fetchUsers(); fetchRoles(); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.nom || !form.password) return;
    setCreating(true); setError('');
    try {
      await api.post('/utilisateurs', { nom: form.nom, password: form.password, role: form.role });
      setForm({ nom: '', password: '', role: 'USER' });
      setFormMsg({ type: 'success', text: 'Utilisateur créé avec succès.' });
      addToast({ type: 'success', text: 'Utilisateur créé.' });
      fetchUsers();
    } catch (e) {
      const msg = e.response?.data?.message || 'Erreur création';
      setError(msg);
      setFormMsg({ type: 'error', text: msg });
      addToast({ type: 'error', text: msg });
    } finally { setCreating(false); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Supprimer cet utilisateur ?')) return;
    try {
      await api.delete(`/utilisateurs/${id}`);
      setUsers(u => u.filter(x => x.id !== id));
      addToast({ type: 'success', text: 'Utilisateur supprimé.' });
    } catch (e) {
      const msg = e.response?.data?.message || 'Erreur suppression';
      addToast({ type: 'error', text: msg });
      alert(msg);
    }
  };

  const startEdit = (u) => {
    setEditingId(u.id);
    setEditForm({ nom: u.nom, role: u.role || 'USER' });
  };
  const cancelEdit = () => {
    setEditingId(null);
    setEditForm({ nom: '', role: 'USER' });
  };
  const saveEdit = async () => {
    if (!editingId) return;
    try {
      await api.put(`/utilisateurs/${editingId}`, { nom: editForm.nom, role: editForm.role });
      setUsers(list => list.map(x => x.id === editingId ? { ...x, nom: editForm.nom, role: editForm.role } : x));
      cancelEdit();
      addToast({ type: 'success', text: 'Utilisateur mis à jour.' });
    } catch (e) {
      const msg = e.response?.data?.message || 'Erreur mise à jour';
      addToast({ type: 'error', text: msg });
      alert(msg);
    }
  };

  const handleResetPassword = async () => {
    if (!resetUser?.id || !resetUser.newPassword) return;
    try {
      await api.patch(`/utilisateurs/${resetUser.id}/password`, { password: resetUser.newPassword });
      setResetUser(null);
      addToast({ type: 'success', text: 'Mot de passe réinitialisé.' });
      alert('Mot de passe réinitialisé');
    } catch (e) {
      const msg = e.response?.data?.message || 'Erreur réinitialisation';
      addToast({ type: 'error', text: msg });
      alert(msg);
    }
  };

  // Toast helpers
  const addToast = ({ type, text }) => {
    const id = Date.now() + Math.random();
    setToasts(t => [...t, { id, type, text }]);
    setTimeout(() => {
      setToasts(t => t.filter(x => x.id !== id));
    }, 3000);
  };
  const removeToast = (id) => setToasts(t => t.filter(x => x.id !== id));

  // Filtrage par rôle
  const filteredUsers = useMemo(() => {
    if (filterRole === 'ALL') return users;
    return users.filter(u => (u.role || '').toUpperCase() === filterRole);
  }, [users, filterRole]);

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold">Gestion des utilisateurs</h2>
      {!isAdmin && (
        <div className="relative">
          <div className="p-4 border rounded bg-gray-100 text-gray-600">
            Accès restreint. Connectez-vous avec un compte ADMIN pour gérer les utilisateurs.
          </div>
          <div className="absolute inset-0 bg-gray-300 bg-opacity-50 backdrop-blur-sm rounded" />
        </div>
      )}
      {isAdmin && (
        <>
          {userCanEdit && (
            <form onSubmit={handleCreate} className="bg-white p-4 rounded shadow space-y-4 max-w-md">
              <h3 className="font-semibold">Créer un utilisateur</h3>
              {error && <div className="text-sm text-red-600">{error}</div>}
              {formMsg.text && (
                <div className={`text-sm ${formMsg.type === 'error' ? 'text-red-600' : 'text-green-600'}`}>{formMsg.text}</div>
              )}
              <div className="space-y-2">
                <input
                  type="text"
                  placeholder="Nom"
                  value={form.nom}
                  onChange={e => setForm(f => ({ ...f, nom: e.target.value }))}
                  className="w-full border rounded px-3 py-2 text-sm"
                  required
                />
                <input
                  type="password"
                  placeholder="Mot de passe"
                  value={form.password}
                  onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                  className="w-full border rounded px-3 py-2 text-sm"
                  required
                />
                <select
                  value={form.role}
                  onChange={e => setForm(f => ({ ...f, role: e.target.value }))}
                  className="w-full border rounded px-3 py-2 text-sm"
                >
                  {roles.map(r => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                disabled={creating}
                className="px-4 py-2 text-sm rounded bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {creating ? 'Création...' : 'Créer'}
              </button>
            </form>
          )}

          <div className="bg-white p-4 rounded shadow">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold">Utilisateurs</h3>
              <div className="flex items-center gap-2">
                <select
                  value={filterRole}
                  onChange={e => setFilterRole(e.target.value)}
                  className="text-xs px-2 py-1 border rounded"
                >
                  <option value="ALL">Tous les rôles</option>
                  {roles.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
                <button
                  onClick={fetchUsers}
                  disabled={loading}
                  className="text-xs px-2 py-1 rounded bg-gray-200 hover:bg-gray-300"
                >
                  {loading ? '...' : 'Rafraîchir'}
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 text-left">
                    <th className="px-2 py-1">ID</th>
                    <th className="px-2 py-1">Nom</th>
                    <th className="px-2 py-1">Rôle</th>
                    <th className="px-2 py-1">Créé</th>
                    {userCanEdit && <th className="px-2 py-1">Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map(u => (
                    <tr key={u.id} className="border-t">
                      <td className="px-2 py-1">{u.id}</td>
                      <td className="px-2 py-1">
                        {editingId === u.id ? (
                          <input
                            type="text"
                            value={editForm.nom}
                            onChange={e => setEditForm(f => ({ ...f, nom: e.target.value }))}
                            className="border rounded px-2 py-1 text-sm"
                          />
                        ) : u.nom}
                      </td>
                      <td className="px-2 py-1">
                        {editingId === u.id ? (
                          <select
                            value={editForm.role}
                            onChange={e => setEditForm(f => ({ ...f, role: e.target.value }))}
                            className="border rounded px-2 py-1 text-sm"
                          >
                            {roles.map(r => <option key={r} value={r}>{r}</option>)}
                          </select>
                        ) : (u.role || '')}
                      </td>
                      {/* created_at n'existe pas dans la structure actuelle, suppression de l'affichage */}
                      <td className="px-2 py-1 text-xs">—</td>
                      {userCanEdit && (
                        <td className="px-2 py-1 space-x-1">
                          {editingId === u.id ? (
                            <>
                              <button onClick={saveEdit} className="text-xs px-2 py-1 rounded bg-green-600 text-white hover:bg-green-700">Enreg.</button>
                              <button onClick={cancelEdit} className="text-xs px-2 py-1 rounded bg-gray-300 hover:bg-gray-400">Annuler</button>
                            </>
                          ) : (
                            <>
                              <button
                                onClick={() => startEdit(u)}
                                className="text-xs px-2 py-1 rounded bg-blue-600 text-white hover:bg-blue-700"
                              >Edit</button>
                              <button
                                onClick={() => setResetUser({ id: u.id, nom: u.nom, newPassword: '' })}
                                className="text-xs px-2 py-1 rounded bg-yellow-500 text-white hover:bg-yellow-600"
                              >Pwd</button>
                              <button
                                onClick={() => handleDelete(u.id)}
                                className="text-xs px-2 py-1 rounded bg-red-600 text-white hover:bg-red-700"
                              >Suppr</button>
                            </>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                  {filteredUsers.length === 0 && (
                    <tr><td colSpan={5} className="px-2 py-4 text-center text-gray-500">Aucun utilisateur</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Toast container */}
      <div className="fixed top-4 right-4 z-50 space-y-2">
        {toasts.map(t => (
          <div
            key={t.id}
            onClick={() => removeToast(t.id)}
            className={`cursor-pointer shadow text-white px-4 py-2 rounded ${t.type === 'error' ? 'bg-red-600' : 'bg-green-600'}`}
          >
            {t.text}
          </div>
        ))}
      </div>
      {resetUser && (
        <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded shadow w-full max-w-sm space-y-4">
            <h4 className="font-semibold">Réinitialiser mot de passe</h4>
            <p className="text-xs text-gray-600">Utilisateur: {resetUser.nom}</p>
            <input
              type="password"
              value={resetUser.newPassword}
              onChange={e => setResetUser(r => ({ ...r, newPassword: e.target.value }))}
              className="w-full border rounded px-3 py-2 text-sm"
              placeholder="Nouveau mot de passe"
            />
            <div className="flex gap-2 justify-end">
              <button onClick={() => setResetUser(null)} className="px-3 py-1 text-sm rounded bg-gray-200 hover:bg-gray-300">Annuler</button>
              <button onClick={handleResetPassword} disabled={!resetUser.newPassword} className="px-3 py-1 text-sm rounded bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50">Valider</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserManagementPage;
