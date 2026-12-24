'use client';
import { useState, useEffect, useCallback, useMemo, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { 
  Briefcase, Plus, Users, Clock, DollarSign, CheckCircle2, 
  Calendar, FileText, Printer, AlertCircle, Fingerprint, Edit, Trash2, Search, Phone, Mail, Power, ShieldCheck, UserPlus, Tags, Heart
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, Badge, Button, PageHeader, EmptyState, LoadingSpinner, Tabs, SearchableSelect, SearchInput, Pagination, usePagination, formatPKR, PrerequisiteAlert } from '@/components/ui/UiElements';
import { Modal } from '@/components/ui/Modal';
import { extractFriendlyError } from '@/lib/validation';

const inputCls = 'w-full px-3.5 h-10 text-xs bg-white dark:bg-[#071629] border border-[#E2EDF8] dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] transition-all shadow-sm';
const labelCls = 'block text-xs font-semibold text-[#102746] dark:text-slate-300 mb-1.5';

function HRContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const ALLOWED_HR_TABS = ['employees', 'categories', 'family', 'attendance', 'leaves', 'payroll'];
  const urlTab = ALLOWED_HR_TABS.includes(searchParams.get('tab')) ? searchParams.get('tab') : 'employees';

  const [employees, setEmployees] = useState([]);
  const [departmentsList, setDepartmentsList] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [payrolls, setPayrolls] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(urlTab);

  // Employee Category (Department) state
  const [deptSearch, setDeptSearch] = useState('');
  const [isDeptModalOpen, setIsDeptModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState(null);
  const [deptForm, setDeptForm] = useState({ name: '', code: '', description: '', status: 'active' });
  const [deptDeleteTarget, setDeptDeleteTarget] = useState(null);

  // Employee Family directory state
  const [familySearch, setFamilySearch] = useState('');
  const [isAddFamilyModalOpen, setIsAddFamilyModalOpen] = useState(false);
  const [addFamilyForm, setAddFamilyForm] = useState({ employee_id: '', patient_id: '', relationship: 'wife', notes: '' });

  useEffect(() => {
    setActiveTab(urlTab);
  }, [urlTab]);

  const handleTabChange = (nextTab) => {
    setActiveTab(nextTab);
    router.replace(nextTab === 'employees' ? '/hr' : `/hr?tab=${nextTab}`, { scroll: false });
  };

  // Filters
  const [empSearch, setEmpSearch] = useState('');
  const [empDept, setEmpDept] = useState('ALL');
  const [empStatus, setEmpStatus] = useState('ALL');
  const [attSearch, setAttSearch] = useState('');
  const [prSearch, setPrSearch] = useState('');
  const [leaveSearch, setLeaveSearch] = useState('');
  const [leaveStatusFilter, setLeaveStatusFilter] = useState('ALL');

  // Modals
  const [isAddEmpModalOpen, setIsAddEmpModalOpen] = useState(false);
  const [isEditEmpModalOpen, setIsEditEmpModalOpen] = useState(false);
  const [isAttendanceModalOpen, setIsAttendanceModalOpen] = useState(false);
  const [isLeaveModalOpen, setIsLeaveModalOpen] = useState(false);
  const [selectedPayslip, setSelectedPayslip] = useState(null);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [selectedBenefitEmp, setSelectedBenefitEmp] = useState(null);
  const [benefitPatientsList, setBenefitPatientsList] = useState([]);
  const [benefitLinkForm, setBenefitLinkForm] = useState({ patient_id: '', beneficiary_type: 'employee_family', relationship: 'wife', notes: '' });
  const [benefitError, setBenefitError] = useState('');
  const [benefitSubmitting, setBenefitSubmitting] = useState(false);

  // Employee Form
  const [empForm, setEmpForm] = useState({
    first_name: '',
    last_name: '',
    designation: 'Staff Nurse',
    department: 'Nursing',
    hire_date: new Date().toISOString().split('T')[0],
    basic_salary: 2500,
    phone: '',
    email: '',
    cnic: '',
  });

  // Edit Employee Form
  const [editEmpForm, setEditEmpForm] = useState({
    first_name: '',
    last_name: '',
    designation: '',
    department: '',
    hire_date: '',
    basic_salary: 0,
    phone: '',
    email: '',
    cnic: '',
    status: 'active',
  });

  // Attendance Form
  const [attForm, setAttForm] = useState({
    employee_id: '',
    attendance_date: new Date().toISOString().split('T')[0],
    clock_in: '09:00:00',
    clock_out: '17:00:00',
    status: 'present',
    verification_method: 'biometric',
  });

  // Leave Form
  const [leaveForm, setLeaveForm] = useState({
    employee_id: '',
    leave_type: 'annual',
    start_date: new Date().toISOString().split('T')[0],
    end_date: new Date().toISOString().split('T')[0],
    reason: '',
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const fetchHRData = useCallback(async () => {
    try {
      setLoading(true);
      const [empRes, attRes, prRes, lvRes, deptRes] = await Promise.all([
        fetch('/api/hr/employees'),
        fetch('/api/hr/attendance'),
        fetch('/api/hr/payroll'),
        fetch('/api/hr/leaves'),
        fetch('/api/administration/departments'),
      ]);
      const [empJson, attJson, prJson, lvJson, deptJson] = await Promise.all([
        empRes.json(),
        attRes.json(),
        prRes.json(),
        lvRes.json(),
        deptRes.json(),
      ]);
      if (empJson.success) setEmployees(empJson.data || []);
      if (attJson.success) setAttendance(attJson.data || []);
      if (prJson.success) setPayrolls(prJson.data || []);
      if (lvJson.success) setLeaves(lvJson.data || []);
      if (deptJson.success) setDepartmentsList(deptJson.data || []);
    } catch (err) {
      console.error('Error fetching HR data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHRData();
  }, [fetchHRData]);

  const handleCreateEmployee = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/hr/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...empForm,
          basic_salary: parseFloat(empForm.basic_salary),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to onboard employee');
      } else {
        setIsAddEmpModalOpen(false);
        setSuccessMsg('Staff member onboarded successfully.');
        setTimeout(() => setSuccessMsg(''), 4000);
        fetchHRData();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenEdit = (emp) => {
    setEditingEmployee(emp);
    setEditEmpForm({
      first_name: emp.first_name || '',
      last_name: emp.last_name || '',
      designation: emp.designation || '',
      department: emp.department || 'Nursing',
      hire_date: emp.hire_date || '',
      basic_salary: parseFloat(emp.basic_salary || 0),
      phone: emp.phone || '',
      email: emp.email || '',
      cnic: emp.cnic || '',
      status: emp.status || 'active',
    });
    setError('');
    setIsEditEmpModalOpen(true);
  };

  const handleUpdateEmployee = async (e) => {
    e.preventDefault();
    if (!editingEmployee) return;
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/hr/employees', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingEmployee.id,
          ...editEmpForm,
          basic_salary: parseFloat(editEmpForm.basic_salary),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to update employee');
      } else {
        setIsEditEmpModalOpen(false);
        setEditingEmployee(null);
        setSuccessMsg('Employee record updated successfully.');
        setTimeout(() => setSuccessMsg(''), 4000);
        fetchHRData();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Permanent Delete Modal state for Staff
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [empToDelete, setEmpToDelete] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);

  const handleDeleteEmployee = async () => {
    if (!empToDelete) return;
    setDeleting(true);
    setDeleteError('');
    try {
      const res = await fetch(`/api/hr/employees?id=${empToDelete.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setDeleteError(json.error || json.message || 'Failed to permanently delete employee.');
        return;
      }
      setDeleteModalOpen(false);
      setEmpToDelete(null);
      fetchHRData();
    } catch (err) {
      setDeleteError(err.message || 'Network error deleting employee.');
    } finally {
      setDeleting(false);
    }
  };

  const handleToggleActive = async (emp) => {
    const newStatus = emp.status === 'active' ? 'terminated' : 'active';
    setError('');
    try {
      const res = await fetch('/api/hr/employees', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: emp.id, status: newStatus }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setSuccessMsg(json.message || `Employee ${emp.first_name} ${emp.last_name} status updated to ${newStatus}.`);
        setTimeout(() => setSuccessMsg(''), 4000);
        fetchHRData();
      } else {
        setError(json.message || json.error || 'Failed to update employee status.');
      }
    } catch (err) {
      setError(err.message || 'Error updating status.');
    }
  };

  const handleOpenBenefitsModal = async (emp) => {
    setSelectedBenefitEmp(emp);
    setBenefitError('');
    setBenefitLinkForm({ patient_id: '', beneficiary_type: 'employee_family', relationship: 'wife', notes: '' });
    try {
      const res = await fetch('/api/hr/employees?benefitPatients=1');
      const json = await res.json();
      if (json.success) setBenefitPatientsList(json.data?.patients || []);
    } catch {
      // ignore optional directory error
    }
  };

  const handleLinkBeneficiary = async (e) => {
    e.preventDefault();
    if (!selectedBenefitEmp) return;
    if (!benefitLinkForm.patient_id) {
      setBenefitError('Please select a registered patient record to link.');
      return;
    }
    setBenefitSubmitting(true);
    setBenefitError('');
    try {
      const res = await fetch('/api/hr/employees', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'link_patient_benefit',
          employee_id: selectedBenefitEmp.id,
          patient_id: parseInt(benefitLinkForm.patient_id, 10),
          beneficiary_type: benefitLinkForm.beneficiary_type,
          relationship: benefitLinkForm.beneficiary_type === 'clinic_employee' ? 'self' : benefitLinkForm.relationship,
          notes: benefitLinkForm.notes || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setBenefitError(extractFriendlyError(json, 'Failed to link patient free-treatment benefit'));
        return;
      }
      setSuccessMsg('Patient linked to employee free-treatment benefit successfully.');
      setBenefitLinkForm({ patient_id: '', beneficiary_type: 'employee_family', relationship: 'wife', notes: '' });
      await fetchHRData();
      setSelectedBenefitEmp((prev) => {
        if (!prev) return null;
        return null;
      });
    } catch (err) {
      setBenefitError(err.message);
    } finally {
      setBenefitSubmitting(false);
    }
  };

  const handleToggleBeneficiaryStatus = async (patientId, nextStatus) => {
    setBenefitError('');
    setBenefitSubmitting(true);
    try {
      const res = await fetch('/api/hr/employees', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'revoke_patient_benefit',
          patient_id: patientId,
          eligibility_status: nextStatus,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setBenefitError(extractFriendlyError(json, 'Failed to update benefit eligibility'));
        return;
      }
      setSuccessMsg(json.message || `Beneficiary status updated to ${nextStatus}.`);
      setSelectedBenefitEmp(null);
      fetchHRData();
    } catch (err) {
      setBenefitError(err.message);
    } finally {
      setBenefitSubmitting(false);
    }
  };

  const handleLogAttendance = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/hr/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...attForm,
          employee_id: parseInt(attForm.employee_id, 10),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to log attendance');
      } else {
        setIsAttendanceModalOpen(false);
        setSuccessMsg('Attendance record logged.');
        setTimeout(() => setSuccessMsg(''), 4000);
        fetchHRData();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateLeave = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/hr/leaves', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...leaveForm,
          employee_id: parseInt(leaveForm.employee_id, 10),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to submit leave request');
      } else {
        setIsLeaveModalOpen(false);
        setLeaveForm({
          employee_id: '',
          leave_type: 'annual',
          start_date: new Date().toISOString().split('T')[0],
          end_date: new Date().toISOString().split('T')[0],
          reason: '',
        });
        setSuccessMsg('Leave request submitted cleanly.');
        setTimeout(() => setSuccessMsg(''), 4000);
        fetchHRData();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleLeaveDecision = async (leaveId, status) => {
    setError('');
    try {
      const res = await fetch('/api/hr/leaves', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leave_id: leaveId, status }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || `Failed to mark leave as ${status}`);
        return;
      }
      setSuccessMsg(`Leave request marked as ${status}.`);
      setTimeout(() => setSuccessMsg(''), 4000);
      fetchHRData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleGeneratePayroll = async () => {
    const curMonth = new Date().getMonth() + 1;
    const curYear = new Date().getFullYear();
    try {
      const res = await fetch('/api/hr/payroll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ month: curMonth, year: curYear }),
      });
      const json = await res.json();
      if (json.success) {
        setSuccessMsg(`Monthly payroll calculated for period ${curMonth}/${curYear}`);
        setTimeout(() => setSuccessMsg(''), 4000);
        fetchHRData();
      }
    } catch (err) {
      console.error('Error generating payroll:', err);
    }
  };

  const handleDisbursePayroll = async () => {
    const curMonth = new Date().getMonth() + 1;
    const curYear = new Date().getFullYear();
    try {
      const res = await fetch('/api/hr/payroll', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ month: curMonth, year: curYear, action: 'pay' }),
      });
      const json = await res.json();
      if (json.success) {
        setSuccessMsg(`Payroll disbursed! Payout posted to accounting under ${json.data.journalEntry}`);
        setTimeout(() => setSuccessMsg(''), 4000);
        fetchHRData();
      }
    } catch (err) {
      console.error('Error disbursing payroll:', err);
    }
  };

  // Filtered employees
  const filteredEmployees = useMemo(() => {
    return employees.filter(emp => {
      const q = empSearch.toLowerCase();
      const matchSearch = !empSearch ||
        (`${emp.first_name} ${emp.last_name}`.toLowerCase().includes(q)) ||
        (emp.employee_code && emp.employee_code.toLowerCase().includes(q)) ||
        (emp.designation && emp.designation.toLowerCase().includes(q)) ||
        (emp.phone && emp.phone.toLowerCase().includes(q)) ||
        (emp.cnic && emp.cnic.toLowerCase().includes(q));

      const matchDept = empDept === 'ALL' || emp.department === empDept;
      const matchStatus = empStatus === 'ALL' || emp.status === empStatus;

      return matchSearch && matchDept && matchStatus;
    });
  }, [employees, empSearch, empDept, empStatus]);

  // Filtered attendance
  const filteredAttendance = useMemo(() => {
    return attendance.filter(att => {
      const q = attSearch.toLowerCase();
      return !attSearch ||
        (`${att.first_name} ${att.last_name}`.toLowerCase().includes(q)) ||
        (att.employee_code && att.employee_code.toLowerCase().includes(q)) ||
        (att.designation && att.designation.toLowerCase().includes(q));
    });
  }, [attendance, attSearch]);

  // Filtered payroll
  const filteredPayroll = useMemo(() => {
    return payrolls.filter(pr => {
      const q = prSearch.toLowerCase();
      return !prSearch ||
        (pr.payroll_number && pr.payroll_number.toLowerCase().includes(q)) ||
        (`${pr.first_name} ${pr.last_name}`.toLowerCase().includes(q)) ||
        (pr.designation && pr.designation.toLowerCase().includes(q));
    });
  }, [payrolls, prSearch]);

  const filteredLeaves = useMemo(() => {
    return leaves.filter(lv => {
      const q = leaveSearch.toLowerCase();
      const matchSearch = !leaveSearch ||
        (`${lv.first_name || ''} ${lv.last_name || ''}`.toLowerCase().includes(q)) ||
        (lv.employee_code && lv.employee_code.toLowerCase().includes(q)) ||
        (lv.leave_type && lv.leave_type.toLowerCase().includes(q)) ||
        (lv.reason && lv.reason.toLowerCase().includes(q));
      const matchStatus = leaveStatusFilter === 'ALL' || lv.status === leaveStatusFilter;
      return matchSearch && matchStatus;
    });
  }, [leaves, leaveSearch, leaveStatusFilter]);

  // Pagination hooks
  const empPagination = usePagination(filteredEmployees, 25);
  const attPagination = usePagination(filteredAttendance, 25);
  const prPagination = usePagination(filteredPayroll, 25);
  const leavePagination = usePagination(filteredLeaves, 25);

  const departmentOptions = useMemo(() => {
    const names = new Set(['Factory', 'Clinic', 'Dispensary', 'Nursing', 'Pharmacy', 'Laboratory', 'Reception & Front Desk', 'Administration', 'Housekeeping & Facility']);
    for (const d of departmentsList) {
      if (d.status === 'active' && d.name) names.add(d.name);
    }
    return Array.from(names).sort();
  }, [departmentsList]);

  const filteredDepartments = useMemo(() => {
    const q = deptSearch.trim().toLowerCase();
    if (!q) return departmentsList;
    return departmentsList.filter((d) =>
      (d.name && d.name.toLowerCase().includes(q)) ||
      (d.code && d.code.toLowerCase().includes(q)) ||
      (d.description && d.description.toLowerCase().includes(q))
    );
  }, [departmentsList, deptSearch]);

  const familyBeneficiaries = useMemo(() => {
    const rows = [];
    for (const emp of employees) {
      for (const b of emp.beneficiaries || []) {
        rows.push({
          ...b,
          employee_code: emp.employee_code,
          employee_name: `${emp.first_name} ${emp.last_name}`.trim(),
          employee_department: emp.department,
          employee_status: emp.status,
          is_effectively_eligible: emp.status === 'active' && b.eligibility_status === 'active',
        });
      }
    }
    const q = familySearch.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      (r.patient_name && r.patient_name.toLowerCase().includes(q)) ||
      (r.mrn && r.mrn.toLowerCase().includes(q)) ||
      (r.employee_name && r.employee_name.toLowerCase().includes(q)) ||
      (r.employee_code && r.employee_code.toLowerCase().includes(q)) ||
      (r.relationship_label && r.relationship_label.toLowerCase().includes(q))
    );
  }, [employees, familySearch]);

  const handleSaveDepartment = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const method = editingDept ? 'PATCH' : 'POST';
      const payload = editingDept ? { id: editingDept.id, ...deptForm } : deptForm;
      const res = await fetch('/api/administration/departments', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to save department');
      } else {
        setIsDeptModalOpen(false);
        setEditingDept(null);
        setDeptForm({ name: '', code: '', description: '', status: 'active' });
        setSuccessMsg(editingDept ? 'Department updated successfully.' : 'Department created successfully.');
        setTimeout(() => setSuccessMsg(''), 3500);
        fetchHRData();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleDepartmentStatus = async (dept) => {
    const nextStatus = dept.status === 'active' ? 'inactive' : 'active';
    try {
      const res = await fetch('/api/administration/departments', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: dept.id, status: nextStatus }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to update department status');
      } else {
        setSuccessMsg(`Department "${dept.name}" marked ${nextStatus}.`);
        setTimeout(() => setSuccessMsg(''), 3000);
        fetchHRData();
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteDepartment = async () => {
    if (!deptDeleteTarget) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch(`/api/administration/departments?id=${deptDeleteTarget.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to delete department');
      } else {
        setSuccessMsg(`Department "${deptDeleteTarget.name}" permanently deleted.`);
        setTimeout(() => setSuccessMsg(''), 3500);
        fetchHRData();
      }
      setDeptDeleteTarget(null);
    } catch (err) {
      setError(err.message);
      setDeptDeleteTarget(null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenAddFamilyModal = async () => {
    setBenefitError('');
    setAddFamilyForm({ employee_id: employees.find((e) => e.status === 'active')?.id ? String(employees.find((e) => e.status === 'active').id) : '', patient_id: '', relationship: 'wife', notes: '' });
    setIsAddFamilyModalOpen(true);
    try {
      const res = await fetch('/api/hr/employees?benefitPatients=1');
      const json = await res.json();
      if (json.success) setBenefitPatientsList(json.data?.patients || []);
    } catch {
      // ignore optional prefetch error
    }
  };

  const handleCreateFamilyLink = async (e) => {
    e.preventDefault();
    setBenefitError('');
    if (!addFamilyForm.employee_id || !addFamilyForm.patient_id) {
      setBenefitError('Please select both an Active Employee and a Registered Patient.');
      return;
    }
    setBenefitSubmitting(true);
    try {
      const res = await fetch('/api/hr/employees', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'link_benefit',
          employee_id: parseInt(addFamilyForm.employee_id, 10),
          patient_id: parseInt(addFamilyForm.patient_id, 10),
          beneficiary_type: 'employee_family',
          relationship: addFamilyForm.relationship,
          eligibility_status: 'active',
          notes: addFamilyForm.notes || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setBenefitError(json.message || 'Failed to link employee family member');
      } else {
        setIsAddFamilyModalOpen(false);
        setSuccessMsg('Employee family member linked for free treatment.');
        setTimeout(() => setSuccessMsg(''), 4000);
        fetchHRData();
      }
    } catch (err) {
      setBenefitError(err.message);
    } finally {
      setBenefitSubmitting(false);
    }
  };

  const tabs = [
    { id: 'employees', label: 'Employees', badge: employees.length || undefined },
    { id: 'categories', label: 'Employee Category', badge: departmentsList.length || undefined },
    { id: 'family', label: 'Employee Family', badge: familyBeneficiaries.length || undefined },
    { id: 'attendance', label: "Attendance Logs", badge: attendance.length || undefined },
    { id: 'leaves', label: 'Leave Requests', badge: leaves.filter((l) => l.status === 'pending').length || undefined },
    { id: 'payroll', label: 'Payroll & Payslips', badge: payrolls.length || undefined },
  ];

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="Human Resources, Attendance & Payroll"
          subtitle="Employee directory, departments, family benefits, biometric attendance, and payroll"
          breadcrumb={['People', activeTab === 'categories' ? 'Employee Category' : activeTab === 'family' ? 'Employee Family' : 'Employees & HR']}
          actions={
            <div className="flex flex-wrap items-center justify-end gap-2.5">
              {activeTab === 'categories' ? (
                <Button variant="primary" size="md" onClick={() => { setEditingDept(null); setDeptForm({ name: '', code: '', description: '', status: 'active' }); setError(''); setIsDeptModalOpen(true); }}>
                  <Plus className="w-4 h-4 mr-1" /> Add Department
                </Button>
              ) : activeTab === 'family' ? (
                <Button variant="primary" size="md" onClick={handleOpenAddFamilyModal}>
                  <Plus className="w-4 h-4 mr-1" /> Add Employee Family
                </Button>
              ) : (
                <>
                  <Button variant="outline" size="md" onClick={() => setIsAttendanceModalOpen(true)}>
                    <Fingerprint className="w-4 h-4 mr-1 text-[#087F8C]" /> Log Attendance
                  </Button>
                  <Button variant="outline" size="md" onClick={() => { setError(''); setIsLeaveModalOpen(true); }}>
                    <Calendar className="w-4 h-4 mr-1 text-[#087F8C]" /> Request Leave
                  </Button>
                  <Button variant="secondary" size="md" onClick={handleGeneratePayroll}>
                    <DollarSign className="w-4 h-4 mr-1" /> Calculate Monthly Payroll
                  </Button>
                  <Button variant="primary" size="md" onClick={() => setIsAddEmpModalOpen(true)}>
                    <Plus className="w-4 h-4 mr-1" /> Add Employee
                  </Button>
                </>
              )}
            </div>
          }
        />

        {successMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2 font-medium shadow-sm">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {error && !isAddEmpModalOpen && !isEditEmpModalOpen && !isAttendanceModalOpen && !isLeaveModalOpen && (
          <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-xs flex items-center justify-between gap-2 font-medium shadow-sm">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button type="button" onClick={() => setError('')} className="text-[11px] underline cursor-pointer">Dismiss</button>
          </div>
        )}

        <Tabs tabs={tabs} activeTab={activeTab} onChange={handleTabChange} />

        {/* Tab: Employee Category (Departments) */}
        {activeTab === 'categories' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-center gap-3 bg-white dark:bg-[#102746] p-3 rounded-xl border border-slate-200 dark:border-navy-800 shadow-card">
              <SearchInput
                value={deptSearch}
                onChange={(e) => setDeptSearch(e.target.value)}
                placeholder="Search employee categories / departments (Factory, Clinic, Dispensary)..."
                className="flex-1 w-full"
              />
              <span className="text-xs text-slate-400 dark:text-slate-500 shrink-0">
                {filteredDepartments.length} department{filteredDepartments.length === 1 ? '' : 's'}
              </span>
            </div>

            <Card noPadding>
              <div className="overflow-x-auto rounded-[14px]">
                <table className="w-full text-left text-xs min-w-[720px]">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-navy-700 bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px]">
                      <th className="px-4 py-3.5 uppercase tracking-wider">Code</th>
                      <th className="px-4 py-3.5 uppercase tracking-wider">Department / Category</th>
                      <th className="px-4 py-3.5 uppercase tracking-wider">Description</th>
                      <th className="px-4 py-3.5 uppercase tracking-wider text-center">Employees</th>
                      <th className="px-4 py-3.5 uppercase tracking-wider text-center">Status</th>
                      <th className="px-4 py-3.5 uppercase tracking-wider text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredDepartments.length === 0 ? (
                      <tr>
                        <td colSpan="6" className="py-12">
                          <EmptyState icon={Tags} title="No employee departments found" description="Click Add Department to create Factory, Clinic, or custom departments." />
                        </td>
                      </tr>
                    ) : (
                      filteredDepartments.map((d) => (
                        <tr key={d.id} className="hover:bg-[#F3F7FF] dark:hover:bg-navy-800/40 transition-colors">
                          <td className="px-4 py-3 font-mono font-bold text-[#087F8C]">{d.code}</td>
                          <td className="px-4 py-3 font-semibold text-[#102746] dark:text-slate-100">{d.name}</td>
                          <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{d.description || '—'}</td>
                          <td className="px-4 py-3 text-center font-semibold">{d.employee_count ?? d.staff_count ?? 0}</td>
                          <td className="px-4 py-3 text-center">
                            <Badge variant={d.status === 'active' ? 'success' : 'danger'}>{d.status || 'active'}</Badge>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <Button
                                variant="outline"
                                size="xs"
                                onClick={() => {
                                  setEditingDept(d);
                                  setDeptForm({ name: d.name || '', code: d.code || '', description: d.description || '', status: d.status || 'active' });
                                  setError('');
                                  setIsDeptModalOpen(true);
                                }}
                              >
                                <Edit className="w-3 h-3 mr-1" /> Edit
                              </Button>
                              <Button variant="outline" size="xs" onClick={() => handleToggleDepartmentStatus(d)}>
                                <Power className="w-3 h-3 mr-1" /> {d.status === 'active' ? 'Deactivate' : 'Activate'}
                              </Button>
                              <Button
                                variant="ghost"
                                size="xs"
                                onClick={() => setDeptDeleteTarget(d)}
                                className="text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                title="Delete department"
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

        {/* Tab: Employee Family Directory */}
        {activeTab === 'family' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-center gap-3 bg-white dark:bg-[#102746] p-3 rounded-xl border border-slate-200 dark:border-navy-800 shadow-card">
              <SearchInput
                value={familySearch}
                onChange={(e) => setFamilySearch(e.target.value)}
                placeholder="Search by employee name/code, family member name, MRN, or relationship..."
                className="flex-1 w-full"
              />
              <span className="text-xs text-slate-400 dark:text-slate-500 shrink-0">
                {familyBeneficiaries.length} beneficiar{familyBeneficiaries.length === 1 ? 'y' : 'ies'}
              </span>
            </div>

            <Card noPadding>
              <div className="overflow-x-auto rounded-[14px]">
                <table className="w-full text-left text-xs min-w-[820px]">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-navy-700 bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px]">
                      <th className="px-4 py-3.5 uppercase tracking-wider">Family / Patient</th>
                      <th className="px-4 py-3.5 uppercase tracking-wider">MRN</th>
                      <th className="px-4 py-3.5 uppercase tracking-wider">Linked Employee</th>
                      <th className="px-4 py-3.5 uppercase tracking-wider">Department</th>
                      <th className="px-4 py-3.5 uppercase tracking-wider">Relationship</th>
                      <th className="px-4 py-3.5 uppercase tracking-wider text-center">Free-Treatment Eligibility</th>
                      <th className="px-4 py-3.5 uppercase tracking-wider text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {familyBeneficiaries.length === 0 ? (
                      <tr>
                        <td colSpan="7" className="py-12">
                          <EmptyState icon={Heart} title="No employee family beneficiaries found" description="Click Add Employee Family to link an employee family member for free treatment." />
                        </td>
                      </tr>
                    ) : (
                      familyBeneficiaries.map((b) => (
                        <tr key={b.id} className="hover:bg-[#F3F7FF] dark:hover:bg-navy-800/40 transition-colors">
                          <td className="px-4 py-3 font-semibold text-[#102746] dark:text-slate-100">{b.patient_name}</td>
                          <td className="px-4 py-3 font-mono font-bold text-[#087F8C]">{b.mrn}</td>
                          <td className="px-4 py-3">
                            <span className="font-semibold text-[#102746] dark:text-slate-100">{b.employee_name}</span>
                            <span className="block text-[10.5px] font-mono text-slate-500">{b.employee_code}</span>
                          </td>
                          <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{b.employee_department || '—'}</td>
                          <td className="px-4 py-3">
                            <Badge variant="primary">{b.relationship_label}</Badge>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <Badge variant={b.is_effectively_eligible ? 'success' : 'warning'}>
                              {b.is_effectively_eligible ? 'Eligible (Free)' : `${b.eligibility_status} / Emp ${b.employee_status}`}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {b.eligibility_status === 'active' ? (
                                <Button
                                  variant="outline"
                                  size="xs"
                                  disabled={benefitSubmitting}
                                  onClick={() => handleToggleBeneficiaryStatus(b.patient_id, 'revoked')}
                                >
                                  Revoke
                                </Button>
                              ) : (
                                <Button
                                  variant="primary"
                                  size="xs"
                                  disabled={benefitSubmitting || b.employee_status !== 'active'}
                                  onClick={() => handleToggleBeneficiaryStatus(b.patient_id, 'active')}
                                >
                                  Restore
                                </Button>
                              )}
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

        {/* Tab 1: Staff Directory */}
        {activeTab === 'employees' && (
          <div className="space-y-4">
            {/* Filter Bar */}
            <div className="flex flex-col sm:flex-row items-center gap-3 bg-white dark:bg-[#102746] p-3 rounded-xl border border-slate-200 dark:border-navy-800 shadow-card">
              <SearchInput
                value={empSearch}
                onChange={(e) => setEmpSearch(e.target.value)}
                placeholder="Search staff by Name, Employee Code, Phone, CNIC..."
                className="flex-1 w-full"
              />

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <select
                  value={empDept}
                  onChange={(e) => setEmpDept(e.target.value)}
                  className="h-10 px-3 text-xs bg-slate-50 dark:bg-[#071629] border border-slate-200 dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#087F8C]"
                  aria-label="Filter by department"
                >
                  <option value="ALL">All Departments</option>
                  <option value="Nursing">Nursing</option>
                  <option value="Pharmacy">Pharmacy</option>
                  <option value="Laboratory">Laboratory</option>
                  <option value="Reception & Front Desk">Reception & Front Desk</option>
                  <option value="Administration">Administration</option>
                  <option value="Housekeeping & Facility">Housekeeping & Facility</option>
                </select>

                <select
                  value={empStatus}
                  onChange={(e) => setEmpStatus(e.target.value)}
                  className="h-10 px-3 text-xs bg-slate-50 dark:bg-[#071629] border border-slate-200 dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#087F8C]"
                  aria-label="Filter by status"
                >
                  <option value="ALL">All Status</option>
                  <option value="active">Active</option>
                  <option value="on_leave">On Leave</option>
                  <option value="terminated">Terminated</option>
                </select>
              </div>
            </div>

            {/* Staff Table */}
            <Card noPadding>
              <div className="overflow-x-auto rounded-[14px]">
                <table className="w-full text-left text-xs min-w-[960px]">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-navy-700 bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px]">
                      <th className="px-3.5 py-3.5 uppercase tracking-wider min-w-[180px]">Employee</th>
                      <th className="px-3.5 py-3.5 uppercase tracking-wider min-w-[160px]">Designation & Department</th>
                      <th className="px-3.5 py-3.5 uppercase tracking-wider min-w-[160px]">Contact</th>
                      <th className="px-3.5 py-3.5 uppercase tracking-wider min-w-[110px]">Hire Date</th>
                      <th className="px-3.5 py-3.5 uppercase tracking-wider min-w-[120px] font-mono">Basic Salary</th>
                      <th className="px-3.5 py-3.5 uppercase tracking-wider min-w-[100px] text-center">Status</th>
                      <th className="px-3.5 py-3.5 uppercase tracking-wider min-w-[150px] text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {loading ? (
                      <tr>
                        <td colSpan="7" className="py-16 text-center">
                          <LoadingSpinner size="lg" className="mx-auto" />
                          <p className="text-xs text-slate-400 mt-2">Loading staff records...</p>
                        </td>
                      </tr>
                    ) : empPagination.paginatedItems.length === 0 ? (
                      <tr>
                        <td colSpan="7">
                          <EmptyState
                            icon={Users}
                            title="No staff members found"
                            description={empSearch || empDept !== 'ALL' || empStatus !== 'ALL' ? 'No staff match the active filters.' : 'Click "Onboard Employee" to register staff members.'}
                            action={
                              !empSearch && empDept === 'ALL' && empStatus === 'ALL' && (
                                <Button variant="primary" size="sm" onClick={() => setIsAddEmpModalOpen(true)}>
                                  <Plus className="w-4 h-4 mr-1" /> Onboard Employee
                                </Button>
                              )
                            }
                          />
                        </td>
                      </tr>
                    ) : (
                      empPagination.paginatedItems.map((emp) => {
                        const isActive = emp.status === 'active';
                        return (
                          <tr key={emp.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors h-[54px]">
                            <td className="px-3.5 py-2.5">
                              <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-lg bg-teal-50 dark:bg-teal-900/30 border border-teal-200 dark:border-teal-800 flex items-center justify-center text-teal-700 dark:text-[#087F8C] shrink-0 font-bold text-xs">
                                  {emp.first_name[0]}{emp.last_name[0]}
                                </div>
                                <div>
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-semibold text-slate-900 dark:text-slate-100 text-xs">{emp.first_name} {emp.last_name}</span>
                                    <span className="font-mono text-[9.5px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-1.5 py-0.5 rounded font-bold">{emp.employee_code}</span>
                                  </div>
                                  {emp.cnic && <span className="font-mono text-[10px] text-slate-400 block mt-0.5">CNIC: {emp.cnic}</span>}
                                </div>
                              </div>
                            </td>
                            <td className="px-3.5 py-2.5">
                              <span className="font-semibold text-slate-800 dark:text-slate-200 block text-xs">{emp.designation}</span>
                              <span className="text-[11px] text-teal-700 dark:text-[#087F8C] font-medium">{emp.department}</span>
                            </td>
                            <td className="px-3.5 py-2.5">
                              <div className="space-y-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                                <div className="flex items-center gap-1"><Phone className="w-3 h-3 text-slate-400" />{emp.phone}</div>
                                {emp.email && <div className="flex items-center gap-1"><Mail className="w-3 h-3 text-slate-400" />{emp.email}</div>}
                              </div>
                            </td>
                            <td className="px-3.5 py-2.5 font-mono text-slate-600 dark:text-slate-400 text-xs whitespace-nowrap">
                              {emp.hire_date || 'N/A'}
                            </td>
                            <td className="px-3.5 py-2.5 font-mono font-bold text-emerald-700 dark:text-emerald-400 text-xs whitespace-nowrap">
                              {formatPKR(parseFloat(emp.basic_salary || 0))}
                            </td>
                            <td className="px-3.5 py-2.5 text-center whitespace-nowrap">
                              <Badge variant={isActive ? 'success' : emp.status === 'on_leave' ? 'warning' : 'neutral'}>
                                {emp.status ? emp.status.replace(/_/g, ' ') : 'active'}
                              </Badge>
                              {(emp.beneficiaries?.length || 0) > 0 && (
                                <span className="block text-[10px] font-semibold text-teal-700 dark:text-teal-300 mt-1">
                                  {emp.active_beneficiary_count || 0} Free-Care Linked
                                </span>
                              )}
                            </td>
                            <td className="px-3.5 py-2.5 text-center whitespace-nowrap">
                              <div className="flex items-center justify-center gap-1">
                                <Button
                                  variant="outline"
                                  size="xs"
                                  onClick={() => handleOpenBenefitsModal(emp)}
                                  title="Manage Employee & Family Free-Treatment Beneficiaries"
                                >
                                  <ShieldCheck className="w-3.5 h-3.5 mr-0.5 text-teal-600" /> Benefits
                                </Button>
                                <Button
                                  variant="outline"
                                  size="xs"
                                  onClick={() => {
                                    setAttForm(prev => ({ ...prev, employee_id: emp.id }));
                                    setIsAttendanceModalOpen(true);
                                  }}
                                  title="Log attendance for this employee"
                                >
                                  <Clock className="w-3.5 h-3.5 mr-0.5 text-[#087F8C]" /> Attend
                                </Button>
                                <Button
                                  variant="outline"
                                  size="xs"
                                  onClick={() => handleOpenEdit(emp)}
                                  title="Edit staff record"
                                >
                                  <Edit className="w-3.5 h-3.5 mr-0.5" /> Edit
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleToggleActive(emp)}
                                  title={isActive ? 'Terminate / Deactivate Staff' : 'Reactivate Staff'}
                                  aria-label={isActive ? 'Terminate / Deactivate Staff' : 'Reactivate Staff'}
                                  className={`h-7 w-7 p-0 rounded-lg ${
                                    isActive
                                      ? 'text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                                      : 'text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                                  }`}
                                >
                                  <Power className="w-3.5 h-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setEmpToDelete(emp);
                                    setDeleteError('');
                                    setDeleteModalOpen(true);
                                  }}
                                  title="Permanently Delete Employee"
                                  aria-label="Permanently Delete Employee"
                                  className="h-7 w-7 p-0 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Unified Pagination */}
              <Pagination
                page={empPagination.page}
                totalPages={empPagination.totalPages}
                total={empPagination.total}
                limit={empPagination.limit}
                onPageChange={empPagination.setPage}
                onLimitChange={empPagination.setLimit}
                limits={[10, 25, 50, 100]}
              />
            </Card>
          </div>
        )}

        {/* Tab 2: Attendance */}
        {activeTab === 'attendance' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-center gap-3 bg-white dark:bg-[#102746] p-3 rounded-xl border border-slate-200 dark:border-navy-800 shadow-card">
              <SearchInput
                value={attSearch}
                onChange={(e) => setAttSearch(e.target.value)}
                placeholder="Search attendance by employee name or code..."
                className="flex-1 w-full"
              />
            </div>

            <Card noPadding>
              <div className="overflow-x-auto rounded-[14px]">
                <table className="w-full text-left text-xs min-w-[880px]">
                  <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                    <tr>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[160px]">Employee</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[160px]">Designation</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[110px]">Clock In</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[110px]">Clock Out</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[100px] text-center">Total Hours</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px]">Verification</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[100px] text-center">Status</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[110px] text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {attPagination.paginatedItems.length === 0 ? (
                      <tr>
                        <td colSpan="8" className="py-8">
                          <EmptyState icon={Clock} title="No attendance logged today" description="Click 'Log Attendance' to log staff clock-in." />
                        </td>
                      </tr>
                    ) : (
                      attPagination.paginatedItems.map((att) => (
                        <tr key={att.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors h-[52px]">
                          <td className="py-2.5 px-3">
                            <span className="font-semibold text-slate-900 dark:text-slate-100 block">{att.first_name} {att.last_name}</span>
                            <span className="text-[10px] text-slate-400 font-mono">{att.employee_code}</span>
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">{att.designation} ({att.department})</td>
                          <td className="py-2.5 px-3 font-mono font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">{att.clock_in || '-'}</td>
                          <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">{att.clock_out || '-'}</td>
                          <td className="py-2.5 px-3 text-center font-bold text-slate-800 dark:text-slate-200 font-mono whitespace-nowrap">{att.total_hours} hrs</td>
                          <td className="py-2.5 px-3 uppercase text-[10px] font-semibold text-teal-700 dark:text-[#087F8C] whitespace-nowrap">
                            {att.verification_method}
                          </td>
                          <td className="py-2.5 px-3 text-center whitespace-nowrap">
                            <Badge variant={att.status === 'present' ? 'success' : 'warning'}>
                              {att.status}
                            </Badge>
                          </td>
                          <td className="py-2.5 px-3 text-right whitespace-nowrap">
                            <Button
                              variant="outline"
                              size="xs"
                              onClick={() => {
                                setAttForm({
                                  employee_id: att.employee_id,
                                  attendance_date: att.attendance_date,
                                  clock_in: att.clock_in,
                                  clock_out: new Date().toTimeString().slice(0, 5),
                                  status: 'present',
                                  verification_method: 'manual',
                                  notes: 'Clocked out via attendance roster',
                                });
                                setIsAttendanceModalOpen(true);
                              }}
                              title="Clock Out / Update Attendance"
                            >
                              Clock Out
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <Pagination
                page={attPagination.page}
                totalPages={attPagination.totalPages}
                total={attPagination.total}
                limit={attPagination.limit}
                onPageChange={attPagination.setPage}
                onLimitChange={attPagination.setLimit}
                limits={[10, 25, 50, 100]}
              />
            </Card>
          </div>
        )}

        {/* Tab 3: Payroll */}
        {activeTab === 'payroll' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-center gap-3 bg-white dark:bg-[#0E1B33]/80 p-3 rounded-xl border border-slate-200 dark:border-navy-700">
              <SearchInput
                value={prSearch}
                onChange={(e) => setPrSearch(e.target.value)}
                placeholder="Search payroll by number or employee..."
                className="w-full sm:w-72"
              />
              <Button variant="primary" size="sm" onClick={handleDisbursePayroll}>
                Disburse & Post All Approved Payroll to Accounting
              </Button>
            </div>

            <Card noPadding>
              <div className="overflow-x-auto rounded-[14px]">
                <table className="w-full text-left text-xs min-w-[980px]">
                  <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                    <tr>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px]">Payroll #</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[90px]">Period</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[160px]">Employee</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[110px] text-right font-mono">Basic Salary</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[100px] text-right font-mono">Allowances</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[100px] text-right font-mono">Deductions</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[110px] text-right font-mono">Net Payout</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[90px] text-center">Status</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[90px] text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {prPagination.paginatedItems.length === 0 ? (
                      <tr>
                        <td colSpan="9" className="py-8">
                          <EmptyState icon={DollarSign} title="No payroll calculated yet" description="Click 'Calculate Monthly Payroll' above to calculate." />
                        </td>
                      </tr>
                    ) : (
                      prPagination.paginatedItems.map((pr) => (
                        <tr key={pr.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors h-[52px]">
                          <td className="py-2.5 px-3 font-mono font-bold text-teal-700 dark:text-[#087F8C] whitespace-nowrap">{pr.payroll_number}</td>
                          <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">{pr.month}/{pr.year}</td>
                          <td className="py-2.5 px-3">
                            <span className="font-semibold text-slate-900 dark:text-slate-100 block">{pr.first_name} {pr.last_name}</span>
                            <span className="text-[10px] text-slate-400">{pr.designation}</span>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">{formatPKR(parseFloat(pr.basic_salary))}</td>
                          <td className="py-2.5 px-3 text-right font-mono text-emerald-600 dark:text-emerald-400 whitespace-nowrap">+{formatPKR(parseFloat(pr.allowances || 0))}</td>
                          <td className="py-2.5 px-3 text-right font-mono text-rose-600 dark:text-rose-400 whitespace-nowrap">-{formatPKR(parseFloat(pr.deductions || 0))}</td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">{formatPKR(parseFloat(pr.net_salary))}</td>
                          <td className="py-2.5 px-3 text-center whitespace-nowrap">
                            <Badge variant={pr.status === 'paid' ? 'success' : 'warning'}>{pr.status}</Badge>
                          </td>
                          <td className="py-2.5 px-3 text-right whitespace-nowrap">
                            <Button variant="outline" size="sm" onClick={() => setSelectedPayslip(pr)} title="View & Print Payslip">
                              <Printer className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400 mr-1" /> Slip
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <Pagination
                page={prPagination.page}
                totalPages={prPagination.totalPages}
                total={prPagination.total}
                limit={prPagination.limit}
                onPageChange={prPagination.setPage}
                onLimitChange={prPagination.setLimit}
                limits={[10, 25, 50, 100]}
              />
            </Card>
          </div>
        )}

        {/* Tab 4: Leave Requests & Approvals */}
        {activeTab === 'leaves' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white dark:bg-[#102746] p-3 rounded-xl border border-slate-200 dark:border-navy-800 shadow-card">
              <SearchInput
                value={leaveSearch}
                onChange={(e) => setLeaveSearch(e.target.value)}
                placeholder="Search leaves by staff name, employee code, leave type, reason..."
                className="flex-1 w-full"
              />
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <select
                  value={leaveStatusFilter}
                  onChange={(e) => setLeaveStatusFilter(e.target.value)}
                  className="px-3.5 h-10 text-xs bg-white dark:bg-[#071629] border border-[#E2EDF8] dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </select>
                <Button variant="primary" size="sm" onClick={() => { setError(''); setIsLeaveModalOpen(true); }}>
                  <Plus className="w-3.5 h-3.5 mr-1" /> Request Leave
                </Button>
              </div>
            </div>

            <Card noPadding>
              <div className="overflow-x-auto rounded-[14px]">
                <table className="w-full text-left text-xs min-w-[960px]">
                  <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                    <tr>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[180px]">Staff Member</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[110px]">Leave Type</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[170px]">Dates</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[220px]">Reason</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[100px]">Status</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px]">Reviewed By</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[160px] text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {leavePagination.paginatedItems.length === 0 ? (
                      <tr>
                        <td colSpan="7" className="py-8">
                          <EmptyState icon={Calendar} title="No leave requests found" description="Staff leave applications and approval workflows appear here." />
                        </td>
                      </tr>
                    ) : (
                      leavePagination.paginatedItems.map((lv) => (
                        <tr key={lv.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors h-[54px]">
                          <td className="py-2.5 px-3">
                            <span className="font-semibold text-slate-900 dark:text-slate-100 block">{lv.first_name} {lv.last_name}</span>
                            <span className="text-[10px] text-slate-400 font-mono">{lv.employee_code} • {lv.department || '-'}</span>
                          </td>
                          <td className="py-2.5 px-3 capitalize font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">{lv.leave_type}</td>
                          <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap">
                            {String(lv.start_date).slice(0, 10)} → {String(lv.end_date).slice(0, 10)}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 max-w-[260px] truncate" title={lv.reason}>{lv.reason}</td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <Badge variant={lv.status === 'approved' ? 'success' : lv.status === 'rejected' ? 'danger' : 'warning'}>
                              {lv.status}
                            </Badge>
                          </td>
                          <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">{lv.approved_by_name || '-'}</td>
                          <td className="py-2.5 px-3 text-center whitespace-nowrap">
                            {lv.status === 'pending' ? (
                              <div className="flex items-center justify-center gap-1.5">
                                <Button variant="primary" size="xs" onClick={() => handleLeaveDecision(lv.id, 'approved')}>Approve</Button>
                                <Button variant="outline" size="xs" className="text-rose-600 border-rose-200 hover:bg-rose-50" onClick={() => handleLeaveDecision(lv.id, 'rejected')}>Reject</Button>
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-400">Finalized</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <Pagination
                page={leavePagination.page}
                totalPages={leavePagination.totalPages}
                total={leavePagination.total}
                limit={leavePagination.limit}
                onPageChange={leavePagination.setPage}
                onLimitChange={leavePagination.setLimit}
                limits={[10, 25, 50, 100]}
              />
            </Card>
          </div>
        )}

        {/* 1. Onboard Employee Modal */}
        <Modal
          isOpen={isAddEmpModalOpen}
          onClose={() => setIsAddEmpModalOpen(false)}
          title="Onboard Healthcare Staff Member"
          subtitle="Record employee designation, department, basic salary and credentials"
          size="lg"
        >
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleCreateEmployee} className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>First Name *</label>
                <input
                  type="text"
                  required
                  value={empForm.first_name}
                  onChange={(e) => setEmpForm({ ...empForm, first_name: e.target.value })}
                  placeholder="e.g. Alice"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Last Name *</label>
                <input
                  type="text"
                  required
                  value={empForm.last_name}
                  onChange={(e) => setEmpForm({ ...empForm, last_name: e.target.value })}
                  placeholder="e.g. Smith"
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Designation *</label>
                <input
                  type="text"
                  required
                  value={empForm.designation}
                  onChange={(e) => setEmpForm({ ...empForm, designation: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Department *</label>
                <SearchableSelect
                  value={empForm.department}
                  onChange={(e) => setEmpForm({ ...empForm, department: e.target.value })}
                  placeholder="Select Department"
                  searchPlaceholder="Search departments..."
                  required
                >
                  {departmentOptions.map((dept) => (
                    <option key={dept} value={dept}>{dept}</option>
                  ))}
                </SearchableSelect>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>Basic Monthly Salary (Rs.) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={empForm.basic_salary}
                  onChange={(e) => setEmpForm({ ...empForm, basic_salary: e.target.value })}
                  className={`${inputCls} font-bold`}
                />
              </div>
              <div>
                <label className={labelCls}>Phone Number *</label>
                <input
                  type="text"
                  required
                  value={empForm.phone}
                  onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })}
                  placeholder="+92 300 1234567"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>CNIC / National ID</label>
                <input
                  type="text"
                  value={empForm.cnic}
                  onChange={(e) => setEmpForm({ ...empForm, cnic: e.target.value })}
                  placeholder="42101-1234567-1"
                  className={inputCls}
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-navy-800">
              <Button variant="outline" size="sm" onClick={() => setIsAddEmpModalOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm" loading={submitting}>
                Save Staff Record
              </Button>
            </div>
          </form>
        </Modal>

        {/* 2. Edit Employee Modal */}
        <Modal
          isOpen={isEditEmpModalOpen}
          onClose={() => { setIsEditEmpModalOpen(false); setEditingEmployee(null); }}
          title={editingEmployee ? `Edit Staff — ${editingEmployee.first_name} ${editingEmployee.last_name}` : 'Edit Employee'}
          size="lg"
        >
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleUpdateEmployee} className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>First Name *</label>
                <input
                  type="text"
                  required
                  value={editEmpForm.first_name}
                  onChange={(e) => setEditEmpForm({ ...editEmpForm, first_name: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Last Name *</label>
                <input
                  type="text"
                  required
                  value={editEmpForm.last_name}
                  onChange={(e) => setEditEmpForm({ ...editEmpForm, last_name: e.target.value })}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Designation *</label>
                <input
                  type="text"
                  required
                  value={editEmpForm.designation}
                  onChange={(e) => setEditEmpForm({ ...editEmpForm, designation: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Department *</label>
                <SearchableSelect
                  value={editEmpForm.department}
                  onChange={(e) => setEditEmpForm({ ...editEmpForm, department: e.target.value })}
                  placeholder="Select Department"
                  searchPlaceholder="Search departments..."
                  required
                >
                  <option value="Nursing">Nursing</option>
                  <option value="Pharmacy">Pharmacy</option>
                  <option value="Laboratory">Laboratory</option>
                  <option value="Reception & Front Desk">Reception & Front Desk</option>
                  <option value="Administration">Administration</option>
                  <option value="Housekeeping & Facility">Housekeeping & Facility</option>
                </SearchableSelect>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>Basic Monthly Salary (Rs.) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={editEmpForm.basic_salary}
                  onChange={(e) => setEditEmpForm({ ...editEmpForm, basic_salary: e.target.value })}
                  className={`${inputCls} font-bold`}
                />
              </div>
              <div>
                <label className={labelCls}>Phone Number *</label>
                <input
                  type="text"
                  required
                  value={editEmpForm.phone}
                  onChange={(e) => setEditEmpForm({ ...editEmpForm, phone: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Status</label>
                <select
                  value={editEmpForm.status}
                  onChange={(e) => setEditEmpForm({ ...editEmpForm, status: e.target.value })}
                  className={inputCls}
                >
                  <option value="active">Active</option>
                  <option value="on_leave">On Leave</option>
                  <option value="terminated">Terminated</option>
                </select>
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-navy-800">
              <Button variant="outline" size="sm" onClick={() => { setIsEditEmpModalOpen(false); setEditingEmployee(null); }}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm" loading={submitting}>
                Update Staff Record
              </Button>
            </div>
          </form>
        </Modal>

        {/* 3. Log Attendance Modal */}
        <Modal
          isOpen={isAttendanceModalOpen}
          onClose={() => setIsAttendanceModalOpen(false)}
          title="Log Staff Attendance (Biometric / Manual)"
          subtitle="Records clock-in, clock-out and total worked hours"
          size="md"
        >
          <form onSubmit={handleLogAttendance} className="space-y-4 text-xs">
            <div>
              <label className={labelCls}>Select Employee *</label>
              <SearchableSelect
                required
                value={attForm.employee_id}
                onChange={(e) => setAttForm({ ...attForm, employee_id: e.target.value })}
                placeholder="-- Choose Employee --"
                searchPlaceholder="Search employees by name or designation..."
              >
                <option value="">-- Choose Employee --</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>{e.first_name} {e.last_name} ({e.designation})</option>
                ))}
              </SearchableSelect>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Clock In Time</label>
                <input
                  type="time"
                  value={attForm.clock_in}
                  onChange={(e) => setAttForm({ ...attForm, clock_in: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Clock Out Time</label>
                <input
                  type="time"
                  value={attForm.clock_out}
                  onChange={(e) => setAttForm({ ...attForm, clock_out: e.target.value })}
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>Attendance Status</label>
              <select
                value={attForm.status}
                onChange={(e) => setAttForm({ ...attForm, status: e.target.value })}
                className={inputCls}
              >
                <option value="present">Present</option>
                <option value="late">Late Arrival</option>
                <option value="half_day">Half Day</option>
                <option value="absent">Absent</option>
                <option value="leave">Approved Leave</option>
              </select>
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-navy-800">
              <Button variant="outline" size="sm" onClick={() => setIsAttendanceModalOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm" loading={submitting}>
                Save Attendance Entry
              </Button>
            </div>
          </form>
        </Modal>

        {/* 4. Payslip Print Modal */}
        <Modal
          isOpen={!!selectedPayslip}
          onClose={() => setSelectedPayslip(null)}
          title="Printable Salary Payslip"
          subtitle="Official staff remuneration slip"
          size="md"
        >
          {selectedPayslip && (
            <div className="space-y-4">
              <div className="p-6 bg-white dark:bg-[#102746] border border-slate-200 dark:border-navy-700 rounded-xl text-slate-800 dark:text-slate-200 text-xs print-card space-y-3">
                <div className="border-b-2 border-slate-800 dark:border-slate-300 pb-2 flex justify-between items-start">
                  <div>
                    <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">DISPENSARY ERP CLINIC</h3>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">Remuneration & Salary Payslip</p>
                  </div>
                  <span className="font-mono font-bold text-slate-700 dark:text-slate-300">{selectedPayslip.payroll_number}</span>
                </div>
                <div className="space-y-1">
                  <p><strong>Employee:</strong> {selectedPayslip.first_name} {selectedPayslip.last_name}</p>
                  <p><strong>Designation:</strong> {selectedPayslip.designation}</p>
                  <p><strong>Period:</strong> {selectedPayslip.month}/{selectedPayslip.year}</p>
                </div>
                <div className="border-y border-slate-200 dark:border-navy-700 py-2 space-y-1">
                  <div className="flex justify-between">
                    <span>Basic Salary:</span>
                    <span className="font-mono font-bold">{formatPKR(parseFloat(selectedPayslip.basic_salary))}</span>
                  </div>
                  <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                    <span>Allowances:</span>
                    <span className="font-mono">+{formatPKR(parseFloat(selectedPayslip.allowances || 0))}</span>
                  </div>
                  <div className="flex justify-between text-rose-600 dark:text-rose-400">
                    <span>Deductions:</span>
                    <span className="font-mono">-{formatPKR(parseFloat(selectedPayslip.deductions || 0))}</span>
                  </div>
                  <div className="flex justify-between font-bold text-sm text-slate-900 dark:text-slate-100 border-t border-slate-200 dark:border-navy-700 pt-1">
                    <span>Net Take-home Payout:</span>
                    <span className="font-mono">{formatPKR(parseFloat(selectedPayslip.net_salary))}</span>
                  </div>
                </div>
                <div className="pt-4 text-center text-[10px] text-slate-400">
                  Computer-generated authorized payslip • Dispensary ERP HRMS
                </div>
              </div>
              <div className="flex justify-end gap-2 no-print">
                <Button variant="outline" size="sm" onClick={() => setSelectedPayslip(null)}>Close</Button>
                <Button variant="primary" size="sm" onClick={() => window.print()}>
                  <Printer className="w-3.5 h-3.5 mr-1" /> Print Payslip
                </Button>
              </div>
            </div>
          )}
        </Modal>

        {/* Request Leave Modal */}
        <Modal
          isOpen={isLeaveModalOpen}
          onClose={() => setIsLeaveModalOpen(false)}
          title="Submit Staff Leave Application"
          subtitle="Record employee time-off request for supervisor approval"
          size="md"
        >
          <PrerequisiteAlert
            items={[
              employees.length === 0 ? { message: 'No employees available. Please onboard an employee first.', href: '/hr', linkLabel: 'Onboard Staff', module: 'hr' } : null,
            ]}
          />
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          <form onSubmit={handleCreateLeave} className="space-y-4 text-xs">
            <div>
              <label className={labelCls}>Employee *</label>
              <SearchableSelect
                value={leaveForm.employee_id}
                onChange={(e) => setLeaveForm({ ...leaveForm, employee_id: e.target.value })}
                placeholder="-- Select Employee --"
              >
                <option value="">-- Select Employee --</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>{e.employee_code} — {e.first_name} {e.last_name}</option>
                ))}
              </SearchableSelect>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>Leave Type *</label>
                <select
                  value={leaveForm.leave_type}
                  onChange={(e) => setLeaveForm({ ...leaveForm, leave_type: e.target.value })}
                  className={inputCls}
                >
                  <option value="annual">Annual</option>
                  <option value="sick">Sick</option>
                  <option value="casual">Casual</option>
                  <option value="unpaid">Unpaid</option>
                  <option value="maternity">Maternity</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Start Date *</label>
                <input
                  type="date"
                  required
                  value={leaveForm.start_date}
                  onChange={(e) => setLeaveForm({ ...leaveForm, start_date: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>End Date *</label>
                <input
                  type="date"
                  required
                  value={leaveForm.end_date}
                  onChange={(e) => setLeaveForm({ ...leaveForm, end_date: e.target.value })}
                  className={inputCls}
                />
              </div>
            </div>
            <div>
              <label className={labelCls}>Reason *</label>
              <input
                type="text"
                required
                value={leaveForm.reason}
                onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                placeholder="Reason for leave request"
                className={inputCls}
              />
            </div>
            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-navy-800">
              <Button variant="outline" size="sm" type="button" onClick={() => setIsLeaveModalOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm" loading={submitting} disabled={employees.length === 0}>Submit Leave Request</Button>
            </div>
          </form>
        </Modal>

        {/* Permanent Deletion Modal for Staff */}
        <Modal
          isOpen={deleteModalOpen}
          onClose={() => { setDeleteModalOpen(false); setEmpToDelete(null); }}
          title="Permanently Delete Employee"
          size="sm"
          footer={
            <>
              <Button variant="outline" onClick={() => { setDeleteModalOpen(false); setEmpToDelete(null); }}>Cancel</Button>
              <Button variant="danger" loading={deleting} onClick={handleDeleteEmployee}>Delete Permanently</Button>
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
            <p>Are you sure you want to permanently delete employee <strong className="text-slate-900 dark:text-white">{empToDelete?.first_name} {empToDelete?.last_name}</strong> ({empToDelete?.employee_code})?</p>
            <p className="text-rose-600 dark:text-rose-400 font-medium text-[11px]">
              Notice: Hard deletion is strictly blocked with HTTP 409 Conflict if this employee has linked payroll batches, attendance logs, or leave applications.
            </p>
          </div>
        </Modal>

        {/* Employee & Immediate Family Free-Treatment Benefits Modal */}
        <Modal
          isOpen={!!selectedBenefitEmp}
          onClose={() => setSelectedBenefitEmp(null)}
          title={selectedBenefitEmp ? `Free-Treatment Beneficiaries — ${selectedBenefitEmp.first_name} ${selectedBenefitEmp.last_name} (${selectedBenefitEmp.employee_code})` : ''}
          size="lg"
        >
          {selectedBenefitEmp && (
            <div className="space-y-5 text-xs">
              {benefitError && (
                <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{benefitError}</span>
                </div>
              )}

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0E1B33] border border-slate-200 dark:border-navy-700 flex items-center justify-between">
                <div>
                  <span className="font-bold text-slate-900 dark:text-slate-100">{selectedBenefitEmp.designation} • {selectedBenefitEmp.department}</span>
                  <span className="block text-[11px] text-slate-500">Employment Status: <strong>{selectedBenefitEmp.status}</strong></span>
                </div>
                <Badge variant={selectedBenefitEmp.status === 'active' ? 'success' : 'warning'}>
                  {selectedBenefitEmp.status === 'active' ? 'Eligible Sponsor' : 'Inactive Sponsor'}
                </Badge>
              </div>

              <div>
                <h4 className="font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider mb-2">
                  Linked Beneficiaries ({selectedBenefitEmp.beneficiaries?.length || 0})
                </h4>
                {(selectedBenefitEmp.beneficiaries || []).length === 0 ? (
                  <p className="text-slate-400 italic py-2">No patient or immediate family members are linked to this employee yet.</p>
                ) : (
                  <div className="space-y-2">
                    {selectedBenefitEmp.beneficiaries.map((b) => (
                      <div key={b.id} className="p-3 rounded-xl bg-white dark:bg-[#0E1B33] border border-slate-200 dark:border-navy-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <span className="font-bold text-slate-900 dark:text-slate-100">{b.patient_name}</span>{' '}
                          <span className="font-mono text-[11px] text-teal-700 dark:text-[#087F8C]">({b.mrn})</span>
                          <span className="block text-[11px] text-slate-500 mt-0.5">
                            Category: <strong>{b.beneficiary_type === 'clinic_employee' ? 'Employee (Self)' : 'Employee Family'}</strong> • Relationship: <strong>{b.relationship_label}</strong>
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant={b.eligibility_status === 'active' && selectedBenefitEmp.status === 'active' ? 'success' : 'warning'}>
                            {b.eligibility_status}
                          </Badge>
                          {b.eligibility_status === 'active' ? (
                            <Button
                              variant="outline"
                              size="xs"
                              disabled={benefitSubmitting}
                              onClick={() => handleToggleBeneficiaryStatus(b.patient_id, 'revoked')}
                            >
                              Revoke Eligibility
                            </Button>
                          ) : (
                            <Button
                              variant="primary"
                              size="xs"
                              disabled={benefitSubmitting || selectedBenefitEmp.status !== 'active'}
                              onClick={() => handleToggleBeneficiaryStatus(b.patient_id, 'active')}
                            >
                              Restore Eligibility
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <form onSubmit={handleLinkBeneficiary} className="p-4 rounded-xl bg-teal-50/60 dark:bg-teal-950/20 border border-teal-200 dark:border-teal-800 space-y-3">
                <span className="font-bold text-teal-900 dark:text-teal-300 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#087F8C]" /> Link Registered Patient for Free Treatment
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className={labelCls}>Registered Patient *</label>
                    <SearchableSelect
                      value={benefitLinkForm.patient_id}
                      onChange={(e) => setBenefitLinkForm((prev) => ({ ...prev, patient_id: e.target.value }))}
                      placeholder="-- Choose Patient --"
                      searchPlaceholder="Search patient name or MRN..."
                    >
                      <option value="">-- Choose Patient --</option>
                      {benefitPatientsList.map((pt) => (
                        <option key={pt.id} value={pt.id}>
                          {pt.first_name} {pt.last_name} ({pt.mrn})
                        </option>
                      ))}
                    </SearchableSelect>
                  </div>
                  <div>
                    <label className={labelCls}>Benefit Category *</label>
                    <select
                      value={benefitLinkForm.beneficiary_type}
                      onChange={(e) => setBenefitLinkForm((prev) => ({ ...prev, beneficiary_type: e.target.value }))}
                      className={inputCls}
                    >
                      <option value="clinic_employee">Employee (Self)</option>
                      <option value="employee_family">Immediate Family Member</option>
                    </select>
                  </div>
                  {benefitLinkForm.beneficiary_type === 'employee_family' && (
                    <div>
                      <label className={labelCls}>Relationship *</label>
                      <select
                        value={benefitLinkForm.relationship}
                        onChange={(e) => setBenefitLinkForm((prev) => ({ ...prev, relationship: e.target.value }))}
                        className={inputCls}
                      >
                        <option value="father">Father</option>
                        <option value="mother">Mother</option>
                        <option value="husband">Husband</option>
                        <option value="wife">Wife</option>
                        <option value="son">Son</option>
                        <option value="daughter">Daughter</option>
                      </select>
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    type="button"
                    onClick={() => {
                      const empId = selectedBenefitEmp.id;
                      setSelectedBenefitEmp(null);
                      router.push(`/patients?registerBenefit=1&employeeId=${empId}`);
                    }}
                  >
                    <UserPlus className="w-3.5 h-3.5 mr-1 text-[#087F8C]" /> Register New Family / Employee Patient
                  </Button>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" type="button" onClick={() => setSelectedBenefitEmp(null)}>Close</Button>
                    <Button variant="primary" size="sm" type="submit" loading={benefitSubmitting} disabled={selectedBenefitEmp.status !== 'active'}>
                      Link Free-Treatment Benefit
                    </Button>
                  </div>
                </div>
              </form>
            </div>
          )}
        </Modal>
        {/* Add / Edit Employee Department Modal */}
        <Modal
          isOpen={isDeptModalOpen}
          onClose={() => { setIsDeptModalOpen(false); setEditingDept(null); setError(''); }}
          title={editingDept ? `Edit Department — ${editingDept.name}` : 'Add Employee Department'}
          size="sm"
          footer={
            <>
              <Button variant="outline" onClick={() => setIsDeptModalOpen(false)}>Cancel</Button>
              <Button variant="primary" loading={submitting} onClick={handleSaveDepartment}>
                {editingDept ? 'Update Department' : 'Save Department'}
              </Button>
            </>
          }
        >
          <form onSubmit={handleSaveDepartment} className="space-y-4 text-xs">
            {error && (
              <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" /><span>{error}</span>
              </div>
            )}
            <div>
              <label className={labelCls}>Department Name <span className="text-rose-500">*</span></label>
              <input type="text" required value={deptForm.name} onChange={(e) => setDeptForm((p) => ({ ...p, name: e.target.value }))} className={inputCls} placeholder="e.g. Factory, Clinic, Dispensary" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Code <span className="text-rose-500">*</span></label>
                <input type="text" required value={deptForm.code} onChange={(e) => setDeptForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))} className={inputCls} placeholder="e.g. FAC" />
              </div>
              <div>
                <label className={labelCls}>Status</label>
                <select value={deptForm.status} onChange={(e) => setDeptForm((p) => ({ ...p, status: e.target.value }))} className={inputCls}>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </div>
            <div>
              <label className={labelCls}>Description</label>
              <input type="text" value={deptForm.description} onChange={(e) => setDeptForm((p) => ({ ...p, description: e.target.value }))} className={inputCls} placeholder="Department description" />
            </div>
          </form>
        </Modal>

        {/* Delete Department Modal */}
        <Modal
          isOpen={!!deptDeleteTarget}
          onClose={() => setDeptDeleteTarget(null)}
          title="Delete Employee Department"
          size="sm"
          footer={
            <>
              <Button variant="outline" onClick={() => setDeptDeleteTarget(null)}>Cancel</Button>
              <Button variant="danger" loading={submitting} onClick={handleDeleteDepartment}>Delete Department</Button>
            </>
          }
        >
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Are you sure you want to permanently delete <strong>{deptDeleteTarget?.name}</strong>? Departments currently assigned to employees or users cannot be deleted.
          </p>
        </Modal>

        {/* Add Employee Family Modal */}
        <Modal
          isOpen={isAddFamilyModalOpen}
          onClose={() => { setIsAddFamilyModalOpen(false); setBenefitError(''); }}
          title="Add Employee Family Member"
          size="md"
          footer={
            <>
              <Button variant="outline" onClick={() => setIsAddFamilyModalOpen(false)}>Cancel</Button>
              <Button variant="primary" loading={benefitSubmitting} onClick={handleCreateFamilyLink}>Link Family Member</Button>
            </>
          }
        >
          <form onSubmit={handleCreateFamilyLink} className="space-y-4 text-xs">
            {benefitError && (
              <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" /><span>{benefitError}</span>
              </div>
            )}
            <div>
              <label className={labelCls}>Active Employee <span className="text-rose-500">*</span></label>
              <SearchableSelect
                value={addFamilyForm.employee_id}
                onChange={(e) => setAddFamilyForm((p) => ({ ...p, employee_id: e.target.value }))}
                placeholder="-- Select Employee --"
                searchPlaceholder="Search employee name or code"
              >
                <option value="">-- Select Employee --</option>
                {employees.filter((e) => e.status === 'active').map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.first_name} {emp.last_name} ({emp.employee_code} • {emp.department})
                  </option>
                ))}
              </SearchableSelect>
            </div>
            <div>
              <label className={labelCls}>Registered Patient <span className="text-rose-500">*</span></label>
              <SearchableSelect
                value={addFamilyForm.patient_id}
                onChange={(e) => setAddFamilyForm((p) => ({ ...p, patient_id: e.target.value }))}
                placeholder="-- Select Patient --"
                searchPlaceholder="Search patient name or MRN..."
              >
                <option value="">-- Select Patient --</option>
                {benefitPatientsList.map((pt) => (
                  <option key={pt.id} value={pt.id}>
                    {pt.first_name} {pt.last_name} ({pt.mrn})
                  </option>
                ))}
              </SearchableSelect>
            </div>
            <div>
              <label className={labelCls}>Family Relationship <span className="text-rose-500">*</span></label>
              <select
                value={addFamilyForm.relationship}
                onChange={(e) => setAddFamilyForm((p) => ({ ...p, relationship: e.target.value }))}
                className={inputCls}
              >
                <option value="father">Father</option>
                <option value="mother">Mother</option>
                <option value="husband">Husband</option>
                <option value="wife">Wife</option>
                <option value="son">Son</option>
                <option value="daughter">Daughter</option>
              </select>
            </div>
            <div className="pt-1">
              <Button
                variant="outline"
                size="sm"
                type="button"
                onClick={() => {
                  const empId = addFamilyForm.employee_id;
                  setIsAddFamilyModalOpen(false);
                  router.push(empId ? `/patients?registerBenefit=1&employeeId=${empId}` : '/patients?registerBenefit=1');
                }}
              >
                <UserPlus className="w-3.5 h-3.5 mr-1 text-[#087F8C]" /> Or Register New Family Member Patient
              </Button>
            </div>
          </form>
        </Modal>
      </div>
    </AppLayout>
  );
}

export default function HRPage() {
  return (
    <Suspense fallback={<AppLayout><div className="py-16 flex justify-center"><LoadingSpinner size="lg" /></div></AppLayout>}>
      <HRContent />
    </Suspense>
  );
}
