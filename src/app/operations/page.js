'use client';
import { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  Activity, Plus, Syringe, CheckCircle2, 
  AlertCircle, DollarSign, Clock, Bed, DoorOpen, Calendar, UserCheck, ShieldAlert,
  Edit, Power, Trash2, Play
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, Badge, Button, PageHeader, EmptyState, LoadingSpinner, Tabs, SearchableSelect, SearchInput, Pagination, usePagination, formatPKR, PrerequisiteAlert } from '@/components/ui/UiElements';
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
  // Search states for tabs
  const [reqSearch, setReqSearch] = useState('');
  const [roomSearch, setRoomSearch] = useState('');
  const [admSearch, setAdmSearch] = useState('');
  const [otSearch, setOtSearch] = useState('');
  const [srvSearch, setSrvSearch] = useState('');


  // Modals
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [isAddServiceModalOpen, setIsAddServiceModalOpen] = useState(false);
  const [editingService, setEditingService] = useState(null);
  const [isAddRoomModalOpen, setIsAddRoomModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState(null);
  const [isAddBedModalOpen, setIsAddBedModalOpen] = useState(false);
  const [editingBed, setEditingBed] = useState(null);
  const [isAdmitModalOpen, setIsAdmitModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [isDischargeModalOpen, setIsDischargeModalOpen] = useState(false);
  const [selectedAdmission, setSelectedAdmission] = useState(null);
  const [isBookTheaterModalOpen, setIsBookTheaterModalOpen] = useState(false);
  const [isAddTheaterModalOpen, setIsAddTheaterModalOpen] = useState(false);
  const [editingTheater, setEditingTheater] = useState(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);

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

    const filteredRequests = useMemo(() => {
    if (!reqSearch.trim()) return requests;
    const q = reqSearch.toLowerCase();
    return requests.filter(r => 
      (r.request_number || '').toLowerCase().includes(q) ||
      (r.patient_name || '').toLowerCase().includes(q) ||
      (r.mrn || '').toLowerCase().includes(q) ||
      (r.service_name || '').toLowerCase().includes(q) ||
      (r.department || '').toLowerCase().includes(q)
    );
  }, [requests, reqSearch]);
  const reqPagination = usePagination(filteredRequests, 25);

  const filteredRooms = useMemo(() => {
    if (!roomSearch.trim()) return rooms;
    const q = roomSearch.toLowerCase();
    return rooms.filter(rm => 
      (rm.room_number || '').toLowerCase().includes(q) ||
      (rm.room_name || '').toLowerCase().includes(q) ||
      (rm.room_type || '').toLowerCase().includes(q) ||
      (rm.department || '').toLowerCase().includes(q)
    );
  }, [rooms, roomSearch]);
  const roomPagination = usePagination(filteredRooms, 25);

  const filteredAdmissions = useMemo(() => {
    if (!admSearch.trim()) return admissions;
    const q = admSearch.toLowerCase();
    return admissions.filter(a => 
      (a.admission_number || '').toLowerCase().includes(q) ||
      (a.patient_name || '').toLowerCase().includes(q) ||
      (a.mrn || '').toLowerCase().includes(q) ||
      (a.room_number || '').toLowerCase().includes(q) ||
      (a.bed_number || '').toLowerCase().includes(q)
    );
  }, [admissions, admSearch]);
  const admPagination = usePagination(filteredAdmissions, 25);

  const filteredBookings = useMemo(() => {
    if (!otSearch.trim()) return bookings;
    const q = otSearch.toLowerCase();
    return bookings.filter(b => 
      (b.booking_number || '').toLowerCase().includes(q) ||
      (b.patient_name || '').toLowerCase().includes(q) ||
      (b.mrn || '').toLowerCase().includes(q) ||
      (b.theater_name || '').toLowerCase().includes(q) ||
      (b.surgeon_name || '').toLowerCase().includes(q)
    );
  }, [bookings, otSearch]);
  const otPagination = usePagination(filteredBookings, 25);

  const filteredServices = useMemo(() => {
    if (!srvSearch.trim()) return services;
    const q = srvSearch.toLowerCase();
    return services.filter(s => 
      (s.service_code || '').toLowerCase().includes(q) ||
      (s.service_name || '').toLowerCase().includes(q) ||
      (s.department || '').toLowerCase().includes(q) ||
      (s.description || '').toLowerCase().includes(q)
    );
  }, [services, srvSearch]);
  const srvPagination = usePagination(filteredServices, 25);

  const fetchOperationsData = useCallback(async () => {
    try {
      setLoading(true);
      const [srvRes, reqRes, patRes, docRes, rmRes, bdRes, admRes, thRes, bkRes] = await Promise.all([
        fetch('/api/operations/services?includeInactive=1').catch(() => ({ json: () => ({ success: false }) })),
        fetch('/api/operations/requests').catch(() => ({ json: () => ({ success: false }) })),
        fetch('/api/patients?limit=100').catch(() => ({ json: () => ({ success: false }) })),
        fetch('/api/doctors').catch(() => ({ json: () => ({ success: false }) })),
        fetch('/api/operations/rooms?includeInactive=1').catch(() => ({ json: () => ({ success: false }) })),
        fetch('/api/operations/beds?includeInactive=1').catch(() => ({ json: () => ({ success: false }) })),
        fetch('/api/operations/admissions').catch(() => ({ json: () => ({ success: false }) })),
        fetch('/api/operations/theaters?includeInactive=1').catch(() => ({ json: () => ({ success: false }) })),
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

  // Handle Create / Edit Service
  const resetServiceModal = () => {
    setIsAddServiceModalOpen(false);
    setEditingService(null);
    setServiceForm({ service_code: '', service_name: '', department: 'CLINIC', charge: '0.00', description: '' });
  };

  const handleSaveService = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        service_name: serviceForm.service_name.trim(),
        department: serviceForm.department.trim(),
        charge: parseFloat(serviceForm.charge || 0),
        description: serviceForm.description.trim() || null,
      };
      const res = await fetch('/api/operations/services', {
        method: editingService ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingService ? { id: editingService.id, ...payload } : { service_code: serviceForm.service_code.trim(), ...payload }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || `Failed to ${editingService ? 'update' : 'add'} service`);
      } else {
        setSuccessMsg(`Service ${editingService ? 'updated' : 'added'} successfully`);
        resetServiceModal();
        fetchOperationsData();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Create / Edit Room
  const resetRoomModal = () => {
    setIsAddRoomModalOpen(false);
    setEditingRoom(null);
    setRoomForm({ room_number: '', room_name: '', department: 'General Ward', floor: 'Ground Floor', room_type: 'general', charge_per_day: '50.00', capacity: '2' });
  };

  const handleSaveRoom = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        room_name: roomForm.room_name.trim(),
        department: roomForm.department.trim(),
        floor: roomForm.floor.trim(),
        room_type: roomForm.room_type,
        charge_per_day: parseFloat(roomForm.charge_per_day || 0),
        capacity: parseInt(roomForm.capacity || 1, 10),
      };
      const res = await fetch('/api/operations/rooms', {
        method: editingRoom ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingRoom ? { id: editingRoom.id, ...payload } : { room_number: roomForm.room_number.trim(), ...payload }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || `Failed to ${editingRoom ? 'update' : 'create'} room`);
      } else {
        setSuccessMsg(`Room '${roomForm.room_number}' ${editingRoom ? 'updated' : 'created'} successfully`);
        resetRoomModal();
        fetchOperationsData();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Create / Edit Bed
  const resetBedModal = () => {
    setIsAddBedModalOpen(false);
    setEditingBed(null);
    setBedForm({ room_id: '', bed_number: '', bed_type: 'standard', daily_charge: '25.00', status: 'available' });
  };

  const handleSaveBed = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/operations/beds', {
        method: editingBed ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          editingBed
            ? { id: editingBed.id, bed_type: bedForm.bed_type, daily_charge: parseFloat(bedForm.daily_charge || 0), status: bedForm.status || editingBed.status }
            : { ...bedForm, room_id: parseInt(bedForm.room_id, 10) }
        ),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || `Failed to ${editingBed ? 'update' : 'create'} bed`);
      } else {
        setSuccessMsg(`Bed '${bedForm.bed_number}' ${editingBed ? 'updated' : 'added'} successfully`);
        resetBedModal();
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

  // Handle Create / Edit Operation Theater
  const resetTheaterModal = () => {
    setIsAddTheaterModalOpen(false);
    setEditingTheater(null);
    setTheaterForm({ theater_code: '', theater_name: '', department: 'Surgery', floor: '2nd Floor' });
  };

  const handleSaveTheater = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        theater_name: theaterForm.theater_name.trim(),
        department: theaterForm.department.trim(),
        floor: theaterForm.floor.trim(),
      };
      const res = await fetch('/api/operations/theaters', {
        method: editingTheater ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingTheater ? { id: editingTheater.id, ...payload } : { theater_code: theaterForm.theater_code.trim(), ...payload }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || `Failed to ${editingTheater ? 'update' : 'add'} operation theater`);
      } else {
        setSuccessMsg(`Operation Theater '${theaterForm.theater_name}' ${editingTheater ? 'updated' : 'added'} successfully`);
        resetTheaterModal();
        fetchOperationsData();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleOpsActive = async (endpoint, item, label) => {
    setError('');
    try {
      const res = await fetch(`/api/operations/${endpoint}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id, is_active: item.is_active ? 0 : 1 }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || `Failed to update ${label} status`);
        return;
      }
      setSuccessMsg(`${label} ${item.is_active ? 'deactivated' : 'reactivated'}.`);
      fetchOperationsData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleUpdateBookingStatus = async (bookingId, status) => {
    setError('');
    try {
      const res = await fetch('/api/operations/theaters/bookings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: bookingId, status }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || `Failed to mark booking as ${status}`);
        return;
      }
      setSuccessMsg(`Theater booking status updated to ${status.replace(/_/g, ' ')}.`);
      fetchOperationsData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteOpsItem = async () => {
    if (!itemToDelete) return;
    setDeleting(true);
    setDeleteError('');
    try {
      const res = await fetch(`/api/operations/${itemToDelete.endpoint}?id=${itemToDelete.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setDeleteError(json.message || json.error || `Failed to delete ${itemToDelete.label}`);
        return;
      }
      setDeleteModalOpen(false);
      setItemToDelete(null);
      setSuccessMsg(`${itemToDelete.label} permanently deleted.`);
      fetchOperationsData();
    } catch (err) {
      setDeleteError(err.message || 'Network error');
    } finally {
      setDeleting(false);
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
          stacked
          title="Hospital Operations & Inpatient Care"
          subtitle="Clinical procedures, inpatient admissions, ward rooms & beds, and operation theater schedules"
          breadcrumb="Hospital / Operations"
          actions={
            <div className="flex flex-wrap items-center gap-2.5">
              <Button variant="outline" size="md" onClick={() => { setEditingRoom(null); setError(''); setRoomForm({ room_number: '', room_name: '', department: 'General Ward', floor: 'Ground Floor', room_type: 'general', charge_per_day: '50.00', capacity: '2' }); setIsAddRoomModalOpen(true); }}>
                <DoorOpen className="w-4 h-4 mr-1.5 text-[#087F8C]" /> Add Room
              </Button>
              <Button variant="outline" size="md" onClick={() => { setEditingBed(null); setError(''); setBedForm({ room_id: '', bed_number: '', bed_type: 'standard', daily_charge: '25.00', status: 'available' }); setIsAddBedModalOpen(true); }}>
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

        {error && !isRequestModalOpen && !isAddServiceModalOpen && !isAddRoomModalOpen && !isAddBedModalOpen && !isAdmitModalOpen && !isTransferModalOpen && !isDischargeModalOpen && !isBookTheaterModalOpen && !isAddTheaterModalOpen && (
          <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button onClick={() => setError('')} className="text-rose-600 hover:text-rose-800 font-bold text-sm">×</button>
          </div>
        )}

        <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

        {/* Tab 1: Requests */}
        {activeTab === 'requests' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-center gap-3 bg-white dark:bg-[#102746] p-3 rounded-xl border border-slate-200 dark:border-navy-800 shadow-card">
              <SearchInput
                value={reqSearch}
                onChange={(e) => setReqSearch(e.target.value)}
                placeholder="Search procedure requests by #, patient name, MRN, service..."
                className="flex-1 w-full"
              />
            </div>

            <Card noPadding>
              <div className="overflow-x-auto rounded-[14px]">
                <table className="w-full text-left text-xs min-w-[980px]">
                  <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                    <tr>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px]">Request #</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[100px]">Date</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[180px]">Patient Information</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[160px]">Procedure Service</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[130px]">Department</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[110px] text-right font-mono">Fee</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[110px] text-center">Status</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[130px] text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {loading ? (
                      <tr>
                        <td colSpan="8" className="text-center py-10">
                          <LoadingSpinner text="Loading service requests..." />
                        </td>
                      </tr>
                    ) : reqPagination.paginatedItems.length === 0 ? (
                      <tr>
                        <td colSpan="8" className="py-6">
                          <EmptyState
                            icon={Activity}
                            title="No procedure requests active"
                            description="Click 'Request Procedure' to queue dressing, injection, or vaccination."
                            action={
                              <Button variant="primary" size="sm" onClick={() => setIsRequestModalOpen(true)}>
                                <Syringe className="w-4 h-4 mr-1.5" /> Request Procedure
                              </Button>
                            }
                          />
                        </td>
                      </tr>
                    ) : (
                      reqPagination.paginatedItems.map((r) => (
                        <tr key={r.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                          <td className="py-2.5 px-4 font-mono font-bold text-teal-700 dark:text-[#087F8C]">{r.request_number}</td>
                          <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400 font-mono text-[11px]">{new Date(r.created_at).toLocaleDateString()}</td>
                          <td className="py-2.5 px-4">
                            <span className="font-semibold text-slate-900 dark:text-slate-100 block">{r.patient_name}</span>
                            <span className="text-[10px] text-slate-400 font-mono">{r.mrn}</span>
                          </td>
                          <td className="py-2.5 px-4 font-semibold text-slate-800 dark:text-slate-200">{r.service_name}</td>
                          <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">{r.department}</td>
                          <td className="py-2.5 px-4 text-right font-mono font-bold text-slate-900 dark:text-slate-100">{formatPKR(parseFloat(r.charge || 0))}</td>
                          <td className="py-2.5 px-4 text-center">
                            <Badge variant={
                              r.status === 'completed' ? 'success' :
                              r.status === 'in_progress' ? 'primary' : 'warning'
                            }>
                              {r.status ? r.status.replace(/_/g, ' ') : 'requested'}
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

              <Pagination
                page={reqPagination.page}
                totalPages={reqPagination.totalPages}
                total={reqPagination.total}
                limit={reqPagination.limit}
                onPageChange={reqPagination.setPage}
                onLimitChange={reqPagination.setLimit}
                limits={[10, 25, 50, 100]}
              />
            </Card>
          </div>
        )}

        {/* Tab 2: Rooms & Beds */}
        {activeTab === 'rooms' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white dark:bg-[#102746] p-3 rounded-xl border border-slate-200 dark:border-navy-800 shadow-card">
              <SearchInput
                value={roomSearch}
                onChange={(e) => setRoomSearch(e.target.value)}
                placeholder="Search rooms by number, name, department, or type..."
                className="flex-1 w-full"
              />
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setIsAddBedModalOpen(true)}>
                  <Plus className="w-3.5 h-3.5 mr-1 text-[#087F8C]" /> Add Bed
                </Button>
                <Button variant="primary" size="sm" onClick={() => { setEditingRoom(null); setError(''); setRoomForm({ room_number: '', room_name: '', department: 'General Ward', floor: 'Ground Floor', room_type: 'general', charge_per_day: '50.00', capacity: '2' }); setIsAddRoomModalOpen(true); }}>
                  <Plus className="w-3.5 h-3.5 mr-1" /> Add Room
                </Button>
              </div>
            </div>

            <Card noPadding>
              <div className="overflow-x-auto rounded-[14px]">
                <table className="w-full text-left text-xs min-w-[960px]">
                  <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                    <tr>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[160px]">Room # & Name</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px]">Type</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[160px]">Department & Floor</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px] text-right font-mono">Daily Rate</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[130px] text-center">Capacity / Free</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[160px]">Beds Inventory</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[110px] text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {roomPagination.paginatedItems.length === 0 ? (
                      <tr>
                        <td colSpan="7" className="py-8">
                          <EmptyState
                            icon={DoorOpen}
                            title="No hospital rooms found"
                            description="Configure ward rooms, private cabins, or ICU units to begin inpatient bed management."
                          />
                        </td>
                      </tr>
                    ) : (
                      roomPagination.paginatedItems.map((rm) => {
                        const roomBeds = beds.filter((b) => b.room_id === rm.id);
                        return (
                          <tr key={rm.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                            <td className="py-2.5 px-4">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-xs bg-slate-100 dark:bg-[#0E1B33] text-teal-800 dark:text-teal-300 px-2 py-0.5 rounded font-bold">
                                  Room {rm.room_number}
                                </span>
                                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">{rm.room_name}</span>
                              </div>
                            </td>
                            <td className="py-2.5 px-4">
                              <Badge variant={rm.room_type === 'icu' ? 'danger' : rm.room_type === 'private' ? 'primary' : 'neutral'}>
                                {rm.room_type.toUpperCase()}
                              </Badge>
                            </td>
                            <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">
                              {rm.department} ({rm.floor})
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono font-bold text-emerald-600">
                              {formatPKR(parseFloat(rm.charge_per_day || 0))}
                            </td>
                            <td className="py-2.5 px-4 text-center font-bold text-slate-800 dark:text-slate-200">
                              {rm.capacity} beds ({rm.available_beds || 0} free)
                            </td>
                            <td className="py-2.5 px-4">
                              {roomBeds.length === 0 ? (
                                <span className="text-[11px] text-slate-400 italic">No beds assigned</span>
                              ) : (
                                <div className="flex flex-wrap gap-1">
                                  {roomBeds.map((b) => (
                                    <button
                                      key={b.id}
                                      type="button"
                                      onClick={() => {
                                        setEditingBed(b);
                                        setError('');
                                        setBedForm({
                                          room_id: String(b.room_id),
                                          bed_number: b.bed_number,
                                          bed_type: b.bed_type || 'standard',
                                          daily_charge: String(b.daily_charge || '0'),
                                          status: b.status || 'available',
                                        });
                                        setIsAddBedModalOpen(true);
                                      }}
                                      title={`Click to edit/manage Bed ${b.bed_number} (${b.status}${b.is_active ? '' : ', inactive'})`}
                                      className={`text-[9.5px] font-mono px-1.5 py-0.5 rounded border flex items-center gap-0.5 cursor-pointer hover:opacity-80 ${
                                        !b.is_active
                                          ? 'bg-slate-100 text-slate-500 border-slate-300 line-through'
                                          : b.status === 'available'
                                          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 border-emerald-200'
                                          : b.status === 'occupied'
                                          ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 border-rose-200'
                                          : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 border-amber-200'
                                      }`}
                                    >
                                      <Bed className="w-2.5 h-2.5" />
                                      {b.bed_number}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-4 text-right whitespace-nowrap">
                              <div className="flex items-center justify-end gap-1">
                                <Button
                                  variant="outline"
                                  size="xs"
                                  onClick={() => {
                                    setEditingBed(null);
                                    setError('');
                                    setBedForm({ room_id: rm.id, bed_number: '', bed_type: 'standard', daily_charge: '25.00', status: 'available' });
                                    setIsAddBedModalOpen(true);
                                  }}
                                  title="Add Bed to this Room"
                                >
                                  <Plus className="w-3 h-3 mr-0.5" /> Bed
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setEditingRoom(rm);
                                    setError('');
                                    setRoomForm({
                                      room_number: rm.room_number,
                                      room_name: rm.room_name,
                                      department: rm.department || 'General Ward',
                                      floor: rm.floor || 'Ground Floor',
                                      room_type: rm.room_type || 'general',
                                      charge_per_day: String(rm.charge_per_day || '0'),
                                      capacity: String(rm.capacity || '1'),
                                    });
                                    setIsAddRoomModalOpen(true);
                                  }}
                                  title="Edit Room"
                                  aria-label="Edit Room"
                                  className="h-7 w-7 p-0 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-navy-800 rounded-lg"
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleToggleOpsActive('rooms', rm, `Room ${rm.room_number}`)}
                                  title={rm.is_active ? 'Deactivate Room' : 'Reactivate Room'}
                                  aria-label={rm.is_active ? 'Deactivate Room' : 'Reactivate Room'}
                                  className={`h-7 w-7 p-0 rounded-lg ${rm.is_active ? 'text-amber-600 hover:bg-amber-50' : 'text-emerald-600 hover:bg-emerald-50'}`}
                                >
                                  <Power className="w-3.5 h-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setItemToDelete({ endpoint: 'rooms', id: rm.id, label: `Room ${rm.room_number} (${rm.room_name})` });
                                    setDeleteError('');
                                    setDeleteModalOpen(true);
                                  }}
                                  title="Permanently Delete Room"
                                  aria-label="Permanently Delete Room"
                                  className="h-7 w-7 p-0 text-rose-500 hover:bg-rose-50 rounded-lg"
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

              <Pagination
                page={roomPagination.page}
                totalPages={roomPagination.totalPages}
                total={roomPagination.total}
                limit={roomPagination.limit}
                onPageChange={roomPagination.setPage}
                onLimitChange={roomPagination.setLimit}
                limits={[10, 25, 50, 100]}
              />
            </Card>
          </div>
        )}

        {/* Tab 3: Inpatient Admissions (IPD) */}
        {activeTab === 'admissions' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white dark:bg-[#102746] p-3 rounded-xl border border-slate-200 dark:border-navy-800 shadow-card">
              <SearchInput
                value={admSearch}
                onChange={(e) => setAdmSearch(e.target.value)}
                placeholder="Search admissions by #, patient name, MRN, or doctor..."
                className="flex-1 w-full"
              />
              <Button variant="primary" size="sm" onClick={() => setIsAdmitModalOpen(true)}>
                <UserCheck className="w-4 h-4 mr-1.5" /> New Inpatient Admission
              </Button>
            </div>

            <Card noPadding>
              <div className="overflow-x-auto rounded-[14px]">
                <table className="w-full text-left text-xs min-w-[980px]">
                  <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                    <tr>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px]">Admission #</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[180px]">Patient Information</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[140px]">Room & Bed</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[160px]">Doctor / Department</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px]">Admitted At</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[100px] text-center">Status</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px] text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {loading ? (
                      <tr>
                        <td colSpan="8" className="text-center py-10">
                          <LoadingSpinner text="Loading admissions..." />
                        </td>
                      </tr>
                    ) : admPagination.paginatedItems.length === 0 ? (
                      <tr>
                        <td colSpan="8" className="py-6">
                          <EmptyState
                            icon={UserCheck}
                            title="No inpatient admissions recorded"
                            description="Admit registered patients into available beds to begin inpatient tracking."
                          />
                        </td>
                      </tr>
                    ) : (
                      admPagination.paginatedItems.map((adm) => (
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
                                  <CheckCircle2 className="w-3.5 h-3.5 mr-1 text-emerald-600" /> Discharge
                                </Button>
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-400 font-mono">
                                Invoiced: {formatPKR(parseFloat(adm.invoice_total || 0))}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <Pagination
                page={admPagination.page}
                totalPages={admPagination.totalPages}
                total={admPagination.total}
                limit={admPagination.limit}
                onPageChange={admPagination.setPage}
                onLimitChange={admPagination.setLimit}
                limits={[10, 25, 50, 100]}
              />
            </Card>
          </div>
        )}

        {/* Tab 4: Operation Theaters */}
        {activeTab === 'theaters' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white dark:bg-[#102746] p-3 rounded-xl border border-slate-200 dark:border-navy-800 shadow-card">
              <SearchInput
                value={otSearch}
                onChange={(e) => setOtSearch(e.target.value)}
                placeholder="Search OT schedules by #, theater, patient, procedure, surgeon..."
                className="flex-1 w-full"
              />
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => { setEditingTheater(null); setError(''); setTheaterForm({ theater_code: '', theater_name: '', department: 'Surgery', floor: '2nd Floor' }); setIsAddTheaterModalOpen(true); }}>
                  <Plus className="w-3.5 h-3.5 mr-1 text-[#087F8C]" /> Add Theater
                </Button>
                <Button variant="primary" size="sm" onClick={() => setIsBookTheaterModalOpen(true)}>
                  <Calendar className="w-3.5 h-3.5 mr-1" /> Schedule Procedure
                </Button>
              </div>
            </div>

            {theaters.length > 0 && (
              <Card noPadding>
                <div className="px-4 py-2.5 border-b border-slate-200 dark:border-navy-700 font-bold text-xs text-slate-700 dark:text-slate-200">
                  Configured Operation Theater Suites ({theaters.length})
                </div>
                <div className="overflow-x-auto rounded-b-[14px]">
                  <table className="w-full text-left text-xs min-w-[780px]">
                    <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[11px] border-b border-slate-200 dark:border-navy-700">
                      <tr>
                        <th className="py-2.5 px-3 uppercase">Code</th>
                        <th className="py-2.5 px-3 uppercase">Theater Name</th>
                        <th className="py-2.5 px-3 uppercase">Department / Floor</th>
                        <th className="py-2.5 px-3 uppercase">Bookings</th>
                        <th className="py-2.5 px-3 uppercase">Status</th>
                        <th className="py-2.5 px-3 uppercase text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {theaters.map((th) => (
                        <tr key={th.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 h-[46px]">
                          <td className="py-2 px-3 font-mono font-bold text-teal-700 dark:text-[#087F8C]">{th.theater_code}</td>
                          <td className="py-2 px-3 font-semibold">{th.theater_name}</td>
                          <td className="py-2 px-3 text-slate-600 dark:text-slate-400">{th.department} • {th.floor}</td>
                          <td className="py-2 px-3 font-mono">{th.total_bookings || 0}</td>
                          <td className="py-2 px-3"><Badge variant={th.is_active ? 'success' : 'neutral'}>{th.is_active ? 'Active' : 'Inactive'}</Badge></td>
                          <td className="py-2 px-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setEditingTheater(th);
                                  setError('');
                                  setTheaterForm({
                                    theater_code: th.theater_code,
                                    theater_name: th.theater_name,
                                    department: th.department || 'Surgery',
                                    floor: th.floor || '2nd Floor',
                                  });
                                  setIsAddTheaterModalOpen(true);
                                }}
                                title="Edit Operation Theater"
                                aria-label="Edit Operation Theater"
                                className="h-7 w-7 p-0 text-slate-600 hover:bg-slate-100 rounded-lg"
                              >
                                <Edit className="w-3.5 h-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleToggleOpsActive('theaters', th, `Theater ${th.theater_code}`)}
                                title={th.is_active ? 'Deactivate Theater' : 'Reactivate Theater'}
                                aria-label={th.is_active ? 'Deactivate Theater' : 'Reactivate Theater'}
                                className={`h-7 w-7 p-0 rounded-lg ${th.is_active ? 'text-amber-600 hover:bg-amber-50' : 'text-emerald-600 hover:bg-emerald-50'}`}
                              >
                                <Power className="w-3.5 h-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setItemToDelete({ endpoint: 'theaters', id: th.id, label: `Operation Theater ${th.theater_code}` });
                                  setDeleteError('');
                                  setDeleteModalOpen(true);
                                }}
                                title="Permanently Delete Theater"
                                aria-label="Permanently Delete Theater"
                                className="h-7 w-7 p-0 text-rose-500 hover:bg-rose-50 rounded-lg"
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
            )}

            <Card noPadding>
              <div className="overflow-x-auto rounded-[14px]">
                <table className="w-full text-left text-xs min-w-[980px]">
                  <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                    <tr>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px]">Booking #</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[140px]">Theater</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[180px]">Patient Information</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[150px]">Procedure</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[150px]">Surgeon</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[170px]">Scheduled Start & End</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[100px] text-center">Status</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[100px] text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {loading ? (
                      <tr>
                        <td colSpan="7" className="text-center py-10">
                          <LoadingSpinner text="Loading OT schedules..." />
                        </td>
                      </tr>
                    ) : otPagination.paginatedItems.length === 0 ? (
                      <tr>
                        <td colSpan="7" className="py-6">
                          <EmptyState
                            icon={Calendar}
                            title="No surgical bookings scheduled"
                            description="Reserve an operation theater for upcoming elective or emergency procedures."
                          />
                        </td>
                      </tr>
                    ) : (
                      otPagination.paginatedItems.map((bk) => (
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
                              bk.status === 'cancelled' ? 'danger' :
                              bk.status === 'in_progress' ? 'primary' : 'warning'
                            }>
                              {bk.status.replace(/_/g, ' ').toUpperCase()}
                            </Badge>
                          </td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {bk.status === 'scheduled' && (
                                <Button variant="primary" size="xs" onClick={() => handleUpdateBookingStatus(bk.id, 'in_progress')} title="Start Surgical Procedure">
                                  <Play className="w-3 h-3 mr-0.5" /> Start
                                </Button>
                              )}
                              {bk.status === 'in_progress' && (
                                <Button variant="primary" size="xs" onClick={() => handleUpdateBookingStatus(bk.id, 'completed')} title="Complete Surgical Procedure">
                                  <CheckCircle2 className="w-3 h-3 mr-0.5" /> Complete
                                </Button>
                              )}
                              {(bk.status === 'scheduled' || bk.status === 'in_progress') && (
                                <Button variant="outline" size="xs" className="text-rose-600 border-rose-200 hover:bg-rose-50" onClick={() => handleUpdateBookingStatus(bk.id, 'cancelled')} title="Cancel OT Booking">
                                  Cancel
                                </Button>
                              )}
                              <Button variant="outline" size="xs" onClick={() => window.print()} title="Print Surgical Schedule">
                                Print
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <Pagination
                page={otPagination.page}
                totalPages={otPagination.totalPages}
                total={otPagination.total}
                limit={otPagination.limit}
                onPageChange={otPagination.setPage}
                onLimitChange={otPagination.setLimit}
                limits={[10, 25, 50, 100]}
              />
            </Card>
          </div>
        )}

        {/* Tab 5: Services Catalogue */}
        {activeTab === 'services' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white dark:bg-[#102746] p-3 rounded-xl border border-slate-200 dark:border-navy-800 shadow-card">
              <SearchInput
                value={srvSearch}
                onChange={(e) => setSrvSearch(e.target.value)}
                placeholder="Search services catalogue by code, service name, or department..."
                className="flex-1 w-full"
              />
              <Button variant="primary" size="sm" onClick={() => { setEditingService(null); setError(''); setServiceForm({ service_code: '', service_name: '', department: 'CLINIC', charge: '0.00', description: '' }); setIsAddServiceModalOpen(true); }}>
                <Plus className="w-4 h-4 mr-1.5" /> Add Service
              </Button>
            </div>

            <Card noPadding>
              <div className="overflow-x-auto rounded-[14px]">
                <table className="w-full text-left text-xs min-w-[920px]">
                  <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                    <tr>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[130px]">Service Code</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[180px]">Service Name</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[140px]">Department</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[200px]">Scope / Description</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px] text-right font-mono">Base Price</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[90px]">Status</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[180px] text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {srvPagination.paginatedItems.length === 0 ? (
                      <tr>
                        <td colSpan="7" className="py-8">
                          <EmptyState
                            icon={Activity}
                            title="No clinical services found"
                            description="Configure outpatient consultation and nursing procedure catalogue."
                          />
                        </td>
                      </tr>
                    ) : (
                      srvPagination.paginatedItems.map((s) => (
                        <tr key={s.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                          <td className="py-2.5 px-4 font-mono font-bold text-teal-700 dark:text-[#087F8C]">
                            {s.service_code}
                          </td>
                          <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-slate-100">
                            {s.service_name}
                          </td>
                          <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">
                            {s.department}
                          </td>
                          <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400">
                            {s.description || 'Clinical nursing procedure'}
                          </td>
                          <td className="py-2.5 px-4 text-right font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                            {formatPKR(parseFloat(s.charge || 0))}
                          </td>
                          <td className="py-2.5 px-4 whitespace-nowrap">
                            <Badge variant={s.is_active ? 'success' : 'neutral'}>{s.is_active ? 'Active' : 'Inactive'}</Badge>
                          </td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                variant="outline"
                                size="xs"
                                onClick={() => {
                                  setReqForm({ ...reqForm, service_id: s.id });
                                  setIsRequestModalOpen(true);
                                }}
                                title="Create Procedure Request"
                              >
                                Request
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setEditingService(s);
                                  setError('');
                                  setServiceForm({
                                    service_code: s.service_code,
                                    service_name: s.service_name,
                                    department: s.department || 'CLINIC',
                                    charge: String(s.charge || '0'),
                                    description: s.description || '',
                                  });
                                  setIsAddServiceModalOpen(true);
                                }}
                                title="Edit Service"
                                aria-label="Edit Service"
                                className="h-7 w-7 p-0 text-slate-600 hover:bg-slate-100 rounded-lg"
                              >
                                <Edit className="w-3.5 h-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleToggleOpsActive('services', s, s.service_name)}
                                title={s.is_active ? 'Deactivate Service' : 'Reactivate Service'}
                                aria-label={s.is_active ? 'Deactivate Service' : 'Reactivate Service'}
                                className={`h-7 w-7 p-0 rounded-lg ${s.is_active ? 'text-amber-600 hover:bg-amber-50' : 'text-emerald-600 hover:bg-emerald-50'}`}
                              >
                                <Power className="w-3.5 h-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setItemToDelete({ endpoint: 'services', id: s.id, label: `Service ${s.service_name}` });
                                  setDeleteError('');
                                  setDeleteModalOpen(true);
                                }}
                                title="Permanently Delete Service"
                                aria-label="Permanently Delete Service"
                                className="h-7 w-7 p-0 text-rose-500 hover:bg-rose-50 rounded-lg"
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

              <Pagination
                page={srvPagination.page}
                totalPages={srvPagination.totalPages}
                total={srvPagination.total}
                limit={srvPagination.limit}
                onPageChange={srvPagination.setPage}
                onLimitChange={srvPagination.setLimit}
                limits={[10, 25, 50, 100]}
              />
            </Card>
          </div>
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

        {/* Modal: Add / Edit Room */}
        <Modal
          isOpen={isAddRoomModalOpen}
          onClose={resetRoomModal}
          title={editingRoom ? `Edit Room: ${editingRoom.room_number}` : 'Add Inpatient Ward Room'}
          subtitle="Configure inpatient room, ward suite, capacity and daily charge"
          size="md"
        >
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSaveRoom} className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Room Number *</label>
                <input
                  type="text"
                  disabled={!!editingRoom}
                  className={`${inputCls} ${editingRoom ? 'opacity-60 cursor-not-allowed' : ''}`}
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
                {submitting ? 'Saving...' : editingRoom ? 'Update Room' : 'Create Room'}
              </Button>
            </div>
          </form>
        </Modal>

        {/* Modal: Add / Edit Bed */}
        <Modal
          isOpen={isAddBedModalOpen}
          onClose={resetBedModal}
          title={editingBed ? `Edit Bed: ${editingBed.bed_number}` : 'Add Bed to Room'}
          subtitle="Configure hospital bed under an existing ward room"
          size="md"
        >
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSaveBed} className="space-y-4 text-xs">
            <div>
              <label className={labelCls}>Target Room *</label>
              <SearchableSelect
                value={bedForm.room_id}
                onChange={(e) => setBedForm({ ...bedForm, room_id: e.target.value })}
                required
                disabled={!!editingBed}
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
                  disabled={!!editingBed}
                  className={`${inputCls} ${editingBed ? 'opacity-60 cursor-not-allowed' : ''}`}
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

            <div className={editingBed ? 'grid grid-cols-2 gap-3' : ''}>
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
              {editingBed && (
                <div>
                  <label className={labelCls}>Bed Operational Status</label>
                  <select
                    className={inputCls}
                    value={bedForm.status || 'available'}
                    onChange={(e) => setBedForm({ ...bedForm, status: e.target.value })}
                  >
                    <option value="available">Available</option>
                    <option value="maintenance">Maintenance</option>
                    <option value="occupied">Occupied</option>
                  </select>
                </div>
              )}
            </div>

            <div className="flex flex-wrap justify-between items-center gap-2 pt-2 border-t border-slate-100 dark:border-navy-700">
              {editingBed ? (
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={async () => {
                      await handleToggleOpsActive('beds', editingBed, `Bed ${editingBed.bed_number}`);
                      resetBedModal();
                    }}
                  >
                    {editingBed.is_active ? 'Deactivate' : 'Reactivate'}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    className="text-rose-600 border-rose-200 hover:bg-rose-50"
                    onClick={() => {
                      const targetBed = editingBed;
                      resetBedModal();
                      setItemToDelete({ endpoint: 'beds', id: targetBed.id, label: `Bed ${targetBed.bed_number}` });
                      setDeleteError('');
                      setDeleteModalOpen(true);
                    }}
                  >
                    Delete Bed
                  </Button>
                </div>
              ) : <span />}
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="md" onClick={resetBedModal}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="md" disabled={submitting}>
                  {submitting ? 'Saving...' : editingBed ? 'Update Bed' : 'Add Bed'}
                </Button>
              </div>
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
          <PrerequisiteAlert
            items={[
              patients.length === 0 ? { message: 'No patients available. Please register a patient first.', href: '/patients', linkLabel: 'Register Patient', module: 'patients' } : null,
              rooms.length === 0 ? { message: 'No hospital rooms configured. Please add an inpatient room first.', href: '/operations', linkLabel: 'Add Room', module: 'operations' } : null,
              admitForm.room_id && availableBedsForRoom.length === 0 ? { message: 'No available beds in the selected room.', href: '/operations', linkLabel: 'Manage Beds', module: 'operations' } : null,
            ]}
          />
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

        {/* Modal: Add / Edit Theater */}
        <Modal
          isOpen={isAddTheaterModalOpen}
          onClose={resetTheaterModal}
          title={editingTheater ? `Edit Operation Theater: ${editingTheater.theater_code}` : 'Add Operation Theater Suite'}
          subtitle="Configure surgical theater suite details"
          size="md"
        >
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSaveTheater} className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Theater Code *</label>
                <input
                  type="text"
                  disabled={!!editingTheater}
                  className={`${inputCls} ${editingTheater ? 'opacity-60 cursor-not-allowed' : ''}`}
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
              <Button type="button" variant="outline" size="md" onClick={resetTheaterModal}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="md" disabled={submitting}>
                {submitting ? 'Saving...' : editingTheater ? 'Update Theater' : 'Create Theater'}
              </Button>
            </div>
          </form>
        </Modal>

        {/* Modal: Add / Edit Service */}
        <Modal
          isOpen={isAddServiceModalOpen}
          onClose={resetServiceModal}
          title={editingService ? `Edit Service: ${editingService.service_code}` : 'Add Clinical Procedure / Service'}
          subtitle="Configure billable outpatient or nursing procedure details"
          size="md"
        >
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSaveService} className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Service Code *</label>
                <input
                  type="text"
                  disabled={!!editingService}
                  className={`${inputCls} ${editingService ? 'opacity-60 cursor-not-allowed' : ''}`}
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
              <Button type="button" variant="outline" size="md" onClick={resetServiceModal}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="md" disabled={submitting}>
                {submitting ? 'Saving...' : editingService ? 'Update Service' : 'Add Service'}
              </Button>
            </div>
          </form>
        </Modal>

        {/* Permanent Deletion Confirmation Modal (Rooms / Beds / Theaters / Services) */}
        <Modal
          isOpen={deleteModalOpen}
          onClose={() => { setDeleteModalOpen(false); setItemToDelete(null); }}
          title="Confirm Permanent Deletion"
          size="sm"
          footer={
            <>
              <Button variant="outline" onClick={() => { setDeleteModalOpen(false); setItemToDelete(null); }}>Cancel</Button>
              <Button variant="danger" loading={deleting} onClick={handleDeleteOpsItem}>Delete Permanently</Button>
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
            <p>Are you sure you want to permanently delete <strong className="text-slate-900 dark:text-white">{itemToDelete?.label}</strong>?</p>
            <p className="text-rose-600 dark:text-rose-400 font-medium text-[11px]">
              Notice: Hard deletion is strictly blocked with HTTP 409 Conflict if linked clinical or operational records exist. Deactivate instead to preserve history.
            </p>
          </div>
        </Modal>
      </div>
    </AppLayout>
  );
}
