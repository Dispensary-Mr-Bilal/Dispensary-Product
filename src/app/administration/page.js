'use client';
import { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  ShieldCheck, UserPlus, Settings, FileText, Lock, 
  CheckCircle2, AlertCircle, RefreshCw, Key, Search,
  Filter, Edit2, Shield, Plus, Check, Save, UserCheck, UserX, Trash2,
  Building2, Briefcase, GitFork, AlertTriangle, Eye, EyeOff, Power
} from 'lucide-react';
import { AppLayout, useCurrentUser } from '@/components/layout/AppLayout';
import { Card, Badge, Button, PageHeader, EmptyState, LoadingSpinner, Tabs, SearchableSelect, Pagination, usePagination } from '@/components/ui/UiElements';
import { Modal } from '@/components/ui/Modal';

const inputCls = 'w-full px-3.5 h-10 text-xs bg-white dark:bg-[#071629] border border-[#E2EDF8] dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] transition-all shadow-xs';
const labelCls = 'block text-xs font-semibold text-[#102746] dark:text-slate-300 mb-1.5';

const MODULES_LIST = [
  'administration', 'appointments', 'assets', 'billing',
  'consultations', 'crm', 'doctors', 'finance',
  'hr', 'laboratory', 'operations', 'patients',
  'pharmacy', 'procurement', 'reception', 'reports'
];

