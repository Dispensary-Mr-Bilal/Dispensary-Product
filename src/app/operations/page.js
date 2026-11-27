'use client';
import { useState, useEffect, useCallback } from 'react';
import { 
  Activity, Plus, Syringe, CheckCircle2, 
  AlertCircle, DollarSign, Clock, Bed, DoorOpen, Calendar, UserCheck, ShieldAlert
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, Badge, Button, PageHeader, EmptyState, LoadingSpinner, Tabs, SearchableSelect } from '@/components/ui/UiElements';
import { Modal } from '@/components/ui/Modal';

const inputCls = 'w-full px-3.5 h-10 text-xs bg-white dark:bg-[#071629] border border-[#E2EDF8] dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] transition-all shadow-sm';
const labelCls = 'block text-xs font-semibold text-[#102746] dark:text-slate-300 mb-1.5';

export default function OperationsPage() {
  const [activeTab, setActiveTab] = useState('requests');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Data states
  const [services, setServices] = useState([]);
  const [requests, setRequests] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [beds, setBeds] = useState([]);
  const [admissions, setAdmissions] = useState([]);
  const [theaters, setTheaters] = useState([]);
  const [bookings, setBookings] = useState([]);

  // Modals
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [isAddServiceModalOpen, setIsAddServiceModalOpen] = useState(false);
  const [isAddRoomModalOpen, setIsAddRoomModalOpen] = useState(false);
  const [isAddBedModalOpen, setIsAddBedModalOpen] = useState(false);
  const [isAdmitModalOpen, setIsAdmitModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [isDischargeModalOpen, setIsDischargeModalOpen] = useState(false);
  const [selectedAdmission, setSelectedAdmission] = useState(null);
  const [isBookTheaterModalOpen, setIsBookTheaterModalOpen] = useState(false);
  const [isAddTheaterModalOpen, setIsAddTheaterModalOpen] = useState(false);

  // Forms
  const [serviceForm, setServiceForm] = useState({
    service_code: '',
    service_name: '',
    department: 'CLINIC',
    charge: '0.00',
    description: '',
  });

  const [reqForm, setReqForm] = useState({
    patient_id: '',
    service_id: '',
    department: 'Nursing',
    notes: 'Standard procedure administration',
  });

  const [transferForm, setTransferForm] = useState({
    destination_room_id: '',
    destination_bed_id: '',
    transfer_reason: '',
  });

  const [roomForm, setRoomForm] = useState({
    room_number: '',
    room_name: '',
    department: 'General Ward',
    floor: 'Ground Floor',
    room_type: 'general',
    charge_per_day: '50.00',
    capacity: '2',
  });

  const [bedForm, setBedForm] = useState({
    room_id: '',
    bed_number: '',
    bed_type: 'standard',
    daily_charge: '25.00',
  });

  const [admitForm, setAdmitForm] = useState({
    patient_id: '',
    doctor_id: '',
    room_id: '',
    bed_id: '',
    department: 'Inpatient',
    reason: '',
    diagnosis: '',
  });

  const [dischargeForm, setDischargeForm] = useState({
    discharge_summary: 'Patient discharged in stable condition',
    discharge_condition: 'Stable',
  });

  const [theaterForm, setTheaterForm] = useState({
    theater_code: '',
    theater_name: '',
    department: 'Surgery',
    floor: '2nd Floor',
  });

  const [bookingForm, setBookingForm] = useState({
    theater_id: '',
    patient_id: '',
    doctor_id: '',
    procedure_name: '',
    scheduled_start: '',
    scheduled_end: '',
    notes: '',
  });

  const fetchOperationsData = useCallback(async () => {
    try {
      setLoading(true);
      const [srvRes, reqRes, patRes, docRes, rmRes, bdRes, admRes, thRes, bkRes] = await Promise.all([
        fetch('/api/operations/services').catch(() => ({ json: () => ({ success: false }) })),
        fetch('/api/operations/requests').catch(() => ({ json: () => ({ success: false }) })),
        fetch('/api/patients?limit=100').catch(() => ({ json: () => ({ success: false }) })),
        fetch('/api/doctors').catch(() => ({ json: () => ({ success: false }) })),
        fetch('/api/operations/rooms').catch(() => ({ json: () => ({ success: false }) })),
        fetch('/api/operations/beds').catch(() => ({ json: () => ({ success: false }) })),
        fetch('/api/operations/admissions').catch(() => ({ json: () => ({ success: false }) })),
        fetch('/api/operations/theaters').catch(() => ({ json: () => ({ success: false }) })),
        fetch('/api/operations/theaters/bookings').catch(() => ({ json: () => ({ success: false }) })),
      ]);

      const [srv, req, pat, doc, rm, bd, adm, th, bk] = await Promise.all([
        srvRes.json().catch(() => ({ success: false })),
        reqRes.json().catch(() => ({ success: false })),
        patRes.json().catch(() => ({ success: false })),
        docRes.json().catch(() => ({ success: false })),
        rmRes.json().catch(() => ({ success: false })),
        bdRes.json().catch(() => ({ success: false })),
        admRes.json().catch(() => ({ success: false })),
        thRes.json().catch(() => ({ success: false })),
        bkRes.json().catch(() => ({ success: false })),
      ]);

      if (srv.success) setServices(srv.data || []);
      if (req.success) setRequests(req.data || []);
      if (pat.success) setPatients(pat.data?.patients || pat.data || []);
      if (doc.success) setDoctors(doc.data || []);
      if (rm.success) setRooms(rm.data || []);
      if (bd.success) setBeds(bd.data || []);
      if (adm.success) setAdmissions(adm.data || []);
      if (th.success) setTheaters(th.data || []);
      if (bk.success) setBookings(bk.data || []);
    } catch (err) {
      console.error('Error fetching operations data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOperationsData();
  }, [fetchOperationsData]);

  // Handle Procedure Request
  const handleCreateRequest = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/operations/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...reqForm,
          patient_id: parseInt(reqForm.patient_id, 10),
          service_id: parseInt(reqForm.service_id, 10),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to submit procedure request');
      } else {
        setSuccessMsg(`Procedure scheduled under ${json.data.requestNumber} and billed under ${json.data.invoiceNumber}`);
        setIsRequestModalOpen(false);
        fetchOperationsData();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Create Service
  const handleCreateService = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/operations/services', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_code: serviceForm.service_code.trim(),
          service_name: serviceForm.service_name.trim(),
          department: serviceForm.department.trim(),
          charge: parseFloat(serviceForm.charge || 0),
          description: serviceForm.description.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to add service');
      } else {
        setIsAddServiceModalOpen(false);
        setServiceForm({ service_code: '', service_name: '', department: 'CLINIC', charge: '0.00', description: '' });
        fetchOperationsData();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Create Room
  const handleCreateRoom = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/operations/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(roomForm),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to create room');
      } else {
        setSuccessMsg(`Room '${roomForm.room_number}' created successfully`);
        setIsAddRoomModalOpen(false);
        setRoomForm({ room_number: '', room_name: '', department: 'General Ward', floor: 'Ground Floor', room_type: 'general', charge_per_day: '50.00', capacity: '2' });
        fetchOperationsData();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Create Bed
  const handleCreateBed = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/operations/beds', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...bedForm, room_id: parseInt(bedForm.room_id, 10) }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to create bed');
      } else {
        setSuccessMsg(`Bed '${bedForm.bed_number}' added successfully`);
        setIsAddBedModalOpen(false);
        setBedForm({ room_id: '', bed_number: '', bed_type: 'standard', daily_charge: '25.00' });
        fetchOperationsData();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Admit Patient
  const handleAdmitPatient = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/operations/admissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...admitForm,
          patient_id: parseInt(admitForm.patient_id, 10),
          doctor_id: admitForm.doctor_id ? parseInt(admitForm.doctor_id, 10) : null,
          room_id: parseInt(admitForm.room_id, 10),
          bed_id: parseInt(admitForm.bed_id, 10),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to admit patient');
      } else {
        setSuccessMsg(`Patient admitted successfully under ${json.data.admissionNumber}`);
        setIsAdmitModalOpen(false);
        setAdmitForm({ patient_id: '', doctor_id: '', room_id: '', bed_id: '', department: 'Inpatient', reason: '', diagnosis: '' });
        fetchOperationsData();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Transfer Patient
  const handleTransferPatient = async (e) => {
    e.preventDefault();
    if (!selectedAdmission) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/operations/admissions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedAdmission.id,
          action: 'transfer',
          destination_room_id: transferForm.destination_room_id || undefined,
          destination_bed_id: transferForm.destination_bed_id,
          transfer_reason: transferForm.transfer_reason,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to transfer patient');
      } else {
        setSuccessMsg(json.message || 'Patient transferred successfully');
        setIsTransferModalOpen(false);
        setSelectedAdmission(null);
        setTransferForm({ destination_room_id: '', destination_bed_id: '', transfer_reason: '' });
        fetchOperationsData();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Discharge Patient
  const handleDischargePatient = async (e) => {
    e.preventDefault();
    if (!selectedAdmission) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/operations/admissions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedAdmission.id,
          action: 'discharge',
          ...dischargeForm,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to discharge patient');
      } else {
        setSuccessMsg(`Patient discharged! Inpatient stay invoiced under ${json.data.invoiceNumber || 'N/A'} (Rs. ${parseFloat(json.data.totalCharges || 0).toFixed(2)})`);
        setIsDischargeModalOpen(false);
        setSelectedAdmission(null);
        fetchOperationsData();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Create Operation Theater
  const handleCreateTheater = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/operations/theaters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(theaterForm),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to add operation theater');
      } else {
        setSuccessMsg(`Operation Theater '${theaterForm.theater_name}' added successfully`);
        setIsAddTheaterModalOpen(false);
        setTheaterForm({ theater_code: '', theater_name: '', department: 'Surgery', floor: '2nd Floor' });
        fetchOperationsData();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Book Theater
  const handleBookTheater = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/operations/theaters/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...bookingForm,
          theater_id: parseInt(bookingForm.theater_id, 10),
          patient_id: parseInt(bookingForm.patient_id, 10),
          doctor_id: parseInt(bookingForm.doctor_id, 10),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to schedule theater booking');
      } else {
        setSuccessMsg(`Operation Theater booked under ${json.data.bookingNumber}`);
        setIsBookTheaterModalOpen(false);
        setBookingForm({ theater_id: '', patient_id: '', doctor_id: '', procedure_name: '', scheduled_start: '', scheduled_end: '', notes: '' });
        fetchOperationsData();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateStatus = async (id, status) => {
    try {
      await fetch('/api/operations/requests', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status }),
      });
      fetchOperationsData();
    } catch (err) {
      console.error('Error updating status:', err);
    }
  };

  const tabs = [
    { id: 'requests', label: 'Procedure Requests', badge: requests.length || undefined },
    { id: 'rooms', label: 'Rooms & Beds', badge: rooms.length || undefined },
    { id: 'admissions', label: 'Inpatient (IPD)', badge: admissions.filter(a => a.status === 'admitted').length || undefined },
    { id: 'theaters', label: 'Operation Theaters', badge: bookings.filter(b => b.status === 'scheduled').length || undefined },
    { id: 'services', label: 'Services Catalogue', badge: services.length || undefined },
  ];

  // Available beds for selected room in admitForm
  const availableBedsForRoom = beds.filter(
    (b) => String(b.room_id) === String(admitForm.room_id) && b.status === 'available'
  );

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="Hospital Operations & Inpatient Care"
          subtitle="Clinical procedures, inpatient admissions, ward rooms & beds, and operation theater schedules"
          breadcrumb="Hospital / Operations"
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="md" onClick={() => setIsAddRoomModalOpen(true)}>
                <DoorOpen className="w-4 h-4 mr-1.5 text-[#087F8C]" /> Add Room
              </Button>
              <Button variant="outline" size="md" onClick={() => setIsAddBedModalOpen(true)}>
                <Bed className="w-4 h-4 mr-1.5 text-[#087F8C]" /> Add Bed
              </Button>
              <Button variant="outline" size="md" onClick={() => setIsBookTheaterModalOpen(true)}>
                <Calendar className="w-4 h-4 mr-1.5 text-[#087F8C]" /> Schedule OT
              </Button>
              <Button variant="primary" size="md" onClick={() => setIsAdmitModalOpen(true)}>
                <UserCheck className="w-4 h-4 mr-1.5" /> Admit Patient
              </Button>
            </div>
          }
        />

        {successMsg && (
          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{successMsg}</span>
            </div>
            <button onClick={() => setSuccessMsg('')} className="text-emerald-600 hover:text-emerald-800 font-bold text-sm">×</button>
          </div>
        )}

        <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

        {/* Tab 1: Requests */}
        {activeTab === 'requests' && (
          <Card noPadding>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#0E1B33]/60 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-navy-700">
                  <tr>
                    <th className="py-3 px-4">Request #</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Patient Information</th>
                    <th className="py-3 px-4">Procedure Service</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4 text-right">Fee (Rs.)</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {loading ? (
                    <tr>
                      <td colSpan="8" className="text-center py-10">
                        <LoadingSpinner text="Loading service requests..." />
                      </td>
                    </tr>
                  ) : requests.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="py-6">
                        <EmptyState
                          icon={Activity}
                          title="No procedure requests active"
                          description="Click 'Request Clinical Procedure' to queue dressing, injection, or vaccination."
                          action={
                            <Button variant="primary" size="sm" onClick={() => setIsRequestModalOpen(true)}>
                              <Syringe className="w-4 h-4 mr-1.5" /> Request Procedure
                            </Button>
                          }
                        />
                      </td>
                    </tr>
                  ) : (
                    requests.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-2.5 px-4 font-mono font-bold text-teal-700 dark:text-[#087F8C]">{r.request_number}</td>
                        <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400 font-mono text-[11px]">{new Date(r.created_at).toLocaleDateString()}</td>
                        <td className="py-2.5 px-4">
                          <span className="font-semibold text-slate-900 dark:text-slate-100 block">{r.patient_name}</span>
                          <span className="text-[10px] text-slate-400 font-mono">{r.mrn}</span>
                        </td>
                        <td className="py-2.5 px-4 font-semibold text-slate-800 dark:text-slate-200">{r.service_name}</td>
                        <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">{r.department}</td>
                        <td className="py-2.5 px-4 text-right font-mono font-bold text-slate-900 dark:text-slate-100">Rs. {parseFloat(r.charge).toFixed(2)}</td>
                        <td className="py-2.5 px-4 text-center">
                          <Badge variant={
                            r.status === 'completed' ? 'success' :
                            r.status === 'in_progress' ? 'primary' : 'warning'
                          }>
                            {r.status.replace('_', ' ')}
                          </Badge>
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {r.status === 'requested' && (
                              <Button variant="primary" size="sm" onClick={() => handleUpdateStatus(r.id, 'in_progress')}>
                                Start
                              </Button>
                            )}
                            {r.status === 'in_progress' && (
                              <Button variant="outline" size="sm" onClick={() => handleUpdateStatus(r.id, 'completed')}>
                                <CheckCircle2 className="w-3.5 h-3.5 mr-1 text-emerald-600 dark:text-emerald-400" /> Complete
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
        )}

        {/* Tab 2: Rooms & Beds */}
        {activeTab === 'rooms' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Ward Rooms & Bed Occupancy</h3>
                <p className="text-xs text-slate-500">Monitor real-time bed capacity and room allocation</p>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setIsAddBedModalOpen(true)}>
                  <Plus className="w-3.5 h-3.5 mr-1 text-[#087F8C]" /> Add Bed
                </Button>
                <Button variant="primary" size="sm" onClick={() => setIsAddRoomModalOpen(true)}>
                  <Plus className="w-3.5 h-3.5 mr-1" /> Add Room
                </Button>
              </div>
            </div>

            {rooms.length === 0 ? (
              <EmptyState
                icon={DoorOpen}
                title="No hospital rooms configured"
                description="Create ward rooms, private cabins, or ICU units to begin inpatient bed management."
                action={
                  <Button variant="primary" size="md" onClick={() => setIsAddRoomModalOpen(true)}>
                    <Plus className="w-4 h-4 mr-1.5" /> Add First Room
                  </Button>
                }
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {rooms.map((rm) => {
                  const roomBeds = beds.filter((b) => b.room_id === rm.id);
                  return (
                    <Card key={rm.id} className="hover:border-teal-300 dark:hover:border-teal-700 transition-all">
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <span className="font-mono text-xs bg-slate-100 dark:bg-[#0E1B33] text-teal-800 dark:text-teal-300 px-2 py-0.5 rounded font-bold">
                            Room {rm.room_number}
                          </span>
                          <span className="ml-2 text-xs font-semibold text-slate-900 dark:text-slate-100">{rm.room_name}</span>
                        </div>
                        <Badge variant={rm.room_type === 'icu' ? 'danger' : rm.room_type === 'private' ? 'primary' : 'neutral'}>
                          {rm.room_type.toUpperCase()}
                        </Badge>
                      </div>

                      <div className="text-xs text-slate-500 space-y-1 my-3">
                        <div className="flex justify-between">
                          <span>Department:</span>
                          <span className="font-medium text-slate-700 dark:text-slate-300">{rm.department} ({rm.floor})</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Daily Room Charge:</span>
                          <span className="font-bold text-emerald-600 font-mono">Rs. {parseFloat(rm.charge_per_day).toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Capacity / Available:</span>
                          <span className="font-bold text-slate-800 dark:text-slate-200">
                            {rm.capacity} beds max ({rm.available_beds || 0} free)
                          </span>
                        </div>
                      </div>

                      <div className="border-t border-slate-100 dark:border-navy-800 pt-2.5">
                        <span className="text-[11px] font-semibold text-slate-500 block mb-1.5">Beds in Room:</span>
                        {roomBeds.length === 0 ? (
                          <span className="text-[11px] text-slate-400 italic">No beds added yet.</span>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {roomBeds.map((b) => (
                              <span
                                key={b.id}
                                className={`text-[10px] font-mono px-2 py-0.5 rounded-md border flex items-center gap-1 ${
                                  b.status === 'available'
                                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 border-emerald-200'
                                    : b.status === 'occupied'
                                    ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 border-rose-200'
                                    : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 border-amber-200'
                                }`}
                              >
                                <Bed className="w-3 h-3" />
                                {b.bed_number} ({b.status})
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Inpatient Admissions (IPD) */}
        {activeTab === 'admissions' && (
          <Card noPadding>
            <div className="p-4 border-b border-slate-200 dark:border-navy-700 flex justify-between items-center">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Active Patient Inpatient Admissions</h3>
                <p className="text-xs text-slate-500">Track current room stay, attending physician, and discharge billing</p>
              </div>
              <Button variant="primary" size="sm" onClick={() => setIsAdmitModalOpen(true)}>
                <UserCheck className="w-4 h-4 mr-1.5" /> New Inpatient Admission
              </Button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#0E1B33]/60 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-navy-700">
                  <tr>
                    <th className="py-3 px-4">Admission #</th>
                    <th className="py-3 px-4">Patient Information</th>
                    <th className="py-3 px-4">Room & Bed</th>
                    <th className="py-3 px-4">Doctor / Department</th>
                    <th className="py-3 px-4">Admitted At</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {loading ? (
                    <tr>
                      <td colSpan="7" className="text-center py-10">
                        <LoadingSpinner text="Loading admissions..." />
                      </td>
                    </tr>
                  ) : admissions.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="py-6">
                        <EmptyState
                          icon={UserCheck}
                          title="No inpatient admissions recorded"
                          description="Admit registered patients into available beds to begin inpatient tracking."
                          action={
                            <Button variant="primary" size="sm" onClick={() => setIsAdmitModalOpen(true)}>
                              <UserCheck className="w-4 h-4 mr-1.5" /> Admit Patient
                            </Button>
                          }
                        />
                      </td>
                    </tr>
                  ) : (
                    admissions.map((adm) => (
                      <tr key={adm.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-2.5 px-4 font-mono font-bold text-teal-700 dark:text-[#087F8C]">{adm.admission_number}</td>
                        <td className="py-2.5 px-4">
                          <span className="font-semibold text-slate-900 dark:text-slate-100 block">{adm.patient_name}</span>
                          <span className="text-[10px] text-slate-400 font-mono">{adm.mrn}</span>
                        </td>
                        <td className="py-2.5 px-4 font-semibold text-slate-800 dark:text-slate-200">
                          Room {adm.room_number} &bull; Bed {adm.bed_number}
                        </td>
                        <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">
                          {adm.doctor_name || 'Staff Physician'} ({adm.department})
                        </td>
                        <td className="py-2.5 px-4 text-slate-500 font-mono text-[11px]">{new Date(adm.admission_date).toLocaleString()}</td>
                        <td className="py-2.5 px-4">
                          <Badge variant={adm.status === 'admitted' ? 'warning' : 'success'}>
                            {adm.status.toUpperCase()}
                          </Badge>
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          {adm.status === 'admitted' ? (
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setSelectedAdmission(adm);
                                  setTransferForm({ destination_room_id: '', destination_bed_id: '', transfer_reason: '' });
                                  setError('');
                                  setIsTransferModalOpen(true);
                                }}
                              >
                                Transfer
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setSelectedAdmission(adm);
                                  setError('');
                                  setIsDischargeModalOpen(true);
                                }}
                              >
                                <CheckCircle2 className="w-3.5 h-3.5 mr-1 text-emerald-600" /> Discharge & Bill
                              </Button>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400 font-mono">
                              Invoiced: Rs. {parseFloat(adm.invoice_total || 0).toFixed(2)}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {/* Tab 4: Operation Theaters */}
        {activeTab === 'theaters' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Operation Theaters & Surgical Schedules</h3>
                <p className="text-xs text-slate-500">Manage surgical suites and conflict-free procedure bookings</p>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setIsAddTheaterModalOpen(true)}>
                  <Plus className="w-3.5 h-3.5 mr-1 text-[#087F8C]" /> Add Theater
                </Button>
                <Button variant="primary" size="sm" onClick={() => setIsBookTheaterModalOpen(true)}>
                  <Calendar className="w-3.5 h-3.5 mr-1" /> Schedule Procedure
                </Button>
              </div>
            </div>

            <Card noPadding>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-[#0E1B33]/60 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-navy-700">
                    <tr>
                      <th className="py-3 px-4">Booking #</th>
                      <th className="py-3 px-4">Theater</th>
                      <th className="py-3 px-4">Patient Information</th>
                      <th className="py-3 px-4">Procedure</th>
                      <th className="py-3 px-4">Surgeon</th>
                      <th className="py-3 px-4">Scheduled Start & End</th>
                      <th className="py-3 px-4 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {loading ? (
                      <tr>
                        <td colSpan="7" className="text-center py-10">
                          <LoadingSpinner text="Loading OT schedules..." />
                        </td>
                      </tr>
                    ) : bookings.length === 0 ? (
                      <tr>
                        <td colSpan="7" className="py-6">
                          <EmptyState
                            icon={Calendar}
                            title="No surgical bookings scheduled"
                            description="Reserve an operation theater for upcoming elective or emergency procedures."
                            action={
                              <Button variant="primary" size="sm" onClick={() => setIsBookTheaterModalOpen(true)}>
                                <Calendar className="w-4 h-4 mr-1.5" /> Book Theater
                              </Button>
                            }
                          />
                        </td>
                      </tr>
                    ) : (
                      bookings.map((bk) => (
                        <tr key={bk.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                          <td className="py-2.5 px-4 font-mono font-bold text-teal-700 dark:text-[#087F8C]">{bk.booking_number}</td>
                          <td className="py-2.5 px-4 font-semibold text-slate-800 dark:text-slate-200">
                            {bk.theater_name} ({bk.theater_code})
                          </td>
                          <td className="py-2.5 px-4">
                            <span className="font-semibold text-slate-900 dark:text-slate-100 block">{bk.patient_name}</span>
                            <span className="text-[10px] text-slate-400 font-mono">{bk.mrn}</span>
                          </td>
                          <td className="py-2.5 px-4 font-semibold text-slate-800 dark:text-slate-200">{bk.procedure_name}</td>
                          <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">{bk.surgeon_name}</td>
                          <td className="py-2.5 px-4 text-[11px] font-mono text-slate-500">
                            {new Date(bk.scheduled_start).toLocaleString()} - {new Date(bk.scheduled_end).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </td>
                          <td className="py-2.5 px-4 text-center">
                            <Badge variant={
                              bk.status === 'completed' ? 'success' :
                              bk.status === 'in_progress' ? 'primary' : 'warning'
                            }>
                              {bk.status.toUpperCase()}
                            </Badge>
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

        {/* Tab 5: Services Catalogue */}
        {activeTab === 'services' && (
          services.length === 0 ? (
            <EmptyState
              icon={Activity}
              title="No clinical services configured yet"
              description="Configure your clinic's outpatient consultation and nursing procedure catalogue."
              action={
                <Button variant="primary" size="md" onClick={() => setIsAddServiceModalOpen(true)}>
                  <Plus className="w-4 h-4 mr-1.5" /> Add First Service
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {services.map((s) => (
                <Card key={s.id} className="hover:border-teal-300 dark:hover:border-teal-700 transition-colors">
                  <div className="flex justify-between items-start mb-2">
                    <span className="font-mono text-[10px] bg-slate-100 dark:bg-[#0E1B33] text-teal-800 dark:text-teal-300 px-2 py-0.5 rounded font-bold">
                      {s.service_code}
                    </span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 font-mono">Rs. {parseFloat(s.charge).toFixed(2)}</span>
                  </div>
                  <h3 className="font-semibold text-slate-900 dark:text-slate-100 text-sm mb-1">{s.service_name}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{s.description || 'Clinical nursing procedure'}</p>
                  <div className="mt-3 pt-2 border-t border-slate-100 dark:border-navy-800 flex justify-between items-center text-xs">
                    <span className="text-slate-400 dark:text-slate-500">Department:</span>
                    <span className="font-medium text-slate-700 dark:text-slate-300">{s.department}</span>
                  </div>
                </Card>
              ))}
            </div>
          )
        )}

        {/* Modal: Request Procedure */}
        <Modal
          isOpen={isRequestModalOpen}
          onClose={() => setIsRequestModalOpen(false)}
          title="Schedule Clinical Nursing Procedure"
          subtitle="Directs patient to procedure room and automatically generates procedure billing"
          size="md"
        >
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleCreateRequest} className="space-y-4 text-xs">
            <div>
              <label className={labelCls}>Select Patient *</label>
              <SearchableSelect
                value={reqForm.patient_id}
                onChange={(e) => setReqForm({ ...reqForm, patient_id: e.target.value })}
                required
                placeholder="-- Choose Patient --"
                searchPlaceholder="Search patients by name or MRN..."
              >
                <option value="">-- Choose Patient --</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.first_name} {p.last_name} ({p.mrn})
                  </option>
                ))}
              </SearchableSelect>
            </div>

            <div>
              <label className={labelCls}>Procedure / Service *</label>
              <SearchableSelect
                value={reqForm.service_id}
                onChange={(e) => setReqForm({ ...reqForm, service_id: e.target.value })}
                required
                placeholder="-- Choose Clinical Service --"
                searchPlaceholder="Search services..."
              >
                <option value="">-- Choose Clinical Service --</option>
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.service_name} (${parseFloat(s.charge).toFixed(2)})
                  </option>
                ))}
              </SearchableSelect>
            </div>

            <div>
              <label className={labelCls}>Department</label>
              <input
                type="text"
                className={inputCls}
                value={reqForm.department}
                onChange={(e) => setReqForm({ ...reqForm, department: e.target.value })}
              />
            </div>

            <div>
              <label className={labelCls}>Clinical Notes / Instructions</label>
              <textarea
                className={`${inputCls} h-20 py-2 resize-none`}
                value={reqForm.notes}
                onChange={(e) => setReqForm({ ...reqForm, notes: e.target.value })}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-navy-700">
              <Button type="button" variant="outline" size="md" onClick={() => setIsRequestModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="md" disabled={submitting}>
                {submitting ? 'Scheduling...' : 'Confirm & Bill Procedure'}
              </Button>
            </div>
          </form>
        </Modal>

        {/* Modal: Add Room */}
        <Modal
          isOpen={isAddRoomModalOpen}
          onClose={() => setIsAddRoomModalOpen(false)}
          title="Add Inpatient Ward Room"
          subtitle="Configure a new inpatient room, private room, or ICU suite"
          size="md"
        >
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleCreateRoom} className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Room Number *</label>
                <input
                  type="text"
                  className={inputCls}
                  placeholder="e.g. 101, ICU-1"
                  value={roomForm.room_number}
                  onChange={(e) => setRoomForm({ ...roomForm, room_number: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className={labelCls}>Room Name *</label>
                <input
                  type="text"
                  className={inputCls}
                  placeholder="e.g. Male Medical Ward"
                  value={roomForm.room_name}
                  onChange={(e) => setRoomForm({ ...roomForm, room_name: e.target.value })}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Department</label>
                <input
                  type="text"
                  className={inputCls}
                  value={roomForm.department}
                  onChange={(e) => setRoomForm({ ...roomForm, department: e.target.value })}
                />
              </div>
              <div>
                <label className={labelCls}>Floor</label>
                <input
                  type="text"
                  className={inputCls}
                  value={roomForm.floor}
                  onChange={(e) => setRoomForm({ ...roomForm, floor: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>Room Type</label>
                <select
                  className={inputCls}
                  value={roomForm.room_type}
                  onChange={(e) => setRoomForm({ ...roomForm, room_type: e.target.value })}
                >
                  <option value="general">General</option>
                  <option value="semi_private">Semi-Private</option>
                  <option value="private">Private</option>
                  <option value="deluxe">Deluxe</option>
                  <option value="icu">ICU</option>
                  <option value="isolation">Isolation</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Daily Charge (Rs.)</label>
                <input
                  type="number"
                  step="0.01"
                  className={inputCls}
                  value={roomForm.charge_per_day}
                  onChange={(e) => setRoomForm({ ...roomForm, charge_per_day: e.target.value })}
                />
              </div>
              <div>
                <label className={labelCls}>Max Bed Capacity</label>
                <input
                  type="number"
                  min="1"
                  className={inputCls}
                  value={roomForm.capacity}
                  onChange={(e) => setRoomForm({ ...roomForm, capacity: e.target.value })}
                  required
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-navy-700">
              <Button type="button" variant="outline" size="md" onClick={() => setIsAddRoomModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="md" disabled={submitting}>
                {submitting ? 'Saving...' : 'Create Room'}
              </Button>
            </div>
          </form>
        </Modal>

        {/* Modal: Add Bed */}
        <Modal
          isOpen={isAddBedModalOpen}
          onClose={() => setIsAddBedModalOpen(false)}
          title="Add Bed to Room"
          subtitle="Configure a hospital bed under an existing ward room"
          size="md"
        >
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleCreateBed} className="space-y-4 text-xs">
            <div>
              <label className={labelCls}>Target Room *</label>
              <SearchableSelect
                value={bedForm.room_id}
                onChange={(e) => setBedForm({ ...bedForm, room_id: e.target.value })}
                required
                placeholder="-- Choose Room --"
                searchPlaceholder="Search rooms..."
              >
                <option value="">-- Choose Room --</option>
                {rooms.map((rm) => (
                  <option key={rm.id} value={rm.id}>
                    Room {rm.room_number} - {rm.room_name} ({rm.capacity} beds max)
                  </option>
                ))}
              </SearchableSelect>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Bed Number / Code *</label>
                <input
                  type="text"
                  className={inputCls}
                  placeholder="e.g. B-01, B-02"
                  value={bedForm.bed_number}
                  onChange={(e) => setBedForm({ ...bedForm, bed_number: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className={labelCls}>Bed Type</label>
                <select
                  className={inputCls}
                  value={bedForm.bed_type}
                  onChange={(e) => setBedForm({ ...bedForm, bed_type: e.target.value })}
                >
                  <option value="standard">Standard</option>
                  <option value="electric">Electric</option>
                  <option value="fowler">Fowler</option>
                  <option value="icu">ICU</option>
                  <option value="pediatric">Pediatric</option>
                </select>
              </div>
            </div>

            <div>
              <label className={labelCls}>Daily Bed Facility Charge (Rs.)</label>
              <input
                type="number"
                step="0.01"
                className={inputCls}
                value={bedForm.daily_charge}
                onChange={(e) => setBedForm({ ...bedForm, daily_charge: e.target.value })}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-navy-700">
              <Button type="button" variant="outline" size="md" onClick={() => setIsAddBedModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="md" disabled={submitting}>
                {submitting ? 'Saving...' : 'Add Bed'}
              </Button>
            </div>
          </form>
        </Modal>

        {/* Modal: Admit Patient */}
        <Modal
          isOpen={isAdmitModalOpen}
          onClose={() => setIsAdmitModalOpen(false)}
          title="Admit Patient to Inpatient Care (IPD)"
          subtitle="Assign patient to an available room & bed under an attending physician"
          size="lg"
        >
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleAdmitPatient} className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Select Patient *</label>
                <SearchableSelect
                  value={admitForm.patient_id}
                  onChange={(e) => setAdmitForm({ ...admitForm, patient_id: e.target.value })}
                  required
                  placeholder="-- Choose Registered Patient --"
                  searchPlaceholder="Search patients by name or MRN..."
                >
                  <option value="">-- Choose Registered Patient --</option>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.first_name} {p.last_name} ({p.mrn})
                    </option>
                  ))}
                </SearchableSelect>
              </div>
              <div>
                <label className={labelCls}>Attending Physician</label>
                <SearchableSelect
                  value={admitForm.doctor_id}
                  onChange={(e) => setAdmitForm({ ...admitForm, doctor_id: e.target.value })}
                  placeholder="-- Choose Doctor --"
                  searchPlaceholder="Search doctors by name..."
                >
                  <option value="">-- Choose Doctor --</option>
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.full_name} ({d.specialization})
                    </option>
                  ))}
                </SearchableSelect>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Select Room *</label>
                <SearchableSelect
                  value={admitForm.room_id}
                  onChange={(e) => setAdmitForm({ ...admitForm, room_id: e.target.value, bed_id: '' })}
                  required
                  placeholder="-- Choose Room --"
                  searchPlaceholder="Search rooms..."
                >
                  <option value="">-- Choose Room --</option>
                  {rooms.map((rm) => (
                    <option key={rm.id} value={rm.id}>
                      Room {rm.room_number} - {rm.room_name} ({rm.available_beds || 0} free beds)
                    </option>
                  ))}
                </SearchableSelect>
              </div>
              <div>
                <label className={labelCls}>Assign Available Bed *</label>
                <SearchableSelect
                  value={admitForm.bed_id}
                  onChange={(e) => setAdmitForm({ ...admitForm, bed_id: e.target.value })}
                  required
                  placeholder="-- Choose Available Bed --"
                  searchPlaceholder="Search available beds..."
                >
                  <option value="">-- Choose Available Bed --</option>
                  {availableBedsForRoom.map((b) => (
                    <option key={b.id} value={b.id}>
                      Bed {b.bed_number} (${parseFloat(b.daily_charge).toFixed(2)}/day)
                    </option>
                  ))}
                </SearchableSelect>
              </div>
            </div>

            <div>
              <label className={labelCls}>Reason for Admission *</label>
              <textarea
                className={`${inputCls} h-16 py-2 resize-none`}
                placeholder="Clinical reason, symptoms, or admission observation orders"
                value={admitForm.reason}
                onChange={(e) => setAdmitForm({ ...admitForm, reason: e.target.value })}
                required
              />
            </div>

            <div>
              <label className={labelCls}>Preliminary Diagnosis</label>
              <input
                type="text"
                className={inputCls}
                placeholder="e.g. Acute exacerbation of COPD, Post-op observation"
                value={admitForm.diagnosis}
                onChange={(e) => setAdmitForm({ ...admitForm, diagnosis: e.target.value })}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-navy-700">
              <Button type="button" variant="outline" size="md" onClick={() => setIsAdmitModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="md" disabled={submitting}>
                {submitting ? 'Admitting...' : 'Confirm Admission'}
              </Button>
            </div>
          </form>
        </Modal>

        {/* Modal: Discharge Patient */}
        {/* Modal: Transfer Patient */}
        <Modal
          isOpen={isTransferModalOpen}
          onClose={() => setIsTransferModalOpen(false)}
          title="Transfer Inpatient Bed / Ward"
          subtitle={selectedAdmission ? `Transferring ${selectedAdmission.patient_name} (${selectedAdmission.admission_number})` : ''}
          size="md"
        >
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleTransferPatient} className="space-y-4 text-xs">
            <div className="p-3 bg-slate-50 dark:bg-[#0E1B33]/60 rounded-xl space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500">Current Room / Bed:</span>
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  Room {selectedAdmission?.room_number} &bull; Bed {selectedAdmission?.bed_number} ({selectedAdmission?.department})
                </span>
              </div>
              {selectedAdmission?.assignments?.length > 0 && (
                <div className="pt-1 border-t border-slate-200/60 dark:border-navy-700/60 text-[11px] text-slate-500">
                  Bed History ({selectedAdmission.assignments.length}):{' '}
                  {selectedAdmission.assignments.map((a) => `R${a.room_number}/B${a.bed_number}`).join(' → ')}
                </div>
              )}
            </div>

            <SearchableSelect
              label="Destination Room / Ward *"
              required
              value={transferForm.destination_room_id}
              onChange={(e) => setTransferForm({ ...transferForm, destination_room_id: e.target.value, destination_bed_id: '' })}
              placeholder="-- Choose Destination Room --"
            >
              <option value="">-- Choose Destination Room --</option>
              {rooms.filter(r => r.is_active === 1).map((r) => (
                <option key={r.id} value={String(r.id)}>
                  Room {r.room_number} — {r.room_name} ({r.department})
                </option>
              ))}
            </SearchableSelect>

            <SearchableSelect
              label="Destination Available Bed *"
              required
              value={transferForm.destination_bed_id}
              onChange={(e) => setTransferForm({ ...transferForm, destination_bed_id: e.target.value })}
              placeholder="-- Choose Available Bed --"
            >
              <option value="">-- Choose Available Bed --</option>
              {beds
                .filter((b) => b.status === 'available' && b.is_active === 1 && (!transferForm.destination_room_id || String(b.room_id) === String(transferForm.destination_room_id)))
                .map((b) => (
                  <option key={b.id} value={String(b.id)}>
                    Room {b.room_number} • Bed {b.bed_number} ({b.bed_type})
                  </option>
                ))}
            </SearchableSelect>

            <div>
              <label className={labelCls}>Transfer Reason</label>
              <input
                type="text"
                className={inputCls}
                placeholder="e.g. Step-down to general ward / isolation precaution"
                value={transferForm.transfer_reason}
                onChange={(e) => setTransferForm({ ...transferForm, transfer_reason: e.target.value })}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-navy-700">
              <Button type="button" variant="outline" size="md" onClick={() => setIsTransferModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="md" disabled={submitting}>
                {submitting ? 'Transferring...' : 'Confirm Patient Transfer'}
              </Button>
            </div>
          </form>
        </Modal>

        <Modal
          isOpen={isDischargeModalOpen}
          onClose={() => setIsDischargeModalOpen(false)}
          title="Discharge Patient & Generate Inpatient Invoice"
          subtitle={selectedAdmission ? `Discharging ${selectedAdmission.patient_name} (${selectedAdmission.admission_number})` : ''}
          size="md"
        >
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleDischargePatient} className="space-y-4 text-xs">
            <div className="p-3 bg-slate-50 dark:bg-[#0E1B33]/60 rounded-xl space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500">Room / Bed:</span>
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  Room {selectedAdmission?.room_number} &bull; Bed {selectedAdmission?.bed_number}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Admitted At:</span>
                <span className="font-mono text-slate-700 dark:text-slate-300">
                  {selectedAdmission ? new Date(selectedAdmission.admission_date).toLocaleString() : ''}
                </span>
              </div>
            </div>

            <div>
              <label className={labelCls}>Discharge Condition</label>
              <select
                className={inputCls}
                value={dischargeForm.discharge_condition}
                onChange={(e) => setDischargeForm({ ...dischargeForm, discharge_condition: e.target.value })}
              >
                <option value="Stable">Stable</option>
                <option value="Recovered">Fully Recovered</option>
                <option value="Transferred">Transferred to Tertiary Center</option>
                <option value="LAMA">Left Against Medical Advice (LAMA)</option>
              </select>
            </div>

            <div>
              <label className={labelCls}>Discharge Clinical Summary</label>
              <textarea
                className={`${inputCls} h-20 py-2 resize-none`}
                placeholder="Discharge orders, home medications, or follow-up instructions"
                value={dischargeForm.discharge_summary}
                onChange={(e) => setDischargeForm({ ...dischargeForm, discharge_summary: e.target.value })}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-navy-700">
              <Button type="button" variant="outline" size="md" onClick={() => setIsDischargeModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="md" disabled={submitting}>
                {submitting ? 'Processing...' : 'Discharge & Generate IPD Invoice'}
              </Button>
            </div>
          </form>
        </Modal>

        {/* Modal: Schedule OT */}
        <Modal
          isOpen={isBookTheaterModalOpen}
          onClose={() => setIsBookTheaterModalOpen(false)}
          title="Schedule Operation Theater Booking"
          subtitle="Reserves a surgical suite with strict conflict & overlap prevention"
          size="lg"
        >
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleBookTheater} className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Select Operation Theater *</label>
                <SearchableSelect
                  value={bookingForm.theater_id}
                  onChange={(e) => setBookingForm({ ...bookingForm, theater_id: e.target.value })}
                  required
                  placeholder="-- Choose Theater --"
                  searchPlaceholder="Search theaters..."
                >
                  <option value="">-- Choose Theater --</option>
                  {theaters.map((th) => (
                    <option key={th.id} value={th.id}>
                      {th.theater_name} ({th.theater_code}) - {th.department}
                    </option>
                  ))}
                </SearchableSelect>
              </div>
              <div>
                <label className={labelCls}>Select Patient *</label>
                <SearchableSelect
                  value={bookingForm.patient_id}
                  onChange={(e) => setBookingForm({ ...bookingForm, patient_id: e.target.value })}
                  required
                  placeholder="-- Choose Patient --"
                  searchPlaceholder="Search patients by name or MRN..."
                >
                  <option value="">-- Choose Patient --</option>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.first_name} {p.last_name} ({p.mrn})
                    </option>
                  ))}
                </SearchableSelect>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Lead Surgeon *</label>
                <SearchableSelect
                  value={bookingForm.doctor_id}
                  onChange={(e) => setBookingForm({ ...bookingForm, doctor_id: e.target.value })}
                  required
                  placeholder="-- Choose Surgeon --"
                  searchPlaceholder="Search surgeons..."
                >
                  <option value="">-- Choose Surgeon --</option>
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.full_name} ({d.specialization})
                    </option>
                  ))}
                </SearchableSelect>
              </div>
              <div>
                <label className={labelCls}>Surgical Procedure Name *</label>
                <input
                  type="text"
                  className={inputCls}
                  placeholder="e.g. Laparoscopic Appendectomy"
                  value={bookingForm.procedure_name}
                  onChange={(e) => setBookingForm({ ...bookingForm, procedure_name: e.target.value })}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Scheduled Start Time *</label>
                <input
                  type="datetime-local"
                  className={inputCls}
                  value={bookingForm.scheduled_start}
                  onChange={(e) => setBookingForm({ ...bookingForm, scheduled_start: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className={labelCls}>Scheduled End Time *</label>
                <input
                  type="datetime-local"
                  className={inputCls}
                  value={bookingForm.scheduled_end}
                  onChange={(e) => setBookingForm({ ...bookingForm, scheduled_end: e.target.value })}
                  required
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>Special OT Equipment / Notes</label>
              <textarea
                className={`${inputCls} h-16 py-2 resize-none`}
                placeholder="C-arm fluoroscopy, specific anesthesia requirements, blood units arranged"
                value={bookingForm.notes}
                onChange={(e) => setBookingForm({ ...bookingForm, notes: e.target.value })}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-navy-700">
              <Button type="button" variant="outline" size="md" onClick={() => setIsBookTheaterModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="md" disabled={submitting}>
                {submitting ? 'Checking Conflicts...' : 'Schedule Procedure'}
              </Button>
            </div>
          </form>
        </Modal>

        {/* Modal: Add Theater */}
        <Modal
          isOpen={isAddTheaterModalOpen}
          onClose={() => setIsAddTheaterModalOpen(false)}
          title="Add Operation Theater Suite"
          subtitle="Configure a new surgical theater suite in your facility"
          size="md"
        >
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleCreateTheater} className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Theater Code *</label>
                <input
                  type="text"
                  className={inputCls}
                  placeholder="e.g. OT-01, OT-CAR"
                  value={theaterForm.theater_code}
                  onChange={(e) => setTheaterForm({ ...theaterForm, theater_code: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className={labelCls}>Theater Name *</label>
                <input
                  type="text"
                  className={inputCls}
                  placeholder="e.g. General Surgical Suite 1"
                  value={theaterForm.theater_name}
                  onChange={(e) => setTheaterForm({ ...theaterForm, theater_name: e.target.value })}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Department</label>
                <input
                  type="text"
                  className={inputCls}
                  value={theaterForm.department}
                  onChange={(e) => setTheaterForm({ ...theaterForm, department: e.target.value })}
                />
              </div>
              <div>
                <label className={labelCls}>Floor / Wing</label>
                <input
                  type="text"
                  className={inputCls}
                  value={theaterForm.floor}
                  onChange={(e) => setTheaterForm({ ...theaterForm, floor: e.target.value })}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-navy-700">
              <Button type="button" variant="outline" size="md" onClick={() => setIsAddTheaterModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="md" disabled={submitting}>
                {submitting ? 'Saving...' : 'Create Theater'}
              </Button>
            </div>
          </form>
        </Modal>

        {/* Modal: Add Service */}
        <Modal
          isOpen={isAddServiceModalOpen}
          onClose={() => setIsAddServiceModalOpen(false)}
          title="Add Clinical Procedure / Service"
          subtitle="Configure a billable outpatient or nursing procedure"
          size="md"
        >
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleCreateService} className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Service Code *</label>
                <input
                  type="text"
                  className={inputCls}
                  placeholder="e.g. SRV-INJ, SRV-WND"
                  value={serviceForm.service_code}
                  onChange={(e) => setServiceForm({ ...serviceForm, service_code: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className={labelCls}>Service Name *</label>
                <input
                  type="text"
                  className={inputCls}
                  placeholder="e.g. IM/IV Injection Administration"
                  value={serviceForm.service_name}
                  onChange={(e) => setServiceForm({ ...serviceForm, service_name: e.target.value })}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Department</label>
                <input
                  type="text"
                  className={inputCls}
                  value={serviceForm.department}
                  onChange={(e) => setServiceForm({ ...serviceForm, department: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className={labelCls}>Standard Fee (Rs.) *</label>
                <input
                  type="number"
                  step="0.01"
                  className={inputCls}
                  value={serviceForm.charge}
                  onChange={(e) => setServiceForm({ ...serviceForm, charge: e.target.value })}
                  required
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>Description</label>
              <textarea
                className={`${inputCls} h-16 py-2 resize-none`}
                placeholder="Procedure description"
                value={serviceForm.description}
                onChange={(e) => setServiceForm({ ...serviceForm, description: e.target.value })}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-navy-700">
              <Button type="button" variant="outline" size="md" onClick={() => setIsAddServiceModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="md" disabled={submitting}>
                {submitting ? 'Saving...' : 'Add Service'}
              </Button>
            </div>
          </form>
        </Modal>
      </div>
    </AppLayout>
  );
}
