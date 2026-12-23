'use client';
import { useState, useEffect, useRef } from 'react';
import { Printer, Download, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/UiElements';

let cachedBranding = null;
let brandingPromise = null;
const assetDataUrlCache = new Map();

const FONT_SLIP_CONDENSED = '"Arial Narrow", "Bahnschrift Condensed", "Roboto Condensed", Arial, sans-serif';
const FONT_SLIP_COURT = 'Impact, "Arial Black", "Bahnschrift Condensed", sans-serif';
const FONT_URDU_HEADLINE = 'Tahoma, "Simplified Arabic", "Noto Naskh Arabic", Arial, sans-serif';
const FONT_URDU_NASTALIQ = '"Urdu Typesetting", "Jameel Noori Nastaleeq", "Noto Nastaliq Urdu", Tahoma, serif';
const REF_INDIGO = '#2D2562';

function parseBrandingSettings(s) {
  const clinicName = s.clinic_name || '';
  const isKRClinic = clinicName.toLowerCase().includes('kishwar razaq');
  const defaultUrdu = isKRClinic ? 'کشور رزاق ویلفیئر میڈیکل سینٹر' : '';
  return {
    clinicName,
    clinicUrduName: s.clinic_urdu_name || defaultUrdu,
    urduSubheadTop: isKRClinic ? 'ایم بی بی ایس' : '',
    urduSubheadBottom: isKRClinic ? 'ڈاکٹر کی زیر نگرانی' : '',
    urduAddressPill: s.clinic_address || (isKRClinic ? 'ایڈریس: مین بازار تنویر آباد، تاج پورہ روڈ، پی ایس او پمپ والی گلی لاہور۔' : ''),
    urduFooterTop: isKRClinic ? 'ماہر ڈاکٹروں کی زیر نگرانی جدید سہولیات کے ساتھ معیاری علاج و معالجہ کی بہترین سہولیات' : (s.clinic_tagline || ''),
    urduFooterSpecialties: isKRClinic ? 'چائلڈ سپیشلسٹ ، گائنی سپیشلسٹ ، جنرل فزیشن' : '',
    tagline: s.clinic_tagline || '',
    phone: s.clinic_phone || (isKRClinic ? '0301-4136522 / 0301-4167220 / 0321-4460403' : ''),
    address: s.clinic_address || '',
    email: s.clinic_email || '',
    currencySymbol: s.currency_symbol || 'Rs.',
    slipDisclaimer: s.clinic_slip_disclaimer !== undefined ? s.clinic_slip_disclaimer : 'NOT VALID FOR COURT',
    isKRClinic,
  };
}

function loadBrandingOnce() {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (cachedBranding) return Promise.resolve(cachedBranding);
  if (!brandingPromise) {
    brandingPromise = fetch('/api/administration/settings?branding=1', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.data?.settings) {
          cachedBranding = parseBrandingSettings(json.data.settings);
          return cachedBranding;
        }
        return null;
      })
      .catch(() => null)
      .finally(() => {
        brandingPromise = null;
      });
  }
  return brandingPromise;
}

async function fetchAsDataUrl(url) {
  if (typeof window === 'undefined' || !url) return url;
  if (assetDataUrlCache.has(url)) return assetDataUrlCache.get(url);
  try {
    const res = await fetch(url);
    if (!res.ok) return url;
    const blob = await res.blob();
    const dataUrl = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : url);
      reader.onerror = () => resolve(url);
      reader.readAsDataURL(blob);
    });
    assetDataUrlCache.set(url, dataUrl);
    return dataUrl;
  } catch {
    return url;
  }
}

