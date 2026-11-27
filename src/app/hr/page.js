'use client';
import { useState, useEffect, useCallback } from 'react';
import { 
  Briefcase, Plus, Users, Clock, DollarSign, CheckCircle2, 
  Calendar, FileText, Printer, AlertCircle, Fingerprint 
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, Badge, Button, PageHeader, EmptyState, LoadingSpinner, Tabs, SearchableSelect } from '@/components/ui/UiElements';
import { Modal } from '@/components/ui/Modal';

const inputCls = 'w-full px-3.5 h-10 text-xs bg-white dark:bg-[#071629] border border-[#E2EDF8] dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] transition-all shadow-sm';
const labelCls = 'block text-xs font-semibold text-[#102746] dark:text-slate-300 mb-1.5';

export default function HRPage() {
  const [employees, setEmployees] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [payrolls, setPayrolls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('employees');

  // Modals
  const [isAddEmpModalOpen, setIsAddEmpModalOpen] = useState(false);
  const [isAttendanceModalOpen, setIsAttendanceModalOpen] = useState(false);
  const [selectedPayslip, setSelectedPayslip] = useState(null);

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

  // Attendance Form
  const [attForm, setAttForm] = useState({
    employee_id: '',
    attendance_date: new Date().toISOString().split('T')[0],
    clock_in: '09:00:00',
    clock_out: '17:00:00',
    status: 'present',
    verification_method: 'biometric',
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const fetchHRData = useCallback(async () => {
    try {
      setLoading(true);
      const [empRes, attRes, prRes] = await Promise.all([
        fetch('/api/hr/employees'),
        fetch('/api/hr/attendance'),
        fetch('/api/hr/payroll'),
      ]);
      const [empJson, attJson, prJson] = await Promise.all([
        empRes.json(),
        attRes.json(),
        prRes.json(),
      ]);
      if (empJson.success) setEmployees(empJson.data || []);
      if (attJson.success) setAttendance(attJson.data || []);
      if (prJson.success) setPayrolls(prJson.data || []);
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
        fetchHRData();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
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
        fetchHRData();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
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
        fetchHRData();
      }
    } catch (err) {
      console.error('Error disbursing payroll:', err);
    }
  };

  const tabs = [
    { id: 'employees', label: 'Staff Directory', badge: employees.length || undefined },
    { id: 'attendance', label: "Today's Attendance Logs", badge: attendance.length || undefined },
    { id: 'payroll', label: 'Payroll & Payslips', badge: payrolls.length || undefined },
  ];

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="Human Resources, Attendance & Payroll"
          subtitle="Workflow F: Staff directory, biometric verification, overtime rules and automated payroll disbursements"
          breadcrumb="Operations / HR & Payroll"
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="md" onClick={() => setIsAttendanceModalOpen(true)}>
                <Fingerprint className="w-4 h-4 mr-1 text-[#087F8C] dark:text-[#087F8C]" /> Log Attendance
              </Button>
              <Button variant="secondary" size="md" onClick={handleGeneratePayroll}>
                <DollarSign className="w-4 h-4 mr-1" /> Calculate Monthly Payroll
              </Button>
              <Button variant="primary" size="md" onClick={() => setIsAddEmpModalOpen(true)}>
                <Plus className="w-4 h-4 mr-1" /> Onboard Employee
              </Button>
            </div>
          }
        />

        {successMsg && (
          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

        {/* Tab 1: Employees */}
        {activeTab === 'employees' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {loading ? (
              <div className="col-span-full py-12 flex justify-center">
                <LoadingSpinner text="Loading staff directory..." />
              </div>
            ) : employees.length === 0 ? (
              <div className="col-span-full">
                <Card>
                  <EmptyState
                    icon={Users}
                    title="No employees registered yet"
                    description="Click 'Onboard Employee' above to register clinic staff members."
                    action={
                      <Button variant="primary" size="sm" onClick={() => setIsAddEmpModalOpen(true)}>
                        <Plus className="w-4 h-4 mr-1" /> Onboard Employee
                      </Button>
                    }
                  />
                </Card>
              </div>
            ) : (
              employees.map((emp) => (
                <Card key={emp.id} className="hover:border-teal-300 dark:hover:border-teal-700 transition-colors">
                  <div className="flex justify-between items-start mb-2">
                    <span className="font-mono text-[10px] bg-slate-100 dark:bg-[#0E1B33] text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded font-bold">
                      {emp.employee_code}
                    </span>
                    <Badge variant={emp.status === 'active' ? 'success' : 'default'}>
                      {emp.status}
                    </Badge>
                  </div>
                  <h3 className="font-semibold text-slate-900 dark:text-slate-100 text-sm">{emp.first_name} {emp.last_name}</h3>
                  <p className="text-xs text-teal-700 dark:text-[#087F8C] font-medium">{emp.designation} • {emp.department}</p>
                  <div className="mt-3 pt-2 border-t border-slate-100 dark:border-navy-800 text-xs space-y-1 text-slate-600 dark:text-slate-400">
                    <p>Phone: <strong className="text-slate-800 dark:text-slate-200">{emp.phone}</strong></p>
                    <p>Hire Date: <strong className="text-slate-800 dark:text-slate-200">{emp.hire_date}</strong></p>
                    <p>Basic Salary: <strong className="text-emerald-700 dark:text-emerald-400">Rs. {parseFloat(emp.basic_salary).toFixed(2)}</strong></p>
                  </div>
                </Card>
              ))
            )}
          </div>
        )}

        {/* Tab 2: Attendance */}
        {activeTab === 'attendance' && (
          <Card noPadding>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#0E1B33]/60 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-navy-700">
                  <tr>
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4">Designation</th>
                    <th className="py-3 px-4">Clock In</th>
                    <th className="py-3 px-4">Clock Out</th>
                    <th className="py-3 px-4 text-center">Total Hours</th>
                    <th className="py-3 px-4">Verification</th>
                    <th className="py-3 px-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {attendance.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="py-6">
                        <EmptyState icon={Clock} title="No attendance logged today" description="Click 'Log Attendance' to log staff clock-in." />
                      </td>
                    </tr>
                  ) : (
                    attendance.map((att) => (
                      <tr key={att.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-2.5 px-4">
                          <span className="font-semibold text-slate-900 dark:text-slate-100 block">{att.first_name} {att.last_name}</span>
                          <span className="text-[10px] text-slate-400 font-mono">{att.employee_code}</span>
                        </td>
                        <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">{att.designation} ({att.department})</td>
                        <td className="py-2.5 px-4 font-mono font-semibold text-slate-800 dark:text-slate-200">{att.clock_in || '-'}</td>
                        <td className="py-2.5 px-4 font-mono text-slate-600 dark:text-slate-400">{att.clock_out || '-'}</td>
                        <td className="py-2.5 px-4 text-center font-bold text-slate-800 dark:text-slate-200 font-mono">{att.total_hours} hrs</td>
                        <td className="py-2.5 px-4 uppercase text-[10px] font-semibold text-teal-700 dark:text-[#087F8C]">
                          {att.verification_method}
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <Badge variant={att.status === 'present' ? 'success' : 'warning'}>
                            {att.status}
                          </Badge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {/* Tab 3: Payroll */}
        {activeTab === 'payroll' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-center gap-3 bg-white dark:bg-[#0E1B33]/80 p-3 rounded-xl border border-slate-200 dark:border-navy-700">
              <span className="text-xs text-slate-600 dark:text-slate-400">
                Total Payroll Records: <strong className="text-slate-900 dark:text-slate-100">{payrolls.length}</strong>
              </span>
              <Button variant="primary" size="sm" onClick={handleDisbursePayroll}>
                Disburse & Post All Approved Payroll to Accounting
              </Button>
            </div>

            <Card noPadding>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-[#0E1B33]/60 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-navy-700">
                    <tr>
                      <th className="py-3 px-4">Payroll #</th>
                      <th className="py-3 px-4">Period</th>
                      <th className="py-3 px-4">Employee</th>
                      <th className="py-3 px-4 text-right">Basic Salary</th>
                      <th className="py-3 px-4 text-right">Allowances</th>
                      <th className="py-3 px-4 text-right">Deductions</th>
                      <th className="py-3 px-4 text-right">Net Payout</th>
                      <th className="py-3 px-4 text-center">Status</th>
                      <th className="py-3 px-4 text-right">Payslip</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {payrolls.length === 0 ? (
                      <tr>
                        <td colSpan="9" className="py-6">
                          <EmptyState icon={DollarSign} title="No payroll calculated yet" description="Click 'Calculate Monthly Payroll' above to calculate." />
                        </td>
                      </tr>
                    ) : (
                      payrolls.map((pr) => (
                        <tr key={pr.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                          <td className="py-2.5 px-4 font-mono font-bold text-teal-700 dark:text-[#087F8C]">{pr.payroll_number}</td>
                          <td className="py-2.5 px-4 font-mono text-slate-600 dark:text-slate-400">{pr.month}/{pr.year}</td>
                          <td className="py-2.5 px-4">
                            <span className="font-semibold text-slate-900 dark:text-slate-100 block">{pr.first_name} {pr.last_name}</span>
                            <span className="text-[10px] text-slate-400">{pr.designation}</span>
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono">Rs. {parseFloat(pr.basic_salary).toFixed(2)}</td>
                          <td className="py-2.5 px-4 text-right font-mono text-emerald-600 dark:text-emerald-400">+${parseFloat(pr.allowances || 0).toFixed(2)}</td>
                          <td className="py-2.5 px-4 text-right font-mono text-rose-600 dark:text-rose-400">-${parseFloat(pr.deductions || 0).toFixed(2)}</td>
                          <td className="py-2.5 px-4 text-right font-mono font-bold text-slate-900 dark:text-slate-100">Rs. {parseFloat(pr.net_salary).toFixed(2)}</td>
                          <td className="py-2.5 px-4 text-center">
                            <Badge variant={pr.status === 'paid' ? 'success' : 'warning'}>{pr.status}</Badge>
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            <Button variant="outline" size="sm" onClick={() => setSelectedPayslip(pr)}>
                              <Printer className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400" />
                            </Button>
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
                  <option value="Nursing">Nursing</option>
                  <option value="Pharmacy">Pharmacy</option>
                  <option value="Laboratory">Laboratory</option>
                  <option value="Reception & Front Desk">Reception & Front Desk</option>
                  <option value="Administration">Administration</option>
                  <option value="Housekeeping & Facility">Housekeeping & Facility</option>
                </SearchableSelect>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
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
                  placeholder="+1 (555) 0182"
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

        {/* 2. Log Attendance Modal */}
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

        {/* 3. Payslip Print Modal */}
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
                    <span className="font-mono font-bold">Rs. {parseFloat(selectedPayslip.basic_salary).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                    <span>Allowances:</span>
                    <span className="font-mono">+${parseFloat(selectedPayslip.allowances || 0).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-rose-600 dark:text-rose-400">
                    <span>Deductions:</span>
                    <span className="font-mono">-${parseFloat(selectedPayslip.deductions || 0).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-sm text-slate-900 dark:text-slate-100 border-t border-slate-200 dark:border-navy-700 pt-1">
                    <span>Net Take-home Payout:</span>
                    <span className="font-mono">Rs. {parseFloat(selectedPayslip.net_salary).toFixed(2)}</span>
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
      </div>
    </AppLayout>
  );
}