export default function AdministrationPage() {
  const currentUser = useCurrentUser();
  const [users, setUsers] = useState([]);
  const [rolesList, setRolesList] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [branches, setBranches] = useState([]);
  const [sysSettings, setSysSettings] = useState({});
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('users');

  // Search & Filter state for Users
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [branchFilter, setBranchFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [viewUser, setViewUser] = useState(null);
  const [viewUserLogs, setViewUserLogs] = useState([]);
  const [viewUserLoading, setViewUserLoading] = useState(false);
  const [resetHandoffLink, setResetHandoffLink] = useState('');

  // Modals
  const [isAddUserOpen, setIsAddUserOpen] = useState(false);
  const [isEditUserOpen, setIsEditUserOpen] = useState(false);
  const [isResetPassOpen, setIsResetPassOpen] = useState(false);
  const [isAddDeptOpen, setIsAddDeptOpen] = useState(false);
  const [editingDept, setEditingDept] = useState(null);
  const [isAddDesigOpen, setIsAddDesigOpen] = useState(false);
  const [editingDesig, setEditingDesig] = useState(null);
  const [isAddBranchOpen, setIsAddBranchOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState(null);

  const [selectedUserForEdit, setSelectedUserForEdit] = useState(null);
  const [selectedUserForPass, setSelectedUserForPass] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [showAddPass, setShowAddPass] = useState(false);
  const [showAddConfirmPass, setShowAddConfirmPass] = useState(false);
  const [showResetPass, setShowResetPass] = useState(false);

  // User form (add)
  const [userForm, setUserForm] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
    full_name: '',
    role: 'Doctor',
    phone: '',
    employee_id: '',
    designation_id: '',
    department_id: '',
    branch_id: '',
    branch_ids: [],
    status: 'active',
  });

  // Edit user form
  const [editForm, setEditForm] = useState({
    id: null,
    username: '',
    full_name: '',
    email: '',
    phone: '',
    role: '',
    employee_id: '',
    designation_id: '',
    department_id: '',
    branch_id: '',
    branch_ids: [],
    status: 'active',
  });

  // Department form
  const [deptForm, setDeptForm] = useState({
    name: '',
    code: '',
    description: '',
    status: 'active',
  });

  // Designation form
  const [desigForm, setDesigForm] = useState({
    name: '',
    department_id: '',
    description: '',
    status: 'active',
  });

  // Branch form
  const [branchForm, setBranchForm] = useState({
    name: '',
    code: '',
    address: '',
    phone: '',
    status: 'active',
  });

  // Role & Permissions Matrix state
  const [selectedRole, setSelectedRole] = useState('Doctor');
  const [rolePermissions, setRolePermissions] = useState([]);
  const [rolePermissionsLoading, setRolePermissionsLoading] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Permanent Delete Modal state for Users
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);

  const handleDeleteUser = async () => {
    if (!userToDelete) return;
    setDeleting(true);
    setDeleteError('');
    try {
      const res = await fetch(`/api/administration/users?id=${userToDelete.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setDeleteError(json.error || json.message || 'Failed to permanently delete user account.');
        return;
      }
      setDeleteModalOpen(false);
      setUserToDelete(null);
      fetchAllData();
    } catch (err) {
      setDeleteError(err.message || 'Network error deleting user.');
    } finally {
      setDeleting(false);
    }
  };

  // Fetch all base admin data
  const fetchAllData = useCallback(async () => {
    try {
      setLoading(true);
      const [uRes, rRes, dRes, desRes, bRes, sRes, aRes] = await Promise.all([
        fetch('/api/administration/users', { credentials: 'include' }),
        fetch('/api/administration/roles', { credentials: 'include' }),
        fetch('/api/administration/departments', { credentials: 'include' }),
        fetch('/api/administration/designations', { credentials: 'include' }),
        fetch('/api/administration/branches', { credentials: 'include' }),
        fetch('/api/administration/settings', { credentials: 'include' }),
        fetch('/api/administration/audit', { credentials: 'include' }),
      ]);

      const [uJson, rJson, dJson, desJson, bJson, sJson, aJson] = await Promise.all([
        uRes.json(), rRes.json(), dRes.json(), desRes.json(), bRes.json(), sRes.json(), aRes.json()
      ]);

      if (uJson?.success) setUsers(uJson.data || []);
      if (rJson?.success && rJson.data) {
        setRolesList(rJson.data.roles || []);
        setRolePermissions(rJson.data.permissions || []);
      }
      if (dJson?.success) setDepartments(dJson.data || []);
      if (desJson?.success) setDesignations(desJson.data || []);
      if (bJson?.success) setBranches(bJson.data || []);
      if (sJson?.success && sJson.data?.settings) setSysSettings(sJson.data.settings || {});
      if (aJson?.success) setAuditLogs(aJson.data || []);
    } catch (err) {
      console.error('Error fetching admin data:', err);
      setError('Failed to load system administration data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  // Filtered Users
  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const q = userSearch.toLowerCase();
      const matchesSearch =
        !q ||
        u.full_name?.toLowerCase().includes(q) ||
        u.username?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q) ||
        u.employee_id?.toLowerCase().includes(q);

      const matchesRole = roleFilter === 'ALL' || u.role === roleFilter;
      const matchesBranch = branchFilter === 'ALL' || String(u.branch_id || '') === String(branchFilter) || (u.branch_access || []).some((ba) => String(ba.branch_id) === String(branchFilter));
      const matchesStatus = statusFilter === 'ALL' || u.status === statusFilter;

      return matchesSearch && matchesRole && matchesBranch && matchesStatus;
    });
  }, [users, userSearch, roleFilter, branchFilter, statusFilter]);

  const openViewAccountModal = async (u) => {
    setViewUser(u);
    setViewUserLogs([]);
    setResetHandoffLink('');
    setViewUserLoading(true);
    try {
      const res = await fetch(`/api/administration/audit?userId=${u.id}&limit=15`, { credentials: 'include' });
      const json = await res.json();
      if (json?.success) setViewUserLogs(json.data || []);
    } catch {
      // Ignore
    } finally {
      setViewUserLoading(false);
    }
  };

  const handleRevokeSessions = async (u) => {
    setError('');
    setSuccessMsg('');
    try {
      const res = await fetch('/api/administration/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ id: u.id, action: 'revoke_sessions' }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setSuccessMsg(json.message || 'Sessions revoked');
        fetchAllData();
      } else {
        setError(json.message || 'Failed to revoke sessions');
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleInitiatePasswordReset = async (u) => {
    setError('');
    setSuccessMsg('');
    try {
      const res = await fetch('/api/administration/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ id: u.id, action: 'initiate_password_reset' }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        const origin = typeof window !== 'undefined' ? window.location.origin : '';
        if (json.data?.resetPath) {
          setResetHandoffLink(`${origin}${json.data.resetPath}`);
        }
        setSuccessMsg(json.message || 'Password reset initiated');
        fetchAllData();
      } else {
        setError(json.message || 'Failed to initiate password reset');
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const userPagination = usePagination(filteredUsers, 25);
  const auditPagination = usePagination(auditLogs, 25);


  // Handle Add User
  const handleCreateUser = async (e) => {
    e.preventDefault();
    setError('');
    if (userForm.password !== userForm.confirmPassword) {
      return setError('Passwords do not match');
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/administration/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(userForm),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to create user');
      } else {
        setIsAddUserOpen(false);
        setUserForm({
          username: '', email: '', password: '', confirmPassword: '', full_name: '',
          role: 'Doctor', phone: '', employee_id: '', designation_id: '',
          department_id: '', branch_id: '', status: 'active',
        });
        setSuccessMsg(`User account provisioned successfully.`);
        fetchAllData();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Open Edit User Modal
  const openEditModal = (u) => {
    setSelectedUserForEdit(u);
    setEditForm({
      id: u.id,
      username: u.username,
      full_name: u.full_name,
      email: u.email,
      phone: u.phone || '',
      role: u.role,
      employee_id: u.employee_id || '',
      designation_id: u.designation_id || '',
      department_id: u.department_id || '',
      branch_id: u.branch_id || '',
      branch_ids: (u.branch_access || []).map((ba) => Number(ba.branch_id)),
      status: u.status,
    });
    setError('');
    setIsEditUserOpen(true);
  };

  // Handle Update User
  const handleUpdateUser = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/administration/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(editForm),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to update user');
      } else {
        setIsEditUserOpen(false);
        setSuccessMsg(`User '${editForm.full_name}' updated successfully.`);
        fetchAllData();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Toggle Status (Active / Suspended / Inactive)
  const handleSetStatus = async (userObj, newStatus) => {
    try {
      const res = await fetch('/api/administration/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ id: userObj.id, status: newStatus }),
      });
      const json = await res.json();
      if (json.success) {
        setSuccessMsg(`Account status for '${userObj.username}' changed to '${newStatus}'.`);
        fetchAllData();
      } else {
        setError(json.message || 'Status update failed');
      }
    } catch (err) {
      setError(err.message);
    }
  };

  // Handle Reset Password
  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!newPassword || newPassword.length < 8) {
      return setError('Password must be at least 8 characters long');
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/administration/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ id: selectedUserForPass.id, password: newPassword }),
      });
      const json = await res.json();
      if (json.success) {
        setIsResetPassOpen(false);
        setNewPassword('');
        setSuccessMsg(`Password for user '${selectedUserForPass.username}' was reset successfully.`);
      } else {
        setError(json.message || 'Password reset failed');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Create / Edit Department
  const resetDeptModal = () => {
    setIsAddDeptOpen(false);
    setEditingDept(null);
    setDeptForm({ name: '', code: '', description: '', status: 'active' });
  };

  const handleSaveDepartment = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/administration/departments', {
        method: editingDept ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(editingDept ? { id: editingDept.id, ...deptForm } : deptForm),
      });
      const json = await res.json();
      if (json.success) {
        resetDeptModal();
        setSuccessMsg(`Department ${editingDept ? 'updated' : 'created'} successfully`);
        fetchAllData();
      } else {
        setError(json.message || `Failed to ${editingDept ? 'update' : 'create'} department`);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Create / Edit Designation
  const resetDesigModal = () => {
    setIsAddDesigOpen(false);
    setEditingDesig(null);
    setDesigForm({ name: '', department_id: '', description: '', status: 'active' });
  };

  const handleSaveDesignation = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/administration/designations', {
        method: editingDesig ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(editingDesig ? { id: editingDesig.id, ...desigForm } : desigForm),
      });
      const json = await res.json();
      if (json.success) {
        resetDesigModal();
        setSuccessMsg(`Designation ${editingDesig ? 'updated' : 'created'} successfully`);
        fetchAllData();
      } else {
        setError(json.message || `Failed to ${editingDesig ? 'update' : 'create'} designation`);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Create / Edit Branch
  const resetBranchModal = () => {
    setIsAddBranchOpen(false);
    setEditingBranch(null);
    setBranchForm({ name: '', code: '', address: '', phone: '', status: 'active' });
  };

  const handleSaveBranch = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/administration/branches', {
        method: editingBranch ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(editingBranch ? { id: editingBranch.id, ...branchForm } : branchForm),
      });
      const json = await res.json();
      if (json.success) {
        resetBranchModal();
        setSuccessMsg(`Branch site ${editingBranch ? 'updated' : 'registered'} successfully`);
        fetchAllData();
      } else {
        setError(json.message || `Failed to ${editingBranch ? 'update' : 'create'} branch`);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleAdminStatus = async (endpoint, item, label) => {
    setError('');
    const nextStatus = item.status === 'active' ? 'inactive' : 'active';
    try {
      const res = await fetch(`/api/administration/${endpoint}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ id: item.id, status: nextStatus }),
      });
      const json = await res.json();
      if (json.success) {
        setSuccessMsg(`${label} status changed to '${nextStatus}'.`);
        fetchAllData();
      } else {
        setError(json.message || `Failed to update ${label} status`);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  // Handle Save System Settings
  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/administration/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ settings: sysSettings }),
      });
      const json = await res.json();
      if (json.success) {
        setSuccessMsg('Clinic and system configuration saved successfully');
        fetchAllData();
      } else {
        setError(json.message || 'Failed to update system settings');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Permission Matrix Update
  const handleTogglePermission = async (module, action, currentValue) => {
    const newValue = currentValue === 1 ? 0 : 1;
    setRolePermissions((prev) =>
      prev.map((p) => {
        if (p.role === selectedRole && p.module === module) {
          return { ...p, [action]: newValue };
        }
        return p;
      })
    );

    try {
      const currentPerm = rolePermissions.find(p => p.role === selectedRole && p.module === module) || {};
      await fetch('/api/administration/roles', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          role: selectedRole,
          module,
          can_view: action === 'can_view' ? newValue : (currentPerm.can_view || 0),
          can_create: action === 'can_create' ? newValue : (currentPerm.can_create || 0),
          can_edit: action === 'can_edit' ? newValue : (currentPerm.can_edit || 0),
          can_delete: action === 'can_delete' ? newValue : (currentPerm.can_delete || 0),
          can_approve: action === 'can_approve' ? newValue : (currentPerm.can_approve || 0),
        }),
      });
    } catch (err) {
      console.error('Failed to update permission:', err);
    }
  };

  const handleClearModulePermission = async (module) => {
    if (selectedRole === 'SuperAdmin') return;
    setRolePermissions((prev) =>
      prev.map((p) => (p.role === selectedRole && p.module === module
        ? { ...p, can_view: 0, can_create: 0, can_edit: 0, can_delete: 0, can_approve: 0 }
        : p))
    );
    try {
      await fetch(`/api/administration/roles?role=${encodeURIComponent(selectedRole)}&module=${encodeURIComponent(module)}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      setSuccessMsg(`Cleared ${selectedRole} permissions on ${module}.`);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteAdminItem = async (resource, id, label) => {
    setError('');
    setSuccessMsg('');
    try {
      const res = await fetch(`/api/administration/${resource}?id=${id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || `Failed to delete ${label}`);
      } else {
        setSuccessMsg(json.message || `${label} permanently deleted`);
        fetchAllData();
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const tabs = [
    { key: 'users', id: 'users', label: 'Staff Users & Accounts', badge: users.length || undefined },
    { key: 'roles', id: 'roles', label: 'Role & Permission Matrix', badge: rolesList.length || undefined },
    { key: 'departments', id: 'departments', label: 'Departments', badge: departments.length || undefined },
    { key: 'designations', id: 'designations', label: 'Designations', badge: designations.length || undefined },
    { key: 'branches', id: 'branches', label: 'Branches & Sites', badge: branches.length || undefined },
    { key: 'settings', id: 'settings', label: 'Clinic Configuration' },
    { key: 'audit', id: 'audit', label: 'Security Audit Trail', badge: auditLogs.length || undefined },
  ];

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          stacked
          title="Security, Administration & System Audit"
          subtitle="Real MySQL-backed user authentication, canonical roles, departments, designations and RBAC permissions"
          breadcrumb="DMS / Administration"
          actions={
            <div className="flex flex-wrap items-center gap-2.5">
              <Button variant="outline" size="md" onClick={() => setIsAddBranchOpen(true)}>
                <GitFork className="w-4 h-4 mr-1.5 text-[#16C79A]" /> Add Branch
              </Button>
              <Button variant="outline" size="md" onClick={() => setIsAddDeptOpen(true)}>
                <Building2 className="w-4 h-4 mr-1.5 text-[#087F8C]" /> Add Department
              </Button>
              <Button variant="outline" size="md" onClick={() => setIsAddDesigOpen(true)}>
                <Briefcase className="w-4 h-4 mr-1.5 text-[#087F8C]" /> Add Designation
              </Button>
              <Button variant="primary" size="md" onClick={() => setIsAddUserOpen(true)}>
                <UserPlus className="w-4 h-4 mr-1.5" /> Provision New User
              </Button>
            </div>
          }
        />

        {successMsg && (
          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs flex items-center justify-between font-medium">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{successMsg}</span>
            </div>
            <button type="button" onClick={() => setSuccessMsg('')} className="text-emerald-600 hover:underline text-[11px]">Dismiss</button>
          </div>
        )}

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-xs flex items-center justify-between font-medium">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>{error}</span>
            </div>
            <button type="button" onClick={() => setError('')} className="text-rose-600 hover:underline text-[11px]">Dismiss</button>
          </div>
        )}

        <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

        {/* TAB 1: USERS */}
        {activeTab === 'users' && (
          <div className="space-y-4">
            <Card className="p-4">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 absolute left-3 top-2.5 text-[#657A9D]" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search by name, username, email, ID..."
                    className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-[#E2EDF8] dark:border-navy-700 bg-white dark:bg-[#102746] text-[#102746] dark:text-white placeholder-slate-400 focus:outline-none focus:border-[#087F8C]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                  <SearchableSelect
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value)}
                    className="min-w-[150px]"
                    placeholder="All Roles"
                    searchPlaceholder="Filter roles..."
                    allowClear={false}
                  >
                    <option value="ALL">All Roles ({users.length})</option>
                    {rolesList.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </SearchableSelect>

                  <select
                    value={branchFilter}
                    onChange={(e) => setBranchFilter(e.target.value)}
                    className="px-2.5 py-1.5 text-xs rounded-xl border border-[#E2EDF8] dark:border-navy-700 bg-white dark:bg-[#102746] text-[#102746] dark:text-white focus:outline-none focus:border-[#087F8C]"
                  >
                    <option value="ALL">All Branches</option>
                    {branches.map((b) => (
                      <option key={b.id} value={String(b.id)}>{b.name}</option>
                    ))}
                  </select>

                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="px-2.5 py-1.5 text-xs rounded-xl border border-[#E2EDF8] dark:border-navy-700 bg-white dark:bg-[#102746] text-[#102746] dark:text-white focus:outline-none focus:border-[#087F8C]"
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="active">Active Only</option>
                    <option value="inactive">Inactive Only</option>
                    <option value="suspended">Suspended Only</option>
                    <option value="locked">Locked Only</option>
                  </select>
                </div>
              </div>
            </Card>

            <Card noPadding>
              <div className="overflow-x-auto rounded-[14px]">
                <table className="w-full text-left text-xs min-w-[980px]">
                  <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                    <tr>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[200px]">Staff Member</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[130px]">Username / ID</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[110px]">Role</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[130px]">Designation</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[130px]">Department</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[130px]">Branch</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[90px] text-center">Status</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[150px] text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2EDF8] dark:divide-slate-800">
                    {loading ? (
                      <tr>
                        <td colSpan="8" className="text-center py-10">
                          <LoadingSpinner text="Loading user accounts..." />
                        </td>
                      </tr>
                    ) : userPagination.paginatedItems.length === 0 ? (
                      <tr>
                        <td colSpan="8" className="py-8">
                          <EmptyState icon={ShieldCheck} title="No user accounts found" description="Provision staff accounts using the button above." />
                        </td>
                      </tr>
                    ) : (
                      userPagination.paginatedItems.map((u) => {
                        const isSuperAdmin = u.role === 'SuperAdmin';
                        return (
                          <tr key={u.id} className="hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40 transition-colors h-[54px]">
                            <td className="py-2.5 px-3">
                              <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-lg bg-[#087F8C]/15 text-[#087F8C] font-bold text-xs flex items-center justify-center shrink-0">
                                  {u.full_name ? u.full_name.charAt(0).toUpperCase() : 'U'}
                                </div>
                                <div>
                                  <span className="font-semibold text-slate-900 dark:text-slate-100 block">
                                    {u.full_name}
                                    {isSuperAdmin && (
                                      <span className="ml-2 text-[10px] text-amber-600 bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 rounded font-mono font-bold">
                                        SuperAdmin
                                      </span>
                                    )}
                                  </span>
                                  <span className="text-[11px] text-slate-400">{u.email}</span>
                                </div>
                              </div>
                            </td>
                            <td className="py-2.5 px-3 font-mono font-semibold text-slate-700 dark:text-slate-300">
                              @{u.username}
                              {u.employee_id && <span className="block text-[10px] text-slate-400 font-sans">ID: {u.employee_id}</span>}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <Badge variant={
                                u.role === 'SuperAdmin' ? 'danger' :
                                u.role === 'Doctor' ? 'primary' :
                                u.role === 'Accountant' ? 'success' :
                                u.role === 'Pharmacist' ? 'cyan' : 'primary'
                              }>
                                {u.role}
                              </Badge>
                            </td>
                            <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 font-medium">
                              {u.designation_name || '—'}
                            </td>
                            <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                              {u.department_name || '—'}
                            </td>
                            <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                              {u.branch_name || 'Main Hospital'}
                            </td>
                            <td className="py-2.5 px-3 text-center whitespace-nowrap">
                              <Badge variant={
                                u.status === 'active' ? 'success' :
                                u.status === 'suspended' ? 'danger' :
                                u.status === 'locked' ? 'warning' : 'default'
                              }>
                                {u.status}
                              </Badge>
                            </td>
                            <td className="py-2.5 px-3 text-center whitespace-nowrap">
                              <div className="flex items-center justify-center gap-1">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => openViewAccountModal(u)}
                                  className="h-7 w-7 p-0 rounded-lg text-slate-600 dark:text-slate-300"
                                  title="View account details & activity"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => openEditModal(u)}
                                  className="h-7 w-7 p-0 rounded-lg text-[#087F8C]"
                                  title="Edit staff details"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => { setSelectedUserForPass(u); setIsResetPassOpen(true); }}
                                  className="h-7 px-2 text-xs"
                                  title="Reset password"
                                >
                                  <Key className="w-3.5 h-3.5 mr-1 text-[#657A9D]" /> Pass
                                </Button>
                                {(!isSuperAdmin || (currentUser && currentUser.role === 'SuperAdmin' && Number(u.id) !== Number(currentUser.id))) && (
                                  <>
                                    {u.status === 'active' ? (
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => handleSetStatus(u, 'suspended')}
                                        className="h-7 w-7 p-0 rounded-lg text-rose-600 hover:bg-rose-50"
                                        title="Suspend account"
                                      >
                                        <UserX className="w-3.5 h-3.5" />
                                      </Button>
                                    ) : (
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => handleSetStatus(u, 'active')}
                                        className="h-7 w-7 p-0 rounded-lg text-emerald-600 hover:bg-emerald-50"
                                        title="Activate account"
                                      >
                                        <UserCheck className="w-3.5 h-3.5" />
                                      </Button>
                                    )}
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => {
                                        setUserToDelete(u);
                                        setDeleteError('');
                                        setDeleteModalOpen(true);
                                      }}
                                      title="Permanently Delete User Account"
                                      aria-label="Permanently Delete User Account"
                                      className="h-7 w-7 p-0 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </Button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <Pagination
                page={userPagination.page}
                totalPages={userPagination.totalPages}
                total={userPagination.total}
                limit={userPagination.limit}
                onPageChange={userPagination.setPage}
                onLimitChange={userPagination.setLimit}
                limits={[10, 25, 50, 100]}
              />
            </Card>
          </div>
        )}

        {/* TAB 2: ROLE & PERMISSION MATRIX */}
        {activeTab === 'roles' && (
          <div className="space-y-4">
            <Card className="p-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold text-[#102746] dark:text-white flex items-center gap-2">
                    <Shield className="w-4 h-4 text-[#087F8C]" />
                    <span>Server-Authoritative RBAC Permission Matrix</span>
                  </h3>
                  <p className="text-[11px] text-[#657A9D] mt-0.5">
                    Configure granular module access and operation privileges for each system role.
                  </p>
                </div>

                <div className="flex items-center gap-2 min-w-[200px]">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">Selected Role:</span>
                  <SearchableSelect
                    value={selectedRole}
                    onChange={(e) => setSelectedRole(e.target.value)}
                    className="font-bold text-[#087F8C] min-w-[160px]"
                    placeholder="Select Role"
                    searchPlaceholder="Search roles..."
                    allowClear={false}
                  >
                    {rolesList.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </SearchableSelect>
                </div>
              </div>
            </Card>

            <Card noPadding>
              <div className="overflow-x-auto rounded-[14px]">
                <table className="w-full text-left text-xs min-w-[700px]">
                  <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/60 text-[#657A9D] dark:text-slate-400 font-semibold border-b border-[#E2EDF8] dark:border-navy-700">
                    <tr>
                      <th className="py-3 px-4">System Module</th>
                      <th className="py-3 px-4 text-center">View</th>
                      <th className="py-3 px-4 text-center">Create</th>
                      <th className="py-3 px-4 text-center">Edit</th>
                      <th className="py-3 px-4 text-center">Delete</th>
                      <th className="py-3 px-4 text-center">Approve</th>
                      <th className="py-3 px-4 text-right">Clear</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2EDF8] dark:divide-slate-800">
                    {MODULES_LIST.map((mod) => {
                      const perm = rolePermissions.find(p => p.role === selectedRole && p.module === mod) || {};
                      const isSuper = selectedRole === 'SuperAdmin';
                      return (
                        <tr key={mod} className="hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40">
                          <td className="py-2.5 px-4 font-semibold text-slate-800 dark:text-slate-200 capitalize">
                            {mod}
                          </td>
                          {['can_view', 'can_create', 'can_edit', 'can_delete', 'can_approve'].map((action) => {
                            const val = isSuper ? 1 : (perm[action] || 0);
                            return (
                              <td key={action} className="py-2.5 px-4 text-center">
                                <input
                                  type="checkbox"
                                  disabled={isSuper}
                                  checked={val === 1}
                                  onChange={() => handleTogglePermission(mod, action, val)}
                                  className="w-4 h-4 rounded border-navy-700 text-[#087F8C] focus:ring-[#087F8C] cursor-pointer disabled:opacity-50"
                                />
                              </td>
                            );
                          })}
                          <td className="py-2.5 px-4 text-right">
                            {!isSuper && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleClearModulePermission(mod)}
                                title={`Remove all ${selectedRole} permissions on ${mod}`}
                                className="h-7 px-2 text-[11px] text-rose-600 hover:bg-rose-50"
                              >
                                Remove
                              </Button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}

        {/* TAB 3: DEPARTMENTS */}
        {activeTab === 'departments' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-sm font-bold text-[#102746] dark:text-white">Hospital &amp; Clinic Departments</h3>
                <p className="text-[11px] text-[#657A9D]">Organizational units for clinical, diagnostic, and administrative staff</p>
              </div>
              <Button variant="primary" size="sm" onClick={() => { setEditingDept(null); setError(''); setDeptForm({ name: '', code: '', description: '', status: 'active' }); setIsAddDeptOpen(true); }}>
                <Plus className="w-3.5 h-3.5 mr-1" /> New Department
              </Button>
            </div>

            <Card noPadding>
              <div className="overflow-x-auto rounded-[14px]">
                <table className="w-full text-left text-xs min-w-[700px]">
                  <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/60 text-[#657A9D] dark:text-slate-400 font-semibold border-b border-[#E2EDF8] dark:border-navy-700">
                    <tr>
                      <th className="py-3 px-4">Code</th>
                      <th className="py-3 px-4">Department Name</th>
                      <th className="py-3 px-4">Description</th>
                      <th className="py-3 px-4">Assigned Staff</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2EDF8] dark:divide-slate-800">
                    {departments.map((d) => (
                      <tr key={d.id} className="hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-4 font-mono font-bold text-[#087F8C]">{d.code}</td>
                        <td className="py-2.5 px-4 font-semibold text-slate-800 dark:text-slate-200">{d.name}</td>
                        <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">{d.description || '—'}</td>
                        <td className="py-2.5 px-4 font-mono font-semibold text-slate-700 dark:text-slate-300">{d.staff_count || 0}</td>
                        <td className="py-2.5 px-4">
                          <Badge variant={d.status === 'active' ? 'success' : 'default'}>{d.status}</Badge>
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditingDept(d);
                                setError('');
                                setDeptForm({
                                  name: d.name || '',
                                  code: d.code || '',
                                  description: d.description || '',
                                  status: d.status || 'active',
                                });
                                setIsAddDeptOpen(true);
                              }}
                              title="Edit Department"
                              aria-label="Edit Department"
                              className="h-7 w-7 p-0 text-slate-600 hover:bg-slate-100 rounded-lg"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleToggleAdminStatus('departments', d, `Department ${d.name}`)}
                              title={d.status === 'active' ? 'Deactivate Department' : 'Activate Department'}
                              aria-label={d.status === 'active' ? 'Deactivate Department' : 'Activate Department'}
                              className={`h-7 w-7 p-0 rounded-lg ${d.status === 'active' ? 'text-amber-600 hover:bg-amber-50' : 'text-emerald-600 hover:bg-emerald-50'}`}
                            >
                              <Power className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}

        {/* TAB 4: DESIGNATIONS */}
        {activeTab === 'designations' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-sm font-bold text-[#102746] dark:text-white">Staff Designations &amp; Job Titles</h3>
                <p className="text-[11px] text-[#657A9D]">Professional job titles independent from primary system roles</p>
              </div>
              <Button variant="primary" size="sm" onClick={() => { setEditingDesig(null); setError(''); setDesigForm({ name: '', department_id: '', description: '', status: 'active' }); setIsAddDesigOpen(true); }}>
                <Plus className="w-3.5 h-3.5 mr-1" /> New Designation
              </Button>
            </div>

            <Card noPadding>
              <div className="overflow-x-auto rounded-[14px]">
                <table className="w-full text-left text-xs min-w-[700px]">
                  <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/60 text-[#657A9D] dark:text-slate-400 font-semibold border-b border-[#E2EDF8] dark:border-navy-700">
                    <tr>
                      <th className="py-3 px-4">Designation Title</th>
                      <th className="py-3 px-4">Associated Department</th>
                      <th className="py-3 px-4">Description</th>
                      <th className="py-3 px-4">Active Staff</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2EDF8] dark:divide-slate-800">
                    {designations.map((des) => (
                      <tr key={des.id} className="hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-4 font-semibold text-slate-800 dark:text-slate-200">{des.name}</td>
                        <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">{des.department_name || 'General Hospital'}</td>
                        <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400">{des.description || '—'}</td>
                        <td className="py-2.5 px-4 font-mono font-semibold text-slate-700 dark:text-slate-300">{des.staff_count || 0}</td>
                        <td className="py-2.5 px-4">
                          <Badge variant={des.status === 'active' ? 'success' : 'default'}>{des.status}</Badge>
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditingDesig(des);
                                setError('');
                                setDesigForm({
                                  name: des.name || '',
                                  department_id: des.department_id ? String(des.department_id) : '',
                                  description: des.description || '',
                                  status: des.status || 'active',
                                });
                                setIsAddDesigOpen(true);
                              }}
                              title="Edit Designation"
                              aria-label="Edit Designation"
                              className="h-7 w-7 p-0 text-slate-600 hover:bg-slate-100 rounded-lg"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleToggleAdminStatus('designations', des, `Designation ${des.name}`)}
                              title={des.status === 'active' ? 'Deactivate Designation' : 'Activate Designation'}
                              aria-label={des.status === 'active' ? 'Deactivate Designation' : 'Activate Designation'}
                              className={`h-7 w-7 p-0 rounded-lg ${des.status === 'active' ? 'text-amber-600 hover:bg-amber-50' : 'text-emerald-600 hover:bg-emerald-50'}`}
                            >
                              <Power className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteAdminItem('designations', des.id, `Designation ${des.name}`)}
                              title="Delete Designation"
                              aria-label="Delete Designation"
                              className="h-7 w-7 p-0 rounded-lg text-rose-500 hover:bg-rose-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}

        {/* TAB 5: AUDIT LOGS */}
        {activeTab === 'audit' && (
          <div className="space-y-4">
            <Card noPadding>
              <div className="overflow-x-auto rounded-[14px]">
                <table className="w-full text-left text-xs min-w-[700px]">
                  <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/60 text-[#657A9D] dark:text-slate-400 font-semibold border-b border-[#E2EDF8] dark:border-navy-700">
                    <tr>
                      <th className="py-3 px-4">Timestamp</th>
                      <th className="py-3 px-4">Actor</th>
                      <th className="py-3 px-4">Action</th>
                      <th className="py-3 px-4">Module</th>
                      <th className="py-3 px-4">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2EDF8] dark:divide-slate-800">
                    {auditLogs.length === 0 ? (
                      <tr>
                        <td colSpan="5" className="text-center py-8 text-slate-400">No security audit logs recorded yet.</td>
                      </tr>
                    ) : (
                      auditPagination.paginatedItems.map((log) => (
                        <tr key={log.id} className="hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40">
                          <td className="py-2.5 px-4 font-mono text-[11px] text-slate-500">
                            {new Date(log.created_at).toLocaleString()}
                          </td>
                          <td className="py-2.5 px-4 font-bold text-slate-800 dark:text-slate-200">
                            {log.user_name || 'System'}
                          </td>
                          <td className="py-2.5 px-4">
                            <Badge variant="cyan">{log.action}</Badge>
                          </td>
                          <td className="py-2.5 px-4 capitalize font-medium text-slate-600 dark:text-slate-300">
                            {log.module}
                          </td>
                          <td className="py-2.5 px-4 text-slate-500 font-mono text-[11px] truncate max-w-xs">
                            {typeof log.details === 'object' ? JSON.stringify(log.details) : log.details || '—'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <Pagination
                page={auditPagination.page}
                totalPages={auditPagination.totalPages}
                total={auditPagination.total}
                limit={auditPagination.limit}
                onPageChange={auditPagination.setPage}
                onLimitChange={auditPagination.setLimit}
                limits={[10, 25, 50, 100]}
              />
            </Card>
          </div>
        )}

        {/* TAB 6: BRANCHES */}
        {activeTab === 'branches' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-sm font-bold text-[#102746] dark:text-white">Operating Branches &amp; Dispensary Sites</h3>
                <p className="text-[11px] text-[#657A9D]">Physical healthcare facilities, clinics, and regional dispensary branches</p>
              </div>
              <Button variant="primary" size="sm" onClick={() => { setEditingBranch(null); setError(''); setBranchForm({ name: '', code: '', address: '', phone: '', status: 'active' }); setIsAddBranchOpen(true); }}>
                <Plus className="w-3.5 h-3.5 mr-1" /> New Branch Site
              </Button>
            </div>

            <Card noPadding>
              <div className="overflow-x-auto rounded-[14px]">
                <table className="w-full text-left text-xs min-w-[700px]">
                  <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/60 text-[#657A9D] dark:text-slate-400 font-semibold border-b border-[#E2EDF8] dark:border-navy-700">
                    <tr>
                      <th className="py-3 px-4">Code</th>
                      <th className="py-3 px-4">Branch Name</th>
                      <th className="py-3 px-4">Physical Address</th>
                      <th className="py-3 px-4">Contact Phone</th>
                      <th className="py-3 px-4">Assigned Staff</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2EDF8] dark:divide-slate-800">
                    {branches.length === 0 ? (
                      <tr>
                        <td colSpan="7" className="text-center py-8 text-slate-400">No branch sites configured yet.</td>
                      </tr>
                    ) : (
                      branches.map((b) => (
                        <tr key={b.id} className="hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40">
                          <td className="py-2.5 px-4 font-mono font-bold text-[#087F8C]">{b.code}</td>
                          <td className="py-2.5 px-4 font-semibold text-slate-800 dark:text-slate-200">{b.name}</td>
                          <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">{b.address || '—'}</td>
                          <td className="py-2.5 px-4 font-mono text-slate-600 dark:text-slate-300">{b.phone || '—'}</td>
                          <td className="py-2.5 px-4 font-mono font-semibold text-slate-700 dark:text-slate-300">{b.staff_count || 0}</td>
                          <td className="py-2.5 px-4">
                            <Badge variant={b.status === 'active' ? 'success' : 'default'}>{b.status}</Badge>
                          </td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setEditingBranch(b);
                                  setError('');
                                  setBranchForm({
                                    name: b.name || '',
                                    code: b.code || '',
                                    address: b.address || '',
                                    phone: b.phone || '',
                                    status: b.status || 'active',
                                  });
                                  setIsAddBranchOpen(true);
                                }}
                                title="Edit Branch"
                                aria-label="Edit Branch"
                                className="h-7 w-7 p-0 text-slate-600 hover:bg-slate-100 rounded-lg"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleToggleAdminStatus('branches', b, `Branch ${b.name}`)}
                                title={b.status === 'active' ? 'Deactivate Branch' : 'Activate Branch'}
                                aria-label={b.status === 'active' ? 'Deactivate Branch' : 'Activate Branch'}
                                className={`h-7 w-7 p-0 rounded-lg ${b.status === 'active' ? 'text-amber-600 hover:bg-amber-50' : 'text-emerald-600 hover:bg-emerald-50'}`}
                              >
                                <Power className="w-3.5 h-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleDeleteAdminItem('branches', b.id, `Branch ${b.name}`)}
                                title="Delete Branch"
                                aria-label="Delete Branch"
                                className="h-7 w-7 p-0 rounded-lg text-rose-500 hover:bg-rose-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}

        {/* TAB 7: CLINIC SETTINGS */}
        {activeTab === 'settings' && (
          <div className="space-y-4">
            <Card className="p-6 max-w-4xl">
              <div className="border-b border-[#E2EDF8] dark:border-navy-700/60 pb-4 mb-5 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-[#102746] dark:text-white flex items-center gap-2">
                    <Settings className="w-4 h-4 text-[#087F8C]" />
                    <span>Clinic Identity &amp; System Configuration</span>
                  </h3>
                  <p className="text-[11px] text-[#657A9D] mt-0.5">
                    Central healthcare identity, operational prefixes, and clinical inventory rules stored in MySQL
                  </p>
                </div>
              </div>

              <form onSubmit={handleSaveSettings} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>Clinic / Hospital Name *</label>
                    <input
                      type="text"
                      required
                      value={sysSettings.clinic_name || ''}
                      onChange={(e) => setSysSettings({ ...sysSettings, clinic_name: e.target.value })}
                      placeholder="e.g. Jinnah Hospital Dispensary"
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className={labelCls}>Clinic Tagline</label>
                    <input
                      type="text"
                      value={sysSettings.clinic_tagline || ''}
                      onChange={(e) => setSysSettings({ ...sysSettings, clinic_tagline: e.target.value })}
                      placeholder="Excellence in Healthcare"
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className={labelCls}>Official Phone Number</label>
                    <input
                      type="text"
                      value={sysSettings.clinic_phone || ''}
                      onChange={(e) => setSysSettings({ ...sysSettings, clinic_phone: e.target.value })}
                      placeholder="+1 (555) 019-2834"
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className={labelCls}>Official Email Address</label>
                    <input
                      type="email"
                      value={sysSettings.clinic_email || ''}
                      onChange={(e) => setSysSettings({ ...sysSettings, clinic_email: e.target.value })}
                      placeholder="info@dispensary.com"
                      className={inputCls}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className={labelCls}>Clinic Physical Address</label>
                    <input
                      type="text"
                      value={sysSettings.clinic_address || ''}
                      onChange={(e) => setSysSettings({ ...sysSettings, clinic_address: e.target.value })}
                      placeholder="Full facility address"
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className={labelCls}>Clinic Urdu Header (Optional RTL Title)</label>
                    <input
                      type="text"
                      dir="rtl"
                      value={sysSettings.clinic_urdu_name || ''}
                      onChange={(e) => setSysSettings({ ...sysSettings, clinic_urdu_name: e.target.value })}
                      placeholder="کشور رزاق ویلفیئر میڈیکل سینٹر"
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className={labelCls}>Clinical Slip Footer Disclaimer</label>
                    <input
                      type="text"
                      value={sysSettings.clinic_slip_disclaimer ?? 'NOT VALID FOR COURT'}
                      onChange={(e) => setSysSettings({ ...sysSettings, clinic_slip_disclaimer: e.target.value })}
                      placeholder="NOT VALID FOR COURT"
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className={labelCls}>Currency Symbol * (e.g. Rs., PKR)</label>
                    <input
                      type="text"
                      value={sysSettings.currency_symbol || 'Rs.'}
                      onChange={(e) => setSysSettings({ ...sysSettings, currency_symbol: e.target.value })}
                      placeholder="e.g. Rs., PKR"
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className={labelCls}>Standard Tax Rate (%)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={sysSettings.tax_percentage || '0'}
                      onChange={(e) => setSysSettings({ ...sysSettings, tax_percentage: e.target.value })}
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className={labelCls}>Queue Token Prefix</label>
                    <input
                      type="text"
                      value={sysSettings.token_prefix || 'TKN'}
                      onChange={(e) => setSysSettings({ ...sysSettings, token_prefix: e.target.value })}
                      placeholder="TKN"
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className={labelCls}>Patient MRN Prefix</label>
                    <input
                      type="text"
                      value={sysSettings.mrn_prefix || 'MRN'}
                      onChange={(e) => setSysSettings({ ...sysSettings, mrn_prefix: e.target.value })}
                      placeholder="MRN"
                      className={inputCls}
                    />
                  </div>
                </div>

                <div className="pt-3 flex justify-end border-t border-[#E2EDF8] dark:border-navy-700">
                  <Button type="submit" variant="primary" size="md" loading={submitting}>
                    <Save className="w-3.5 h-3.5 mr-1.5" /> Save Configuration
                  </Button>
                </div>
              </form>
            </Card>
          </div>
        )}

        {/* MODAL: PROVISION NEW USER */}
        <Modal
          isOpen={isAddUserOpen}
          onClose={() => setIsAddUserOpen(false)}
          title="Provision New Staff User Account"
          subtitle="Assign primary role, designation, department, and branch in MySQL"
          size="lg"
        >
          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleCreateUser} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Full Staff Name *</label>
                <input
                  type="text"
                  required
                  value={userForm.full_name}
                  onChange={(e) => setUserForm({ ...userForm, full_name: e.target.value })}
                  placeholder="Enter staff full name"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Username *</label>
                <input
                  type="text"
                  required
                  value={userForm.username}
                  onChange={(e) => setUserForm({ ...userForm, username: e.target.value })}
                  placeholder="Enter unique username"
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Email Address *</label>
                <input
                  type="email"
                  required
                  value={userForm.email}
                  onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                  placeholder="staff@hospital.org"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Phone Number</label>
                <input
                  type="tel"
                  value={userForm.phone}
                  onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })}
                  placeholder="e.g. +1 (555) 000-0000"
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>Primary System Role *</label>
                <SearchableSelect
                  value={userForm.role}
                  onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}
                  placeholder="Select System Role"
                  searchPlaceholder="Search roles..."
                  allowClear={false}
                  className="font-bold"
                >
                  {rolesList.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </SearchableSelect>
              </div>

              <div>
                <label className={labelCls}>Designation</label>
                <SearchableSelect
                  value={userForm.designation_id}
                  onChange={(e) => setUserForm({ ...userForm, designation_id: e.target.value })}
                  placeholder="Select Designation"
                  searchPlaceholder="Search designations..."
                >
                  <option value="">Select Designation</option>
                  {designations.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </SearchableSelect>
              </div>

              <div>
                <label className={labelCls}>Department</label>
                <SearchableSelect
                  value={userForm.department_id}
                  onChange={(e) => setUserForm({ ...userForm, department_id: e.target.value })}
                  placeholder="Select Department"
                  searchPlaceholder="Search departments..."
                >
                  <option value="">Select Department</option>
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>{dept.name}</option>
                  ))}
                </SearchableSelect>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Employee ID (Optional)</label>
                <input
                  type="text"
                  value={userForm.employee_id}
                  onChange={(e) => setUserForm({ ...userForm, employee_id: e.target.value })}
                  placeholder="e.g. EMP-1042"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Primary Branch Assignment</label>
                <SearchableSelect
                  value={userForm.branch_id}
                  onChange={(e) => setUserForm({ ...userForm, branch_id: e.target.value })}
                  placeholder="Select Branch"
                  searchPlaceholder="Search branches..."
                >
                  <option value="">Select Branch</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </SearchableSelect>
              </div>
            </div>

            {branches.length > 0 && (
              <div>
                <label className={labelCls}>Additional Authorized Branches (Multi-Branch Access)</label>
                <div className="flex flex-wrap gap-3 p-2.5 rounded-xl border border-[#E2EDF8] dark:border-navy-700 bg-slate-50/70 dark:bg-[#0E1B33]">
                  {branches.map((b) => {
                    const checked = (userForm.branch_ids || []).includes(Number(b.id));
                    return (
                      <label key={b.id} className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const bid = Number(b.id);
                            const next = e.target.checked
                              ? Array.from(new Set([...(userForm.branch_ids || []), bid]))
                              : (userForm.branch_ids || []).filter((x) => x !== bid);
                            setUserForm({ ...userForm, branch_ids: next });
                          }}
                          className="rounded border-slate-300 text-[#087F8C] focus:ring-[#087F8C]"
                        />
                        <span>{b.name} ({b.code})</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className={labelCls}>Initial Password * (Min 8 chars)</label>
                <div className="relative flex items-center">
                  <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  <input
                    type={showAddPass ? 'text' : 'password'}
                    required
                    value={userForm.password}
                    onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                    placeholder="••••••••••••"
                    className={`${inputCls} pl-10 pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowAddPass(!showAddPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer p-0.5"
                    title={showAddPass ? 'Hide password' : 'Show password'}
                    aria-label={showAddPass ? 'Hide password' : 'Show password'}
                  >
                    {showAddPass ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className={labelCls}>Confirm Password *</label>
                <div className="relative flex items-center">
                  <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  <input
                    type={showAddConfirmPass ? 'text' : 'password'}
                    required
                    value={userForm.confirmPassword}
                    onChange={(e) => setUserForm({ ...userForm, confirmPassword: e.target.value })}
                    placeholder="••••••••••••"
                    className={`${inputCls} pl-10 pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowAddConfirmPass(!showAddConfirmPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer p-0.5"
                    title={showAddConfirmPass ? 'Hide password' : 'Show password'}
                    aria-label={showAddConfirmPass ? 'Hide password' : 'Show password'}
                  >
                    {showAddConfirmPass ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-[#E2EDF8] dark:border-navy-700">
              <Button variant="outline" size="md" onClick={() => setIsAddUserOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="md" loading={submitting}>
                Save &amp; Provision User
              </Button>
            </div>
          </form>
        </Modal>

        {/* MODAL: EDIT USER */}
        <Modal
          isOpen={isEditUserOpen}
          onClose={() => setIsEditUserOpen(false)}
          title="Edit Staff Account"
          subtitle="Modify user details, role assignment, and department"
          size="lg"
        >
          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleUpdateUser} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Full Staff Name *</label>
                <input
                  type="text"
                  required
                  value={editForm.full_name}
                  onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Username (Read-only)</label>
                <input
                  type="text"
                  disabled
                  value={editForm.username}
                  className={`${inputCls} opacity-60 cursor-not-allowed`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Email Address *</label>
                <input
                  type="email"
                  required
                  value={editForm.email}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Phone Number</label>
                <input
                  type="tel"
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>Primary System Role *</label>
                <SearchableSelect
                  value={editForm.role}
                  onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
                  placeholder="Select System Role"
                  searchPlaceholder="Search roles..."
                  allowClear={false}
                  className="font-bold"
                >
                  {rolesList.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </SearchableSelect>
              </div>

              <div>
                <label className={labelCls}>Designation</label>
                <SearchableSelect
                  value={editForm.designation_id}
                  onChange={(e) => setEditForm({ ...editForm, designation_id: e.target.value })}
                  placeholder="Select Designation"
                  searchPlaceholder="Search designations..."
                >
                  <option value="">Select Designation</option>
                  {designations.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </SearchableSelect>
              </div>

              <div>
                <label className={labelCls}>Department</label>
                <SearchableSelect
                  value={editForm.department_id}
                  onChange={(e) => setEditForm({ ...editForm, department_id: e.target.value })}
                  placeholder="Select Department"
                  searchPlaceholder="Search departments..."
                >
                  <option value="">Select Department</option>
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>{dept.name}</option>
                  ))}
                </SearchableSelect>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Account Status</label>
                <select
                  value={editForm.status}
                  onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                  className={inputCls}
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="suspended">Suspended</option>
                  <option value="locked">Locked</option>
                </select>
              </div>

              <div>
                <label className={labelCls}>Primary Branch Assignment</label>
                <SearchableSelect
                  value={editForm.branch_id}
                  onChange={(e) => setEditForm({ ...editForm, branch_id: e.target.value })}
                  placeholder="Select Branch"
                  searchPlaceholder="Search branches..."
                >
                  <option value="">Select Branch</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </SearchableSelect>
              </div>
            </div>

            {branches.length > 0 && (
              <div>
                <label className={labelCls}>Authorized Branches (Multi-Branch Access)</label>
                <div className="flex flex-wrap gap-3 p-2.5 rounded-xl border border-[#E2EDF8] dark:border-navy-700 bg-slate-50/70 dark:bg-[#0E1B33]">
                  {branches.map((b) => {
                    const checked = (editForm.branch_ids || []).includes(Number(b.id));
                    return (
                      <label key={b.id} className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const bid = Number(b.id);
                            const next = e.target.checked
                              ? Array.from(new Set([...(editForm.branch_ids || []), bid]))
                              : (editForm.branch_ids || []).filter((x) => x !== bid);
                            setEditForm({ ...editForm, branch_ids: next });
                          }}
                          className="rounded border-slate-300 text-[#087F8C] focus:ring-[#087F8C]"
                        />
                        <span>{b.name} ({b.code})</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="pt-2 flex justify-end gap-2 border-t border-[#E2EDF8] dark:border-navy-700">
              <Button variant="outline" size="md" onClick={() => setIsEditUserOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="md" loading={submitting}>
                Save Changes
              </Button>
            </div>
          </form>
        </Modal>

        {/* MODAL: RESET PASSWORD */}
        <Modal
          isOpen={isResetPassOpen}
          onClose={() => setIsResetPassOpen(false)}
          title="Administrative Password Reset"
          subtitle={`Set a new secure password for ${selectedUserForPass?.full_name} (@${selectedUserForPass?.username})`}
          size="md"
        >
          <form onSubmit={handleResetPassword} className="space-y-4 text-xs">
            <div>
              <label className={labelCls}>New Password * (Min 8 chars)</label>
              <div className="relative flex items-center">
                <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  type={showResetPass ? 'text' : 'password'}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className={`${inputCls} pl-10 pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowResetPass(!showResetPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer p-0.5"
                  title={showResetPass ? 'Hide password' : 'Show password'}
                  aria-label={showResetPass ? 'Hide password' : 'Show password'}
                >
                  {showResetPass ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-[#E2EDF8] dark:border-navy-700">
              <Button variant="outline" size="md" onClick={() => setIsResetPassOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="md" loading={submitting}>
                Update Password
              </Button>
            </div>
          </form>
        </Modal>

        {/* MODAL: ADD / EDIT DEPARTMENT */}
        <Modal
          isOpen={isAddDeptOpen}
          onClose={resetDeptModal}
          title={editingDept ? `Edit Department: ${editingDept.code}` : 'Create New Department'}
          subtitle="Manage organizational department in your hospital / clinic"
          size="md"
        >
          <form onSubmit={handleSaveDepartment} className="space-y-4 text-xs">
            <div>
              <label className={labelCls}>Department Name *</label>
              <input
                type="text"
                required
                value={deptForm.name}
                onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
                placeholder="e.g. Cardiology OPD"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Department Code *</label>
              <input
                type="text"
                required
                value={deptForm.code}
                onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })}
                placeholder="e.g. CARD"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Description</label>
              <textarea
                value={deptForm.description}
                onChange={(e) => setDeptForm({ ...deptForm, description: e.target.value })}
                placeholder="Department functions and responsibilities"
                rows={3}
                className={inputCls}
              />
            </div>
            <div className="pt-2 flex justify-end gap-2 border-t border-[#E2EDF8] dark:border-navy-700">
              <Button variant="outline" size="md" type="button" onClick={resetDeptModal}>Cancel</Button>
              <Button type="submit" variant="primary" size="md" loading={submitting}>
                {editingDept ? 'Update Department' : 'Create Department'}
              </Button>
            </div>
          </form>
        </Modal>

        {/* MODAL: ADD / EDIT DESIGNATION */}
        <Modal
          isOpen={isAddDesigOpen}
          onClose={resetDesigModal}
          title={editingDesig ? `Edit Designation: ${editingDesig.name}` : 'Create Staff Designation'}
          subtitle="Manage clinical or administrative job title"
          size="md"
        >
          <form onSubmit={handleSaveDesignation} className="space-y-4 text-xs">
            <div>
              <label className={labelCls}>Designation Title *</label>
              <input
                type="text"
                required
                value={desigForm.name}
                onChange={(e) => setDesigForm({ ...desigForm, name: e.target.value })}
                placeholder="e.g. Senior Consultant Cardiologist"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Associate with Department</label>
              <SearchableSelect
                value={desigForm.department_id}
                onChange={(e) => setDesigForm({ ...desigForm, department_id: e.target.value })}
                placeholder="Select Department"
                searchPlaceholder="Search departments..."
              >
                <option value="">General Hospital</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </SearchableSelect>
            </div>
            <div>
              <label className={labelCls}>Job Description</label>
              <textarea
                value={desigForm.description}
                onChange={(e) => setDesigForm({ ...desigForm, description: e.target.value })}
                placeholder="Key clinical duties and clinical qualifications"
                rows={3}
                className={inputCls}
              />
            </div>
            <div className="pt-2 flex justify-end gap-2 border-t border-[#E2EDF8] dark:border-navy-700">
              <Button variant="outline" size="md" type="button" onClick={resetDesigModal}>Cancel</Button>
              <Button type="submit" variant="primary" size="md" loading={submitting}>
                {editingDesig ? 'Update Designation' : 'Create Designation'}
              </Button>
            </div>
          </form>
        </Modal>
        {/* MODAL: ADD / EDIT BRANCH */}
        <Modal
          isOpen={isAddBranchOpen}
          onClose={resetBranchModal}
          title={editingBranch ? `Edit Branch: ${editingBranch.code}` : 'Register New Branch Site'}
          subtitle="Manage operating clinic, satellite dispensary or wing"
          size="md"
        >
          <form onSubmit={handleSaveBranch} className="space-y-4 text-xs">
            <div>
              <label className={labelCls}>Branch Name *</label>
              <input
                type="text"
                required
                value={branchForm.name}
                onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })}
                placeholder="e.g. North Wing Satellite Clinic"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Branch Code * (Unique)</label>
              <input
                type="text"
                required
                value={branchForm.code}
                onChange={(e) => setBranchForm({ ...branchForm, code: e.target.value })}
                placeholder="e.g. NORTH"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Contact Phone</label>
              <input
                type="text"
                value={branchForm.phone}
                onChange={(e) => setBranchForm({ ...branchForm, phone: e.target.value })}
                placeholder="Branch phone number"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Physical Address</label>
              <textarea
                value={branchForm.address}
                onChange={(e) => setBranchForm({ ...branchForm, address: e.target.value })}
                placeholder="Full address of this branch"
                rows={2}
                className={inputCls}
              />
            </div>
            <div className="pt-2 flex justify-end gap-2 border-t border-[#E2EDF8] dark:border-navy-700">
              <Button variant="outline" size="md" type="button" onClick={resetBranchModal}>Cancel</Button>
              <Button type="submit" variant="primary" size="md" loading={submitting}>
                {editingBranch ? 'Update Branch' : 'Register Branch'}
              </Button>
            </div>
          </form>
        </Modal>

        {/* View Account Modal */}
        <Modal
          isOpen={!!viewUser}
          onClose={() => setViewUser(null)}
          title={viewUser ? `Account Details — ${viewUser.full_name} (@${viewUser.username})` : 'Account Details'}
          size="lg"
        >
          {viewUser && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3.5 bg-slate-50 dark:bg-[#0E1B33] rounded-xl border border-slate-200 dark:border-navy-700">
                <div><span className="text-slate-400 block text-[10px]">Role</span><Badge variant="primary">{viewUser.role}</Badge></div>
                <div><span className="text-slate-400 block text-[10px]">Status</span><Badge variant={viewUser.status === 'active' ? 'success' : 'warning'}>{viewUser.status}</Badge></div>
                <div><span className="text-slate-400 block text-[10px]">Email</span><span className="font-semibold">{viewUser.email}</span></div>
                <div><span className="text-slate-400 block text-[10px]">Primary Branch</span><span className="font-semibold">{viewUser.branch_name || 'Central / Unassigned'}</span></div>
                <div><span className="text-slate-400 block text-[10px]">Active Sessions</span><span className="font-semibold">{viewUser.active_sessions ?? 0}</span></div>
                <div><span className="text-slate-400 block text-[10px]">Last Login</span><span className="font-semibold">{viewUser.last_login ? new Date(viewUser.last_login).toLocaleString() : 'Never'}</span></div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => handleRevokeSessions(viewUser)}>
                  <Lock className="w-3.5 h-3.5 mr-1" /> Revoke Active Sessions
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleInitiatePasswordReset(viewUser)}>
                  <Key className="w-3.5 h-3.5 mr-1" /> Initiate Secure Password Reset
                </Button>
              </div>
              {resetHandoffLink && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-1.5">
                  <p className="font-bold text-amber-900 dark:text-amber-200">One-Time Password Reset Link (Valid 24 Hours):</p>
                  <div className="flex items-center gap-2">
                    <input type="text" readOnly value={resetHandoffLink} className={`${inputCls} h-8 font-mono text-[11px]`} />
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        navigator.clipboard?.writeText(resetHandoffLink);
                        setSuccessMsg('Reset link copied to clipboard');
                      }}
                    >
                      Copy
                    </Button>
                  </div>
                </div>
              )}
              <div className="space-y-2">
                <h4 className="font-bold text-[#102746] dark:text-slate-200">Recent Account Activity</h4>
                {viewUserLoading ? (
                  <LoadingSpinner text="Loading activity..." />
                ) : viewUserLogs.length === 0 ? (
                  <p className="text-slate-400 italic">No recorded audit activity for this user yet.</p>
                ) : (
                  <div className="max-h-56 overflow-y-auto border border-slate-200 dark:border-navy-700 rounded-xl divide-y divide-slate-100 dark:divide-navy-700">
                    {viewUserLogs.map((l) => (
                      <div key={l.id} className="p-2.5 flex items-center justify-between gap-2">
                        <div>
                          <span className="font-mono font-semibold text-[#087F8C]">{l.action}</span>
                          <span className="text-slate-500 ml-2">({l.module})</span>
                        </div>
                        <span className="text-[10px] text-slate-400">{new Date(l.created_at).toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </Modal>

        {/* Permanent Deletion Modal for User Accounts */}
        <Modal
          isOpen={deleteModalOpen}
          onClose={() => { setDeleteModalOpen(false); setUserToDelete(null); }}
          title="Permanently Delete User Account"
          size="sm"
          footer={
            <>
              <Button variant="outline" onClick={() => { setDeleteModalOpen(false); setUserToDelete(null); }}>Cancel</Button>
              <Button variant="danger" loading={deleting} onClick={handleDeleteUser}>Delete Permanently</Button>
            </>
          }
        >
          {deleteError && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{deleteError}</span>
            </div>
          )}
          <div className="text-xs text-slate-600 dark:text-slate-300 space-y-2">
            <p>Are you sure you want to permanently delete user account <strong className="text-slate-900 dark:text-white">@{userToDelete?.username}</strong> ({userToDelete?.full_name})?</p>
            <p className="text-rose-600 dark:text-rose-400 font-medium text-[11px]">
              Notice: Hard deletion is strictly blocked for SuperAdmin accounts, self-deletion, and users with associated clinical or audit log references.
            </p>
          </div>
        </Modal>
      </div>
    </AppLayout>
  );
}