function useClinicBranding() {
  const [branding, setBranding] = useState(() => cachedBranding || {
    clinicName: '',
    clinicUrduName: '',
    tagline: '',
    phone: '',
    address: '',
    email: '',
    currencySymbol: '',
    slipDisclaimer: 'NOT VALID FOR COURT',
    isKRClinic: false,
  });
  const [ready, setReady] = useState(() => Boolean(cachedBranding));

  useEffect(() => {
    let active = true;
    loadBrandingOnce().then((next) => {
      if (active) {
        if (next) setBranding(next);
        setReady(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return { ...branding, ready };
}

function getClinicMonogram(clinicName = '') {
  const cleaned = String(clinicName || '').trim();
  if (!cleaned) return 'DMS';
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

function KRSeal({ monogram = 'KR', color = REF_INDIGO, size = 48, watermark = false }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      style={{
        display: 'block',
        flexShrink: 0,
        pointerEvents: 'none',
        userSelect: 'none',
        opacity: watermark ? 0.085 : 1,
      }}
      aria-hidden="true"
    >
      <circle
        cx="50"
        cy="50"
        r="41"
        fill="none"
        stroke={color}
        strokeWidth="11"
        strokeDasharray="170 20 55 20"
        transform="rotate(-74 50 50)"
      />
      <text
        x="50"
        y="62"
        textAnchor="middle"
        fill={color}
        fontSize="37"
        fontWeight="900"
        fontFamily="Arial, Helvetica, sans-serif"
        letterSpacing="-2"
      >
        {monogram}
      </text>
    </svg>
  );
}

function RxMark({ color = REF_INDIGO, size = 28 }) {
  return (
    <svg
      width={size}
      height={Math.round(size * 1.05)}
      viewBox="0 0 64 68"
      style={{ display: 'block', flexShrink: 0, userSelect: 'none' }}
      aria-hidden="true"
    >
      <text
        x="2"
        y="40"
        fill={color}
        fontSize="44"
        fontWeight="700"
        fontFamily='"Times New Roman", Times, Georgia, serif'
      >
        R
      </text>
      <text
        x="26"
        y="58"
        fill={color}
        fontSize="34"
        fontWeight="700"
        fontFamily='"Times New Roman", Times, Georgia, serif'
      >
        X
      </text>
    </svg>
  );
}

function renderUrduBitmapPng(text, { color = '#000000', fontSize = 42, width = 980, height = 96, align = 'center' } = {}) {
  if (!text || typeof document === 'undefined') return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = color;
    ctx.direction = 'rtl';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.font = `bold ${fontSize}px ${FONT_URDU_HEADLINE}`;
    const x = align === 'right' ? width - 12 : align === 'left' ? 12 : width / 2;
    ctx.fillText(text, x, height / 2);
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

/**
 * Renders an authoritative isolated print-master DOM element into a multi-hundred-DPI PDF matching
 * the browser preview & browser print layout cleanly (preserving HarfBuzz RTL Urdu ligatures & assets).
 */
async function exportMasterElementToPdf({
  element,
  pageWidthMm,
  fixedHeightMm = null,
  marginXMm = 0,
  marginYMm = 0,
  dpi = 300,
  filename,
}) {
  if (!element) throw new Error('Master print container not mounted');
  if (document.fonts?.ready) await document.fonts.ready;

  const contentWidthMm = Math.max(20, pageWidthMm - marginXMm * 2);
  const cssPxPerMm = 96 / 25.4;
  const targetCssWidth = Math.round(contentWidthMm * cssPxPerMm);

  const clone = element.cloneNode(true);
  clone.style.boxShadow = 'none';
  clone.style.border = 'none';
  clone.style.margin = '0';
  clone.style.width = `${targetCssWidth}px`;
  clone.style.maxWidth = `${targetCssWidth}px`;
  if (fixedHeightMm) {
    const fixedCssHeight = Math.round((fixedHeightMm - marginYMm * 2) * cssPxPerMm);
    clone.style.height = `${fixedCssHeight}px`;
    clone.style.minHeight = `${fixedCssHeight}px`;
  } else {
    clone.style.height = 'auto';
    clone.style.minHeight = 'auto';
  }

  // Inline every local <img> as a data URL so SVG <foreignObject> never taints the canvas
  const imgs = Array.from(clone.querySelectorAll('img'));
  await Promise.all(
    imgs.map(async (im) => {
      const srcAttr = im.getAttribute('src') || '';
      if (srcAttr && !srcAttr.startsWith('data:')) {
        const dataUrl = await fetchAsDataUrl(srcAttr);
        im.setAttribute('src', dataUrl);
      }
    })
  );

  // Measure off-screen at the exact target width for dynamic thermal heights
  const sandbox = document.createElement('div');
  sandbox.style.position = 'fixed';
  sandbox.style.left = '-99999px';
  sandbox.style.top = '0';
  sandbox.style.width = `${targetCssWidth}px`;
  sandbox.style.background = '#FFFFFF';
  sandbox.style.zIndex = '-1';
  sandbox.appendChild(clone);
  document.body.appendChild(sandbox);

  const measuredHeightPx = fixedHeightMm
    ? Math.round((fixedHeightMm - marginYMm * 2) * cssPxPerMm)
    : Math.max(200, Math.ceil(clone.getBoundingClientRect().height));

  clone.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');
  const serializedHtml = new XMLSerializer().serializeToString(clone);
  document.body.removeChild(sandbox);

  const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" width="${targetCssWidth}" height="${measuredHeightPx}"><foreignObject x="0" y="0" width="100%" height="100%">${serializedHtml}</foreignObject></svg>`;
  const svgUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;

  const pngDataUrl = await new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = dpi / 96;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(targetCssWidth * scale);
        canvas.height = Math.round(measuredHeightPx * scale);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.scale(scale, scale);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, targetCssWidth, measuredHeightPx);
        resolve(canvas.toDataURL('image/png'));
      } catch (e) {
        reject(e);
      }
    };
    img.onerror = () => reject(new Error('Failed to rasterize master slip SVG foreignObject'));
    img.src = svgUrl;
  });

  const { jsPDF } = await import('jspdf');
  const contentHeightMm = measuredHeightPx / cssPxPerMm;
  const finalPageHeightMm = fixedHeightMm || Number((contentHeightMm + marginYMm * 2).toFixed(2));
  const doc = new jsPDF({
    unit: 'mm',
    format: [pageWidthMm, finalPageHeightMm],
    orientation: 'portrait',
    compress: true,
  });
  doc.addImage(pngDataUrl, 'PNG', marginXMm, marginYMm, contentWidthMm, contentHeightMm, undefined, 'FAST');
  doc.save(filename);
}

export function PrintPrescription({ consultation, onClose }) {
  const branding = useClinicBranding();
  const handlePrint = () => {
    window.print();
  };

  if (!consultation) return null;

  return (
    <div>
      <div className="flex justify-end gap-2 mb-4 no-print">
        <Button variant="outline" size="sm" onClick={onClose}>Close</Button>
        <Button variant="primary" size="sm" onClick={handlePrint}>
          <Printer className="w-4 h-4 mr-1" /> Print Prescription
        </Button>
      </div>

      <div className="p-8 bg-white border border-slate-200 rounded-xl print-card text-slate-800 text-sm">
        {/* Header */}
        <div className="border-b-2 border-teal-600 pb-4 flex justify-between items-start">
          <div>
            <h1 className="text-xl font-bold text-teal-800 uppercase">{branding.clinicName}</h1>
            <p className="text-xs text-slate-600">
              {[branding.address, branding.phone ? `Tel: ${branding.phone}` : ''].filter(Boolean).join(' • ') || 'Clinical Care & Outpatient Services'}
            </p>
            <p className="text-xs text-slate-500">{branding.tagline || 'Department of Clinical Medicine & Outpatient Services'}</p>
          </div>
          <div className="text-right">
            <h2 className="text-base font-bold text-slate-900">{consultation.doctor_name || 'Attending Physician'}</h2>
            <p className="text-xs text-teal-700 font-semibold">{consultation.specialty || 'General Practitioner'}</p>
            <p className="text-xs text-slate-500">{consultation.qualification || 'MBBS, MD'}</p>
          </div>
        </div>

        {/* Patient Details Bar */}
        <div className="my-4 p-3 bg-slate-50 rounded-lg border border-slate-200 grid grid-cols-4 gap-2 text-xs">
          <div>
            <span className="text-slate-400 block">Patient Name:</span>
            <span className="font-bold text-slate-800">{consultation.patient_name}</span>
          </div>
          <div>
            <span className="text-slate-400 block">MRN / ID:</span>
            <span className="font-bold text-slate-800">{consultation.mrn}</span>
          </div>
          <div>
            <span className="text-slate-400 block">Gender / Age:</span>
            <span className="font-semibold text-slate-700">{consultation.gender || '-'}</span>
          </div>
          <div>
            <span className="text-slate-400 block">Visit Date:</span>
            <span className="font-semibold text-slate-700">{consultation.visit_date}</span>
          </div>
        </div>

        {/* Vitals & Chief Complaints */}
        <div className="grid grid-cols-2 gap-4 pb-4 border-b border-slate-200 text-xs">
          <div>
            <span className="font-semibold text-slate-700 block mb-1">Chief Complaints:</span>
            <p className="text-slate-600 italic">{consultation.chief_complaint || 'None specified'}</p>
            {consultation.diagnosis && (
              <div className="mt-2">
                <span className="font-semibold text-teal-800 block">Clinical Diagnosis:</span>
                <p className="text-slate-800 font-medium">{consultation.diagnosis}</p>
              </div>
            )}
          </div>
          <div className="bg-slate-50 p-2.5 rounded border border-slate-200/80">
            <span className="font-semibold text-slate-700 block mb-1">Recorded Vital Signs:</span>
            <div className="grid grid-cols-3 gap-1.5 text-[11px] text-slate-600">
              <div>BP: <span className="font-semibold text-slate-800">{consultation.bp || '-'}</span></div>
              <div>Pulse: <span className="font-semibold text-slate-800">{consultation.pulse || '-'}</span> bpm</div>
              <div>Temp: <span className="font-semibold text-slate-800">{consultation.temperature || '-'}</span> °F</div>
              <div>Weight: <span className="font-semibold text-slate-800">{consultation.weight || '-'}</span> kg</div>
              <div>Height: <span className="font-semibold text-slate-800">{consultation.height || '-'}</span> cm</div>
              <div>SpO2: <span className="font-semibold text-slate-800">{consultation.spo2 || '-'}</span>%</div>
            </div>
          </div>
        </div>

        {/* Rx Section */}
        <div className="mt-6">
          <div className="text-2xl font-serif font-bold text-teal-800 mb-3">℞</div>
          <table className="w-full text-left text-xs border border-slate-200 rounded-lg overflow-hidden">
            <thead className="bg-slate-100 text-slate-700 font-semibold border-b border-slate-200">
              <tr>
                <th className="py-2 px-3">#</th>
                <th className="py-2 px-3">Medicine & Strength</th>
                <th className="py-2 px-3">Dosage</th>
                <th className="py-2 px-3">Frequency</th>
                <th className="py-2 px-3">Duration</th>
                <th className="py-2 px-3">Total Qty</th>
                <th className="py-2 px-3">Instructions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {consultation.prescriptions && consultation.prescriptions.length > 0 && consultation.prescriptions[0].items ? (
                consultation.prescriptions[0].items.map((item, idx) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    <td className="py-2 px-3 font-semibold text-slate-500">{idx + 1}</td>
                    <td className="py-2 px-3 font-bold text-slate-900">{item.medicine_name}</td>
                    <td className="py-2 px-3 text-slate-700">{item.dosage}</td>
                    <td className="py-2 px-3 text-slate-700">{item.frequency}</td>
                    <td className="py-2 px-3 text-slate-700">{item.duration_days} days</td>
                    <td className="py-2 px-3 font-semibold text-teal-700">{item.quantity}</td>
                    <td className="py-2 px-3 text-slate-600">{item.instructions || 'After meals'}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7" className="text-center py-4 text-slate-400">No prescribed medications recorded.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Follow-up & Doctor Signature Footer */}
        <div className="mt-12 pt-6 border-t border-slate-200 flex justify-between items-end text-xs">
          <div>
            {consultation.follow_up_date && (
              <p className="text-slate-700 font-medium">
                Next Follow-up: <span className="font-bold text-teal-800">{consultation.follow_up_date}</span>
              </p>
            )}
            <p className="text-slate-500 text-[11px] mt-1">{consultation.follow_up_instructions || 'Take all medications strictly as advised.'}</p>
          </div>
          <div className="text-center">
            <div className="w-48 border-b border-slate-400 mb-1"></div>
            <p className="font-bold text-slate-800">{consultation.doctor_name}</p>
            <p className="text-[10px] text-slate-400">Authorized Medical Practitioner</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function PrintInvoice({ invoice, onClose }) {
  const branding = useClinicBranding();
  const handlePrint = () => {
    window.print();
  };

  if (!invoice) return null;

  return (
    <div>
      <div className="flex justify-end gap-2 mb-4 no-print">
        <Button variant="outline" size="sm" onClick={onClose}>Close</Button>
        <Button variant="primary" size="sm" onClick={handlePrint}>
          <Printer className="w-4 h-4 mr-1" /> Print Official Receipt
        </Button>
      </div>

      <div className="p-8 bg-white border border-slate-200 rounded-xl print-card text-slate-800 text-sm max-w-2xl mx-auto">
        <div className="border-b-2 border-slate-800 pb-4 flex justify-between items-start">
          <div>
            <h1 className="text-lg font-bold text-slate-900 uppercase">{branding.clinicName}</h1>
            <p className="text-xs text-slate-600">
              {[branding.address, branding.phone ? `Phone: ${branding.phone}` : ''].filter(Boolean).join(' • ') || 'Official Billing & Receipts'}
            </p>
            <p className="text-xs text-slate-500">Official Patient Billing & Receipt Slip</p>
          </div>
          <div className="text-right">
            <h2 className="text-base font-bold text-slate-900">{invoice.invoice_number}</h2>
            <p className="text-xs text-slate-500">Date: {new Date(invoice.created_at).toLocaleDateString()}</p>
            <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase mt-1 ${
              invoice.benefit_type === 'employee_free_treatment'
                ? 'bg-teal-100 text-teal-800'
                : invoice.payment_status === 'paid'
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-amber-100 text-amber-800'
            }`}>
              {invoice.benefit_type === 'employee_free_treatment'
                ? 'Benefit Waived (Rs. 0)'
                : invoice.payment_status}
            </span>
          </div>
        </div>

        {invoice.benefit_type === 'employee_free_treatment' && (
          <div className="mt-3 p-2.5 rounded-lg bg-teal-50 border border-teal-200 text-teal-900 text-xs flex items-center justify-between gap-2">
            <div>
              <strong className="uppercase tracking-wide block">
                {invoice.benefit_relationship === 'self' ? 'Clinic Employee Free Treatment' : 'Employee Family Free Treatment'}
              </strong>
              <span className="text-[11px] text-teal-800">
                Employee: {invoice.benefit_employee_name || 'Clinic Staff'} ({invoice.benefit_employee_code || `EMP-${invoice.benefit_employee_id}`})
                {invoice.benefit_relationship_label ? ` • Relationship: ${invoice.benefit_relationship_label}` : ''}
              </span>
            </div>
            <span className="font-bold whitespace-nowrap">Patient Payable: {branding.currencySymbol || 'Rs.'} 0.00</span>
          </div>
        )}

        <div className="my-4 py-2 border-b border-slate-200 grid grid-cols-2 text-xs">
          <div>
            <span className="text-slate-400 block">Billed To:</span>
            <span className="font-bold text-slate-900">{invoice.patient_name}</span>
            <span className="text-slate-500 block">MRN: {invoice.mrn}</span>
          </div>
          <div className="text-right">
            <span className="text-slate-400 block">Invoice Type:</span>
            <span className="font-semibold text-slate-800 uppercase">{invoice.invoice_type}</span>
            <span className="text-slate-500 block">Cashier: {invoice.cashier_name || 'Reception POS'}</span>
          </div>
        </div>

        <table className="w-full text-left text-xs my-4 border-b border-slate-200">
          <thead>
            <tr className="border-b border-slate-200 text-slate-600 font-semibold">
              <th className="py-2">Item Description</th>
              <th className="py-2 text-center">Qty</th>
              <th className="py-2 text-right">Unit Price</th>
              <th className="py-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {invoice.items && invoice.items.map((it, idx) => (
              <tr key={idx}>
                <td className="py-2 font-medium text-slate-800">{it.item_name}</td>
                <td className="py-2 text-center text-slate-600">{it.quantity}</td>
                <td className="py-2 text-right text-slate-600">{branding.currencySymbol ? `${branding.currencySymbol} ` : ''}{parseFloat(it.unit_price).toFixed(2)}</td>
                <td className="py-2 text-right font-semibold text-slate-900">{branding.currencySymbol ? `${branding.currencySymbol} ` : ''}{parseFloat(it.total_price).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="flex justify-end text-xs">
          <div className="w-72 space-y-1.5">
            <div className="flex justify-between text-slate-600">
              <span>{invoice.benefit_type === 'employee_free_treatment' ? 'Original Charges:' : 'Subtotal:'}</span>
              <span>{branding.currencySymbol ? `${branding.currencySymbol} ` : ''}{parseFloat(invoice.subtotal || 0).toFixed(2)}</span>
            </div>
            {invoice.benefit_type === 'employee_free_treatment' ? (
              <div className="flex justify-between text-teal-700 font-medium">
                <span>Employee Benefit Waiver:</span>
                <span>-{branding.currencySymbol ? `${branding.currencySymbol} ` : ''}{parseFloat(invoice.benefit_amount || invoice.discount_amount || 0).toFixed(2)}</span>
              </div>
            ) : parseFloat(invoice.discount_amount) > 0 && (
              <div className="flex justify-between text-emerald-600">
                <span>Discount:</span>
                <span>-{branding.currencySymbol ? `${branding.currencySymbol} ` : ''}{parseFloat(invoice.discount_amount).toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-sm text-slate-900 pt-1 border-t border-slate-200">
              <span>{invoice.benefit_type === 'employee_free_treatment' ? 'Patient Payable:' : 'Grand Total:'}</span>
              <span>{branding.currencySymbol ? `${branding.currencySymbol} ` : ''}{parseFloat(invoice.grand_total || 0).toFixed(2)}</span>
            </div>
            {invoice.benefit_type === 'employee_free_treatment' ? (
              <div className="flex justify-between text-teal-700 text-[11px] pt-1">
                <span>Settlement Method:</span>
                <span className="font-semibold">Employee Benefit Waiver (Rs. 0.00 Cash)</span>
              </div>
            ) : (
              <>
                <div className="flex justify-between text-slate-700 font-medium">
                  <span>Amount Paid:</span>
                  <span>{branding.currencySymbol ? `${branding.currencySymbol} ` : ''}{parseFloat(invoice.paid_amount || 0).toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-rose-600 font-bold border-t border-slate-100 pt-1">
                  <span>Outstanding Balance:</span>
                  <span>{branding.currencySymbol ? `${branding.currencySymbol} ` : ''}{parseFloat(invoice.balance_amount || 0).toFixed(2)}</span>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="mt-8 pt-4 border-t border-slate-200 text-center text-[10px] text-slate-400">
          Thank you for trusting {branding.clinicName}. Wish you prompt health!
        </div>
      </div>
    </div>
  );
}

export function PrintLabReport({ order, onClose }) {
  const branding = useClinicBranding();
  const handlePrint = () => {
    window.print();
  };

  if (!order) return null;

  return (
    <div>
      <div className="flex justify-end gap-2 mb-4 no-print">
        <Button variant="outline" size="sm" onClick={onClose}>Close</Button>
        <Button variant="primary" size="sm" onClick={handlePrint}>
          <Printer className="w-4 h-4 mr-1" /> Print Diagnostic Report
        </Button>
      </div>

      <div className="p-8 bg-white border border-slate-200 rounded-xl print-card text-slate-800 text-sm">
        <div className="border-b-2 border-teal-700 pb-4 flex justify-between items-start">
          <div>
            <h1 className="text-xl font-bold text-teal-900 uppercase">{branding.clinicName} DIAGNOSTIC LABS</h1>
            <p className="text-xs text-slate-600">Clinical Pathology, Biochemistry & Hematology Division</p>
            <p className="text-xs text-slate-500">
              {[branding.address, branding.phone ? `Tel: ${branding.phone}` : ''].filter(Boolean).join(' • ') || 'Clinical Laboratory Services'}
            </p>
          </div>
          <div className="text-right">
            <h2 className="text-base font-bold text-slate-900">{order.order_number}</h2>
            <p className="text-xs text-slate-500">Sample Date: {order.order_date}</p>
            <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-teal-100 text-teal-800 mt-1">
              {order.status}
            </span>
          </div>
        </div>

        <div className="my-4 p-3 bg-slate-50 rounded-lg border border-slate-200 grid grid-cols-4 gap-2 text-xs">
          <div>
            <span className="text-slate-400 block">Patient Name:</span>
            <span className="font-bold text-slate-900">{order.patient_name}</span>
          </div>
          <div>
            <span className="text-slate-400 block">MRN:</span>
            <span className="font-bold text-slate-900">{order.mrn}</span>
          </div>
          <div>
            <span className="text-slate-400 block">Gender:</span>
            <span className="font-semibold text-slate-700">{order.gender || '-'}</span>
          </div>
          <div>
            <span className="text-slate-400 block">Ref Doctor:</span>
            <span className="font-semibold text-slate-700">{order.doctor_name || 'Self / OPD'}</span>
          </div>
        </div>

        <table className="w-full text-left text-xs my-6 border border-slate-200 rounded overflow-hidden">
          <thead className="bg-slate-100 text-slate-700 font-semibold border-b border-slate-200">
            <tr>
              <th className="py-2.5 px-3">Test Investigation</th>
              <th className="py-2.5 px-3">Sample ID</th>
              <th className="py-2.5 px-3 text-center">Observed Result</th>
              <th className="py-2.5 px-3 text-center">Flag</th>
              <th className="py-2.5 px-3">Biological Reference Range</th>
              <th className="py-2.5 px-3">Units</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {order.items && order.items.map((it, idx) => (
              <tr key={idx} className="hover:bg-slate-50">
                <td className="py-2.5 px-3 font-bold text-slate-900">{it.test_name}</td>
                <td className="py-2.5 px-3 text-slate-500">{it.sample_id || 'SMP-001'}</td>
                <td className="py-2.5 px-3 text-center font-bold text-slate-900 text-sm">
                  {it.result_value || 'Pending'}
                </td>
                <td className="py-2.5 px-3 text-center">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                    it.flag === 'abnormal' ? 'bg-amber-100 text-amber-800' :
                    it.flag === 'critical' ? 'bg-rose-100 text-rose-800 font-black' :
                    'bg-emerald-100 text-emerald-800'
                  }`}>
                    {it.flag || 'Normal'}
                  </span>
                </td>
                <td className="py-2.5 px-3 text-slate-600">{it.reference_range || it.default_normal_range || 'Normal'}</td>
                <td className="py-2.5 px-3 text-slate-500">{it.unit || it.default_units || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-12 pt-6 border-t border-slate-200 grid grid-cols-2 gap-8 text-xs text-center">
          <div>
            <div className="w-48 mx-auto border-b border-slate-400 mb-1"></div>
            <p className="font-bold text-slate-800">Medical Lab Technologist</p>
            <p className="text-[10px] text-slate-400">Verified & Validated</p>
          </div>
          <div>
            <div className="w-48 mx-auto border-b border-slate-400 mb-1"></div>
            <p className="font-bold text-slate-800">Consultant Pathologist</p>
            <p className="text-[10px] text-slate-400">Electronically Released Report</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function PrintVisitReceipt({ visit, isReprint = false, onClose }) {
  const branding = useClinicBranding();
  const [paperSize, setPaperSize] = useState('thermal80'); // 'standard' | 'thermal80' | 'thermal58'

  if (!visit) return null;

  const currency = branding.currencySymbol || 'Rs.';
  const clinicTitle = branding.clinicName || 'Dispensary Management System';
  const urduTitle = branding.clinicUrduName || '';
  const monogram = getClinicMonogram(clinicTitle);
  const isBenefitFree = Boolean(
    visit.benefit_eligible ||
    visit.benefit_type === 'employee_free_treatment' ||
    visit.linked_invoice_benefit_type === 'employee_free_treatment'
  );
  const benefitLabel =
    visit.patient_category === 'clinic_employee' || visit.benefit_relationship === 'self'
      ? 'Clinic Employee — Free Treatment'
      : 'Employee Family — Free Treatment';
  const hasLinkedInvoice = Boolean(visit.linked_invoice_number);
  const consultFee = Number(visit.linked_invoice_subtotal ?? visit.consultation_fee ?? 0);
  const payableAmount = isBenefitFree
    ? 0
    : hasLinkedInvoice
    ? Number(visit.linked_invoice_grand_total || 0)
    : null;
  const issuedAt = visit.created_at ? new Date(visit.created_at) : new Date();
  const receiptRef = visit.id ? `VSL-${String(visit.id).padStart(5, '0')}` : visit.token_number;

  const isThermal80 = paperSize === 'thermal80';
  const isThermal58 = paperSize === 'thermal58';
  const isThermal = isThermal80 || isThermal58;

  const dynamicPageCss = isThermal80
    ? '@page { size: 80mm auto; margin: 4mm; }'
    : isThermal58
    ? '@page { size: 58mm auto; margin: 3mm 5mm; }'
    : '@page { size: A5 portrait; margin: 8mm; }';

  const handlePrint = async () => {
    await loadBrandingOnce();
    window.print();
  };

  const handleDownloadPdf = async () => {
    try {
      await loadBrandingOnce();
      const { jsPDF } = await import('jspdf');
      if (isThermal) {
        const paperW = isThermal80 ? 80 : 58;
        const marginX = isThermal80 ? 4 : 5;
        const contentW = paperW - marginX * 2;
        const centerX = paperW / 2;
        const doc = new jsPDF({ unit: 'mm', format: [paperW, isThermal80 ? 128 : 138], orientation: 'portrait' });
        let y = 6;
        doc.setTextColor(0, 0, 0);
        if (urduTitle) {
          const urduPng = renderUrduBitmapPng(urduTitle, { color: '#000000', fontSize: 38, width: 700, height: 84 });
          if (urduPng) {
            doc.addImage(urduPng, 'PNG', marginX, y, contentW, isThermal80 ? 8.5 : 6.5);
            y += isThermal80 ? 9.5 : 7.5;
          }
        }
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(isThermal80 ? 9.5 : 8);
        doc.text(clinicTitle.toUpperCase(), centerX, y, { align: 'center', maxWidth: contentW });
        y += 5;
        doc.setLineWidth(0.35);
        doc.line(marginX, y, marginX + contentW, y);
        y += 5;
        doc.setFontSize(isThermal80 ? 8.5 : 7.5);
        doc.text(`QUEUE TOKEN${isReprint ? ' (REPRINT)' : ''}`, centerX, y, { align: 'center' });
        y += 6.5;
        doc.setFontSize(isThermal80 ? 18 : 15);
        doc.text(String(visit.token_number || ''), centerX, y, { align: 'center' });
        y += 5;
        doc.line(marginX, y, marginX + contentW, y);
        y += 5;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(isThermal80 ? 8 : 7);
        const rows = [
          `Ref: ${receiptRef} | Date: ${visit.queue_date ? String(visit.queue_date).slice(0, 10) : issuedAt.toLocaleDateString()}`,
          `Patient: ${visit.patient_name || '-'}`,
          `MRN: ${visit.mrn || '-'}`,
          `Doctor: ${visit.doctor_name || '-'}`,
          `Dept/Room: ${visit.department || 'General OPD'}${visit.room_number ? ` (${visit.room_number})` : ''}`,
          `Priority: ${(visit.priority || 'normal').toUpperCase()}`,
        ];
        if (isBenefitFree) {
          rows.push(`${benefitLabel}`);
          rows.push(`Patient Payable: ${currency} 0.00`);
        } else if (hasLinkedInvoice) {
          rows.push(`Invoice: ${visit.linked_invoice_number} (${String(visit.linked_invoice_payment_status || 'unpaid').toUpperCase()})`);
          rows.push(`Payable: ${currency} ${Number(visit.linked_invoice_grand_total || 0).toFixed(2)}`);
        } else {
          rows.push('Visit Slip — Billing Pending');
        }
        for (const r of rows) {
          const lines = doc.splitTextToSize(r, contentW);
          doc.text(lines, marginX, y);
          y += lines.length * 4.2;
        }
        doc.save(`${visit.token_number || 'token'}-${paperSize}.pdf`);
        return;
      }

      const doc = new jsPDF({ unit: 'pt', format: 'a5' });
      let y = 36;
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text(clinicTitle.toUpperCase(), 32, y);
      y += 16;
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      const contactLine = [branding.address, branding.phone].filter(Boolean).join(' • ') || 'OPD Reception Desk';
      doc.text(contactLine, 32, y);
      y += 18;
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text(`QUEUE TOKEN SLIP${isReprint ? ' (REPRINT)' : ''}`, 32, y);
      y += 16;
      doc.setFontSize(18);
      doc.text(`Token: ${visit.token_number}`, 32, y);
      y += 18;
      doc.setFontSize(9.5);
      doc.setFont('helvetica', 'normal');
      const lines = [
        `Receipt Ref: ${receiptRef}   |   Date: ${visit.queue_date ? String(visit.queue_date).slice(0, 10) : issuedAt.toLocaleDateString()}`,
        `Patient: ${visit.patient_name || '-'} (${visit.mrn || '-'})`,
        `Department: ${visit.department || 'General OPD'}   |   Priority: ${(visit.priority || 'normal').toUpperCase()}`,
        `Doctor: ${visit.doctor_name || '-'}${visit.room_number ? ` (Room: ${visit.room_number})` : ''}`,
      ];
      if (isBenefitFree) {
        lines.push(`Benefit Category: ${benefitLabel}`);
        if (visit.benefit_employee_name) {
          lines.push(`Linked Employee: ${visit.benefit_employee_name} (${visit.benefit_employee_code || ''})`);
        }
        if (visit.benefit_relationship_label) {
          lines.push(`Relationship: ${visit.benefit_relationship_label}`);
        }
        lines.push(`Standard Fee: ${currency} ${consultFee.toFixed(2)}   |   Patient Payable: ${currency} 0.00`);
      } else if (hasLinkedInvoice) {
        lines.push(`Invoice: ${visit.linked_invoice_number} (${String(visit.linked_invoice_payment_status || 'unpaid').toUpperCase()})`);
        lines.push(`Grand Total: ${currency} ${Number(visit.linked_invoice_grand_total || 0).toFixed(2)}   |   Paid: ${currency} ${Number(visit.linked_invoice_paid_amount || 0).toFixed(2)}`);
      } else {
        lines.push('Billing Status: Visit Slip — Consultation Billing Pending');
      }
      for (const line of lines) {
        doc.text(line, 32, y);
        y += 15;
      }
      doc.save(`${visit.token_number || 'visit-receipt'}.pdf`);
    } catch (err) {
      console.error('PDF generation failed, falling back to print dialog:', err);
      window.print();
    }
  };

  return (
    <div>
      <style>{dynamicPageCss}</style>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4 no-print">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Paper Size:</span>
          {[
            { id: 'thermal80', label: '80 mm Thermal (Recommended)' },
            { id: 'thermal58', label: '58 mm Thermal' },
            { id: 'standard', label: 'Standard A5' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPaperSize(opt.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                paperSize === opt.id
                  ? 'bg-[#087F8C] text-white border-[#087F8C]'
                  : 'bg-white dark:bg-[#071629] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-navy-700 hover:border-[#087F8C]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>Close</Button>
          <Button variant="outline" size="sm" onClick={handleDownloadPdf}>
            <Download className="w-3.5 h-3.5 mr-1" /> Export PDF
          </Button>
          <Button variant="primary" size="sm" onClick={handlePrint}>
            <Printer className="w-3.5 h-3.5 mr-1" /> {isReprint ? 'Reprint Token' : 'Print Token'}
          </Button>
        </div>
      </div>

      {isThermal ? (
        <div
          className={`mx-auto bg-white text-black border border-slate-400 print-card font-sans ${
            isThermal80 ? 'print-token-thermal80 max-w-[72mm] p-2.5 text-[10px]' : 'print-token-thermal58 max-w-[48mm] p-2 text-[9px]'
          }`}
        >
          <div className="text-center border-b border-black pb-1.5">
            <div className="flex items-center justify-center gap-1.5 mb-0.5">
              <KRSeal monogram={monogram} color="#000000" size={isThermal80 ? 26 : 22} />
            </div>
            {urduTitle && (
              <div
                dir="rtl"
                lang="ur"
                className={`${isThermal80 ? 'text-[14px]' : 'text-[12px]'} font-bold text-black leading-snug`}
                style={{ fontFamily: '"Noto Nastaliq Urdu", "Jameel Noori Nastaleeq", "Noto Naskh Arabic", Tahoma, serif' }}
              >
                {urduTitle}
              </div>
            )}
            <h3 className={`${isThermal80 ? 'text-[10px]' : 'text-[8.5px]'} font-extrabold uppercase tracking-tight text-black`}>
              {clinicTitle}
            </h3>
            {branding.phone && (
              <p className="text-[8px] font-mono text-black mt-0.5">{branding.phone}</p>
            )}
          </div>

          <div className="my-2 py-2 border-y border-dashed border-black text-center">
            <div className="flex items-center justify-center gap-1.5 text-[8.5px] font-bold uppercase tracking-wider">
              <span>Queue Token</span>
              {isReprint && <span className="border border-black px-1">REPRINT</span>}
            </div>
            <div className={`${isThermal80 ? 'text-2xl' : 'text-xl'} font-black font-mono tracking-tight my-0.5`}>
              {visit.token_number}
            </div>
            <div className="text-[8.5px] font-bold uppercase">
              Priority: {visit.priority || 'normal'} • {visit.status ? String(visit.status).replace('_', ' ') : 'waiting'}
            </div>
          </div>

          <div className="space-y-1 text-black leading-tight">
            <div><strong>Patient:</strong> {visit.patient_name}</div>
            <div className="font-mono"><strong>MRN:</strong> {visit.mrn} • <strong>Ref:</strong> {receiptRef}</div>
            <div><strong>Doctor:</strong> {visit.doctor_name}</div>
            <div><strong>Dept/Room:</strong> {visit.department || 'General OPD'}{visit.room_number ? ` (${visit.room_number})` : ''}</div>
            <div className="font-mono">
              <strong>Issued:</strong> {visit.queue_date ? String(visit.queue_date).slice(0, 10) : issuedAt.toLocaleDateString()} {issuedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </div>
          </div>

          <div className="mt-2 pt-1.5 border-t border-black space-y-0.5">
            {isBenefitFree ? (
              <div className="border border-black p-1 text-center font-bold">
                <div>{benefitLabel}</div>
                {visit.benefit_employee_name && (
                  <div className="text-[8px] font-normal">
                    {visit.benefit_employee_name} ({visit.benefit_employee_code})
                  </div>
                )}
                <div className="font-mono mt-0.5">Patient Payable: {currency} 0.00</div>
              </div>
            ) : hasLinkedInvoice ? (
              <div className="border border-black p-1">
                <div><strong>Inv:</strong> {visit.linked_invoice_number} ({String(visit.linked_invoice_payment_status || 'unpaid').toUpperCase()})</div>
                <div className="font-mono"><strong>Payable:</strong> {currency} {payableAmount.toFixed(2)}</div>
              </div>
            ) : (
              <div className="border border-dashed border-black p-1 text-center">
                <strong>Visit Slip — Unbilled Visit</strong>
              </div>
            )}
          </div>

          <div className="mt-2 pt-1 border-t border-dotted border-black text-center text-[8px]">
            <span>Please wait for your token call.</span>
          </div>
        </div>
      ) : (
        <div className="p-6 bg-white border border-slate-300 rounded-xl text-slate-800 print-card shadow-sm max-w-lg mx-auto">
          <div className="flex items-start justify-between gap-3 border-b-2 border-slate-800 pb-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <KRSeal monogram={monogram} color="#1E2460" size={40} />
              <div className="min-w-0">
                {urduTitle && (
                  <div dir="rtl" lang="ur" className="text-base font-bold text-[#1E2460] leading-snug">
                    {urduTitle}
                  </div>
                )}
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide">{clinicTitle}</h3>
                <p className="text-[11px] text-slate-600">
                  {[branding.address, branding.phone ? `Tel: ${branding.phone}` : ''].filter(Boolean).join(' • ') || 'OPD Reception & Queue Desk'}
                </p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-900 block">
                Queue Token Slip
              </span>
              {isReprint && (
                <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-slate-100 border border-slate-300 text-[9px] font-bold uppercase text-slate-700">
                  Reprint
                </span>
              )}
              <span className="text-[10px] text-slate-500 font-mono block mt-0.5">Ref: {receiptRef}</span>
            </div>
          </div>

          <div className="my-4 py-3 px-4 rounded-xl bg-slate-50 border border-dashed border-slate-400 text-center">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block">Queue Token Number</span>
            <span className="text-3xl font-black text-slate-900 font-mono block my-1">{visit.token_number}</span>
            <div className="flex items-center justify-center gap-2 flex-wrap">
              <span className="text-[10px] font-bold text-teal-800 uppercase bg-teal-50 border border-teal-200 px-2 py-0.5 rounded">
                Priority: {visit.priority || 'normal'}
              </span>
              <span className="text-[10px] font-bold text-slate-700 uppercase bg-white border border-slate-200 px-2 py-0.5 rounded">
                Status: {visit.status ? String(visit.status).replace('_', ' ') : 'waiting'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs py-2 border-b border-slate-200">
            <div>
              <span className="text-[10px] text-slate-500 block">Patient Name</span>
              <span className="font-bold text-slate-900">{visit.patient_name}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 block">MRN</span>
              <span className="font-mono font-bold text-teal-800">{visit.mrn}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 block">Department</span>
              <span className="font-semibold text-slate-800">{visit.department || 'General OPD'}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 block">Visit Date & Time</span>
              <span className="font-mono text-slate-700">
                {visit.queue_date ? String(visit.queue_date).slice(0, 10) : issuedAt.toLocaleDateString()} • {issuedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 block">Attending Doctor</span>
              <span className="font-semibold text-slate-800">{visit.doctor_name}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 block">Chamber / Room</span>
              <span className="font-semibold text-slate-800">{visit.room_number || 'OPD Room'}</span>
            </div>
          </div>

          <div className="mt-3">
            {isBenefitFree ? (
              <div className="p-3 rounded-lg bg-teal-50 border border-teal-200 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-teal-900 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                    {benefitLabel}
                  </span>
                  <span className="font-black text-teal-900 font-mono">
                    Patient Payable: {currency} 0.00
                  </span>
                </div>
                {visit.benefit_employee_name && (
                  <p className="text-[11px] text-teal-800">
                    Employee: <strong>{visit.benefit_employee_name}</strong> ({visit.benefit_employee_code})
                    {visit.benefit_relationship_label ? ` • Relationship: ${visit.benefit_relationship_label}` : ''}
                  </p>
                )}
                {consultFee > 0 && (
                  <p className="text-[11px] text-teal-700 font-mono">
                    Standard Consultation Charge: {currency} {consultFee.toFixed(2)} (100% Clinic Benefit Waiver Applied)
                  </p>
                )}
              </div>
            ) : hasLinkedInvoice ? (
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs flex items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-slate-900 block">Linked Invoice: {visit.linked_invoice_number}</span>
                  <span className="text-[11px] text-slate-600">
                    Status: <strong className="uppercase">{String(visit.linked_invoice_payment_status || 'unpaid').replace('_', ' ')}</strong>
                    {' • '}Paid: {currency} {Number(visit.linked_invoice_paid_amount || 0).toFixed(2)}
                  </span>
                </div>
                <div className="text-right font-mono">
                  <span className="text-[10px] text-slate-500 block">Total Payable</span>
                  <span className="font-bold text-slate-900">{currency} {payableAmount.toFixed(2)}</span>
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200 text-xs flex items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-amber-900 block">Visit Slip — Unbilled Visit</span>
                  <span className="text-[11px] text-amber-800">
                    Consultation and diagnostic charges are finalized upon consultation.
                  </span>
                </div>
                {consultFee > 0 && (
                  <div className="text-right font-mono shrink-0">
                    <span className="text-[10px] text-amber-700 block">Doctor Fee Ref</span>
                    <span className="font-semibold text-amber-900">{currency} {consultFee.toFixed(2)}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="mt-4 pt-2 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-500">
            <span>Please wait for your token call at the chamber display.</span>
            <span>{clinicTitle}</span>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Authoritative Master Patient Clinical Slip (Reference 128mm × 211mm Pad + 80mm & 58mm POS Thermal)
 * Single DOM template driving Screen Preview, Browser Print (window.print), and Exported PDF so every output matches.
 */
export function PrintPatientSlip({ slip, isReprint = false, onClose }) {
  const branding = useClinicBranding();
  const [paperSize, setPaperSize] = useState('reference'); // 'reference' | 'thermal80' | 'thermal58'
  const [exportingPdf, setExportingPdf] = useState(false);
  const [illusUrl, setIllusUrl] = useState('/img/kr-doctor-illustration.png');
  const [illusBwUrl, setIllusBwUrl] = useState('/img/kr-doctor-illustration-bw.png');
  const masterRef = useRef(null);

  useEffect(() => {
    let active = true;
    fetchAsDataUrl('/img/kr-doctor-illustration.png').then((u) => { if (active && u) setIllusUrl(u); });
    fetchAsDataUrl('/img/kr-doctor-illustration-bw.png').then((u) => { if (active && u) setIllusBwUrl(u); });
    return () => { active = false; };
  }, []);

  if (!slip || !slip.patient) return null;

  const { patient, encounter = {}, clinical = {}, benefit = {} } = slip;
  const clinicTitle = branding.clinicName || 'Dispensary Management System';
  const urduTitle = branding.clinicUrduName || '';
  const urduAddressPill = branding.urduAddressPill || '';
  const urduSubTop = branding.urduSubheadTop || '';
  const urduSubBottom = branding.urduSubheadBottom || '';
  const urduFooterTop = branding.urduFooterTop || '';
  const urduFooterSpec = branding.urduFooterSpecialties || '';
  const phoneLine = branding.phone || '';
  const monogram = getClinicMonogram(clinicTitle);
  const disclaimerText = branding.slipDisclaimer || 'NOT VALID FOR COURT';
  const isBenefitFree = Boolean(benefit?.isEligible);
  const benefitLabel =
    benefit?.beneficiary_type === 'clinic_employee'
      ? 'Clinic Employee — Free Treatment'
      : `Employee Family — Free Treatment${benefit?.relationship_label ? ` (${benefit.relationship_label})` : ''}`;

  const isThermal80 = paperSize === 'thermal80';
  const isThermal58 = paperSize === 'thermal58';
  const isThermal = isThermal80 || isThermal58;

  const dynamicPageCss = isThermal80
    ? '@page { size: 80mm auto; margin: 3mm 4mm; }'
    : isThermal58
    ? '@page { size: 58mm auto; margin: 2.5mm 5mm; }'
    : '@page { size: 128mm 211mm; margin: 0; }';

  const handlePrint = async () => {
    await loadBrandingOnce();
    if (document.fonts?.ready) await document.fonts.ready;
    window.print();
  };

  const handleDownloadPdf = async () => {
    try {
      setExportingPdf(true);
      await loadBrandingOnce();
      const suffix = paperSize === 'reference' ? 'reference-pad' : paperSize;
      await exportMasterElementToPdf({
        element: masterRef.current,
        pageWidthMm: isThermal80 ? 80 : isThermal58 ? 58 : 128,
        fixedHeightMm: isThermal ? null : 211,
        marginXMm: isThermal80 ? 4 : isThermal58 ? 5 : 0,
        marginYMm: isThermal ? 3 : 0,
        dpi: 300,
        filename: `${patient.mrn || 'patient'}-clinical-slip-${suffix}${isReprint ? '-reprint' : ''}.pdf`,
      });
    } catch (err) {
      console.error('Clinical Patient Slip PDF generation error:', err);
      window.print();
    } finally {
      setExportingPdf(false);
    }
  };

  const dotLine = (color) => ({
    flex: 1,
    minHeight: '13px',
    borderBottom: `1.4px dotted ${color}`,
    padding: '0 2px 1px 2px',
    color: '#0f172a',
    fontWeight: 600,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  });

  const renderRefField = (label, value, flexGrow, textAlign = 'left') => (
    <div style={{ flex: flexGrow, minWidth: 0, display: 'flex', alignItems: 'baseline', gap: '3px' }}>
      <span style={{ fontWeight: 700, flexShrink: 0, color: REF_INDIGO }}>{label}</span>
      <span style={{ ...dotLine(REF_INDIGO), textAlign }}>{value || ''}</span>
    </div>
  );

  // Reference dimensions in CSS px (96 DPI): 128mm x 211mm -> 484px x 798px exact
  const refCssW = Math.round((128 * 96) / 25.4);
  const refCssH = Math.round((211 * 96) / 25.4);
  const thermalCssW = Math.round(((isThermal80 ? 72 : 48) * 96) / 25.4);

  const leftObsItems = [
    { label: 'B.P', val: clinical.bp, minPx: 42 },
    { label: 'Pulse', val: clinical.pulse, minPx: 44 },
    { label: 'Temperature', val: clinical.temperature, minPx: 38 },
    { label: 'RR', val: clinical.rr, minPx: 36 },
    { label: 'Allergies', val: clinical.allergies, minPx: 82 },
    { label: 'Presenting Complaints', val: clinical.presenting_complaints, minPx: 42 },
    { label: 'History', val: clinical.history, minPx: 38 },
    { label: 'Findings', val: clinical.findings, minPx: 38 },
    { label: 'Investigations', val: clinical.investigations, minPx: 48 },
  ];

  return (
    <div>
      <style>{dynamicPageCss}</style>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4 no-print">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Print Size:</span>
          {[
            { id: 'reference', label: 'Original Pad (128×211 mm)' },
            { id: 'thermal80', label: '80 mm POS Thermal' },
            { id: 'thermal58', label: '58 mm POS Thermal' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPaperSize(opt.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                paperSize === opt.id
                  ? 'bg-[#2D2562] text-white border-[#2D2562]'
                  : 'bg-white dark:bg-[#071629] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-navy-700 hover:border-[#2D2562]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>Close</Button>
          <Button variant="outline" size="sm" onClick={handleDownloadPdf} disabled={exportingPdf || !branding.ready}>
            <Download className="w-3.5 h-3.5 mr-1" /> {exportingPdf ? 'Exporting PDF...' : 'Export Patient Slip PDF'}
          </Button>
          <Button variant="primary" size="sm" onClick={handlePrint} disabled={!branding.ready}>
            <Printer className="w-3.5 h-3.5 mr-1" /> {isReprint ? 'Reprint Patient Slip' : 'Print Patient Slip'}
          </Button>
        </div>
      </div>

      {/* AUTHORITATIVE SINGLE MASTER PRINT DOCUMENT */}
      {isThermal ? (
        <div
          ref={masterRef}
          className={`print-card print-patient-slip ${isThermal80 ? 'print-patient-slip--thermal80' : 'print-patient-slip--thermal58'}`}
          style={{
            width: `${thermalCssW}px`,
            maxWidth: '100%',
            margin: '0 auto',
            backgroundColor: '#FFFFFF',
            color: '#000000',
            fontFamily: FONT_SLIP_CONDENSED,
            fontSize: isThermal80 ? '10px' : '8.8px',
            lineHeight: 1.28,
            padding: isThermal80 ? '6px' : '4px',
            boxSizing: 'border-box',
            border: '1px solid #cbd5e1',
          }}
        >
          {/* Preserved Top Header: Left Medical Illustration + Center Urdu Title + Right KR Seal */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px', paddingBottom: '4px' }}>
            <img
              src={illusBwUrl}
              alt="Clinical medical illustration"
              style={{
                width: isThermal80 ? '32px' : '24px',
                height: isThermal80 ? '48px' : '36px',
                objectFit: 'contain',
                flexShrink: 0,
              }}
            />
            <div style={{ flex: 1, minWidth: 0, textAlign: 'center' }}>
              {urduTitle ? (
                <div
                  dir="rtl"
                  lang="ur"
                  style={{
                    fontFamily: FONT_URDU_HEADLINE,
                    fontSize: isThermal80 ? '14px' : '11.5px',
                    fontWeight: 700,
                    color: '#000000',
                    lineHeight: 1.2,
                  }}
                >
                  {urduTitle}
                </div>
              ) : (
                <div style={{ fontSize: isThermal80 ? '10px' : '8.5px', fontWeight: 800, textTransform: 'uppercase' }}>{clinicTitle}</div>
              )}
              {(urduSubTop || urduSubBottom) && (
                <div dir="rtl" lang="ur" style={{ fontFamily: FONT_URDU_NASTALIQ, fontSize: isThermal80 ? '8.5px' : '7.5px', fontWeight: 700, color: '#000000', lineHeight: 1.2 }}>
                  {urduSubTop} {urduSubBottom}
                </div>
              )}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flexShrink: 0 }}>
              <KRSeal monogram={monogram} color="#000000" size={isThermal80 ? 30 : 24} />
              {isReprint && (
                <span style={{ marginTop: '2px', border: '1px solid #000', padding: '0 2px', fontSize: '7px', fontWeight: 800 }}>REPRINT</span>
              )}
            </div>
          </div>

          {/* High-Contrast Monochrome Urdu Address Strip */}
          {urduAddressPill && (
            <div
              dir="rtl"
              lang="ur"
              style={{
                backgroundColor: '#000000',
                color: '#FFFFFF',
                borderRadius: '3px',
                padding: '3px 5px',
                textAlign: 'center',
                fontFamily: FONT_URDU_HEADLINE,
                fontSize: isThermal80 ? '8.2px' : '7.2px',
                fontWeight: 700,
                lineHeight: 1.3,
                marginBottom: '5px',
              }}
            >
              {urduAddressPill}
            </div>
          )}

          {(isBenefitFree || encounter.token_number) && (
            <div style={{ border: '1px solid #000000', padding: '3px 4px', marginBottom: '5px', textAlign: 'center', fontWeight: 700, fontSize: isThermal80 ? '8.5px' : '7.5px' }}>
              {isBenefitFree && <div>{benefitLabel} {benefit.employee_code ? `(${benefit.employee_code})` : ''} — FREE TREATMENT</div>}
              {encounter.token_number && <div style={{ fontFamily: 'monospace' }}>Queue Token: {encounter.token_number}</div>}
            </div>
          )}

          {/* Stacked Demographic Lines Matching All Reference Fields */}
          <div style={{ borderTop: '1px solid #000', borderBottom: '1px solid #000', padding: '4px 0', display: 'flex', flexDirection: 'column', gap: '3px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '4px' }}>
              <span><strong>Sr.No.:</strong> {encounter.serial_number || patient.mrn}</span>
              <span><strong>Visit #:</strong> {encounter.visit_number || ''}</span>
            </div>
            <div><strong>Patient Name:</strong> {patient.full_name}</div>
            <div><strong>S/o,D/o,W/o.:</strong> {patient.guardian_name || '__________________'}</div>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '4px', flexWrap: 'wrap' }}>
              <span><strong>Date/s.:</strong> {encounter.visit_date || ''}</span>
              <span><strong>Time.:</strong> {encounter.visit_time || ''}</span>
            </div>
            <div><strong>Age/Gender/Wt:</strong> {patient.age || '__'} / {patient.gender || '__'} / {clinical.weight ? `${clinical.weight} kg` : '__ kg'}</div>
            <div><strong>Contact No.:</strong> {patient.phone || '_______________'}</div>
            <div><strong>Address.:</strong> {patient.address || '_____________________'}</div>
          </div>

          {/* Narrow Thermal Stacked Clinical Observations + Rx Watermark Area */}
          <div style={{ padding: '4px 0', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: isThermal80 ? '1fr 1fr' : '1fr', gap: '3px' }}>
              <div><strong>B.P:</strong> {clinical.bp || '_________'}</div>
              <div><strong>Pulse:</strong> {clinical.pulse || '_________'}</div>
              <div><strong>Temperature:</strong> {clinical.temperature || '_____'}</div>
              <div><strong>RR:</strong> {clinical.rr || '_________'}</div>
            </div>
            <div><strong>Allergies:</strong> {clinical.allergies || '___________________'}</div>

            {[
              ['Presenting Complaints:', clinical.presenting_complaints, 22],
              ['History:', clinical.history, 18],
              ['Findings:', clinical.findings, 18],
              ['Investigations:', clinical.investigations, 16],
              ['Provisional/Diagnosis.:', clinical.provisional_diagnosis, 16],
            ].map(([lbl, val, minH]) => (
              <div key={lbl} style={{ borderTop: '1px dotted #000', paddingTop: '2px' }}>
                <strong style={{ display: 'block' }}>{lbl}</strong>
                <div style={{ minHeight: val ? 'auto' : `${minH}px` }}>{val || ''}</div>
              </div>
            ))}

            <div style={{ borderTop: '1px solid #000', paddingTop: '4px', position: 'relative', minHeight: '78px' }}>
              <RxMark color="#000000" size={isThermal80 ? 22 : 18} />
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
                <KRSeal monogram={monogram} color="#000000" size={isThermal80 ? 58 : 44} watermark />
              </div>
            </div>
          </div>

          {/* Monochrome Thermal Footer Preserving Reference Footer Elements */}
          <div style={{ borderTop: '1.5px solid #000', paddingTop: '4px', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '2px' }}>
            {phoneLine && (
              <div style={{ border: '1px solid #000', padding: '1px 3px', fontWeight: 700, fontSize: isThermal80 ? '8px' : '7px' }}>
                {phoneLine}
              </div>
            )}
            {urduFooterTop && (
              <div dir="rtl" lang="ur" style={{ fontFamily: FONT_URDU_NASTALIQ, fontSize: isThermal80 ? '7.5px' : '6.8px', fontWeight: 700, lineHeight: 1.25 }}>
                {urduFooterTop}
              </div>
            )}
            {urduFooterSpec && (
              <div dir="rtl" lang="ur" style={{ fontFamily: FONT_URDU_HEADLINE, fontSize: isThermal80 ? '9.5px' : '8.2px', fontWeight: 700, lineHeight: 1.25 }}>
                {urduFooterSpec}
              </div>
            )}
            <div style={{ fontFamily: FONT_SLIP_COURT, fontSize: isThermal80 ? '11px' : '9.5px', letterSpacing: '0.2px', lineHeight: 1.1 }}>
              {disclaimerText}
            </div>
          </div>
        </div>
      ) : (
        /* AUTHORITATIVE REFERENCE CLINICAL SLIP PAD (128mm × 211mm Provisional Physical Dimensions, Ratio 1:1.65) */
        <div
          ref={masterRef}
          className="print-card print-patient-slip print-patient-slip--reference"
          style={{
            width: `${refCssW}px`,
            height: `${refCssH}px`,
            margin: '0 auto',
            backgroundColor: '#FFFFFF',
            color: REF_INDIGO,
            fontFamily: FONT_SLIP_CONDENSED,
            fontSize: '9.8px',
            lineHeight: 1.2,
            padding: '10px 18px 10px 17px',
            boxSizing: 'border-box',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            boxShadow: '0 2px 12px rgba(15, 23, 42, 0.08)',
            border: '1px solid #e2e8f0',
            userSelect: 'text',
          }}
        >
          {/* Quiet Top Safe Margin Strip (~3mm matching physical pad top stub margin) */}
          <div style={{ height: '16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '8px', flexShrink: 0 }}>
            <div>
              {isBenefitFree && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', padding: '1px 5px', borderRadius: '3px', backgroundColor: '#F1F0F8', border: `1px solid ${REF_INDIGO}44`, fontWeight: 700, color: REF_INDIGO }}>
                  {benefitLabel}{benefit.employee_code ? ` (${benefit.employee_code})` : ''} • FREE TREATMENT
                </span>
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              {encounter.token_number && (
                <span style={{ padding: '1px 5px', borderRadius: '3px', backgroundColor: '#F1F0F8', border: `1px solid ${REF_INDIGO}44`, fontWeight: 700, fontFamily: 'monospace' }}>
                  Token: {encounter.token_number}
                </span>
              )}
              {isReprint && (
                <span style={{ padding: '1px 4px', borderRadius: '2px', border: `1px solid ${REF_INDIGO}`, fontWeight: 800, fontSize: '7.5px' }}>
                  REPRINT
                </span>
              )}
            </div>
          </div>

          {/* HEADER BLOCK (y ≈ 4.6% .. 15.8%): Left Illustration + Center Urdu Title & Pill + Right KR Seal & Urdu Subhead */}
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px', paddingBottom: '8px', flexShrink: 0 }}>
            {/* Restored Perspective-Corrected Monochrome Medical Consultation Illustration */}
            <div style={{ width: '52px', height: '78px', flexShrink: 0, display: 'flex', alignItems: 'flex-end', justifyContent: 'flex-start' }}>
              <img
                src={illusUrl}
                alt="Medical consultation illustration"
                style={{ width: '52px', height: '78px', objectFit: 'contain', display: 'block' }}
              />
            </div>

            {/* Center Urdu Headline + Solid Single-Line Indigo Pill Address Strip */}
            <div style={{ flex: 1, minWidth: 0, paddingTop: '4px', display: 'flex', flexDirection: 'column', alignItems: 'stretch' }}>
              {urduTitle ? (
                <div
                  dir="rtl"
                  lang="ur"
                  style={{
                    fontFamily: FONT_URDU_HEADLINE,
                    fontSize: '19.5px',
                    fontWeight: 700,
                    color: REF_INDIGO,
                    textAlign: 'center',
                    lineHeight: 1.25,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {urduTitle}
                </div>
              ) : (
                <div style={{ fontSize: '14.5px', fontWeight: 800, textAlign: 'center', textTransform: 'uppercase', color: REF_INDIGO }}>
                  {clinicTitle}
                </div>
              )}

              {urduAddressPill ? (
                <div
                  dir="rtl"
                  lang="ur"
                  style={{
                    marginTop: '5px',
                    backgroundColor: REF_INDIGO,
                    color: '#FFFFFF',
                    borderRadius: '4.5px',
                    padding: '3.5px 6px',
                    fontFamily: FONT_URDU_HEADLINE,
                    fontSize: '8.2px',
                    fontWeight: 700,
                    lineHeight: 1.35,
                    textAlign: 'center',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {urduAddressPill}
                </div>
              ) : (
                <div style={{ marginTop: '4px', fontSize: '9px', fontWeight: 600, textAlign: 'center', color: '#484180' }}>
                  {clinicTitle}
                </div>
              )}
            </div>

            {/* Right KR Circular Ring Seal + Stacked Doctor Supervision Text */}
            <div style={{ width: '64px', flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: '0px' }}>
              <KRSeal monogram={monogram} color={REF_INDIGO} size={50} />
              {(urduSubTop || urduSubBottom) && (
                <div
                  dir="rtl"
                  lang="ur"
                  style={{
                    marginTop: '2px',
                    textAlign: 'center',
                    color: REF_INDIGO,
                    fontFamily: FONT_URDU_NASTALIQ,
                    lineHeight: 1.15,
                  }}
                >
                  <div style={{ fontSize: '10.5px', fontWeight: 700 }}>{urduSubTop}</div>
                  <div style={{ fontSize: '8.2px', fontWeight: 700 }}>{urduSubBottom}</div>
                </div>
              )}
            </div>
          </div>

          {/* DEMOGRAPHIC SECTION (y ≈ 18.2% .. 25.8%) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', padding: '4px 0 6px 0', fontSize: '9.8px', flexShrink: 0 }}>
            <div style={{ display: 'flex', gap: '8px' }}>
              {renderRefField('Patient Name:', patient.full_name, '0 0 49%')}
              {renderRefField('S/o,D/o,W/o.', patient.guardian_name, '1')}
            </div>
            <div style={{ display: 'flex', gap: '7px' }}>
              {renderRefField('No. of Visit.', encounter.visit_number ? String(encounter.visit_number) : '', '0 0 22%', 'center')}
              {renderRefField('Time.', encounter.visit_time, '0 0 21%')}
              {renderRefField('Date/s.', encounter.visit_date, '0 0 26%')}
              {renderRefField('Sr.No.', encounter.serial_number || patient.mrn, '1')}
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              {renderRefField('Address.', patient.address, '0 0 42%')}
              {renderRefField('Contact No.', patient.phone, '1')}
            </div>
          </div>

          {/* CLINICAL BODY TWO-COLUMN SPLIT (23.2% Left : 76.8% Right => Divider at ~25.3% pad width) */}
          <div style={{ flex: 1, minHeight: 0, display: 'flex', paddingTop: '2px', paddingBottom: '4px' }}>
            {/* Left Observations Column */}
            <div
              style={{
                width: '23.2%',
                flexShrink: 0,
                borderRight: `1.5px solid ${REF_INDIGO}`,
                paddingRight: '7px',
                paddingTop: '4px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                fontSize: '9.4px',
              }}
            >
              {leftObsItems.map((item) => (
                <div key={item.label} style={{ minHeight: `${item.minPx}px` }}>
                  <div style={{ fontWeight: 700, color: REF_INDIGO }}>{item.label}</div>
                  {item.val ? (
                    <div style={{ color: '#0f172a', fontWeight: 500, fontSize: '8.8px', lineHeight: 1.25, marginTop: '2px', wordBreak: 'break-word' }}>
                      {item.val}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>

            {/* Right Prescription Column + Centered KR Split-Ring Watermark */}
            <div
              style={{
                flex: 1,
                minWidth: 0,
                paddingLeft: '8px',
                paddingTop: '4px',
                position: 'relative',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <div style={{ display: 'flex', gap: '6px', fontSize: '9.8px', paddingBottom: '6px' }}>
                {renderRefField('Age.', patient.age, '0 0 30%')}
                {renderRefField('Gender.', patient.gender, '0 0 30%')}
                {renderRefField('Weight. (kg).', clinical.weight, '1')}
              </div>

              <div style={{ display: 'flex', fontSize: '9.8px', paddingBottom: '8px' }}>
                {renderRefField('Provisional/Diagnosis.', clinical.provisional_diagnosis, '1')}
              </div>

              <div style={{ flex: 1, position: 'relative', paddingTop: '2px' }}>
                <RxMark color={REF_INDIGO} size={28} />
                <div
                  style={{
                    position: 'absolute',
                    left: '44%',
                    top: '48%',
                    transform: 'translate(-50%, -50%)',
                    pointerEvents: 'none',
                  }}
                >
                  <KRSeal monogram={monogram} color={REF_INDIGO} size={156} watermark />
                </div>
              </div>
            </div>
          </div>

          {/* FOOTER BLOCK (y ≈ 92.6% .. 98.5%) */}
          <div style={{ borderTop: `1.5px solid ${REF_INDIGO}`, paddingTop: '4px', flexShrink: 0 }}>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '6px' }}>
              {/* Left Footer: Phone Box above NOT VALID FOR COURT */}
              <div style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '2px' }}>
                {phoneLine && (
                  <div
                    style={{
                      border: `1px solid ${REF_INDIGO}`,
                      padding: '1.5px 4px',
                      fontFamily: FONT_SLIP_CONDENSED,
                      fontWeight: 700,
                      fontSize: '8.3px',
                      lineHeight: 1.05,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {phoneLine}
                  </div>
                )}
                <div
                  style={{
                    fontFamily: FONT_SLIP_COURT,
                    fontSize: '15.2px',
                    lineHeight: 1.0,
                    letterSpacing: '0.2px',
                    textTransform: 'uppercase',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {disclaimerText}
                </div>
              </div>

              {/* Right Footer: Single-line Nastaliq tagline above Bold Urdu Specialties */}
              <div style={{ flex: 1, minWidth: 0, textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '1px' }}>
                {urduFooterTop && (
                  <div
                    dir="rtl"
                    lang="ur"
                    style={{
                      fontFamily: FONT_URDU_NASTALIQ,
                      fontSize: '8.7px',
                      fontWeight: 700,
                      color: REF_INDIGO,
                      lineHeight: 1.2,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {urduFooterTop}
                  </div>
                )}
                {urduFooterSpec ? (
                  <div
                    dir="rtl"
                    lang="ur"
                    style={{
                      fontFamily: FONT_URDU_HEADLINE,
                      fontSize: '12.2px',
                      fontWeight: 700,
                      color: REF_INDIGO,
                      lineHeight: 1.25,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {urduFooterSpec}
                  </div>
                ) : (
                  <div style={{ fontSize: '9px', fontWeight: 600, color: '#484180' }}>
                    {branding.tagline || clinicTitle}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
