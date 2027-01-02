'use client';
import { uiConfirm, uiToast } from "../../components/ConfirmDialogHost";

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
    AlertTriangle,
    Ban,
    Banknote,
    Building,
    Calendar,
    CalendarOff,
    Camera,
    Check,
    CheckCircle2,
    ChevronRight,
    DollarSign,
    Download,
    Edit,
    ExternalLink,
    Eye,
    FileDown,
    FileText,
    FolderOpen,
    History,
    IdCard,
    Layers,
    Mail,
    MapPin,
    PenTool,
    Phone,
    Plus,
    Power,
    Printer,
    QrCode,
    RefreshCw,
    Save,
    Search,
    ShieldCheck,
    Sliders,
    Sparkles,
    Trash2,
    TrendingDown,
    User,
    Users,
    X,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { API_BASE_URL, apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { hasAnyPermission } from '../../lib/permissions';
import { getClients, ID, Query, type Models } from '../../lib/appwrite';
import { uploadToCloudinary } from '../../lib/cloudinary';
import { drawLetterhead, stampDocumentFooter } from '../../lib/pdfLetterhead';
import { convertToWhiteBackgroundInBrowser } from '../../lib/whiteBgRemover';

// ─── Types ────────────────────────────────────────────────────────────────────
export type StaffDocument = {
  title: string;
  fileUrl: string;
  fileType?: string;
  uploadedAt?: string;
};

export type StaffMember = {
  $id: string;
  name: string;
  role?: string;
  email?: string;
  phone?: string;
  emergencyPhone?: string;
  department?: string;
  position?: string;
  employeeId?: string;
  description?: string;
  photoUrl?: string;
  originalPhotoUrl?: string;
  photoBgProcessed?: boolean;
  signatureUrl?: string;
  active: boolean;
  employmentStatus?: 'active' | 'suspended' | 'disabled';
  statusReason?: string;
  deactivatedAt?: string;
  deactivatedBy?: string;
  hireDate?: string;
  createdAt?: string;
  bankName?: string;
  bankCode?: string;
  paystackRecipientCode?: string;
  accountNumber?: string;
  accountName?: string;
  basicSalary?: number;
  allowances?: number;
  deductions?: number;
  deductionReason?: string;
  netSalary?: number;
  idCardLayout?: {
    photoX?: number;
    photoY?: number;
    photoScale?: number;
    signatureX?: number;
    signatureY?: number;
    signatureScale?: number;
  };
  documents?: StaffDocument[];
};

export type StaffLoanItem = {
  _id: string;
  staffId: any;
  name: string;
  employeeId: string;
  phone: string;
  email?: string;
  department?: string;
  position?: string;
  basicSalary: number;
  maxEligibleAmount: number;
  amountRequested: number;
  approvedAmount: number;
  repaymentMonths: number;
  monthlyDeduction: number;
  startDeductionMonth: string;
  repaymentSchedule?: Array<{
    month: string;
    installmentNumber: number;
    amount: number;
    status: 'scheduled' | 'deducted';
    deductedAt?: string;
  }>;
  paidAmount: number;
  remainingBalance: number;
  purpose: string;
  bankName?: string;
  accountNumber?: string;
  accountName?: string;
  guarantorName?: string;
  guarantorPhone?: string;
  status: 'pending' | 'approved' | 'disbursed' | 'repaid' | 'rejected';
  reviewNotes?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
};

export type StaffLeaveItem = {
  _id: string;
  staffId: any;
  name: string;
  employeeId: string;
  phone: string;
  email?: string;
  department?: string;
  position?: string;
  emergencyPhone?: string;
  leaveCategory: 'standard' | 'emergency';
  leaveType: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  requestMonth: string;
  reason: string;
  reliefStaffName?: string;
  reliefStaffPhone?: string;
  liveEvidence?: Array<{
    url: string;
    mediaType: 'image' | 'video';
    capturedLive: boolean;
    capturedAt?: string;
    latitude?: number;
    longitude?: number;
    caption?: string;
  }>;
  status: 'pending' | 'approved' | 'rejected';
  reviewNotes?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  attendanceSynced?: boolean;
  createdAt: string;
};

export type StaffSubmissionItem = {
  _id: string;
  name: string;
  phone: string;
  email?: string;
  department?: string;
  position?: string;
  employeeId?: string;
  photoUrl?: string;
  originalPhotoUrl?: string;
  photoBgProcessed?: boolean;
  bankName?: string;
  accountNumber?: string;
  accountName?: string;
  salary?: number;
  documents?: StaffDocument[];
  status: 'pending' | 'approved' | 'rejected';
  reviewNotes?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
  updatedAt: string;
};

export type MonthlyPayrollRecord = {
  _id?: string;
  staffId: string;
  month: string;
  staffName: string;
  phone?: string;
  department?: string;
  position?: string;
  employeeId?: string;
  bankName?: string;
  bankCode?: string;
  paystackRecipientCode?: string;
  accountNumber?: string;
  accountName?: string;
  basicSalary: number;
  allowances: number;
  deductions: number;
  loanDeduction?: number;
  loanId?: string;
  loanInstallmentLabel?: string;
  deductionReason?: string;
  netSalary: number;
  status: 'pending' | 'approved' | 'paid';
  paidAt?: string;
  notes?: string;
  transferReference?: string;
  transferCode?: string;
  transferStatus?:
    | 'not_initiated'
    | 'processing'
    | 'success'
    | 'failed'
    | 'reversed';
  transferFailureReason?: string;
};

const COLLECTION_KEY = 'STAFF_MEMBERS';
const DIRECTOR_SIG_KEY = '360_ceo_signature_url_v2';

const MONTHS_LIST = [
  { value: '01', name: 'January' },
  { value: '02', name: 'February' },
  { value: '03', name: 'March' },
  { value: '04', name: 'April' },
  { value: '05', name: 'May' },
  { value: '06', name: 'June' },
  { value: '07', name: 'July' },
  { value: '08', name: 'August' },
  { value: '09', name: 'September' },
  { value: '10', name: 'October' },
  { value: '11', name: 'November' },
  { value: '12', name: 'December' },
];

const YEARS_LIST = ['2024', '2025', '2026', '2027', '2028', '2029', '2030'];

// ─── Spinner ─────────────────────────────────────────────────────────────────
function Spinner({
  size = 14,
  color = '#fff',
}: {
  size?: number;
  color?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox='0 0 24 24'
      fill='none'
      stroke={color}
      strokeWidth={2.5}
      strokeLinecap='round'
      style={{ animation: 'spin360 0.7s linear infinite', flexShrink: 0 }}
    >
      <circle cx='12' cy='12' r='10' strokeOpacity={0.2} />
      <path d='M12 2a10 10 0 0 1 10 10' />
    </svg>
  );
}

// ─── LoaderButton ─────────────────────────────────────────────────────────────
function LoaderButton({
  loading,
  onClick,
  style,
  children,
  type = 'button',
  disabled,
  title,
}: {
  loading?: boolean;
  onClick?: () => void;
  style?: React.CSSProperties;
  children: React.ReactNode;
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  title?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={loading || disabled}
      title={title}
      style={{
        ...style,
        opacity: loading || disabled ? 0.68 : 1,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        cursor: loading || disabled ? 'not-allowed' : 'pointer',
      }}
    >
      {loading && (
        <Spinner size={13} color={(style?.color as string) || '#fff'} />
      )}
      {children}
    </button>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function StaffsPage() {
  const { user: currentUser } = useAuth();
  const canViewDirectory = hasAnyPermission(currentUser, 'staff:manage', 'staff:id_cards');
  const canViewSalaryBanking = hasAnyPermission(currentUser, 'staff:banking', 'payroll:manage');
  const canManagePayroll = hasAnyPermission(currentUser, 'payroll:manage');
  const canViewDocuments = hasAnyPermission(currentUser, 'staff:documents', 'staff:manage');
  const canViewSubmissions = hasAnyPermission(currentUser, 'staff:submissions', 'staff:manage');
  const canViewLoansLeaves = hasAnyPermission(currentUser, 'staff:requests');

  const allowedStaffTabs = useMemo(() => {
    const list: Array<'directory' | 'salary' | 'documents' | 'submissions' | 'loans' | 'leaves'> = [];
    if (canViewDirectory) list.push('directory');
    if (canViewSalaryBanking) list.push('salary');
    if (canViewDocuments) list.push('documents');
    if (canViewSubmissions) list.push('submissions');
    if (canViewLoansLeaves) {
      list.push('loans');
      list.push('leaves');
    }
    return list;
  }, [canViewDirectory, canViewSalaryBanking, canViewDocuments, canViewSubmissions, canViewLoansLeaves]);

  const [activeTab, setActiveTab] = useState<
    'directory' | 'salary' | 'documents' | 'submissions' | 'loans' | 'leaves'
  >('directory');

  useEffect(() => {
    if (allowedStaffTabs.length > 0 && !allowedStaffTabs.includes(activeTab)) {
      setActiveTab(allowedStaffTabs[0]);
    }
  }, [allowedStaffTabs, activeTab]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [staffStatusFilter, setStaffStatusFilter] = useState<
    'all' | 'active' | 'inactive'
  >('all');
  const [staffSearch, setStaffSearch] = useState('');
  const [docStaffSearch, setDocStaffSearch] = useState('');
  const [docFileSearch, setDocFileSearch] = useState('');
  const [togglingStatusId, setTogglingStatusId] = useState<string | null>(null);
  const [statusModalTarget, setStatusModalTarget] = useState<{
    member: StaffMember;
    nextStatus: 'suspended' | 'disabled';
  } | null>(null);
  const [statusReasonInput, setStatusReasonInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Staff Loans State
  const [loans, setLoans] = useState<StaffLoanItem[]>([]);
  const [pendingLoansCount, setPendingLoansCount] = useState(0);
  const [loadingLoans, setLoadingLoans] = useState(false);
  const [loanFilter, setLoanFilter] = useState<
    'pending' | 'all' | 'approved' | 'disbursed' | 'repaid' | 'rejected'
  >('pending');
  const [loanSearch, setLoanSearch] = useState('');
  const [reviewingLoan, setReviewingLoan] = useState<StaffLoanItem | null>(
    null,
  );
  const [loanApproveAmount, setLoanApproveAmount] = useState<number>(0);
  const [loanStartMonth, setLoanStartMonth] = useState<string>(
    `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`,
  );
  const [loanRejectReason, setLoanRejectReason] = useState('');
  const [showLoanRejectInput, setShowLoanRejectInput] = useState(false);
  const [loanActionLoading, setLoanActionLoading] = useState(false);

  // Staff Leaves State
  const [leaves, setLeaves] = useState<StaffLeaveItem[]>([]);
  const [pendingLeavesCount, setPendingLeavesCount] = useState(0);
  const [loadingLeaves, setLoadingLeaves] = useState(false);
  const [leaveFilter, setLeaveFilter] = useState<
    'pending' | 'all' | 'approved' | 'rejected'
  >('pending');
  const [leaveCategoryFilter, setLeaveCategoryFilter] = useState<
    'all' | 'standard' | 'emergency'
  >('all');
  const [leaveSearch, setLeaveSearch] = useState('');
  const [reviewingLeave, setReviewingLeave] = useState<StaffLeaveItem | null>(
    null,
  );
  const [leaveRejectReason, setLeaveRejectReason] = useState('');
  const [showLeaveRejectInput, setShowLeaveRejectInput] = useState(false);
  const [leaveActionLoading, setLeaveActionLoading] = useState(false);
  const [detectedLoansForMonth, setDetectedLoansForMonth] = useState<number>(0);

  // Staff Form Submissions State
  const [submissions, setSubmissions] = useState<StaffSubmissionItem[]>([]);
  const [pendingSubmissionsCount, setPendingSubmissionsCount] =
    useState<number>(0);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);
  const [submissionFilter, setSubmissionFilter] = useState<
    'all' | 'pending' | 'approved' | 'rejected'
  >('pending');
  const [submissionSearch, setSubmissionSearch] = useState('');
  const [reviewingSubmission, setReviewingSubmission] =
    useState<StaffSubmissionItem | null>(null);
  const [reviewActionLoading, setReviewActionLoading] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [showRejectInput, setShowRejectInput] = useState(false);

  // Form
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Partial<StaffMember>>({
    active: true,
    basicSalary: 0,
    allowances: 0,
    deductions: 0,
    netSalary: 0,
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [signatureFile, setSignatureFile] = useState<File | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  // Documents
  const [selectedStaffForDocs, setSelectedStaffForDocs] =
    useState<StaffMember | null>(null);
  const [docTitle, setDocTitle] = useState('');
  const [docFile, setDocFile] = useState<File | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState(false);

  // Card modal
  const [showCardModal, setShowCardModal] = useState(false);
  const [previewMembers, setPreviewMembers] = useState<StaffMember[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Row-level loading
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [whiteBgStaffId, setWhiteBgStaffId] = useState<string | null>(null);
  const [processingFormWhiteBg, setProcessingFormWhiteBg] = useState(false);
  const [processingSubmissionWhiteBg, setProcessingSubmissionWhiteBg] =
    useState(false);
  const [whiteBgStatusText, setWhiteBgStatusText] = useState('');

  // Director signature
  const [directorSigUrl, setDirectorSigUrl] = useState('');
  const [directorSigFile, setDirectorSigFile] = useState<File | null>(null);
  const [uploadingDirectorSig, setUploadingDirectorSig] = useState(false);
  const [showDirectorSigPanel, setShowDirectorSigPanel] = useState(false);

  // PDF
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [downloadingIds, setDownloadingIds] = useState<Set<string>>(new Set());
  const [downloadingCsv, setDownloadingCsv] = useState(false);
  const [downloadingPayrollPdf, setDownloadingPayrollPdf] = useState(false);

  // Monthly Salary System
  const today = new Date();
  const [selectedYear, setSelectedYear] = useState<string>(
    String(today.getFullYear()),
  );
  const [selectedMonth, setSelectedMonth] = useState<string>(
    String(today.getMonth() + 1).padStart(2, '0'),
  );
  const [salarySubTab, setSalarySubTab] = useState<'schedule' | 'history'>(
    'schedule',
  );
  const [monthlyRecords, setMonthlyRecords] = useState<MonthlyPayrollRecord[]>(
    [],
  );
  const [payrollHistory, setPayrollHistory] = useState<any[]>([]);
  const [expandedHistoryMonths, setExpandedHistoryMonths] = useState<
    Record<string, boolean>
  >({});
  const [historySearch, setHistorySearch] = useState('');
  const [historyStatusFilter, setHistoryStatusFilter] = useState<
    'all' | 'paid' | 'processing' | 'failed' | 'pending'
  >('all');
  const [loadingMonthlyPayroll, setLoadingMonthlyPayroll] = useState(false);
  const [savingMonthlyPayroll, setSavingMonthlyPayroll] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Monthly Record & Deduction Edit Modal
  const [editingMonthRecord, setEditingMonthRecord] =
    useState<MonthlyPayrollRecord | null>(null);
  const [editMonthBasic, setEditMonthBasic] = useState<number>(0);
  const [editMonthAllowances, setEditMonthAllowances] = useState<number>(0);
  const [editMonthDeduction, setEditMonthDeduction] = useState<number>(0);
  const [editMonthDeductionReason, setEditMonthDeductionReason] =
    useState<string>('');
  const [editMonthBankName, setEditMonthBankName] = useState<string>('');
  const [editMonthBankCode, setEditMonthBankCode] = useState<string>('');
  const [editMonthAccountNumber, setEditMonthAccountNumber] =
    useState<string>('');
  const [editMonthAccountName, setEditMonthAccountName] = useState<string>('');
  const [editMonthStatus, setEditMonthStatus] = useState<
    'pending' | 'approved' | 'paid'
  >('pending');
  const [editMonthEligible, setEditMonthEligible] = useState<boolean>(true);
  const [editMonthIneligibleReason, setEditMonthIneligibleReason] =
    useState<string>('');
  const [togglingEligibleId, setTogglingEligibleId] = useState<string | null>(
    null,
  );
  const [excludeMonthModalRecord, setExcludeMonthModalRecord] =
    useState<MonthlyPayrollRecord | null>(null);
  const [excludeMonthReasonInput, setExcludeMonthReasonInput] =
    useState<string>('');
  const [savingMonthRecord, setSavingMonthRecord] = useState(false);
  const [monthSearchFilter, setMonthSearchFilter] = useState<string>('');

  // Paystack Bulk Salary Payout State
  const [paystackBanks, setPaystackBanks] = useState<
    Array<{ name: string; code: string }>
  >([]);
  const [payoutStatus, setPayoutStatus] = useState<any | null>(null);
  const [loadingPayoutStatus, setLoadingPayoutStatus] = useState(false);
  const [syncingRecipients, setSyncingRecipients] = useState(false);
  const [disbursingPayroll, setDisbursingPayroll] = useState(false);
  const [retryingFailed, setRetryingFailed] = useState(false);
  const [showDisburseModal, setShowDisburseModal] = useState(false);
  const [disburseConfirmText, setDisburseConfirmText] = useState('');
  const [resolvingFormAccount, setResolvingFormAccount] = useState(false);
  const [resolvingMonthAccount, setResolvingMonthAccount] = useState(false);

  const cardRefs = useRef<{
    [id: string]: { front: HTMLDivElement | null; back: HTMLDivElement | null };
  }>({});

  const [cardLayout, setCardLayout] = useState({
    photoX: 0,
    photoY: 0,
    photoScale: 100,
    signatureX: 0,
    signatureY: 0,
    signatureScale: 100,
  });

  // ─── QR Code Base URL & Params Configuration ──────────────────────────────
  const [qrEnvPreset, setQrEnvPreset] = useState<
    'domain' | 'vercel' | 'localhost_admin' | 'localhost_webapp' | 'custom'
  >('domain');
  const [qrBaseUrl, setQrBaseUrl] = useState<string>(
    'https://www.360degreeglobalestate.org',
  );
  const [qrAttendPath, setQrAttendPath] =
    useState<string>('/attend/staff/{id}');
  const [qrVerifyPath, setQrVerifyPath] =
    useState<string>('/verify/staff/{id}');
  const [qrParamFlags, setQrParamFlags] = useState({
    empId: false,
    name: false,
    dept: false,
    role: false,
    phone: false,
    status: false,
  });
  const [qrCustomParams, setQrCustomParams] = useState<string>('');

  useEffect(() => {
    try {
      const savedConfig = localStorage.getItem('360_qr_url_config');
      if (savedConfig) {
        const parsed = JSON.parse(savedConfig);
        if (parsed.qrEnvPreset) {
          setQrEnvPreset(
            parsed.qrEnvPreset === 'vercel' ? 'domain' : parsed.qrEnvPreset,
          );
        }
        if (parsed.qrBaseUrl) {
          const isLegacy =
            parsed.qrBaseUrl.includes('360live-three.vercel.app') ||
            parsed.qrBaseUrl.includes('360degreeglobal.org');
          setQrBaseUrl(
            isLegacy
              ? 'https://www.360degreeglobalestate.org'
              : parsed.qrBaseUrl,
          );
        }
        if (parsed.qrAttendPath) setQrAttendPath(parsed.qrAttendPath);
        if (parsed.qrVerifyPath) setQrVerifyPath(parsed.qrVerifyPath);
        if (parsed.qrParamFlags)
          setQrParamFlags((prev) => ({ ...prev, ...parsed.qrParamFlags }));
        if (typeof parsed.qrCustomParams === 'string')
          setQrCustomParams(parsed.qrCustomParams);
      }
    } catch (_) {}
  }, []);

  const saveQrConfig = (
    updates: Partial<{
      qrEnvPreset:
        | 'domain'
        | 'vercel'
        | 'localhost_admin'
        | 'localhost_webapp'
        | 'custom';
      qrBaseUrl: string;
      qrAttendPath: string;
      qrVerifyPath: string;
      qrParamFlags: typeof qrParamFlags;
      qrCustomParams: string;
    }>,
  ) => {
    try {
      const next = {
        qrEnvPreset: updates.qrEnvPreset ?? qrEnvPreset,
        qrBaseUrl: updates.qrBaseUrl ?? qrBaseUrl,
        qrAttendPath: updates.qrAttendPath ?? qrAttendPath,
        qrVerifyPath: updates.qrVerifyPath ?? qrVerifyPath,
        qrParamFlags: updates.qrParamFlags ?? qrParamFlags,
        qrCustomParams: updates.qrCustomParams ?? qrCustomParams,
      };
      localStorage.setItem('360_qr_url_config', JSON.stringify(next));
    } catch (_) {}
  };

  const handleSelectQrPreset = (
    preset:
      | 'domain'
      | 'vercel'
      | 'localhost_admin'
      | 'localhost_webapp'
      | 'custom',
  ) => {
    setQrEnvPreset(preset);
    let nextBase = qrBaseUrl;
    if (preset === 'domain') {
      nextBase = 'https://www.360degreeglobalestate.org';
    } else if (preset === 'vercel') {
      nextBase = 'https://www.360degreeglobalestate.org';
    } else if (preset === 'localhost_admin') {
      nextBase =
        typeof window !== 'undefined' &&
        window.location.hostname === 'localhost'
          ? window.location.origin
          : 'http://localhost:3000';
    } else if (preset === 'localhost_webapp') {
      nextBase = 'http://localhost:5173';
    }
    setQrBaseUrl(nextBase);
    saveQrConfig({ qrEnvPreset: preset, qrBaseUrl: nextBase });
  };

  const buildStaffQrUrls = (member: StaffMember) => {
    const empId =
      member.employeeId || `360-${member.$id.slice(0, 6).toUpperCase()}`;
    const cleanBase = (qrBaseUrl || 'https://www.360degreeglobalestate.org')
      .trim()
      .replace(/\/+$/, '');

    const formatPath = (rawTemplate: string, fallbackPrefix: string) => {
      let p = (rawTemplate || fallbackPrefix).trim();
      if (!p.startsWith('/')) p = '/' + p;
      if (p.includes('{id}') || p.includes('{empId}')) {
        p = p
          .replace(/\{id\}/g, encodeURIComponent(member.$id))
          .replace(/\{empId\}/g, encodeURIComponent(empId));
      } else {
        p = p.replace(/\/+$/, '') + '/' + encodeURIComponent(member.$id);
      }
      return p;
    };

    const params = new URLSearchParams();
    if (qrParamFlags.empId) params.set('empId', empId);
    if (qrParamFlags.name && member.name) params.set('name', member.name);
    if (qrParamFlags.dept) params.set('dept', member.department || 'GENERAL');
    if (qrParamFlags.role)
      params.set('role', member.position || 'OFFICIAL STAFF');
    if (qrParamFlags.phone && member.phone) params.set('phone', member.phone);
    if (qrParamFlags.status)
      params.set('status', member.active ? 'ACTIVE' : 'INACTIVE');

    if (qrCustomParams.trim()) {
      const cleanedCustom = qrCustomParams.trim().replace(/^\?/, '');
      cleanedCustom.split('&').forEach((pair) => {
        const [k, ...rest] = pair.split('=');
        if (k && k.trim()) {
          params.set(k.trim(), rest.join('=').trim());
        }
      });
    }

    const qs = params.toString();
    const attendPathStr = formatPath(qrAttendPath, '/attend/staff/{id}');
    const verifyPathStr = formatPath(qrVerifyPath, '/verify/staff/{id}');

    const joinWithParams = (baseAndPath: string) => {
      if (!qs) return baseAndPath;
      return baseAndPath.includes('?')
        ? `${baseAndPath}&${qs}`
        : `${baseAndPath}?${qs}`;
    };

    return {
      empId,
      attendUrl: joinWithParams(`${cleanBase}${attendPathStr}`),
      verifyUrl: joinWithParams(`${cleanBase}${verifyPathStr}`),
    };
  };

  const clientBundle = useMemo(() => {
    try {
      return getClients();
    } catch (e: any) {
      setError(e.message);
      return null;
    }
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem(DIRECTOR_SIG_KEY);
    setDirectorSigUrl(saved || '/signatures/official_signature_dark.png?v=2');
  }, []);

  // Auto-clear alerts
  useEffect(() => {
    if (successMsg) {
      const t = setTimeout(() => setSuccessMsg(null), 4000);
      return () => clearTimeout(t);
    }
  }, [successMsg]);
  useEffect(() => {
    if (error) {
      const t = setTimeout(() => setError(null), 6000);
      return () => clearTimeout(t);
    }
  }, [error]);

  const fetchStaff = async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/api/staff?all=true');
      const rawList = Array.isArray(res)
        ? res
        : Array.isArray(res?.documents)
          ? res.documents
          : [];
      const normalized: StaffMember[] = rawList
        .map((doc: any) => ({
          ...doc,
          $id: doc._id || doc.$id,
          _id: doc._id || doc.$id,
          active: doc.active !== false,
        }))
        .sort((a: StaffMember, b: StaffMember) =>
          String(a.name || '').localeCompare(String(b.name || ''), undefined, {
            sensitivity: 'base',
          }),
        );
      setStaff(normalized);
      fetchMonthlyPayroll(selectedYear, selectedMonth, normalized);
      if (selectedStaffForDocs) {
        const updated = normalized.find(
          (s) => s.$id === selectedStaffForDocs.$id,
        );
        if (updated) setSelectedStaffForDocs(updated);
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStaff();
  }, [clientBundle]);

  const executeStaffStatusUpdate = async (
    member: StaffMember,
    nextStatus: 'active' | 'suspended' | 'disabled',
    reason = '',
  ) => {
    setTogglingStatusId(member.$id);
    setError(null);
    try {
      const res = await apiRequest(`/api/staff/${member.$id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          employmentStatus: nextStatus,
          active: nextStatus === 'active',
          reason: reason.trim(),
        }),
      });
      setSuccessMsg(
        res?.message ||
          `${member.name} has been ${nextStatus === 'active' ? 'activated' : nextStatus}.`,
      );
      setStatusModalTarget(null);
      setStatusReasonInput('');
      await fetchStaff();
    } catch (err: any) {
      setError('Status update failed: ' + err.message);
    } finally {
      setTogglingStatusId(null);
    }
  };

  const handleSetStaffStatus = async (
    member: StaffMember,
    nextStatus: 'active' | 'suspended' | 'disabled',
  ) => {
    if (nextStatus === 'active') {
      await executeStaffStatusUpdate(member, 'active', '');
      return;
    }
    setStatusReasonInput(member.statusReason || '');
    setStatusModalTarget({ member, nextStatus });
  };

  const handleToggleStaffStatus = async (member: StaffMember) => {
    const nextStatus = member.active ? 'disabled' : 'active';
    await handleSetStaffStatus(member, nextStatus);
  };

  // ─── Fetch Staff Loans ────────────────────────────────────────────────────
  const fetchLoans = async () => {
    setLoadingLoans(true);
    try {
      const res = await apiRequest(
        `/api/staff-requests/loans?status=${loanFilter}&search=${encodeURIComponent(loanSearch)}`,
      );
      if (res && res.success) {
        setLoans(res.loans || []);
        if (typeof res.pendingCount === 'number')
          setPendingLoansCount(res.pendingCount);
      }
    } catch (err: any) {
      console.warn('Could not fetch staff loans:', err);
    } finally {
      setLoadingLoans(false);
    }
  };

  useEffect(() => {
    fetchLoans();
  }, [loanFilter, loanSearch]);

  const handleApproveLoan = async (
    loan: StaffLoanItem,
    markDisbursed = false,
  ) => {
    setLoanActionLoading(true);
    try {
      const res = await apiRequest(
        `/api/staff-requests/loans/${loan._id}/approve`,
        {
          method: 'POST',
          body: JSON.stringify({
            approvedAmount: loanApproveAmount || loan.amountRequested,
            startDeductionMonth: loanStartMonth,
            markDisbursed,
          }),
        },
      );
      if (res && res.success) {
        setSuccessMsg(res.message || 'Loan approved and synced with payroll!');
        setReviewingLoan(null);
        await fetchLoans();
        await fetchMonthlyPayroll();
      } else {
        throw new Error(res?.message || 'Failed to approve loan');
      }
    } catch (err: any) {
      setError('Loan approval failed: ' + err.message);
    } finally {
      setLoanActionLoading(false);
    }
  };

  const handleRejectLoan = async (loanId: string) => {
    setLoanActionLoading(true);
    try {
      const res = await apiRequest(
        `/api/staff-requests/loans/${loanId}/reject`,
        {
          method: 'POST',
          body: JSON.stringify({
            reason: loanRejectReason || 'Rejected by Management',
          }),
        },
      );
      if (res && res.success) {
        setSuccessMsg('Loan request rejected.');
        setReviewingLoan(null);
        setShowLoanRejectInput(false);
        setLoanRejectReason('');
        await fetchLoans();
      }
    } catch (err: any) {
      setError('Loan rejection failed: ' + err.message);
    } finally {
      setLoanActionLoading(false);
    }
  };

  const handleUpdateLoanStatus = async (
    loanId: string,
    status: 'disbursed' | 'repaid',
  ) => {
    setLoanActionLoading(true);
    try {
      const res = await apiRequest(
        `/api/staff-requests/loans/${loanId}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        },
      );
      if (res && res.success) {
        setSuccessMsg(res.message || `Loan marked as ${status}.`);
        setReviewingLoan(null);
        await fetchLoans();
        await fetchMonthlyPayroll();
      }
    } catch (err: any) {
      setError('Failed to update loan status: ' + err.message);
    } finally {
      setLoanActionLoading(false);
    }
  };

  const handleDeleteLoan = async (loanId: string) => {
    if (!await uiConfirm('Permanently delete this loan record?')) return;
    try {
      await apiRequest(`/api/staff-requests/loans/${loanId}`, {
        method: 'DELETE',
      });
      setSuccessMsg('Loan record deleted.');
      if (reviewingLoan?._id === loanId) setReviewingLoan(null);
      await fetchLoans();
    } catch (err: any) {
      setError('Delete failed: ' + err.message);
    }
  };

  // ─── Fetch Staff Leaves ───────────────────────────────────────────────────
  const fetchLeaves = async () => {
    setLoadingLeaves(true);
    try {
      const res = await apiRequest(
        `/api/staff-requests/leaves?status=${leaveFilter}&category=${leaveCategoryFilter}&search=${encodeURIComponent(leaveSearch)}`,
      );
      if (res && res.success) {
        setLeaves(res.leaves || []);
        if (typeof res.pendingCount === 'number')
          setPendingLeavesCount(res.pendingCount);
      }
    } catch (err: any) {
      console.warn('Could not fetch staff leaves:', err);
    } finally {
      setLoadingLeaves(false);
    }
  };

  useEffect(() => {
    fetchLeaves();
  }, [leaveFilter, leaveCategoryFilter, leaveSearch]);

  const handleApproveLeave = async (leaveId: string) => {
    setLeaveActionLoading(true);
    try {
      const res = await apiRequest(
        `/api/staff-requests/leaves/${leaveId}/approve`,
        {
          method: 'POST',
          body: JSON.stringify({ syncAttendance: true }),
        },
      );
      if (res && res.success) {
        setSuccessMsg(
          res.message || 'Leave approved and synced to Attendance!',
        );
        setReviewingLeave(null);
        await fetchLeaves();
      }
    } catch (err: any) {
      setError('Leave approval failed: ' + err.message);
    } finally {
      setLeaveActionLoading(false);
    }
  };

  const handleRejectLeave = async (leaveId: string) => {
    setLeaveActionLoading(true);
    try {
      const res = await apiRequest(
        `/api/staff-requests/leaves/${leaveId}/reject`,
        {
          method: 'POST',
          body: JSON.stringify({
            reason: leaveRejectReason || 'Rejected by Management',
          }),
        },
      );
      if (res && res.success) {
        setSuccessMsg('Leave request rejected.');
        setReviewingLeave(null);
        setShowLeaveRejectInput(false);
        setLeaveRejectReason('');
        await fetchLeaves();
      }
    } catch (err: any) {
      setError('Leave rejection failed: ' + err.message);
    } finally {
      setLeaveActionLoading(false);
    }
  };

  const handleDeleteLeave = async (leaveId: string) => {
    if (!await uiConfirm('Permanently delete this leave record?')) return;
    try {
      await apiRequest(`/api/staff-requests/leaves/${leaveId}`, {
        method: 'DELETE',
      });
      setSuccessMsg('Leave record deleted.');
      if (reviewingLeave?._id === leaveId) setReviewingLeave(null);
      await fetchLeaves();
    } catch (err: any) {
      setError('Delete failed: ' + err.message);
    }
  };

  // ─── Fetch Staff Form Submissions ─────────────────────────────────────────
  const fetchSubmissions = async () => {
    setLoadingSubmissions(true);
    try {
      const res = await apiRequest(
        `/api/staff-submissions?status=${submissionFilter}&search=${encodeURIComponent(submissionSearch)}`,
      );
      if (res && res.success) {
        setSubmissions(res.submissions || []);
        if (typeof res.pendingCount === 'number') {
          setPendingSubmissionsCount(res.pendingCount);
        }
      }
    } catch (err: any) {
      console.warn('Could not fetch staff submissions:', err);
    } finally {
      setLoadingSubmissions(false);
    }
  };

  useEffect(() => {
    fetchSubmissions();
  }, [submissionFilter, submissionSearch]);

  const handleApproveSubmission = async (subId: string) => {
    try {
      setReviewActionLoading(true);
      const res = await apiRequest(`/api/staff-submissions/${subId}/approve`, {
        method: 'POST',
      });
      if (res && res.success) {
        setSuccessMsg(
          res.message || 'Staff member approved and saved to records!',
        );
        setReviewingSubmission(null);
        await fetchSubmissions();
        await fetchStaff();
      } else {
        throw new Error(res?.message || 'Failed to approve submission');
      }
    } catch (err: any) {
      setError('Approval failed: ' + err.message);
    } finally {
      setReviewActionLoading(false);
    }
  };

  const handleRejectSubmission = async (subId: string) => {
    try {
      setReviewActionLoading(true);
      const res = await apiRequest(`/api/staff-submissions/${subId}/reject`, {
        method: 'POST',
        body: JSON.stringify({ reason: rejectReason || 'Rejected by Admin' }),
      });
      if (res && res.success) {
        setSuccessMsg('Submission marked as rejected.');
        setReviewingSubmission(null);
        setShowRejectInput(false);
        setRejectReason('');
        await fetchSubmissions();
      } else {
        throw new Error(res?.message || 'Failed to reject submission');
      }
    } catch (err: any) {
      setError('Rejection failed: ' + err.message);
    } finally {
      setReviewActionLoading(false);
    }
  };

  const handleDeleteSubmission = async (subId: string) => {
    if (
      !await uiConfirm('Are you sure you want to permanently delete this submission?')
    )
      return;
    try {
      await apiRequest(`/api/staff-submissions/${subId}`, { method: 'DELETE' });
      setSuccessMsg('Submission deleted.');
      if (reviewingSubmission?._id === subId) setReviewingSubmission(null);
      await fetchSubmissions();
    } catch (err: any) {
      setError('Delete failed: ' + err.message);
    }
  };

  // ─── Local Browser AI White-Background Passport Photo Handlers (@imgly/background-removal) ───
  const getAdminAuthToken = () =>
    typeof window !== 'undefined' ? localStorage.getItem('admin_jwt') : null;

  const handleMakeStaffWhiteBg = async (member: StaffMember) => {
    const sourceUrl = member.originalPhotoUrl || member.photoUrl;
    if (!sourceUrl) {
      setError(`${member.name} does not have a profile photo yet.`);
      return;
    }
    setWhiteBgStaffId(member.$id);
    setWhiteBgStatusText('Preparing photo...');
    setError(null);
    try {
      const processed = await convertToWhiteBackgroundInBrowser(sourceUrl, {
        apiBaseUrl: API_BASE_URL,
        authToken: getAdminAuthToken(),
        fileName: `${member.employeeId || member.name || 'staff'}_whitebg.jpg`,
        onProgress: (label) => setWhiteBgStatusText(label),
      });

      setWhiteBgStatusText('Saving studio photo...');
      const res = await apiRequest(
        `/api/staff/${member.$id}/white-background`,
        {
          method: 'POST',
          body: JSON.stringify({
            photoUrl: sourceUrl,
            imageBase64: processed.dataUrl,
          }),
        },
      );
      if (res?.photoUrl) {
        setStaff((prev) =>
          prev.map((s) =>
            s.$id === member.$id
              ? {
                  ...s,
                  photoUrl: res.photoUrl,
                  originalPhotoUrl:
                    res.originalPhotoUrl || s.originalPhotoUrl || s.photoUrl,
                  photoBgProcessed: true,
                }
              : s,
          ),
        );
        if (editingId === member.$id) {
          setForm((prev) => ({
            ...prev,
            photoUrl: res.photoUrl,
            originalPhotoUrl:
              res.originalPhotoUrl || prev.originalPhotoUrl || prev.photoUrl,
            photoBgProcessed: true,
          }));
        }
        setSuccessMsg(
          `✨ Updated ${member.name}'s photo with a pure white studio background!`,
        );
      }
    } catch (err: any) {
      setError('White-background removal failed: ' + err.message);
    } finally {
      setWhiteBgStaffId(null);
      setWhiteBgStatusText('');
    }
  };

  const handleMakeFormPhotoWhiteBg = async () => {
    setProcessingFormWhiteBg(true);
    setWhiteBgStatusText('Preparing photo...');
    setError(null);
    try {
      const localFile = imageFile;
      let sourceUrl = form.originalPhotoUrl || form.photoUrl || '';
      if (!localFile && !sourceUrl) {
        setError('Please upload or select a staff photo first.');
        return;
      }

      // Run free local AI background removal directly in browser
      const processed = await convertToWhiteBackgroundInBrowser(
        localFile || sourceUrl,
        {
          apiBaseUrl: API_BASE_URL,
          authToken: getAdminAuthToken(),
          fileName: `${form.name || 'staff'}_whitebg.jpg`,
          onProgress: (label) => setWhiteBgStatusText(label),
        },
      );

      // Preserve the original uploaded photo on Cloudinary so Admin can revert anytime
      if (localFile) {
        setWhiteBgStatusText('Uploading original photo...');
        sourceUrl = await uploadToCloudinary(localFile, 'staff_photos');
        setImageFile(null);
      }

      setWhiteBgStatusText('Saving studio photo...');
      const endpoint = editingId
        ? `/api/staff/${editingId}/white-background`
        : '/api/staff/process-photo-white-bg';

      const res = await apiRequest(endpoint, {
        method: 'POST',
        body: JSON.stringify({
          photoUrl: sourceUrl,
          imageBase64: processed.dataUrl,
          staffName: form.name || 'staff',
        }),
      });

      if (res?.photoUrl) {
        setForm((prev) => ({
          ...prev,
          photoUrl: res.photoUrl,
          originalPhotoUrl: res.originalPhotoUrl || sourceUrl,
          photoBgProcessed: true,
        }));
        if (editingId) {
          setStaff((prev) =>
            prev.map((s) =>
              s.$id === editingId
                ? {
                    ...s,
                    photoUrl: res.photoUrl,
                    originalPhotoUrl: res.originalPhotoUrl || sourceUrl,
                    photoBgProcessed: true,
                  }
                : s,
            ),
          );
        }
        setSuccessMsg('✨ Studio white background applied!');
      }
    } catch (err: any) {
      setError('White Background error: ' + err.message);
    } finally {
      setProcessingFormWhiteBg(false);
      setWhiteBgStatusText('');
    }
  };

  const handleRevertFormPhoto = async () => {
    if (!form.originalPhotoUrl) return;
    if (editingId) {
      try {
        const res = await apiRequest(`/api/staff/${editingId}/revert-photo`, {
          method: 'POST',
        });
        setForm((prev) => ({
          ...prev,
          photoUrl: res.photoUrl || prev.originalPhotoUrl,
          photoBgProcessed: false,
        }));
        await fetchStaff();
        setSuccessMsg('Restored original profile photo.');
        return;
      } catch (err: any) {
        setError('Revert failed: ' + err.message);
        return;
      }
    }
    setForm((prev) => ({
      ...prev,
      photoUrl: prev.originalPhotoUrl,
      photoBgProcessed: false,
    }));
  };

  const handleMakeSubmissionWhiteBg = async (sub: StaffSubmissionItem) => {
    const sourceUrl = sub.originalPhotoUrl || sub.photoUrl;
    if (!sourceUrl) {
      setError('This submission has no passport photo.');
      return;
    }
    setProcessingSubmissionWhiteBg(true);
    setWhiteBgStatusText('Preparing photo...');
    setError(null);
    try {
      const processed = await convertToWhiteBackgroundInBrowser(sourceUrl, {
        apiBaseUrl: API_BASE_URL,
        authToken: getAdminAuthToken(),
        fileName: `${sub.name || 'submission'}_whitebg.jpg`,
        onProgress: (label) => setWhiteBgStatusText(label),
      });

      setWhiteBgStatusText('Saving studio photo...');
      const res = await apiRequest(
        `/api/staff-submissions/${sub._id}/white-background`,
        {
          method: 'POST',
          body: JSON.stringify({
            imageBase64: processed.dataUrl,
          }),
        },
      );
      if (res?.photoUrl) {
        const updatedSub: StaffSubmissionItem = {
          ...sub,
          photoUrl: res.photoUrl,
          originalPhotoUrl:
            res.originalPhotoUrl || sub.originalPhotoUrl || sub.photoUrl,
          photoBgProcessed: true,
        };
        setReviewingSubmission(updatedSub);
        setSubmissions((prev) =>
          prev.map((item) => (item._id === sub._id ? updatedSub : item)),
        );
        setSuccessMsg(
          `✨ Applied white background to ${sub.name}'s passport photo!`,
        );
      }
    } catch (err: any) {
      setError('White Background error: ' + err.message);
    } finally {
      setProcessingSubmissionWhiteBg(false);
      setWhiteBgStatusText('');
    }
  };

  // ─── Fetch Monthly Payroll Records (Merged with Active Staff Roster + Auto Loan Detection) ───
  const fetchMonthlyPayroll = async (
    year = selectedYear,
    month = selectedMonth,
    currentStaff = staff,
  ) => {
    const monthKey = `${year}-${month}`;
    setLoadingMonthlyPayroll(true);
    try {
      const res = await apiRequest(`/api/payroll?month=${monthKey}`);
      const savedList: MonthlyPayrollRecord[] =
        res && Array.isArray(res.records) ? res.records : [];
      const activeLoanMap: Record<string, any> =
        res && res.activeLoanDeductions ? res.activeLoanDeductions : {};
      setDetectedLoansForMonth(Object.keys(activeLoanMap).length);

      const savedMap = new Map<string, MonthlyPayrollRecord>();
      savedList.forEach((r) => {
        if (r.staffId) savedMap.set(String(r.staffId), r);
      });

      // Only auto-seed ACTIVE staff into new monthly schedules; inactive staff still appear if they have a saved record
      const fullRoster = currentStaff.length > 0 ? currentStaff : staff;
      const activeRoster = fullRoster.filter((s) => s.active !== false);

      const combined: MonthlyPayrollRecord[] = activeRoster.map((s) => {
        const saved = savedMap.get(String(s.$id));
        const loanInfo = activeLoanMap[String(s.$id)];
        if (saved) {
          return {
            ...saved,
            staffName: saved.staffName || s.name,
            phone: saved.phone || s.phone,
            department: saved.department || s.department,
            position: saved.position || s.position,
            employeeId: saved.employeeId || s.employeeId,
            bankName: saved.bankName || s.bankName,
            bankCode: saved.bankCode || s.bankCode,
            paystackRecipientCode:
              saved.paystackRecipientCode || s.paystackRecipientCode,
            accountNumber: saved.accountNumber || s.accountNumber,
            accountName: saved.accountName || s.accountName || s.name,
            loanId: saved.loanId || loanInfo?.loanId || '',
            loanDeduction: saved.loanDeduction || loanInfo?.amount || 0,
            loanInstallmentLabel:
              saved.loanInstallmentLabel || loanInfo?.label || '',
          };
        }
        // Staff member hasn't been individually modified for this month: seed base pay + auto-detected loan deduction
        const basic = Number(s.basicSalary) || 0;
        const allow = Number(s.allowances) || 0;
        const gross = basic + allow;
        const loanExceedsSalary = Boolean(
          loanInfo &&
            gross > 0 &&
            ((Number(loanInfo.remainingBalance) || 0) >= gross ||
              (Number(loanInfo.amount) || 0) >= gross),
        );
        const loanDed = loanExceedsSalary
          ? Math.min(Number(loanInfo.remainingBalance) || gross, gross)
          : loanInfo?.hasScheduledForMonth && (Number(loanInfo.amount) || 0) > 0
            ? Math.min(
                Number(loanInfo.remainingBalance) || Number(loanInfo.amount),
                Number(loanInfo.amount) || 0,
              )
            : (Number(loanInfo?.remainingBalance) || 0) > 0
              ? Math.min(Number(loanInfo.remainingBalance) || 0, gross)
              : 0;
        const net = loanExceedsSalary ? 0 : Math.max(0, gross - loanDed);
        return {
          staffId: s.$id,
          month: monthKey,
          staffName: s.name,
          phone: s.phone || '',
          department: s.department,
          position: s.position,
          employeeId: s.employeeId,
          bankName: s.bankName,
          bankCode: s.bankCode,
          paystackRecipientCode: s.paystackRecipientCode,
          accountNumber: s.accountNumber,
          accountName: s.accountName || s.name,
          basicSalary: basic,
          allowances: allow,
          deductions: loanExceedsSalary ? gross : loanDed,
          loanDeduction: loanDed,
          loanId: loanInfo?.loanId || '',
          loanInstallmentLabel: loanExceedsSalary
            ? 'Loan Exceeds Salary · Full Salary Applied'
            : loanInfo?.label || '',
          deductionReason: loanExceedsSalary
            ? 'Loan Exceeds Salary · Full Salary Applied'
            : loanInfo?.label || '',
          netSalary: net,
          ...(loanExceedsSalary
            ? {
                salaryEligible: false,
                ineligibleReason: `Loan exceeds salary (₦${(Number(loanInfo.remainingBalance) || 0).toLocaleString()} balance) — full salary (₦${loanDed.toLocaleString()}) deducted`,
              }
            : { salaryEligible: true, ineligibleReason: '' }),
          status: 'pending',
        } as any;
      });

      // Append any historical saved records in MongoDB (e.g. for staff who were later disabled)
      savedList.forEach((r) => {
        if (!combined.some((c) => String(c.staffId) === String(r.staffId))) {
          combined.push(r);
        }
      });

      setMonthlyRecords(combined);
    } catch (err: any) {
      console.warn('Payroll fetch notice:', err.message);
      const roster = (currentStaff.length > 0 ? currentStaff : staff).filter(
        (s) => s.active !== false,
      );
      const defaultRecords: MonthlyPayrollRecord[] = roster.map((s) => ({
        staffId: s.$id,
        month: monthKey,
        staffName: s.name,
        phone: s.phone || '',
        department: s.department,
        position: s.position,
        employeeId: s.employeeId,
        bankName: s.bankName,
        accountNumber: s.accountNumber,
        accountName: s.accountName || s.name,
        basicSalary: Number(s.basicSalary) || 0,
        allowances: Number(s.allowances) || 0,
        deductions: 0,
        deductionReason: '',
        netSalary: Math.max(
          0,
          (Number(s.basicSalary) || 0) + (Number(s.allowances) || 0),
        ),
        status: 'pending',
      }));
      setMonthlyRecords(defaultRecords);
    } finally {
      setLoadingMonthlyPayroll(false);
    }
  };

  // Fetch history archive
  const fetchPayrollHistory = async () => {
    setLoadingHistory(true);
    try {
      const res = await apiRequest('/api/payroll/history');
      if (Array.isArray(res)) {
        setPayrollHistory(res);
      }
    } catch (err: any) {
      console.warn('Payroll history notice:', err.message);
    } finally {
      setLoadingHistory(false);
    }
  };

  // Fetch Paystack bank list once
  const fetchPaystackBanks = async () => {
    if (paystackBanks.length > 0) return;
    try {
      const res = await apiRequest('/api/payments/banks');
      if (Array.isArray(res?.banks)) {
        setPaystackBanks(res.banks);
      }
    } catch (err: any) {
      console.warn('Could not load Paystack banks list:', err.message);
    }
  };

  // Fetch Paystack 25th-of-month payout status for selected month
  const fetchPayoutStatus = async (
    year = selectedYear,
    month = selectedMonth,
  ) => {
    const monthKey = `${year}-${month}`;
    setLoadingPayoutStatus(true);
    try {
      const res = await apiRequest(
        `/api/payroll/payout-status?month=${monthKey}`,
      );
      setPayoutStatus(res);
    } catch (err: any) {
      console.warn('Payout status notice:', err.message);
      setPayoutStatus(null);
    } finally {
      setLoadingPayoutStatus(false);
    }
  };

  // Verify Nigerian bank account via Paystack NUBAN resolver
  const handleResolveBankAccount = async (
    accountNumber: string,
    bankCode: string,
    target: 'form' | 'month',
  ) => {
    const clean = String(accountNumber || '').replace(/\D/g, '');
    if (clean.length !== 10 || !bankCode) {
      setError(
        'Please select a bank and enter a valid 10-digit account number first.',
      );
      return;
    }
    if (target === 'form') setResolvingFormAccount(true);
    else setResolvingMonthAccount(true);
    setError(null);
    try {
      const res = await apiRequest(
        `/api/payments/resolve-account?accountNumber=${encodeURIComponent(clean)}&bankCode=${encodeURIComponent(bankCode)}`,
      );
      if (res?.accountName) {
        if (target === 'form') {
          setForm((prev) => ({
            ...prev,
            accountName: res.accountName,
            accountNumber: clean,
          }));
        } else {
          setEditMonthAccountName(res.accountName);
          setEditMonthAccountNumber(clean);
        }
        setSuccessMsg(`Account verified: ${res.accountName}`);
      }
    } catch (err: any) {
      setError('Account verification failed: ' + err.message);
    } finally {
      if (target === 'form') setResolvingFormAccount(false);
      else setResolvingMonthAccount(false);
    }
  };

  // Pre-sync Paystack transfer recipients for all staff in selected month
  const handleSyncPaystackRecipients = async () => {
    const monthKey = `${selectedYear}-${selectedMonth}`;
    setSyncingRecipients(true);
    setError(null);
    try {
      const res = await apiRequest('/api/payroll/paystack/sync-recipients', {
        method: 'POST',
        body: JSON.stringify({ month: monthKey }),
      });
      setSuccessMsg(res.message || 'Bank recipients synced with Paystack!');
      await Promise.all([
        fetchMonthlyPayroll(selectedYear, selectedMonth),
        fetchPayoutStatus(selectedYear, selectedMonth),
      ]);
    } catch (err: any) {
      setError('Recipient sync failed: ' + err.message);
    } finally {
      setSyncingRecipients(false);
    }
  };

  // Disburse ALL eligible staff salaries via Paystack (available anytime)
  const handleDisburseSalaries = async () => {
    if (disburseConfirmText.trim().toUpperCase() !== 'CONFIRM') {
      setError(
        'Please type "CONFIRM" in the box to authorize bulk Paystack disbursement.',
      );
      return;
    }
    const monthKey = `${selectedYear}-${selectedMonth}`;
    setDisbursingPayroll(true);
    setError(null);
    try {
      const res = await apiRequest('/api/payroll/paystack/disburse', {
        method: 'POST',
        body: JSON.stringify({ month: monthKey }),
      });
      setSuccessMsg(
        res.message || 'Bulk salary disbursement initiated via Paystack!',
      );
      setShowDisburseModal(false);
      setDisburseConfirmText('');
      await Promise.all([
        fetchMonthlyPayroll(selectedYear, selectedMonth),
        fetchPayoutStatus(selectedYear, selectedMonth),
        fetchPayrollHistory(),
      ]);
    } catch (err: any) {
      setError('Bulk salary disbursement failed: ' + err.message);
    } finally {
      setDisbursingPayroll(false);
    }
  };

  // Retry failed Paystack salary transfers for selected month
  const handleRetryFailedTransfers = async () => {
    const monthKey = `${selectedYear}-${selectedMonth}`;
    setRetryingFailed(true);
    setError(null);
    try {
      const res = await apiRequest('/api/payroll/paystack/retry-failed', {
        method: 'POST',
        body: JSON.stringify({ month: monthKey }),
      });
      setSuccessMsg(
        res.message || 'Retried failed salary transfers via Paystack!',
      );
      await Promise.all([
        fetchMonthlyPayroll(selectedYear, selectedMonth),
        fetchPayoutStatus(selectedYear, selectedMonth),
      ]);
    } catch (err: any) {
      setError('Retry failed transfers error: ' + err.message);
    } finally {
      setRetryingFailed(false);
    }
  };

  // Trigger monthly fetch when month/year changes or when activeTab switches to salary
  useEffect(() => {
    if (activeTab === 'salary') {
      fetchPaystackBanks();
      fetchMonthlyPayroll(selectedYear, selectedMonth);
      fetchPayoutStatus(selectedYear, selectedMonth);
      fetchPayrollHistory();
    }
  }, [activeTab, selectedYear, selectedMonth, staff.length]);

  useEffect(() => {
    if (showForm) {
      fetchPaystackBanks();
    }
  }, [showForm]);

  const handleSalaryChange = (
    field: 'basicSalary' | 'allowances' | 'deductions',
    val: number,
  ) => {
    const updated = { ...form, [field]: val };
    const basic =
      Number(field === 'basicSalary' ? val : updated.basicSalary) || 0;
    const allow =
      Number(field === 'allowances' ? val : updated.allowances) || 0;
    const deduct =
      Number(field === 'deductions' ? val : updated.deductions) || 0;
    updated.netSalary = Math.max(0, basic + allow - deduct);
    setForm(updated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientBundle) return;
    setLoading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      let finalPhotoUrl = form.photoUrl || '';
      let finalSignatureUrl = form.signatureUrl || '';
      if (imageFile) {
        setUploadingImage(true);
        try {
          finalPhotoUrl = await uploadToCloudinary(imageFile, 'staff_photos');
        } catch (err: any) {
          setError('Photo upload failed: ' + err.message);
          return;
        } finally {
          setUploadingImage(false);
        }
      }
      if (signatureFile) {
        try {
          finalSignatureUrl = await uploadToCloudinary(
            signatureFile,
            'staff_signatures',
          );
        } catch (err: any) {
          setError('Signature upload failed: ' + err.message);
          return;
        }
      }
      const { databases, databaseId, COLLECTIONS } = clientBundle;
      const dataToSave: any = {
        ...form,
        role: form.role || 'staff',
        photoUrl: finalPhotoUrl,
        signatureUrl: finalSignatureUrl,
        basicSalary: Number(form.basicSalary) || 0,
        allowances: Number(form.allowances) || 0,
        deductions: Number(form.deductions) || 0,
        netSalary: Number(form.netSalary) || 0,
        idCardLayout: cardLayout,
      };
      if (editingId) {
        await databases.updateDocument(
          databaseId,
          COLLECTIONS[COLLECTION_KEY],
          editingId,
          dataToSave,
        );
        setSuccessMsg('Staff member updated!');
      } else {
        await databases.createDocument(
          databaseId,
          COLLECTIONS[COLLECTION_KEY],
          ID.unique(),
          dataToSave,
        );
        setSuccessMsg('Staff member created!');
      }
      setShowForm(false);
      setEditingId(null);
      setForm({
        active: true,
        basicSalary: 0,
        allowances: 0,
        deductions: 0,
        netSalary: 0,
      });
      setImageFile(null);
      setSignatureFile(null);
      await fetchStaff();
      // Also refresh all globally-synced records (payroll, submissions, loans, leaves)
      fetchMonthlyPayroll();
      fetchSubmissions();
      fetchLoans();
      fetchLeaves();
      fetchPayrollHistory();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (member: StaffMember) => {
    setEditingId(member.$id);
    setForm(member);
    if (member.idCardLayout) {
      setCardLayout({
        photoX: member.idCardLayout.photoX || 0,
        photoY: member.idCardLayout.photoY || 0,
        photoScale: member.idCardLayout.photoScale || 100,
        signatureX: member.idCardLayout.signatureX || 0,
        signatureY: member.idCardLayout.signatureY || 0,
        signatureScale: member.idCardLayout.signatureScale || 100,
      });
    }
    setImageFile(null);
    setSignatureFile(null);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id: string) => {
    if (!await uiConfirm('Delete this staff member?')) return;
    if (!clientBundle) return;
    setDeletingId(id);
    try {
      const { databases, databaseId, COLLECTIONS } = clientBundle;
      await databases.deleteDocument(
        databaseId,
        COLLECTIONS[COLLECTION_KEY],
        id,
      );
      await fetchStaff();
      setSuccessMsg('Staff member deleted.');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setDeletingId(null);
    }
  };

  const toggleSelection = (id: string) => {
    const s = new Set(selectedIds);
    s.has(id) ? s.delete(id) : s.add(id);
    setSelectedIds(s);
  };

  const handleBulkGenerate = () => {
    setPreviewMembers(staff.filter((s) => selectedIds.has(s.$id)));
    setShowCardModal(true);
  };

  const handleSingleGenerate = (member: StaffMember) => {
    setPreviewMembers([member]);
    if (member.idCardLayout) {
      setCardLayout({
        photoX: member.idCardLayout.photoX || 0,
        photoY: member.idCardLayout.photoY || 0,
        photoScale: member.idCardLayout.photoScale || 100,
        signatureX: member.idCardLayout.signatureX || 0,
        signatureY: member.idCardLayout.signatureY || 0,
        signatureScale: member.idCardLayout.signatureScale || 100,
      });
    }
    setShowCardModal(true);
  };

  // Director signature
  const handleDirectorSigUpload = async () => {
    if (!directorSigFile) return;
    setUploadingDirectorSig(true);
    try {
      const url = await uploadToCloudinary(
        directorSigFile,
        'director_signatures',
      );
      setDirectorSigUrl(url);
      localStorage.setItem(DIRECTOR_SIG_KEY, url);
      setDirectorSigFile(null);
      setSuccessMsg(
        'Director signature saved! It will appear on all ID card backs.',
      );
    } catch (err: any) {
      setError('Upload failed: ' + err.message);
    } finally {
      setUploadingDirectorSig(false);
    }
  };

  const handleRemoveDirectorSig = async () => {
    if (!await uiConfirm('Remove director signature from all ID cards?')) return;
    setDirectorSigUrl('');
    localStorage.removeItem(DIRECTOR_SIG_KEY);
    setSuccessMsg('Director signature removed.');
  };

  // ─── PDF: Single Card (CR80 Portrait 54mm × 85.6mm) ────────────────────────
  const downloadCardAsPdf = async (member: StaffMember) => {
    const refs = cardRefs.current[member.$id];
    if (!refs?.front || !refs?.back) {
      uiToast('Card not rendered yet.', 'info');
      return;
    }
    setDownloadingIds((prev) => new Set(prev).add(member.$id));
    try {
      const [{ default: jsPDF }, { default: html2canvas }] = await Promise.all([
        import('jspdf'),
        import('html2canvas'),
      ]);
      const [fc, bc] = await Promise.all([
        html2canvas(refs.front, { scale: 3, useCORS: true, allowTaint: true }),
        html2canvas(refs.back, { scale: 3, useCORS: true, allowTaint: true }),
      ]);
      // Standard CR80 badge dimensions in millimeters
      const W = 54;
      const H = 85.6;
      const pdf = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: [W * 2 + 20, H + 26],
      });
      // Side-by-side: Front on left, Back on right
      pdf.addImage(fc.toDataURL('image/png'), 'PNG', 7, 7, W, H);
      pdf.addImage(bc.toDataURL('image/png'), 'PNG', W + 13, 7, W, H);

      pdf.setFontSize(6.5);
      pdf.setTextColor(100);
      pdf.text('FRONT (54 × 85.6 mm)', 7 + W / 2, H + 13, { align: 'center' });
      pdf.text('BACK (54 × 85.6 mm)', W + 13 + W / 2, H + 13, {
        align: 'center',
      });

      pdf.setFontSize(5.5);
      pdf.setTextColor(140);
      pdf.text(
        `Official CR80 Identity Card · Generated by IT Department · 360 Degree Global Estate Ltd. · ${new Date().toLocaleDateString('en-GB')}`,
        W * 2 + 13,
        H + 19,
        { align: 'right' },
      );
      pdf.save(
        `ID_${member.name.replace(/\s+/g, '_')}_${member.employeeId || member.$id.slice(0, 6)}.pdf`,
      );
    } catch (err: any) {
      setError('PDF failed: ' + err.message);
    } finally {
      setDownloadingIds((prev) => {
        const n = new Set(prev);
        n.delete(member.$id);
        return n;
      });
    }
  };

  // ─── PDF: All Cards (CR80 Portrait 54mm × 85.6mm per page) ───────────────────
  const downloadAllAsPdf = async () => {
    setDownloadingPdf(true);
    try {
      const [{ default: jsPDF }, { default: html2canvas }] = await Promise.all([
        import('jspdf'),
        import('html2canvas'),
      ]);
      const W = 54;
      const H = 85.6;
      const pdf = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: [W * 2 + 20, H + 26],
      });
      for (let i = 0; i < previewMembers.length; i++) {
        const m = previewMembers[i];
        const refs = cardRefs.current[m.$id];
        if (!refs?.front || !refs?.back) continue;
        if (i > 0) pdf.addPage([W * 2 + 20, H + 26], 'landscape');
        const [fc, bc] = await Promise.all([
          html2canvas(refs.front, {
            scale: 3,
            useCORS: true,
            allowTaint: true,
          }),
          html2canvas(refs.back, { scale: 3, useCORS: true, allowTaint: true }),
        ]);
        pdf.addImage(fc.toDataURL('image/png'), 'PNG', 7, 7, W, H);
        pdf.addImage(bc.toDataURL('image/png'), 'PNG', W + 13, 7, W, H);

        pdf.setFontSize(6.5);
        pdf.setTextColor(100);
        pdf.text('FRONT (54 × 85.6 mm)', 7 + W / 2, H + 13, {
          align: 'center',
        });
        pdf.text('BACK (54 × 85.6 mm)', W + 13 + W / 2, H + 13, {
          align: 'center',
        });

        pdf.text(m.name, 7, H + 19, { align: 'left' });
        pdf.setFontSize(5.5);
        pdf.setTextColor(140);
        pdf.text(
          `Official Document · Generated by IT Department · 360 Degree Global Estate Ltd. · ${new Date().toLocaleDateString('en-GB')}`,
          W * 2 + 13,
          H + 19,
          { align: 'right' },
        );
      }
      pdf.save(`360_ID_Cards_${new Date().toISOString().split('T')[0]}.pdf`);
    } catch (err: any) {
      setError('Batch PDF failed: ' + err.message);
    } finally {
      setDownloadingPdf(false);
    }
  };

  // ─── Quick Month Selector Helper ───────────────────────────────────────────
  const selectedMonthName =
    MONTHS_LIST.find((m) => m.value === selectedMonth)?.name || 'Month';

  // ─── Update Month Record Modal & Handlers ──────────────────────────────────
  const handleOpenEditMonthModal = (record: MonthlyPayrollRecord) => {
    setEditingMonthRecord(record);
    setEditMonthBasic(Number(record.basicSalary) || 0);
    setEditMonthAllowances(Number(record.allowances) || 0);
    setEditMonthDeduction(Number(record.deductions) || 0);
    setEditMonthDeductionReason(record.deductionReason || '');
    setEditMonthBankName(record.bankName || '');
    setEditMonthBankCode(record.bankCode || '');
    setEditMonthAccountNumber(record.accountNumber || '');
    setEditMonthAccountName(record.accountName || record.staffName || '');
    setEditMonthStatus(record.status || 'pending');
    setEditMonthEligible((record as any).salaryEligible !== false);
    setEditMonthIneligibleReason((record as any).ineligibleReason || '');
    fetchPaystackBanks();
  };

  const executeToggleMonthEligibility = async (
    record: MonthlyPayrollRecord,
    nextEligible: boolean,
    reason = '',
  ) => {
    const sid = String(record.staffId || '');
    if (!sid || togglingEligibleId) return;
    setTogglingEligibleId(sid);
    const monthKey = `${selectedYear}-${selectedMonth}`;
    const payload = {
      staffId: record.staffId,
      month: monthKey,
      staffName: record.staffName,
      phone: record.phone || '',
      department: record.department,
      position: record.position,
      employeeId: record.employeeId,
      bankName: record.bankName || '',
      bankCode: record.bankCode || '',
      accountNumber: record.accountNumber || '',
      accountName: record.accountName || record.staffName || '',
      basicSalary: Number(record.basicSalary) || 0,
      allowances: Number(record.allowances) || 0,
      deductions: Number(record.deductions) || 0,
      loanId: record.loanId || '',
      loanDeduction: record.loanDeduction || 0,
      loanInstallmentLabel: record.loanInstallmentLabel || '',
      deductionReason: record.deductionReason || '',
      netSalary: Number(record.netSalary) || 0,
      salaryEligible: nextEligible,
      ineligibleReason: nextEligible ? '' : reason.trim(),
      status: record.status || 'pending',
    };
    try {
      await apiRequest('/api/payroll/staff', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setMonthlyRecords((prev) =>
        prev.map((r) =>
          String(r.staffId) === sid ? { ...r, ...payload } : r,
        ),
      );
      setExcludeMonthModalRecord(null);
      setExcludeMonthReasonInput('');
      setSuccessMsg(
        !nextEligible
          ? `${record.staffName} marked Not Eligible for ${selectedMonthName} ${selectedYear} salary.`
          : `${record.staffName} restored to Eligible for ${selectedMonthName} ${selectedYear} salary.`,
      );
      fetchPayoutStatus(selectedYear, selectedMonth);
    } catch (err: any) {
      setError(err?.message || 'Failed to update salary eligibility.');
    } finally {
      setTogglingEligibleId(null);
    }
  };

  const handleToggleMonthEligibility = async (record: MonthlyPayrollRecord) => {
    const currentlyEligible = (record as any).salaryEligible !== false;
    if (!currentlyEligible) {
      await executeToggleMonthEligibility(record, true, '');
      return;
    }
    setExcludeMonthReasonInput((record as any).ineligibleReason || '');
    setExcludeMonthModalRecord(record);
  };

  const handleSaveMonthRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMonthRecord) return;
    setSavingMonthRecord(true);
    const monthKey = `${selectedYear}-${selectedMonth}`;
    const basic = Number(editMonthBasic) || 0;
    const allowances = Number(editMonthAllowances) || 0;
    const deductions = Number(editMonthDeduction) || 0;
    const netSalary = Math.max(0, basic + allowances - deductions);

    const payload = {
      staffId: editingMonthRecord.staffId,
      month: monthKey,
      staffName: editingMonthRecord.staffName,
      phone: editingMonthRecord.phone || '',
      department: editingMonthRecord.department,
      position: editingMonthRecord.position,
      employeeId: editingMonthRecord.employeeId,
      bankName: editMonthBankName,
      bankCode: editMonthBankCode,
      accountNumber: editMonthAccountNumber,
      accountName: editMonthAccountName,
      basicSalary: basic,
      allowances: allowances,
      deductions: deductions,
      loanId: editingMonthRecord.loanId || '',
      loanDeduction: editingMonthRecord.loanDeduction || 0,
      loanInstallmentLabel: editingMonthRecord.loanInstallmentLabel || '',
      deductionReason: editMonthDeductionReason,
      netSalary: netSalary,
      salaryEligible: editMonthEligible,
      ineligibleReason: editMonthEligible ? '' : editMonthIneligibleReason.trim(),
      status: editMonthStatus,
    };

    try {
      await apiRequest('/api/payroll/staff', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      // Update in-memory state
      setMonthlyRecords((prev) =>
        prev.map((r) =>
          String(r.staffId) === String(editingMonthRecord.staffId)
            ? { ...r, ...payload }
            : r,
        ),
      );

      setSuccessMsg(
        `Successfully updated ${selectedMonthName} ${selectedYear} record for ${editingMonthRecord.staffName}! Synced across workspace.`,
      );
      setEditingMonthRecord(null);
      fetchStaff();
      fetchSubmissions();
      fetchLoans();
      fetchLeaves();
      fetchPayrollHistory();
      fetchPayoutStatus(selectedYear, selectedMonth);
    } catch (err: any) {
      setError('Failed to save month record: ' + err.message);
    } finally {
      setSavingMonthRecord(false);
    }
  };

  // ─── Bulk Save Current Month Schedule ──────────────────────────────────────
  const handleBulkSaveMonthlyPayroll = async () => {
    const monthKey = `${selectedYear}-${selectedMonth}`;
    setSavingMonthlyPayroll(true);
    try {
      await apiRequest('/api/payroll/bulk', {
        method: 'POST',
        body: JSON.stringify({
          month: monthKey,
          records: monthlyRecords,
        }),
      });
      setSuccessMsg(
        `Monthly payroll schedule for ${selectedMonthName} ${selectedYear} saved!`,
      );
      fetchPayrollHistory();
      fetchPayoutStatus(selectedYear, selectedMonth);
    } catch (err: any) {
      setError('Failed to save month schedule: ' + err.message);
    } finally {
      setSavingMonthlyPayroll(false);
    }
  };

  // ─── Bank Payroll PDF (Selected Month & Year) ──────────────────────────────
  const downloadPayrollPDF = async () => {
    setDownloadingPayrollPdf(true);
    try {
      const doc = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4',
      });
      const monthKey = `${selectedYear}-${selectedMonth}`;
      const docRef = `360-PAYROLL-${selectedYear}${selectedMonth}`;

      const startY = await drawLetterhead(doc, {
        title: `Staff Salary & Bank Payment Schedule - ${selectedMonthName} ${selectedYear}`,
        subtitle: `Confidential Bank Credit Advice · Payment Period: ${selectedMonthName} ${selectedYear} · 360 Degree Global Estate Ltd.`,
        docRef,
        badge: 'BANK ADVICE',
      });

      const rawRecords: any[] =
        monthlyRecords.length > 0
          ? monthlyRecords
          : staff.map((s) => ({
              staffId: s.$id,
              month: monthKey,
              staffName: s.name,
              department: s.department,
              position: s.position,
              employeeId: s.employeeId,
              bankName: s.bankName,
              accountNumber: s.accountNumber,
              accountName: s.accountName || s.name,
              basicSalary: Number(s.basicSalary) || 0,
              allowances: Number(s.allowances) || 0,
              deductions: Number(s.deductions) || 0,
              deductionReason: s.deductionReason || '',
              salaryEligible: true,
              status: 'pending' as const,
            }));

      // Include ONLY eligible staff with positive net payout in Bank Credit Advice, sorted highest net first
      const currentRecords = rawRecords
        .filter((r) => {
          if (r.salaryEligible === false) return false;
          const gross = (Number(r.basicSalary) || 0) + (Number(r.allowances) || 0);
          const ded = Number(r.deductions) || 0;
          return Math.max(0, gross - ded) > 0;
        })
        .map((r) => {
          const basic = Number(r.basicSalary) || 0;
          const allow = Number(r.allowances) || 0;
          const gross = basic + allow;
          const appliedDed = Math.min(Number(r.deductions) || 0, gross);
          const net = Math.max(0, gross - appliedDed);
          return { ...r, basicSalary: basic, allowances: allow, deductions: appliedDed, netSalary: net };
        })
        .sort((a, b) => {
          if (b.netSalary !== a.netSalary) return b.netSalary - a.netSalary;
          return String(a.staffName || '').localeCompare(String(b.staffName || ''), undefined, { sensitivity: 'base' });
        });

      // Compute aggregates for this month (100% exact: Basic + Allowances - Deductions = Net)
      const totalBasic = currentRecords.reduce(
        (acc, r) => acc + (Number(r.basicSalary) || 0),
        0,
      );
      const totalAllowances = currentRecords.reduce(
        (acc, r) => acc + (Number(r.allowances) || 0),
        0,
      );
      const totalDeductions = currentRecords.reduce(
        (acc, r) => acc + (Number(r.deductions) || 0),
        0,
      );
      const totalNet = currentRecords.reduce(
        (acc, r) => acc + (Number(r.netSalary) || 0),
        0,
      );

      // Summary Metric Cards above table
      const pageWidth = doc.internal.pageSize.getWidth();
      const cardY = startY;
      const cardHeight = 12;
      const cardSpacing = 4;
      const margin = 14;
      const availableWidth = pageWidth - margin * 2;
      const cardWidth = (availableWidth - cardSpacing * 4) / 5;

      const metrics = [
        {
          label: 'PERIOD & STAFF',
          val: `${selectedMonthName.toUpperCase()} · ${currentRecords.length} STAFF`,
          color: [30, 41, 59],
        },
        {
          label: 'TOTAL BASIC',
          val: `₦${totalBasic.toLocaleString()}`,
          color: [30, 58, 138],
        },
        {
          label: 'TOTAL ALLOWANCES',
          val: `₦${totalAllowances.toLocaleString()}`,
          color: [16, 185, 129],
        },
        {
          label: `${selectedMonthName.toUpperCase()} DEDUCTIONS`,
          val: `-₦${totalDeductions.toLocaleString()}`,
          color: [220, 38, 38],
        },
        {
          label: 'NET BANK PAYOUT',
          val: `₦${totalNet.toLocaleString()}`,
          color: [255, 127, 80],
        },
      ];

      metrics.forEach((m, idx) => {
        const cx = margin + idx * (cardWidth + cardSpacing);
        doc.setFillColor(248, 250, 252);
        doc.roundedRect(cx, cardY, cardWidth, cardHeight, 1.5, 1.5, 'F');
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.3);
        doc.roundedRect(cx, cardY, cardWidth, cardHeight, 1.5, 1.5, 'S');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(5.5);
        doc.setTextColor(100, 116, 139);
        doc.text(m.label, cx + 3, cardY + 4);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(m.color[0], m.color[1], m.color[2]);
        doc.text(m.val, cx + 3, cardY + 9.5);
      });

      const tableColumn = [
        '#',
        'Staff Name',
        'Staff ID / Dept',
        'Bank Name',
        'Account Number',
        'Account Name',
        'Basic (₦)',
        'Allow. (₦)',
        `Ded. ${selectedMonthName.slice(0, 3)} (₦)`,
        'Deduction Reason',
        'Net Payout (₦)',
      ];

      const tableRows = currentRecords.map((r, idx) => [
        String(idx + 1),
        r.staffName || 'N/A',
        `${r.employeeId || r.staffId.slice(0, 6)}\n${r.department || 'General'}`,
        r.bankName || '—',
        r.accountNumber || '—',
        r.accountName || r.staffName || '—',
        (Number(r.basicSalary) || 0).toLocaleString(),
        (Number(r.allowances) || 0).toLocaleString(),
        (Number(r.deductions) || 0) > 0
          ? `-${(Number(r.deductions) || 0).toLocaleString()}`
          : '0',
        r.deductionReason || '—',
        (Number(r.netSalary) || 0).toLocaleString(),
      ]);

      const footRow = [
        '',
        'TOTAL',
        '',
        '',
        '',
        '',
        totalBasic.toLocaleString(),
        totalAllowances.toLocaleString(),
        totalDeductions > 0 ? `-${totalDeductions.toLocaleString()}` : '0',
        '',
        totalNet.toLocaleString(),
      ];

      autoTable(doc, {
        head: [tableColumn],
        body: tableRows,
        foot: [footRow],
        startY: cardY + cardHeight + 4,
        margin: { left: 10, right: 10 },
        styles: {
          fontSize: 7,
          cellPadding: 2,
          overflow: 'linebreak',
          valign: 'middle',
        },
        headStyles: {
          fillColor: [26, 54, 93],
          textColor: 255,
          fontStyle: 'bold',
          fontSize: 7.5,
          halign: 'left',
        },
        footStyles: {
          fillColor: [241, 245, 249],
          textColor: [26, 54, 93],
          fontStyle: 'bold',
          fontSize: 7.5,
        },
        columnStyles: {
          0: { cellWidth: 8, halign: 'center' },
          1: { cellWidth: 38, fontStyle: 'bold' },
          2: { cellWidth: 28 },
          3: { cellWidth: 26 },
          4: { cellWidth: 28, fontStyle: 'bold' },
          5: { cellWidth: 35 },
          6: { cellWidth: 22, halign: 'right' },
          7: { cellWidth: 20, halign: 'right' },
          8: { cellWidth: 20, halign: 'right', textColor: [220, 38, 38] },
          9: { cellWidth: 26, fontSize: 6.5 },
          10: {
            cellWidth: 26,
            halign: 'right',
            fontStyle: 'bold',
            textColor: [26, 54, 93],
          },
        },
        alternateRowStyles: { fillColor: [248, 250, 252] },
      });

      // Signature & Authorization block
      const lastTable = (doc as any).lastAutoTable;
      let finalY = lastTable ? lastTable.finalY + 10 : 160;
      const pageHeight = doc.internal.pageSize.getHeight();

      if (finalY > pageHeight - 40) {
        doc.addPage();
        finalY = 25;
      }

      const sigWidth = (pageWidth - margin * 2 - 20) / 3;
      const sigData = [
        {
          role: 'PREPARED BY',
          title: 'Accounts / Payroll Officer',
          dept: 'Finance Department',
        },
        {
          role: 'VERIFIED & AUDITED BY',
          title: 'Head of IT & Systems',
          dept: 'IT Department (System Stamp)',
        },
        {
          role: 'APPROVED FOR PAYMENT',
          title: 'Managing Director / CEO',
          dept: '360 Degree Global Estate Ltd.',
        },
      ];

      sigData.forEach((item, idx) => {
        const sx = margin + idx * (sigWidth + 10);
        doc.setDrawColor(203, 213, 225);
        doc.setLineWidth(0.4);
        doc.line(sx, finalY + 14, sx + sigWidth, finalY + 14);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.5);
        doc.setTextColor(255, 127, 80);
        doc.text(item.role, sx, finalY + 4);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(26, 54, 93);
        doc.text(item.title, sx, finalY + 18);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.5);
        doc.setTextColor(100, 116, 139);
        doc.text(item.dept, sx, finalY + 22);
      });

      stampDocumentFooter(
        doc,
        `Confidential Bank Payroll Transfer Document · Month: ${selectedMonthName} ${selectedYear}`,
      );

      doc.save(
        `360_Bank_Payroll_${selectedYear}_${selectedMonth}_${selectedMonthName}.pdf`,
      );
      setSuccessMsg(
        `Bank payroll PDF for ${selectedMonthName} ${selectedYear} downloaded successfully!`,
      );
    } catch (err: any) {
      setError('Payroll PDF failed: ' + err.message);
    } finally {
      setDownloadingPayrollPdf(false);
    }
  };

  // ─── CSV Export (Selected Month & Year) ────────────────────────────────────
  const downloadPayrollCSV = async () => {
    setDownloadingCsv(true);
    try {
      const itSign = `"# Official Document: Generated by IT Department · Monthly Bank Credit Schedule · ${selectedMonthName} ${selectedYear} · 360 Degree Global Estate Ltd."`;
      const headers = [
        'Staff Name',
        'Employee ID',
        'Department',
        'Position',
        'Bank Name',
        'Account Number',
        'Account Name',
        'Basic Salary (NGN)',
        'Allowances (NGN)',
        `Deductions ${selectedMonthName} (NGN)`,
        'Deduction Reason',
        'Net Salary (NGN)',
        'Payment Status',
      ];
      const rawRecords: any[] =
        monthlyRecords.length > 0
          ? monthlyRecords
          : staff.map((s) => ({
              staffId: s.$id,
              month: `${selectedYear}-${selectedMonth}`,
              staffName: s.name,
              department: s.department,
              position: s.position,
              employeeId: s.employeeId,
              bankName: s.bankName,
              accountNumber: s.accountNumber,
              accountName: s.accountName || s.name,
              basicSalary: Number(s.basicSalary) || 0,
              allowances: Number(s.allowances) || 0,
              deductions: Number(s.deductions) || 0,
              deductionReason: s.deductionReason || '',
              salaryEligible: true,
              status: 'pending' as const,
            }));

      // Export ONLY eligible staff with positive net payout, sorted highest net first (matches Net Bank Payout 100%)
      const currentRecords = rawRecords
        .filter((r) => {
          if (r.salaryEligible === false) return false;
          const gross = (Number(r.basicSalary) || 0) + (Number(r.allowances) || 0);
          const ded = Number(r.deductions) || 0;
          return Math.max(0, gross - ded) > 0;
        })
        .map((r) => {
          const basic = Number(r.basicSalary) || 0;
          const allow = Number(r.allowances) || 0;
          const gross = basic + allow;
          const appliedDed = Math.min(Number(r.deductions) || 0, gross);
          const net = Math.max(0, gross - appliedDed);
          return { ...r, basicSalary: basic, allowances: allow, deductions: appliedDed, netSalary: net };
        })
        .sort((a, b) => {
          if (b.netSalary !== a.netSalary) return b.netSalary - a.netSalary;
          return String(a.staffName || '').localeCompare(String(b.staffName || ''), undefined, { sensitivity: 'base' });
        });

      const rows = currentRecords.map((r) => [
        `"${r.staffName || ''}"`,
        `"${r.employeeId || ''}"`,
        `"${r.department || ''}"`,
        `"${r.position || ''}"`,
        `"${r.bankName || ''}"`,
        `"${r.accountNumber ? `\t${r.accountNumber}` : ''}"`,
        `"${r.accountName || r.staffName || ''}"`,
        r.basicSalary || 0,
        r.allowances || 0,
        r.deductions || 0,
        `"${(r.deductionReason || '').replace(/"/g, '""')}"`,
        r.netSalary || 0,
        r.status || 'pending',
      ]);
      const sumBasic = currentRecords.reduce((s, r) => s + r.basicSalary, 0);
      const sumAllow = currentRecords.reduce((s, r) => s + r.allowances, 0);
      const sumDed = currentRecords.reduce((s, r) => s + r.deductions, 0);
      const sumNet = currentRecords.reduce((s, r) => s + r.netSalary, 0);
      rows.push([
        `"TOTAL (${currentRecords.length} Eligible Staff)"`,
        '""',
        '""',
        '""',
        '""',
        '""',
        '""',
        sumBasic,
        sumAllow,
        sumDed,
        '""',
        sumNet,
        '""',
      ]);
      const csv =
        'data:text/csv;charset=utf-8,' +
        encodeURIComponent(
          [itSign, headers.join(','), ...rows.map((r) => r.join(','))].join(
            '\n',
          ),
        );
      const a = document.createElement('a');
      a.href = csv;
      a.download = `360_Staff_Payroll_${selectedYear}_${selectedMonth}_${selectedMonthName}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setSuccessMsg(
        `Payroll CSV for ${selectedMonthName} ${selectedYear} downloaded.`,
      );
    } finally {
      setDownloadingCsv(false);
    }
  };

  // Exact Paystack Dashboard Bulk Transfer CSV (matches Paystack's bulk-transfer.csv template)
  const downloadPaystackBulkCSV = async () => {
    setDownloadingCsv(true);
    try {
      const headers = [
        'Transfer Amount',
        'Transfer Note (Optional)',
        'Transfer Reference (Optional)',
        'Recipient Code (This overrides all other details if available)',
        'Bank Code or Slug',
        'Account Number',
        'Account Name (Optional)',
        'Email Address (Optional)',
      ];
      const staffEmailById = new Map<string, string>();
      staff.forEach((s) => {
        if (s.$id && s.email) staffEmailById.set(String(s.$id), s.email);
      });

      const rawRecords: any[] =
        monthlyRecords.length > 0
          ? monthlyRecords
          : staff.map((s) => ({
              staffId: s.$id,
              staffName: s.name,
              bankCode: s.bankCode || '',
              accountNumber: s.accountNumber || '',
              accountName: s.accountName || s.name,
              paystackRecipientCode: s.paystackRecipientCode || '',
              basicSalary: Number(s.basicSalary) || 0,
              allowances: Number(s.allowances) || 0,
              deductions: Number(s.deductions) || 0,
              salaryEligible: true,
            }));

      const eligibleRows = rawRecords
        .filter((r) => {
          if (r.salaryEligible === false) return false;
          if (r.status === 'paid' || r.transferStatus === 'success') return false;
          const gross = (Number(r.basicSalary) || 0) + (Number(r.allowances) || 0);
          const ded = Number(r.deductions) || 0;
          return Math.max(0, gross - ded) > 0;
        })
        .map((r) => {
          const basic = Number(r.basicSalary) || 0;
          const allow = Number(r.allowances) || 0;
          const gross = basic + allow;
          const appliedDed = Math.min(Number(r.deductions) || 0, gross);
          const net = Math.max(0, gross - appliedDed);
          return { ...r, netSalary: net };
        })
        .sort((a, b) => {
          if (b.netSalary !== a.netSalary) return b.netSalary - a.netSalary;
          return String(a.staffName || '').localeCompare(String(b.staffName || ''), undefined, {
            sensitivity: 'base',
          });
        });

      const csvSafe = (val: string) => {
        const s = String(val || '').replace(/"/g, '""');
        return /[",\n]/.test(s) ? `"${s}"` : s;
      };

      const rows = eligibleRows.map((r, idx) => {
        const cleanAcct = String(r.accountNumber || '').replace(/\D/g, '');
        const ref = `SAL-${selectedYear}${selectedMonth}-${String(r.staffId || idx).slice(-6).toUpperCase()}`;
        const note = `${selectedMonthName} ${selectedYear} Salary - ${r.staffName || ''}`;
        const email = staffEmailById.get(String(r.staffId)) || '';
        return [
          r.netSalary,
          csvSafe(note),
          csvSafe(ref),
          csvSafe(r.paystackRecipientCode || ''),
          csvSafe(r.bankCode || ''),
          cleanAcct,
          csvSafe(r.accountName || r.staffName || ''),
          csvSafe(email),
        ].join(',');
      });

      const csvContent = [headers.join(','), ...rows].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `paystack-bulk-transfer-${selectedYear}-${selectedMonth}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      const totalAmt = eligibleRows.reduce((s, r) => s + r.netSalary, 0);
      setSuccessMsg(
        `Paystack Bulk CSV downloaded: ${eligibleRows.length} eligible staff totaling ₦${totalAmt.toLocaleString()}. Ready to upload directly on Paystack Dashboard!`,
      );
    } finally {
      setDownloadingCsv(false);
    }
  };

  // ─── Documents ─────────────────────────────────────────────────────────────
  const handleUploadDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStaffForDocs || !docFile || !docTitle) {
      uiToast('Fill all fields', 'error');
      return;
    }
    if (!clientBundle) return;
    setUploadingDoc(true);
    try {
      const fileUrl = await uploadToCloudinary(docFile, 'staff_documents');
      const newDoc: StaffDocument = {
        title: docTitle,
        fileUrl,
        fileType: docFile.type,
        uploadedAt: new Date().toISOString(),
      };
      const updatedDocs = [...(selectedStaffForDocs.documents || []), newDoc];
      const { databases, databaseId, COLLECTIONS } = clientBundle;
      await databases.updateDocument(
        databaseId,
        COLLECTIONS[COLLECTION_KEY],
        selectedStaffForDocs.$id,
        { documents: updatedDocs },
      );
      setDocTitle('');
      setDocFile(null);
      setSuccessMsg(`"${newDoc.title}" uploaded!`);
      await fetchStaff();
    } catch (err: any) {
      setError('Doc upload failed: ' + err.message);
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleDeleteDocument = async (idx: number) => {
    if (!selectedStaffForDocs || !clientBundle) return;
    if (!await uiConfirm('Delete this document?')) return;
    try {
      const docs = [...(selectedStaffForDocs.documents || [])];
      docs.splice(idx, 1);
      const { databases, databaseId, COLLECTIONS } = clientBundle;
      await databases.updateDocument(
        databaseId,
        COLLECTIONS[COLLECTION_KEY],
        selectedStaffForDocs.$id,
        { documents: docs },
      );
      setSuccessMsg('Document removed.');
      await fetchStaff();
    } catch (err: any) {
      setError('Delete failed: ' + err.message);
    }
  };

  // Aggregates for current month — exact accounting:
  // Total Basic + Total Allowances - Applied Deductions = Net Bank Payout (100% exact!)
  const currentMonthTotals = useMemo(() => {
    const list: any[] =
      monthlyRecords.length > 0
        ? monthlyRecords
        : staff.map((s) => ({
            basicSalary: Number(s.basicSalary) || 0,
            allowances: Number(s.allowances) || 0,
            deductions: Number(s.deductions) || 0,
            salaryEligible: true,
          }));

    let eligibleCount = 0;
    let excludedCount = 0;
    let totalBasic = 0;
    let totalAllowances = 0;
    let totalAppliedDeductions = 0;
    let totalCarryoverLoans = 0;
    let totalNet = 0;

    for (const r of list) {
      const basic = Number(r.basicSalary) || 0;
      const allow = Number(r.allowances) || 0;
      const gross = basic + allow;
      const rawDed = Number(r.deductions) || 0;

      if (r.salaryEligible === false) {
        excludedCount += 1;
        continue;
      }

      const appliedDed = Math.min(rawDed, gross);
      const carryover = Math.max(0, rawDed - gross);
      const net = Math.max(0, gross - appliedDed);

      if (net <= 0) {
        excludedCount += 1;
      } else {
        eligibleCount += 1;
      }

      totalBasic += basic;
      totalAllowances += allow;
      totalAppliedDeductions += appliedDed;
      totalCarryoverLoans += carryover;
      totalNet += net;
    }

    return {
      count: list.length,
      eligibleCount,
      excludedCount,
      totalBasic,
      totalAllowances,
      totalDeductions: totalAppliedDeductions,
      totalCarryoverLoans,
      totalNet,
    };
  }, [monthlyRecords, staff]);

  // ─── RENDER ───────────────────────────────────────────────────────────────
  return (
    <>
      <style>{`
        @keyframes spin360 { to { transform: rotate(360deg); } }
        @keyframes slideDown360 { from { opacity:0; transform:translateY(-10px); } to { opacity:1; transform:translateY(0); } }
        @keyframes fadeIn360 { from { opacity:0; } to { opacity:1; } }
        .sig-panel-360 { animation: slideDown360 0.25s ease; }
        .payroll-table-scroll::-webkit-scrollbar { height: 8px; }
        .payroll-table-scroll::-webkit-scrollbar-track { background: #F1F5F9; border-radius: 4px; }
        .payroll-table-scroll::-webkit-scrollbar-thumb { background: #CBD5E1; border-radius: 4px; }
        .payroll-table-scroll::-webkit-scrollbar-thumb:hover { background: #94A3B8; }

        .card-wrapper-360 { animation: fadeIn360 0.4s ease; }

        /* ── Responsive ── */
        .staff-header-row { display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:16px; }
        .staff-tabs { display:flex; border-bottom:2px solid #E5E7EB; gap:8px; font-size:14px; font-weight:700; overflow-x:auto; }
        .staff-tab-btn { padding:12px 14px; background:none; border:none; border-bottom:3px solid transparent; cursor:pointer; font-weight:700; transition:all 0.2s; white-space:nowrap; }
        .staff-form-grid { display:grid; gap:16px; grid-template-columns:1fr 1fr; }
        .staff-sal-grid { display:grid; grid-template-columns:1fr 1fr 1fr; gap:14px; }
        .staff-doc-layout { display:grid; grid-template-columns:1fr 2fr; gap:24px; }
        .staff-table-wrap { overflow-x:auto; }
        .staff-btn-row { display:flex; gap:10px; flex-wrap:wrap; align-items:center; }
        .payroll-kpi-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 14px; }
        @media (max-width:1024px) {
          .payroll-kpi-grid { grid-template-columns: repeat(3, 1fr); }
        }
        @media (max-width:768px) {
          .payroll-kpi-grid { grid-template-columns: 1fr 1fr; }
          .staff-form-grid { grid-template-columns:1fr !important; }
          .staff-sal-grid { grid-template-columns:1fr 1fr !important; }
          .staff-doc-layout { grid-template-columns:1fr !important; }
          .staff-header-row { flex-direction:column; align-items:stretch; }
          .staff-btn-row { justify-content:flex-start; }
          .sig-panel-360 { grid-template-columns:1fr !important; }
        }
        @media (max-width:480px) {
          .payroll-kpi-grid { grid-template-columns: 1fr; }
          .staff-sal-grid { grid-template-columns:1fr !important; }
          .staff-tab-btn { font-size:12px; padding:10px 8px; }
        }

        @media print {
          body * { visibility: hidden; }
          .no-print { display: none !important; }
          .print-area-360, .print-area-360 * {
            visibility: visible;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .print-area-360 {
            position: absolute; left: 0; top: 0; width: 100%;
            display: flex; flex-wrap: wrap; gap: 20px; justify-content: flex-start;
          }
        }
      `}</style>

      <div style={{ display: 'grid', gap: 24 }}>
        {/* ── Header ─────────────────────────────────────────────────────── */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 16,
          }}
        >
          <div>
            <h2 style={{ margin: '0 0 4px', fontSize: 24, fontWeight: 800 }}>
              Staff & Payroll Management
            </h2>
            <p style={{ margin: 0, color: '#666', fontSize: 14 }}>
              CR80 Identity Cards · Monthly Banking Schedule · Archive ·
              Documents
            </p>
          </div>
          <div className='staff-btn-row'>
            <a
              href='https://www.360degreeglobalestate.org/staff-form'
              target='_blank'
              rel='noopener noreferrer'
              style={{
                ...btn,
                background: '#0F172A',
                color: '#FF7F50',
                border: '1px solid #FF7F50',
                fontSize: 13,
                padding: '9px 14px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                textDecoration: 'none',
              }}
            >
              <ExternalLink size={14} /> Open Public Form
            </a>
            <button
              onClick={() => {
                const url = 'https://www.360degreeglobalestate.org/staff-form';
                navigator.clipboard.writeText(url);
                setSuccessMsg(
                  'Official Staff Form link copied to clipboard! (https://www.360degreeglobalestate.org/staff-form)',
                );
              }}
              style={{
                ...btn,
                background: '#F8FAFC',
                color: '#334155',
                border: '1px solid #CBD5E1',
                fontSize: 13,
                padding: '9px 14px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                cursor: 'pointer',
              }}
            >
              <FileText size={14} /> Copy Form Link
            </button>
            <LoaderButton
              onClick={() => setShowDirectorSigPanel((v) => !v)}
              style={{
                ...btn,
                background: showDirectorSigPanel ? '#1a365d' : '#6366F1',
                fontSize: 13,
                padding: '9px 14px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <PenTool size={14} /> {directorSigUrl ? 'Update' : 'Set'} Director
              Signature
            </LoaderButton>
            {selectedIds.size > 0 && activeTab === 'directory' && (
              <LoaderButton
                onClick={handleBulkGenerate}
                style={{
                  ...btn,
                  background: '#3B82F6',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <IdCard size={14} /> Generate IDs ({selectedIds.size})
              </LoaderButton>
            )}
            {activeTab === 'salary' && (
              <>
                <LoaderButton
                  loading={downloadingPayrollPdf}
                  onClick={downloadPayrollPDF}
                  style={{
                    ...btn,
                    background: '#1a365d',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <FileDown size={14} /> Bank Advice (PDF)
                </LoaderButton>
                <LoaderButton
                  loading={downloadingCsv}
                  onClick={downloadPayrollCSV}
                  style={{
                    ...btn,
                    background: '#10B981',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <Download size={14} /> Bank CSV
                </LoaderButton>
              </>
            )}
            <LoaderButton
              onClick={() => {
                setShowForm(!showForm);
                setEditingId(null);
                setForm({
                  active: true,
                  basicSalary: 0,
                  allowances: 0,
                  deductions: 0,
                  netSalary: 0,
                });
                setImageFile(null);
                setSignatureFile(null);
              }}
              style={{
                ...btn,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              {showForm ? <X size={14} /> : <Plus size={14} />}{' '}
              {showForm ? 'Cancel' : 'Add Staff'}
            </LoaderButton>
          </div>
        </div>

        {/* ── Director Signature Panel ───────────────────────────────────── */}
        {showDirectorSigPanel && (
          <div
            className='sig-panel-360 no-print'
            style={{
              background: 'linear-gradient(135deg, #1a365d 0%, #2d3748 100%)',
              borderRadius: 16,
              padding: 20,
              color: '#fff',
              display: 'grid',
              gridTemplateColumns: '1fr auto',
              gap: 20,
              alignItems: 'center',
            }}
          >
            <div>
              <div
                style={{
                  fontWeight: 800,
                  fontSize: 15,
                  marginBottom: 4,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <PenTool size={16} color='#FF7F50' /> Director Official
                Signature
              </div>
              <div style={{ fontSize: 12, opacity: 0.85, marginBottom: 14 }}>
                Upload the Director&apos;s official signature. It is dynamically
                embedded onto the back of every CR80 vertical badge.
              </div>
              <div
                style={{
                  display: 'flex',
                  gap: 12,
                  alignItems: 'center',
                  flexWrap: 'wrap',
                }}
              >
                {directorSigUrl && (
                  <div
                    style={{
                      background: '#fff',
                      borderRadius: 8,
                      padding: '6px 12px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                    }}
                  >
                    <img
                      src={directorSigUrl}
                      alt='Director Sig'
                      style={{ height: 36, objectFit: 'contain' }}
                    />
                    <LoaderButton
                      onClick={handleRemoveDirectorSig}
                      style={{
                        ...smallBtn,
                        background: '#FEE2E2',
                        color: '#DC2626',
                        fontSize: 11,
                      }}
                    >
                      Remove
                    </LoaderButton>
                  </div>
                )}
                <input
                  type='file'
                  accept='image/*'
                  onChange={(e) =>
                    setDirectorSigFile(e.target.files?.[0] || null)
                  }
                  style={{
                    ...inp,
                    background: 'rgba(255,255,255,0.12)',
                    color: '#fff',
                    borderColor: 'rgba(255,255,255,0.25)',
                    maxWidth: 280,
                  }}
                />
                <LoaderButton
                  loading={uploadingDirectorSig}
                  disabled={!directorSigFile}
                  onClick={handleDirectorSigUpload}
                  style={{
                    ...btn,
                    background: '#ff7f50',
                    padding: '10px 18px',
                  }}
                >
                  {directorSigUrl ? 'Update Signature' : 'Upload & Save'}
                </LoaderButton>
              </div>
            </div>
            <div style={{ textAlign: 'center' }}>
              {directorSigUrl ? (
                <div
                  style={{
                    background: 'rgba(255,255,255,0.1)',
                    borderRadius: 12,
                    padding: '12px 18px',
                  }}
                >
                  <div style={{ fontSize: 11, opacity: 0.65, marginBottom: 6 }}>
                    Active Signature
                  </div>
                  <img
                    src={directorSigUrl}
                    alt='Active Sig'
                    style={{
                      height: 44,
                      objectFit: 'contain',
                      filter: 'brightness(0) invert(1)',
                    }}
                  />
                  <div
                    style={{
                      fontSize: 11,
                      marginTop: 6,
                      color: '#6EE7B7',
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 4,
                    }}
                  >
                    <Check size={12} /> Embedded on All Cards
                  </div>
                </div>
              ) : (
                <div style={{ opacity: 0.4, fontSize: 13 }}>
                  No signature set
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── Tabs (filtered strictly by user's ticked HR permissions) ── */}
        <div className='staff-tabs'>
          {allowedStaffTabs.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className='staff-tab-btn'
              style={{
                borderBottom:
                  activeTab === tab
                    ? '3px solid #ff7f50'
                    : '3px solid transparent',
                color: activeTab === tab ? '#ff7f50' : '#6B7280',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              {tab === 'directory' ? (
                <>
                  <Users size={15} /> Staff Directory ({staff.length})
                </>
              ) : tab === 'salary' ? (
                <>
                  <DollarSign size={15} /> Monthly Salary &amp; Banking
                </>
              ) : tab === 'documents' ? (
                <>
                  <FolderOpen size={15} /> Documents
                </>
              ) : tab === 'submissions' ? (
                <>
                  <FileText size={15} /> Profile Submissions
                  {pendingSubmissionsCount > 0 ? (
                    <span
                      style={{
                        background: '#EF4444',
                        color: '#FFFFFF',
                        borderRadius: '9999px',
                        padding: '1px 7px',
                        fontSize: 11,
                        fontWeight: 800,
                      }}
                    >
                      {pendingSubmissionsCount}
                    </span>
                  ) : (
                    <span
                      style={{
                        background: '#E2E8F0',
                        color: '#475569',
                        borderRadius: '9999px',
                        padding: '1px 7px',
                        fontSize: 11,
                        fontWeight: 700,
                      }}
                    >
                      {submissions.length}
                    </span>
                  )}
                </>
              ) : tab === 'loans' ? (
                <>
                  <Banknote size={15} /> Loan Requests
                  {pendingLoansCount > 0 && (
                    <span
                      style={{
                        background: '#7C3AED',
                        color: '#FFFFFF',
                        borderRadius: '9999px',
                        padding: '1px 7px',
                        fontSize: 11,
                        fontWeight: 800,
                      }}
                    >
                      {pendingLoansCount}
                    </span>
                  )}
                </>
              ) : (
                <>
                  <CalendarOff size={15} /> Leave Requests
                  {pendingLeavesCount > 0 && (
                    <span
                      style={{
                        background: '#EA580C',
                        color: '#FFFFFF',
                        borderRadius: '9999px',
                        padding: '1px 7px',
                        fontSize: 11,
                        fontWeight: 800,
                      }}
                    >
                      {pendingLeavesCount}
                    </span>
                  )}
                </>
              )}
            </button>
          ))}
        </div>

        {/* ── Alerts ─────────────────────────────────────────────────────── */}
        {error && (
          <div
            style={{
              color: '#991B1B',
              background: '#FEF2F2',
              border: '1px solid #FECACA',
              padding: '12px 16px',
              borderRadius: 10,
              fontSize: 14,
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <AlertTriangle size={16} /> {error}
          </div>
        )}
        {successMsg && (
          <div
            style={{
              color: '#065F46',
              background: '#D1FAE5',
              border: '1px solid #6EE7B7',
              padding: '12px 16px',
              borderRadius: 10,
              fontSize: 14,
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <CheckCircle2 size={16} /> {successMsg}
          </div>
        )}

        {/* ── Create/Edit Form ──────────────────────────────────────────── */}
        {showForm && (
          <form onSubmit={handleSubmit} style={card}>
            <h3
              style={{
                margin: '0 0 20px',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              {editingId ? (
                <Edit size={18} color='#FF7F50' />
              ) : (
                <Plus size={18} color='#FF7F50' />
              )}
              {editingId
                ? 'Edit Staff Profile & Persistent Salary'
                : 'Register New Staff Member'}
            </h3>
            <div className='staff-form-grid'>
              <label style={lbl}>
                Full Name *
                <input
                  placeholder='Ex: John Doe'
                  required
                  value={form.name || ''}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  style={inp}
                />
              </label>
              <label style={lbl}>
                Employee ID
                <input
                  placeholder='Ex: 360-STF-014'
                  value={form.employeeId || ''}
                  onChange={(e) =>
                    setForm({ ...form, employeeId: e.target.value })
                  }
                  style={inp}
                />
              </label>
              <label style={lbl}>
                Email
                <input
                  type='email'
                  placeholder='john@360degreeglobalestate.org'
                  value={form.email || ''}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  style={inp}
                />
              </label>
              <label style={lbl}>
                Primary Phone *
                <input
                  placeholder='08012345678'
                  value={form.phone || ''}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  style={inp}
                />
              </label>
              <label style={lbl}>
                Emergency / Secondary Phone
                <input
                  placeholder='08098765432 (optional)'
                  value={form.emergencyPhone || ''}
                  onChange={(e) =>
                    setForm({ ...form, emergencyPhone: e.target.value })
                  }
                  style={inp}
                />
              </label>
              <label style={lbl}>
                Hire / Start Date (for 2-month eligibility)
                <input
                  type='date'
                  value={
                    form.hireDate ? String(form.hireDate).split('T')[0] : ''
                  }
                  onChange={(e) =>
                    setForm({ ...form, hireDate: e.target.value })
                  }
                  style={inp}
                />
              </label>
              <label style={lbl}>
                Department
                <input
                  placeholder='Security, Kitchen, Management…'
                  value={form.department || ''}
                  onChange={(e) =>
                    setForm({ ...form, department: e.target.value })
                  }
                  style={inp}
                />
              </label>
              <label style={lbl}>
                Position / Rank
                <input
                  placeholder='Supervisor, Receptionist…'
                  value={form.position || ''}
                  onChange={(e) =>
                    setForm({ ...form, position: e.target.value })
                  }
                  style={inp}
                />
              </label>
              <label
                style={{
                  ...lbl,
                  gridColumn: 'span 2',
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                  background: '#F8FAFC',
                  padding: '10px 14px',
                  borderRadius: 10,
                  border: '1px solid #E2E8F0',
                }}
              >
                <input
                  type='checkbox'
                  checked={form.active !== false}
                  onChange={(e) =>
                    setForm({ ...form, active: e.target.checked })
                  }
                  style={{ width: 18, height: 18 }}
                />
                <span>
                  Staff Account Status:{' '}
                  <strong
                    style={{
                      color: form.active !== false ? '#15803D' : '#DC2626',
                    }}
                  >
                    {form.active !== false ? 'ACTIVE' : 'DISABLED / INACTIVE'}
                  </strong>
                </span>
              </label>

              {/* Photo */}
              <div
                style={{
                  gridColumn: 'span 2',
                  background: '#F9FAFB',
                  padding: 16,
                  borderRadius: 12,
                }}
              >
                <label style={{ ...lbl, marginBottom: 8 }}>
                  Staff Passport Photo (Vertical Portrait)
                </label>
                <div
                  style={{
                    display: 'flex',
                    gap: 16,
                    alignItems: 'center',
                    flexWrap: 'wrap',
                  }}
                >
                  {form.photoUrl && !imageFile && (
                    <div style={{ position: 'relative' }}>
                      <img
                        src={form.photoUrl}
                        alt='Photo'
                        style={{
                          width: 64,
                          height: 80,
                          objectFit: 'cover',
                          borderRadius: 8,
                          border: '2px solid #ff7f50',
                          background: '#FFFFFF',
                        }}
                      />
                      {form.photoBgProcessed && (
                        <span
                          style={{
                            position: 'absolute',
                            bottom: -6,
                            left: '50%',
                            transform: 'translateX(-50%)',
                            background: '#059669',
                            color: '#fff',
                            fontSize: 9,
                            fontWeight: 800,
                            padding: '1px 6px',
                            borderRadius: 999,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          White BG
                        </span>
                      )}
                    </div>
                  )}
                  <input
                    type='file'
                    accept='image/*'
                    onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                    style={{ ...inp, flex: 1, minWidth: 200 }}
                  />
                  {(form.photoUrl || imageFile) && (
                    <LoaderButton
                      type='button'
                      loading={processingFormWhiteBg}
                      onClick={handleMakeFormPhotoWhiteBg}
                      style={{
                        ...btn,
                        background:
                          'linear-gradient(135deg, #FF7F50 0%, #EA582A 100%)',
                        padding: '10px 14px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        whiteSpace: 'nowrap',
                      }}
                      title='Remove photo background locally in browser and place on a pure white studio background'
                    >
                      <Sparkles size={14} />{' '}
                      {processingFormWhiteBg && whiteBgStatusText
                        ? whiteBgStatusText
                        : 'Make White Background'}
                    </LoaderButton>
                  )}
                  {form.originalPhotoUrl && form.photoBgProcessed && (
                    <button
                      type='button'
                      onClick={handleRevertFormPhoto}
                      style={{
                        ...smallBtn,
                        background: '#F1F5F9',
                        color: '#475569',
                        padding: '8px 10px',
                        fontSize: 11.5,
                      }}
                    >
                      Revert Original
                    </button>
                  )}
                </div>
              </div>

              {/* Banking & Base Salary */}
              <div
                style={{
                  gridColumn: 'span 2',
                  background: '#EFF6FF',
                  border: '1px solid #BFDBFE',
                  padding: 16,
                  borderRadius: 12,
                }}
              >
                <div
                  style={{
                    fontWeight: 800,
                    fontSize: 14,
                    color: '#1E3A8A',
                    marginBottom: 6,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <DollarSign size={16} color='#FF7F50' /> Persistent Banking
                  Details & Base Salary Structure
                </div>
                <div
                  style={{ fontSize: 12, color: '#475569', marginBottom: 14 }}
                >
                  Bank details and basic salary carry forward automatically
                  every month. Update here if staff receives a promotion or
                  changes bank accounts.
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr 1fr',
                    gap: 12,
                    marginBottom: 12,
                  }}
                >
                  <label style={lbl}>
                    Bank Name{' '}
                    {form.bankCode ? (
                      <span style={{ color: '#059669', fontWeight: 700 }}>
                        (Code: {form.bankCode})
                      </span>
                    ) : null}
                    {paystackBanks.length > 0 ? (
                      <select
                        value={form.bankCode || ''}
                        onChange={(e) => {
                          const code = e.target.value;
                          const matched = paystackBanks.find(
                            (b) => b.code === code,
                          );
                          setForm({
                            ...form,
                            bankCode: code,
                            bankName: matched ? matched.name : form.bankName,
                          });
                        }}
                        style={inp}
                      >
                        <option value=''>
                          {form.bankName
                            ? `${form.bankName} (Select to link Paystack code)`
                            : '-- Select Bank --'}
                        </option>
                        {paystackBanks.map((b) => (
                          <option key={`${b.code}-${b.name}`} value={b.code}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        placeholder='Ex: Access Bank'
                        value={form.bankName || ''}
                        onChange={(e) =>
                          setForm({ ...form, bankName: e.target.value })
                        }
                        style={inp}
                      />
                    )}
                  </label>
                  <label style={lbl}>
                    Account Number
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input
                        placeholder='0123456789'
                        maxLength={10}
                        value={form.accountNumber || ''}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            accountNumber: e.target.value.replace(/\D/g, ''),
                          })
                        }
                        style={{ ...inp, flex: 1, fontFamily: 'monospace' }}
                      />
                      <LoaderButton
                        type='button'
                        loading={resolvingFormAccount}
                        onClick={() =>
                          handleResolveBankAccount(
                            form.accountNumber || '',
                            form.bankCode || '',
                            'form',
                          )
                        }
                        style={{
                          ...smallBtn,
                          background: '#059669',
                          color: '#fff',
                          padding: '0 10px',
                          fontSize: 11,
                          whiteSpace: 'nowrap',
                        }}
                        title='Verify account name with Paystack'
                      >
                        Verify
                      </LoaderButton>
                    </div>
                  </label>
                  <label style={lbl}>
                    Account Name
                    <input
                      placeholder='Account Holder Name'
                      value={form.accountName || ''}
                      onChange={(e) =>
                        setForm({ ...form, accountName: e.target.value })
                      }
                      style={inp}
                    />
                  </label>
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: 12,
                  }}
                >
                  <label style={lbl}>
                    Basic Salary (₦)
                    <input
                      type='number'
                      min='0'
                      value={form.basicSalary || ''}
                      onChange={(e) =>
                        handleSalaryChange(
                          'basicSalary',
                          Number(e.target.value),
                        )
                      }
                      style={inp}
                    />
                  </label>
                  <label style={lbl}>
                    Allowances (₦)
                    <input
                      type='number'
                      min='0'
                      value={form.allowances || ''}
                      onChange={(e) =>
                        handleSalaryChange('allowances', Number(e.target.value))
                      }
                      style={inp}
                    />
                  </label>
                </div>
              </div>
            </div>

            <div
              style={{
                marginTop: 20,
                display: 'flex',
                gap: 10,
                justifyContent: 'flex-end',
              }}
            >
              <button
                type='button'
                onClick={() => {
                  setShowForm(false);
                  setEditingId(null);
                }}
                style={{ ...smallBtn, padding: '10px 18px' }}
              >
                Cancel
              </button>
              <LoaderButton
                type='submit'
                loading={loading || uploadingImage}
                style={{ ...btn, padding: '10px 24px' }}
              >
                {editingId ? 'Save Profile Changes' : 'Register Staff Member'}
              </LoaderButton>
            </div>
          </form>
        )}

        {/* ── VIEW 1: STAFF DIRECTORY ────────────────────────────────────── */}
        {activeTab === 'directory' &&
          (() => {
            const activeCount = staff.filter((s) => s.active !== false).length;
            const inactiveCount = staff.filter(
              (s) => s.active === false,
            ).length;
            const visibleStaff = staff.filter((s) => {
              if (staffStatusFilter === 'active' && s.active === false) return false;
              if (staffStatusFilter === 'inactive' && s.active !== false) return false;
              if (staffSearch.trim()) {
                const q = staffSearch.toLowerCase().trim();
                const hay = [
                  s.name,
                  s.email,
                  s.employeeId,
                  s.phone,
                  s.department,
                  s.position,
                  s.role,
                  (s as any).location,
                  s.bankName,
                  s.accountNumber,
                  s.accountName,
                ]
                  .filter(Boolean)
                  .join(' ')
                  .toLowerCase();
                if (!hay.includes(q)) return false;
              }
              return true;
            });
            return (
              <div style={card}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 16,
                    flexWrap: 'wrap',
                    gap: 12,
                  }}
                >
                  <div>
                    <h3 style={{ margin: '0 0 4px' }}>
                      Staff Roster ({visibleStaff.length})
                    </h3>
                    <p style={{ margin: 0, fontSize: 13, color: '#666' }}>
                      Manage active/disabled status, contact numbers, and CR80
                      vertical ID badges
                    </p>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      gap: 8,
                      flexWrap: 'wrap',
                      alignItems: 'center',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        background: '#F1F5F9',
                        padding: 3,
                        borderRadius: 10,
                        gap: 2,
                      }}
                    >
                      {(
                        [
                          { id: 'all', label: `All (${staff.length})` },
                          { id: 'active', label: `Active (${activeCount})` },
                          {
                            id: 'inactive',
                            label: `Disabled (${inactiveCount})`,
                          },
                        ] as const
                      ).map((pill) => (
                        <button
                          key={pill.id}
                          onClick={() => setStaffStatusFilter(pill.id)}
                          style={{
                            border: 'none',
                            background:
                              staffStatusFilter === pill.id
                                ? '#FFFFFF'
                                : 'transparent',
                            color:
                              staffStatusFilter === pill.id
                                ? '#0F172A'
                                : '#64748B',
                            fontWeight:
                              staffStatusFilter === pill.id ? 700 : 500,
                            padding: '6px 12px',
                            borderRadius: 8,
                            fontSize: 12,
                            cursor: 'pointer',
                            boxShadow:
                              staffStatusFilter === pill.id
                                ? '0 1px 3px rgba(0,0,0,0.1)'
                                : 'none',
                          }}
                        >
                          {pill.label}
                        </button>
                      ))}
                    </div>
                    {visibleStaff.length > 0 && (
                      <>
                        <button
                          onClick={() =>
                            setSelectedIds(
                              new Set(visibleStaff.map((s) => s.$id)),
                            )
                          }
                          style={{
                            ...smallBtn,
                            background: '#EFF6FF',
                            color: '#1D4ED8',
                          }}
                        >
                          Select All
                        </button>
                        <button
                          onClick={() => setSelectedIds(new Set())}
                          style={{ ...smallBtn }}
                        >
                          Clear
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Search bar for Staff Directory */}
                <div style={{ position: 'relative', marginBottom: 14 }}>
                  <Search
                    size={16}
                    color='#94A3B8'
                    style={{
                      position: 'absolute',
                      left: 12,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      pointerEvents: 'none',
                    }}
                  />
                  <input
                    type='text'
                    value={staffSearch}
                    onChange={(e) => setStaffSearch(e.target.value)}
                    placeholder='Search staff by name, email, Staff ID, phone, department, position, bank, or account number…'
                    style={{
                      ...inp,
                      width: '100%',
                      paddingLeft: 38,
                      paddingRight: staffSearch ? 36 : 12,
                      background: '#F8FAFC',
                      boxSizing: 'border-box',
                    }}
                  />
                  {staffSearch && (
                    <button
                      type='button'
                      onClick={() => setStaffSearch('')}
                      title='Clear search'
                      style={{
                        position: 'absolute',
                        right: 10,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        color: '#64748B',
                        display: 'flex',
                        alignItems: 'center',
                      }}
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>

                {loading ? (
                  <div style={{ textAlign: 'center', padding: 40 }}>
                    <Spinner size={24} color='#ff7f50' />
                  </div>
                ) : (
                  <div className='staff-table-wrap'>
                    <table
                      style={{
                        width: '100%',
                        borderCollapse: 'collapse',
                        textAlign: 'left',
                      }}
                    >
                      <thead>
                        <tr
                          style={{
                            borderBottom: '2px solid #F3F4F6',
                            background: '#FAFAFA',
                          }}
                        >
                          <th style={{ padding: '12px 8px' }}></th>
                          <th style={{ padding: 12 }}>Photo</th>
                          <th style={{ padding: 12 }}>
                            Staff Details &amp; Contact
                          </th>
                          <th style={{ padding: 12 }}>Dept &amp; Rank</th>
                          <th style={{ padding: 12 }}>Status</th>
                          <th style={{ padding: 12, textAlign: 'right' }}>
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleStaff.map((m) => (
                          <tr
                            key={m.$id}
                            style={{
                              borderBottom: '1px solid #F3F4F6',
                              opacity: m.active ? 1 : 0.72,
                              background: m.active
                                ? 'transparent'
                                : '#FEF2F244',
                            }}
                          >
                            <td style={{ padding: '10px 8px' }}>
                              <input
                                type='checkbox'
                                checked={selectedIds.has(m.$id)}
                                onChange={() => toggleSelection(m.$id)}
                              />
                            </td>
                            <td style={{ padding: 10 }}>
                              <div
                                style={{
                                  width: 44,
                                  height: 52,
                                  borderRadius: 6,
                                  background: '#eee',
                                  overflow: 'hidden',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  border: '1px solid #E5E7EB',
                                }}
                              >
                                {m.photoUrl ? (
                                  <img
                                    src={m.photoUrl}
                                    alt={m.name}
                                    style={{
                                      width: '100%',
                                      height: '100%',
                                      objectFit: 'cover',
                                    }}
                                  />
                                ) : (
                                  <User size={22} color='#9CA3AF' />
                                )}
                              </div>
                            </td>
                            <td style={{ padding: 10 }}>
                              <div style={{ fontWeight: 700, color: '#111' }}>
                                {m.name}
                              </div>
                              <div
                                style={{
                                  fontSize: 12,
                                  color: '#666',
                                  fontFamily: 'monospace',
                                }}
                              >
                                ID: {m.employeeId || 'N/A'}
                              </div>
                              <div
                                style={{
                                  display: 'flex',
                                  gap: 10,
                                  flexWrap: 'wrap',
                                  marginTop: 3,
                                }}
                              >
                                {m.phone ? (
                                  <a
                                    href={`tel:${m.phone}`}
                                    style={{
                                      fontSize: 12,
                                      color: '#0284C7',
                                      fontWeight: 600,
                                      textDecoration: 'none',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: 3,
                                    }}
                                  >
                                    <Phone size={11} /> {m.phone}
                                  </a>
                                ) : (
                                  <span
                                    style={{ fontSize: 11.5, color: '#94A3B8' }}
                                  >
                                    No phone
                                  </span>
                                )}
                                {m.email && (
                                  <span
                                    style={{
                                      fontSize: 11.5,
                                      color: '#64748B',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: 3,
                                    }}
                                  >
                                    <Mail size={11} /> {m.email}
                                  </span>
                                )}
                              </div>
                              {m.emergencyPhone && (
                                <div
                                  style={{
                                    fontSize: 11,
                                    color: '#B45309',
                                    marginTop: 2,
                                  }}
                                >
                                  Emergency: {m.emergencyPhone}
                                </div>
                              )}
                            </td>
                            <td style={{ padding: 10 }}>
                              <div style={{ fontWeight: 600 }}>
                                {m.department || 'General'}
                              </div>
                              <div style={{ fontSize: 12, color: '#666' }}>
                                {m.position || 'Staff'}
                              </div>
                            </td>
                            <td style={{ padding: 10 }}>
                              <span
                                style={{
                                  padding: '4px 10px',
                                  borderRadius: 999,
                                  fontSize: 12,
                                  fontWeight: 700,
                                  background:
                                    m.employmentStatus === 'suspended'
                                      ? '#FEF3C7'
                                      : m.active
                                        ? '#DCFCE7'
                                        : '#FEE2E2',
                                  color:
                                    m.employmentStatus === 'suspended'
                                      ? '#92400E'
                                      : m.active
                                        ? '#15803D'
                                        : '#B91C1C',
                                }}
                              >
                                {m.employmentStatus === 'suspended'
                                  ? 'Suspended'
                                  : m.active
                                    ? 'Active'
                                    : 'Disabled'}
                              </span>
                              {!m.active && m.statusReason && (
                                <div
                                  style={{
                                    fontSize: 10.5,
                                    color: '#991B1B',
                                    marginTop: 3,
                                    maxWidth: 140,
                                  }}
                                >
                                  {m.statusReason}
                                </div>
                              )}
                            </td>
                            <td style={{ padding: 10, textAlign: 'right' }}>
                              <div
                                style={{
                                  display: 'flex',
                                  gap: 6,
                                  justifyContent: 'flex-end',
                                  alignItems: 'center',
                                  flexWrap: 'wrap',
                                }}
                              >
                                {m.employmentStatus !== 'suspended' && (
                                  <LoaderButton
                                    loading={togglingStatusId === m.$id}
                                    onClick={() => handleSetStaffStatus(m, 'suspended')}
                                    title="Suspend this staff member (blocks dashboard access)"
                                    style={{
                                      ...smallBtn,
                                      background: '#FEF3C7',
                                      color: '#92400E',
                                    }}
                                  >
                                    Suspend
                                  </LoaderButton>
                                )}
                                <LoaderButton
                                  loading={togglingStatusId === m.$id}
                                  onClick={() => handleToggleStaffStatus(m)}
                                  title={
                                    m.active
                                      ? 'Disable this staff member'
                                      : 'Re-activate this staff member'
                                  }
                                  style={{
                                    ...smallBtn,
                                    background: m.active
                                      ? '#FEF3C7'
                                      : '#DCFCE7',
                                    color: m.active ? '#B45309' : '#15803D',
                                    border: m.active
                                      ? '1px solid #FDE68A'
                                      : '1px solid #86EFAC',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 4,
                                  }}
                                >
                                  {m.active ? (
                                    <Ban size={12} />
                                  ) : (
                                    <Power size={12} />
                                  )}
                                  {m.active ? 'Disable' : 'Activate'}
                                </LoaderButton>
                                {m.photoUrl && (
                                  <LoaderButton
                                    loading={whiteBgStaffId === m.$id}
                                    onClick={() => handleMakeStaffWhiteBg(m)}
                                    title='Remove background locally in browser and place on a pure white studio background'
                                    style={{
                                      ...smallBtn,
                                      background: m.photoBgProcessed
                                        ? '#ECFDF5'
                                        : '#FFF7ED',
                                      color: m.photoBgProcessed
                                        ? '#047857'
                                        : '#C2410C',
                                      border: m.photoBgProcessed
                                        ? '1px solid #A7F3D0'
                                        : '1px solid #FED7AA',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: 4,
                                    }}
                                  >
                                    <Sparkles size={12} />{' '}
                                    {whiteBgStaffId === m.$id && whiteBgStatusText
                                      ? whiteBgStatusText
                                      : m.photoBgProcessed
                                        ? 'Re-run White BG'
                                        : 'White BG'}
                                  </LoaderButton>
                                )}
                                <LoaderButton
                                  onClick={() => handleSingleGenerate(m)}
                                  style={{
                                    ...smallBtn,
                                    background: '#EFF6FF',
                                    color: '#1D4ED8',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 4,
                                  }}
                                >
                                  <IdCard size={12} /> ID Card
                                </LoaderButton>
                                <LoaderButton
                                  onClick={() => handleEdit(m)}
                                  style={{
                                    ...smallBtn,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 4,
                                  }}
                                >
                                  <Edit size={12} /> Edit
                                </LoaderButton>
                                <LoaderButton
                                  loading={deletingId === m.$id}
                                  onClick={() => handleDelete(m.$id)}
                                  style={{
                                    ...smallBtn,
                                    background: '#FEE2E2',
                                    color: '#DC2626',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                  }}
                                >
                                  <Trash2 size={12} />
                                </LoaderButton>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {visibleStaff.length === 0 && !loading && (
                      <div
                        style={{
                          textAlign: 'center',
                          padding: 40,
                          color: '#9CA3AF',
                        }}
                      >
                        No staff found for this filter.
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

        {/* ── VIEW 2: MONTHLY SALARY & BANKING ────────────────────────────── */}
        {activeTab === 'salary' && (
          <div style={{ display: 'grid', gap: 20 }}>
            {/* Sub-Tab Navigation Bar & Month Selector */}
            <div style={{ ...card, padding: 18 }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 14,
                }}
              >
                {/* Subtabs */}
                <div
                  style={{
                    display: 'flex',
                    gap: 8,
                    background: '#F1F5F9',
                    padding: 4,
                    borderRadius: 10,
                  }}
                >
                  <button
                    onClick={() => setSalarySubTab('schedule')}
                    style={{
                      padding: '8px 16px',
                      borderRadius: 8,
                      border: 'none',
                      cursor: 'pointer',
                      fontWeight: 700,
                      fontSize: 13,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      background:
                        salarySubTab === 'schedule' ? '#fff' : 'transparent',
                      color:
                        salarySubTab === 'schedule' ? '#0F172A' : '#64748B',
                      boxShadow:
                        salarySubTab === 'schedule'
                          ? '0 2px 6px rgba(0,0,0,0.08)'
                          : 'none',
                    }}
                  >
                    <Calendar
                      size={14}
                      color={
                        salarySubTab === 'schedule' ? '#FF7F50' : '#64748B'
                      }
                    />
                    Monthly Schedule ({selectedMonthName} {selectedYear})
                  </button>
                  <button
                    onClick={() => setSalarySubTab('history')}
                    style={{
                      padding: '8px 16px',
                      borderRadius: 8,
                      border: 'none',
                      cursor: 'pointer',
                      fontWeight: 700,
                      fontSize: 13,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      background:
                        salarySubTab === 'history' ? '#fff' : 'transparent',
                      color: salarySubTab === 'history' ? '#0F172A' : '#64748B',
                      boxShadow:
                        salarySubTab === 'history'
                          ? '0 2px 6px rgba(0,0,0,0.08)'
                          : 'none',
                    }}
                  >
                    <History
                      size={14}
                      color={salarySubTab === 'history' ? '#FF7F50' : '#64748B'}
                    />
                    Past Months & Reports Archive
                  </button>
                </div>

                {/* Month & Year Selectors */}
                <div
                  style={{
                    display: 'flex',
                    gap: 10,
                    alignItems: 'center',
                    flexWrap: 'wrap',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      background: '#F8FAFC',
                      border: '1px solid #E2E8F0',
                      padding: '6px 12px',
                      borderRadius: 10,
                    }}
                  >
                    <Calendar size={15} color='#FF7F50' />
                    <span
                      style={{
                        fontSize: 13,
                        fontWeight: 700,
                        color: '#334155',
                      }}
                    >
                      Period:
                    </span>
                    <select
                      value={selectedMonth}
                      onChange={(e) => setSelectedMonth(e.target.value)}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        fontWeight: 700,
                        fontSize: 13,
                        color: '#0F172A',
                        cursor: 'pointer',
                      }}
                    >
                      {MONTHS_LIST.map((m) => (
                        <option key={m.value} value={m.value}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={selectedYear}
                      onChange={(e) => setSelectedYear(e.target.value)}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        fontWeight: 700,
                        fontSize: 13,
                        color: '#0F172A',
                        cursor: 'pointer',
                      }}
                    >
                      {YEARS_LIST.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    onClick={() => {
                      const cur = new Date();
                      setSelectedYear(String(cur.getFullYear()));
                      setSelectedMonth(
                        String(cur.getMonth() + 1).padStart(2, '0'),
                      );
                    }}
                    style={{
                      ...smallBtn,
                      background: '#EFF6FF',
                      color: '#1D4ED8',
                      padding: '8px 12px',
                    }}
                  >
                    Current Month
                  </button>

                  <LoaderButton
                    loading={loadingMonthlyPayroll || loadingPayoutStatus}
                    onClick={() => {
                      fetchMonthlyPayroll(selectedYear, selectedMonth);
                      fetchPayoutStatus(selectedYear, selectedMonth);
                    }}
                    style={{
                      ...smallBtn,
                      padding: '8px 12px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                    }}
                    title='Refresh schedule & Paystack status'
                  >
                    <RefreshCw size={13} />
                  </LoaderButton>
                </div>
              </div>
            </div>

            {/* KPI Cards for Selected Month */}
            <div className='payroll-kpi-grid'>
              <div
                style={{
                  ...card,
                  padding: 16,
                  borderLeft: '4px solid #1E293B',
                }}
              >
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: '#64748B',
                    textTransform: 'uppercase',
                  }}
                >
                  Staff on Schedule
                </div>
                <div
                  style={{
                    fontSize: 22,
                    fontWeight: 900,
                    color: '#0F172A',
                    marginTop: 4,
                  }}
                >
                  {currentMonthTotals.eligibleCount} Eligible
                </div>
                <div style={{ fontSize: 11, color: '#94A3B8', marginTop: 2 }}>
                  {currentMonthTotals.count} total · {currentMonthTotals.excludedCount} excluded / ₦0
                </div>
              </div>

              <div
                style={{
                  ...card,
                  padding: 16,
                  borderLeft: '4px solid #1E40AF',
                }}
              >
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: '#1E40AF',
                    textTransform: 'uppercase',
                  }}
                >
                  Total Basic Salary
                </div>
                <div
                  style={{
                    fontSize: 22,
                    fontWeight: 900,
                    color: '#1E3A8A',
                    marginTop: 4,
                  }}
                >
                  ₦{currentMonthTotals.totalBasic.toLocaleString()}
                </div>
                <div style={{ fontSize: 11, color: '#60A5FA', marginTop: 2 }}>
                  Persistent base pay
                </div>
              </div>

              <div
                style={{
                  ...card,
                  padding: 16,
                  borderLeft: '4px solid #059669',
                }}
              >
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: '#059669',
                    textTransform: 'uppercase',
                  }}
                >
                  Total Allowances
                </div>
                <div
                  style={{
                    fontSize: 22,
                    fontWeight: 900,
                    color: '#047857',
                    marginTop: 4,
                  }}
                >
                  +₦{currentMonthTotals.totalAllowances.toLocaleString()}
                </div>
                <div style={{ fontSize: 11, color: '#34D399', marginTop: 2 }}>
                  Welfare & housing
                </div>
              </div>

              <div
                style={{
                  ...card,
                  padding: 16,
                  borderLeft: '4px solid #DC2626',
                }}
              >
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: '#DC2626',
                    textTransform: 'uppercase',
                  }}
                >
                  {selectedMonthName.slice(0, 3)} Deductions
                </div>
                <div
                  style={{
                    fontSize: 22,
                    fontWeight: 900,
                    color: '#B91C1C',
                    marginTop: 4,
                  }}
                >
                  -₦{currentMonthTotals.totalDeductions.toLocaleString()}
                </div>
                <div style={{ fontSize: 11, color: '#F87171', marginTop: 2 }}>
                  {currentMonthTotals.totalCarryoverLoans > 0
                    ? `Applied this month (+₦${currentMonthTotals.totalCarryoverLoans.toLocaleString()} loan carried over)`
                    : 'Applied this month'}
                </div>
              </div>

              <div
                style={{
                  ...card,
                  padding: 16,
                  borderLeft: '4px solid #FF7F50',
                  background:
                    'linear-gradient(135deg, #FFF7ED 0%, #FFFFFF 100%)',
                }}
              >
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: '#EA580C',
                    textTransform: 'uppercase',
                  }}
                >
                  Net Bank Payout
                </div>
                <div
                  style={{
                    fontSize: 22,
                    fontWeight: 900,
                    color: '#C2410C',
                    marginTop: 4,
                  }}
                >
                  ₦{currentMonthTotals.totalNet.toLocaleString()}
                </div>
                <div style={{ fontSize: 11, color: '#FB923C', marginTop: 2 }}>
                  Credit Advice Total
                </div>
              </div>
            </div>

            {/* Sub-tab 1: Monthly Schedule */}
            {salarySubTab === 'schedule' && (
              <div style={card}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 16,
                    flexWrap: 'wrap',
                    gap: 12,
                  }}
                >
                  <div>
                    <h3
                      style={{
                        margin: '0 0 4px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <Calendar size={18} color='#FF7F50' />
                      Monthly Bank Payment Schedule · {selectedMonthName}{' '}
                      {selectedYear}
                    </h3>
                    <p style={{ margin: 0, fontSize: 13, color: '#64748B' }}>
                      Bank details & base salary carry over every month.
                      Deductions and deduction reasons are updated uniquely per
                      month.
                    </p>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      gap: 10,
                      flexWrap: 'wrap',
                      alignItems: 'center',
                    }}
                  >
                    <LoaderButton
                      loading={savingMonthlyPayroll}
                      onClick={handleBulkSaveMonthlyPayroll}
                      style={{
                        ...btn,
                        background: '#2563EB',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <Save size={14} /> Save {selectedMonthName} Payroll
                    </LoaderButton>
                    <LoaderButton
                      loading={downloadingPayrollPdf}
                      onClick={downloadPayrollPDF}
                      style={{
                        ...btn,
                        background: '#1a365d',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <FileDown size={14} /> Export Bank Advice (PDF)
                    </LoaderButton>
                    <LoaderButton
                      loading={downloadingCsv}
                      onClick={downloadPaystackBulkCSV}
                      style={{
                        ...btn,
                        background: '#059669',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                      }}
                      title='Download exact Paystack Bulk Transfers upload CSV'
                    >
                      <Download size={14} /> Paystack Bulk CSV
                    </LoaderButton>
                    <LoaderButton
                      loading={downloadingCsv}
                      onClick={downloadPayrollCSV}
                      style={{
                        ...btn,
                        background: '#10B981',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <Download size={14} /> Export Bank CSV
                    </LoaderButton>
                  </div>
                </div>

                {/* Auto-Detected Staff Loan Deductions Banner */}
                {detectedLoansForMonth > 0 && (
                  <div
                    style={{
                      background: '#F5F3FF',
                      border: '1px solid #DDD6FE',
                      borderRadius: 10,
                      padding: '10px 14px',
                      marginBottom: 14,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      fontSize: 12.5,
                      color: '#5B21B6',
                      fontWeight: 700,
                    }}
                  >
                    <Banknote size={16} color='#7C3AED' />
                    <span>
                      Salary Loan Auto-Detection Active: {detectedLoansForMonth}{' '}
                      staff loan installment(s) (10%/month) have been
                      automatically detected and applied to {selectedMonthName}{' '}
                      {selectedYear} deductions.
                    </span>
                  </div>
                )}

                {/* ── Paystack Bulk Salary Payout Panel (Available Anytime) ── */}
                {payoutStatus && (
                  <div
                    style={{
                      background:
                        'linear-gradient(135deg, #ECFDF5 0%, #F0FDF4 100%)',
                      border: '1.5px solid #6EE7B7',
                      borderRadius: 12,
                      padding: '14px 16px',
                      marginBottom: 16,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 12,
                      }}
                    >
                      <div style={{ flex: 1, minWidth: 260 }}>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            fontWeight: 800,
                            fontSize: 14,
                            color: '#065F46',
                          }}
                        >
                          <Banknote size={18} color='#059669' />
                          {`Paystack Bulk Salary Payout Ready (${selectedMonthName} ${selectedYear})`}
                        </div>
                        <div
                          style={{
                            fontSize: 12.5,
                            color: '#475569',
                            marginTop: 4,
                            lineHeight: 1.45,
                          }}
                        >
                          Ready to disburse anytime (Day{' '}
                          {payoutStatus.dayOfMonth} of month, WAT).{' '}
                          <strong>
                            {payoutStatus.totals?.eligibleCount || 0}
                          </strong>{' '}
                          eligible staff ready for{' '}
                          <strong>
                            ₦
                            {(
                              payoutStatus.totals?.totalEligibleNetNaira || 0
                            ).toLocaleString()}
                          </strong>{' '}
                          net payout
                          {(payoutStatus.totals?.totalLoanDeductionsNaira ||
                            0) > 0
                            ? ` (after ₦${(payoutStatus.totals.totalLoanDeductionsNaira || 0).toLocaleString()} active loan deductions)`
                            : ''}
                          .
                        </div>
                        <div
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: 10,
                            marginTop: 8,
                            fontSize: 11.5,
                            fontWeight: 700,
                          }}
                        >
                          {payoutStatus.paystackBalance?.available ? (
                            <span
                              style={{
                                background: '#FFFFFF',
                                border: '1px solid #CBD5E1',
                                padding: '3px 9px',
                                borderRadius: 999,
                                color: '#0F172A',
                              }}
                            >
                              Paystack NGN Balance: ₦
                              {(
                                payoutStatus.paystackBalance.balanceNaira || 0
                              ).toLocaleString()}
                            </span>
                          ) : (
                            <span
                              style={{
                                background: '#FEF2F2',
                                border: '1px solid #FECACA',
                                padding: '3px 9px',
                                borderRadius: 999,
                                color: '#B91C1C',
                              }}
                            >
                              Paystack Balance Unavailable (
                              {payoutStatus.paystackBalance?.error ||
                                'Check API Key'}
                              )
                            </span>
                          )}
                          <span
                            style={{
                              background: '#DCFCE7',
                              color: '#166534',
                              padding: '3px 9px',
                              borderRadius: 999,
                            }}
                          >
                            Paid: {payoutStatus.totals?.alreadyPaidCount || 0}
                          </span>
                          {(payoutStatus.totals?.processingCount || 0) > 0 && (
                            <span
                              style={{
                                background: '#DBEAFE',
                                color: '#1E40AF',
                                padding: '3px 9px',
                                borderRadius: 999,
                              }}
                            >
                              Processing: {payoutStatus.totals.processingCount}
                            </span>
                          )}
                          {(payoutStatus.totals?.ineligibleCount || 0) > 0 && (
                            <span
                              style={{
                                background: '#F3E8FF',
                                color: '#6B21A8',
                                padding: '3px 9px',
                                borderRadius: 999,
                                fontWeight: 700,
                              }}
                            >
                              Not Eligible / ₦0 Salary:{' '}
                              {payoutStatus.totals.ineligibleCount}
                            </span>
                          )}
                          {(payoutStatus.totals?.missingBankCount || 0) > 0 && (
                            <span
                              style={{
                                background: '#FEF3C7',
                                color: '#92400E',
                                padding: '3px 9px',
                                borderRadius: 999,
                              }}
                            >
                              Missing Bank/Code:{' '}
                              {payoutStatus.totals.missingBankCount}
                            </span>
                          )}
                          {(payoutStatus.totals?.failedCount || 0) > 0 && (
                            <span
                              style={{
                                background: '#FEE2E2',
                                color: '#991B1B',
                                padding: '3px 9px',
                                borderRadius: 999,
                              }}
                            >
                              Failed: {payoutStatus.totals.failedCount}
                            </span>
                          )}
                        </div>
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          gap: 8,
                          flexWrap: 'wrap',
                          alignItems: 'center',
                        }}
                      >
                        {canManagePayroll ? (
                          <>
                            <LoaderButton
                              loading={syncingRecipients}
                              onClick={handleSyncPaystackRecipients}
                              style={{
                                ...smallBtn,
                                background: '#FFFFFF',
                                color: '#1E3A8A',
                                border: '1px solid #93C5FD',
                                padding: '9px 14px',
                                fontWeight: 700,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 6,
                              }}
                              title='Match bank codes and register Paystack transfer recipients for staff'
                            >
                              <ShieldCheck size={14} /> Sync Bank Recipients
                            </LoaderButton>

                            {(payoutStatus.totals?.failedCount || 0) > 0 && (
                              <LoaderButton
                                loading={retryingFailed}
                                onClick={handleRetryFailedTransfers}
                                style={{
                                  ...btn,
                                  background: '#D97706',
                                  padding: '9px 14px',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 6,
                                }}
                              >
                                <RefreshCw size={14} /> Retry Failed (
                                {payoutStatus.totals.failedCount})
                              </LoaderButton>
                            )}

                            <button
                              type='button'
                              disabled={
                                (payoutStatus.totals?.eligibleCount || 0) === 0
                              }
                              onClick={() => {
                                setDisburseConfirmText('');
                                setShowDisburseModal(true);
                              }}
                              style={{
                                ...btn,
                                background:
                                  (payoutStatus.totals?.eligibleCount || 0) > 0
                                    ? '#059669'
                                    : '#94A3B8',
                                cursor:
                                  (payoutStatus.totals?.eligibleCount || 0) > 0
                                    ? 'pointer'
                                    : 'not-allowed',
                                padding: '10px 18px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 7,
                                fontWeight: 800,
                                boxShadow:
                                  (payoutStatus.totals?.eligibleCount || 0) > 0
                                    ? '0 4px 12px rgba(5, 150, 105, 0.3)'
                                    : 'none',
                              }}
                            >
                              <Banknote size={16} />
                              Pay All Staff via Paystack (
                              {payoutStatus.totals?.eligibleCount || 0})
                            </button>
                          </>
                        ) : (
                          <span
                            style={{
                              fontSize: 11.5,
                              fontWeight: 700,
                              color: '#64748B',
                              background: '#F8FAFC',
                              border: '1px solid #CBD5E1',
                              padding: '7px 12px',
                              borderRadius: 8,
                            }}
                          >
                            View-only · Requires Payroll Disbursement permission
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Search / Filter Staff in this Month */}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                    marginBottom: 14,
                    flexWrap: 'wrap',
                  }}
                >
                  <div
                    style={{
                      position: 'relative',
                      flex: 1,
                      minWidth: 260,
                      maxWidth: 420,
                    }}
                  >
                    <Search
                      size={15}
                      style={{
                        position: 'absolute',
                        left: 12,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        color: '#94A3B8',
                      }}
                    />
                    <input
                      type='text'
                      value={monthSearchFilter}
                      onChange={(e) => setMonthSearchFilter(e.target.value)}
                      placeholder='Search staff name, ID, department, or bank...'
                      style={{
                        ...inp,
                        paddingLeft: 36,
                        paddingRight: 32,
                        fontSize: 13,
                        background: '#F8FAFC',
                      }}
                    />
                    {monthSearchFilter && (
                      <button
                        onClick={() => setMonthSearchFilter('')}
                        style={{
                          position: 'absolute',
                          right: 10,
                          top: '50%',
                          transform: 'translateY(-50%)',
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          color: '#94A3B8',
                        }}
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                  <div
                    style={{ fontSize: 12, color: '#64748B', fontWeight: 600 }}
                  >
                    Showing{' '}
                    {
                      monthlyRecords.filter((r) => {
                        if (!monthSearchFilter.trim()) return true;
                        const q = monthSearchFilter.toLowerCase();
                        return (
                          (r.staffName || '').toLowerCase().includes(q) ||
                          (r.employeeId || '').toLowerCase().includes(q) ||
                          (r.department || '').toLowerCase().includes(q) ||
                          (r.bankName || '').toLowerCase().includes(q) ||
                          (r.accountNumber || '').toLowerCase().includes(q)
                        );
                      }).length
                    }{' '}
                    of {monthlyRecords.length} staff records
                  </div>
                </div>

                {loadingMonthlyPayroll ? (
                  <div style={{ textAlign: 'center', padding: 40 }}>
                    <Spinner size={24} color='#ff7f50' />
                  </div>
                ) : (
                  <div
                    className='payroll-table-scroll'
                    style={{
                      overflowX: 'auto',
                      width: '100%',
                      WebkitOverflowScrolling: 'touch',
                      borderRadius: 10,
                      border: '1px solid #E2E8F0',
                      background: '#FFFFFF',
                    }}
                  >
                    <table
                      style={{
                        minWidth: 1180,
                        width: '100%',
                        borderCollapse: 'collapse',
                        textAlign: 'left',
                      }}
                    >
                      <thead>
                        <tr
                          style={{
                            borderBottom: '2px solid #E2E8F0',
                            background: '#F8FAFC',
                          }}
                        >
                          <th style={{ padding: '14px 12px', width: 40 }}>#</th>
                          <th style={{ padding: '14px 12px' }}>Staff Member</th>
                          <th style={{ padding: '14px 12px' }}>
                            Bank & Account
                          </th>
                          <th
                            style={{ padding: '14px 12px', textAlign: 'right' }}
                          >
                            Basic (₦)
                          </th>
                          <th
                            style={{ padding: '14px 12px', textAlign: 'right' }}
                          >
                            Allowances (₦)
                          </th>
                          <th
                            style={{
                              padding: '14px 12px',
                              textAlign: 'right',
                              color: '#DC2626',
                            }}
                          >
                            Month Deduction
                          </th>
                          <th style={{ padding: '14px 12px' }}>
                            Deduction Reason
                          </th>
                          <th
                            style={{
                              padding: '14px 12px',
                              textAlign: 'right',
                              color: '#1E3A8A',
                            }}
                          >
                            Net Payout (₦)
                          </th>
                          <th
                            style={{
                              padding: '14px 12px',
                              textAlign: 'center',
                            }}
                          >
                            Status
                          </th>
                          <th
                            style={{
                              padding: '14px 12px',
                              textAlign: 'center',
                            }}
                          >
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {monthlyRecords
                          .filter((r) => {
                            if (!monthSearchFilter.trim()) return true;
                            const q = monthSearchFilter.toLowerCase();
                            return (
                              (r.staffName || '').toLowerCase().includes(q) ||
                              (r.employeeId || '').toLowerCase().includes(q) ||
                              (r.department || '').toLowerCase().includes(q) ||
                              (r.bankName || '').toLowerCase().includes(q) ||
                              (r.accountNumber || '').toLowerCase().includes(q)
                            );
                          })
                          .sort((a, b) => {
                            const netA = Math.max(
                              0,
                              (Number(a.basicSalary) || 0) +
                                (Number(a.allowances) || 0) -
                                (Number(a.deductions) || 0),
                            );
                            const netB = Math.max(
                              0,
                              (Number(b.basicSalary) || 0) +
                                (Number(b.allowances) || 0) -
                                (Number(b.deductions) || 0),
                            );
                            if (netB !== netA) return netB - netA;
                            const basicDiff =
                              (Number(b.basicSalary) || 0) -
                              (Number(a.basicSalary) || 0);
                            if (basicDiff !== 0) return basicDiff;
                            return String(a.staffName || '').localeCompare(
                              String(b.staffName || ''),
                              undefined,
                              { sensitivity: 'base' },
                            );
                          })
                          .map((r, idx) => {
                            const gross =
                              (Number(r.basicSalary) || 0) +
                              (Number(r.allowances) || 0);
                            const totalDed = Number(r.deductions) || 0;
                            const net = Math.max(0, gross - totalDed);
                            const excessLoanLeft = Math.max(0, totalDed - gross);
                            const autoLoanZero = gross > 0 && totalDed >= gross;
                            const isManualIneligible =
                              (r as any).salaryEligible === false && !autoLoanZero;
                            const isRowIneligible =
                              autoLoanZero || (r as any).salaryEligible === false;
                            return (
                              <tr
                                key={r.staffId || idx}
                                style={{
                                  borderBottom: '1px solid #F1F5F9',
                                  transition: 'background 0.15s',
                                }}
                                onMouseEnter={(e) =>
                                  (e.currentTarget.style.background = '#F8FAFC')
                                }
                                onMouseLeave={(e) =>
                                  (e.currentTarget.style.background =
                                    'transparent')
                                }
                              >
                                <td
                                  style={{
                                    padding: '12px',
                                    color: '#94A3B8',
                                    fontSize: 12,
                                    fontWeight: 600,
                                  }}
                                >
                                  {idx + 1}
                                </td>
                                <td style={{ padding: '12px' }}>
                                  <div
                                    style={{
                                      fontWeight: 700,
                                      color: '#0F172A',
                                      fontSize: 13.5,
                                    }}
                                  >
                                    {r.staffName}
                                  </div>
                                  <div
                                    style={{
                                      fontSize: 11,
                                      color: '#64748B',
                                      marginTop: 2,
                                    }}
                                  >
                                    <span
                                      style={{
                                        fontWeight: 600,
                                        color: '#1E40AF',
                                      }}
                                    >
                                      {r.employeeId || '—'}
                                    </span>{' '}
                                    · {r.department || 'General'}{' '}
                                    {r.position ? `· ${r.position}` : ''}
                                  </div>
                                  {r.phone && (
                                    <div
                                      style={{
                                        fontSize: 11,
                                        color: '#0284C7',
                                        fontWeight: 600,
                                        marginTop: 2,
                                      }}
                                    >
                                      📞 {r.phone}
                                    </div>
                                  )}
                                </td>
                                <td style={{ padding: '12px' }}>
                                  <div
                                    style={{
                                      fontWeight: 700,
                                      fontSize: 13,
                                      color: '#1E293B',
                                    }}
                                  >
                                    {r.bankName || (
                                      <span style={{ color: '#aaa' }}>—</span>
                                    )}
                                  </div>
                                  <div
                                    style={{
                                      fontFamily: 'monospace',
                                      fontSize: 12,
                                      color: '#0284C7',
                                      fontWeight: 600,
                                      marginTop: 1,
                                    }}
                                  >
                                    {r.accountNumber || '—'}
                                  </div>
                                  <div
                                    style={{ fontSize: 10.5, color: '#94A3B8' }}
                                  >
                                    {r.accountName || r.staffName}
                                  </div>
                                  {r.bankCode &&
                                  String(r.accountNumber || '').replace(
                                    /\D/g,
                                    '',
                                  ).length === 10 ? (
                                    <div
                                      style={{
                                        fontSize: 10,
                                        color: '#059669',
                                        fontWeight: 700,
                                        marginTop: 2,
                                      }}
                                    >
                                      ✓ Paystack Ready (Code {r.bankCode})
                                    </div>
                                  ) : (
                                    <div
                                      style={{
                                        fontSize: 10,
                                        color: '#D97706',
                                        fontWeight: 700,
                                        marginTop: 2,
                                      }}
                                    >
                                      ⚠ Bank code/acct needed for Paystack
                                    </div>
                                  )}
                                </td>
                                <td
                                  style={{
                                    padding: '12px',
                                    textAlign: 'right',
                                    fontWeight: 700,
                                    color: '#0F172A',
                                  }}
                                >
                                  ₦
                                  {(
                                    Number(r.basicSalary) || 0
                                  ).toLocaleString()}
                                </td>
                                <td
                                  style={{
                                    padding: '12px',
                                    textAlign: 'right',
                                    color: '#059669',
                                    fontWeight: 700,
                                  }}
                                >
                                  +₦
                                  {(Number(r.allowances) || 0).toLocaleString()}
                                </td>
                                <td
                                  style={{
                                    padding: '12px',
                                    textAlign: 'right',
                                    color:
                                      (Number(r.deductions) || 0) > 0
                                        ? '#DC2626'
                                        : '#94A3B8',
                                    fontWeight: 700,
                                  }}
                                >
                                  {(Number(r.deductions) || 0) > 0
                                    ? `-₦${(Number(r.deductions) || 0).toLocaleString()}`
                                    : '₦0'}
                                </td>
                                <td style={{ padding: '12px', maxWidth: 220 }}>
                                  {Number(r.loanDeduction) > 0 && (
                                    <div
                                      style={{
                                        fontSize: 10.5,
                                        background: '#F5F3FF',
                                        color: '#6D28D9',
                                        border: '1px solid #DDD6FE',
                                        padding: '3px 7px',
                                        borderRadius: 6,
                                        display: 'inline-block',
                                        fontWeight: 800,
                                        marginBottom: 4,
                                      }}
                                    >
                                      🏦{' '}
                                      {r.loanInstallmentLabel ||
                                        `Loan Auto-Deduct (-₦${Number(r.loanDeduction).toLocaleString()})`}
                                    </div>
                                  )}
                                  {r.deductionReason ? (
                                    <span
                                      style={{
                                        fontSize: 11.5,
                                        background: '#FEF2F2',
                                        color: '#991B1B',
                                        padding: '4px 8px',
                                        borderRadius: 6,
                                        display: 'inline-block',
                                        fontWeight: 500,
                                        lineHeight: 1.3,
                                      }}
                                    >
                                      {r.deductionReason}
                                    </span>
                                  ) : (
                                    <span
                                      style={{
                                        fontSize: 12,
                                        color: '#94A3B8',
                                        fontStyle: 'italic',
                                      }}
                                    >
                                      None
                                    </span>
                                  )}
                                </td>
                                <td
                                  style={{
                                    padding: '12px',
                                    textAlign: 'right',
                                  }}
                                >
                                  {autoLoanZero ? (
                                    <div>
                                      <div
                                        style={{
                                          fontWeight: 900,
                                          color: '#DC2626',
                                          fontSize: 15,
                                        }}
                                      >
                                        ₦0
                                      </div>
                                      <div
                                        style={{
                                          marginTop: 3,
                                          fontSize: 10.5,
                                          fontWeight: 700,
                                          color: '#6B21A8',
                                          background: '#F3E8FF',
                                          padding: '2px 7px',
                                          borderRadius: 6,
                                          display: 'inline-block',
                                        }}
                                      >
                                        {excessLoanLeft > 0
                                          ? `No Salary · ₦${excessLoanLeft.toLocaleString()} loan left`
                                          : 'No Salary · Full deducted'}
                                      </div>
                                    </div>
                                  ) : isManualIneligible ? (
                                    <div>
                                      <div
                                        style={{
                                          fontWeight: 800,
                                          color: '#94A3B8',
                                          fontSize: 14,
                                          textDecoration: 'line-through',
                                        }}
                                      >
                                        ₦{net.toLocaleString()}
                                      </div>
                                      <div
                                        style={{
                                          fontSize: 10.5,
                                          fontWeight: 700,
                                          color: '#64748B',
                                          marginTop: 2,
                                        }}
                                      >
                                        Excluded (₦0)
                                      </div>
                                    </div>
                                  ) : (
                                    <div>
                                      <div
                                        style={{
                                          fontWeight: 900,
                                          color: '#1E3A8A',
                                          fontSize: 14.5,
                                        }}
                                      >
                                        ₦{net.toLocaleString()}
                                      </div>
                                      {totalDed > 0 && (
                                        <div
                                          style={{
                                            fontSize: 10.5,
                                            fontWeight: 700,
                                            color: '#059669',
                                            marginTop: 2,
                                          }}
                                        >
                                          Remaining after -₦
                                          {totalDed.toLocaleString()}
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </td>
                                <td
                                  style={{
                                    padding: '12px',
                                    textAlign: 'center',
                                  }}
                                >
                                  {isRowIneligible ? (
                                    <div>
                                      <span
                                        style={{
                                          padding: '4px 9px',
                                          borderRadius: 999,
                                          fontSize: 11,
                                          fontWeight: 700,
                                          background: autoLoanZero
                                            ? '#F3E8FF'
                                            : '#F1F5F9',
                                          color: autoLoanZero
                                            ? '#6B21A8'
                                            : '#475569',
                                          border: autoLoanZero
                                            ? '1px solid #D8B4FE'
                                            : '1px solid #CBD5E1',
                                          display: 'inline-block',
                                        }}
                                      >
                                        {autoLoanZero
                                          ? 'Loan > Salary · No Pay'
                                          : 'Not Eligible'}
                                      </span>
                                      {((r as any).ineligibleReason ||
                                        autoLoanZero) && (
                                        <div
                                          style={{
                                            marginTop: 4,
                                            fontSize: 10,
                                            color: '#64748B',
                                            maxWidth: 160,
                                            marginInline: 'auto',
                                          }}
                                        >
                                          {(r as any).ineligibleReason ||
                                            (excessLoanLeft > 0
                                              ? `₦${excessLoanLeft.toLocaleString()} balance carried over`
                                              : 'Full salary applied to deduction')}
                                        </div>
                                      )}
                                    </div>
                                  ) : (
                                    <span
                                      style={{
                                        padding: '4px 9px',
                                        borderRadius: 999,
                                        fontSize: 11,
                                        fontWeight: 700,
                                        textTransform: 'capitalize',
                                        background:
                                          r.status === 'paid'
                                            ? '#DCFCE7'
                                            : r.status === 'approved'
                                              ? '#DBEAFE'
                                              : '#FEF3C7',
                                        color:
                                          r.status === 'paid'
                                            ? '#166534'
                                            : r.status === 'approved'
                                              ? '#1E40AF'
                                              : '#92400E',
                                      }}
                                    >
                                      {r.status || 'pending'}
                                    </span>
                                  )}
                                  {r.transferStatus &&
                                    r.transferStatus !== 'not_initiated' && (
                                      <div
                                        style={{
                                          marginTop: 4,
                                          fontSize: 10,
                                          fontWeight: 700,
                                          color:
                                            r.transferStatus === 'success'
                                              ? '#047857'
                                              : r.transferStatus ===
                                                  'processing'
                                                ? '#1D4ED8'
                                                : '#B91C1C',
                                        }}
                                      >
                                        {r.transferStatus === 'success'
                                          ? '✓ Paystack Paid'
                                          : r.transferStatus === 'processing'
                                            ? '⏳ Transferring...'
                                            : `✕ ${r.transferStatus}${r.transferFailureReason ? `: ${r.transferFailureReason}` : ''}`}
                                      </div>
                                    )}
                                </td>
                                <td
                                  style={{
                                    padding: '12px',
                                    textAlign: 'center',
                                  }}
                                >
                                  <div
                                    style={{
                                      display: 'inline-flex',
                                      gap: 6,
                                      flexWrap: 'wrap',
                                      justifyContent: 'center',
                                    }}
                                  >
                                    {r.status !== 'paid' &&
                                      r.transferStatus !== 'success' &&
                                      !autoLoanZero && (
                                        <button
                                          type='button'
                                          disabled={
                                            togglingEligibleId ===
                                            String(r.staffId)
                                          }
                                          onClick={() =>
                                            handleToggleMonthEligibility(r)
                                          }
                                          style={{
                                            ...smallBtn,
                                            background:
                                              (r as any).salaryEligible === false
                                                ? '#ECFDF5'
                                                : '#F8FAFC',
                                            color:
                                              (r as any).salaryEligible === false
                                                ? '#047857'
                                                : '#475569',
                                            border:
                                              (r as any).salaryEligible === false
                                                ? '1px solid #A7F3D0'
                                                : '1px solid #CBD5E1',
                                            fontWeight: 700,
                                            padding: '7px 10px',
                                            borderRadius: 7,
                                          }}
                                          title={
                                            (r as any).salaryEligible === false
                                              ? 'Restore salary eligibility for this month'
                                              : 'Exclude this staff from salary for this month'
                                          }
                                        >
                                          {(r as any).salaryEligible === false
                                            ? 'Restore Eligible'
                                            : 'Exclude Month'}
                                        </button>
                                      )}
                                    <button
                                      onClick={() => handleOpenEditMonthModal(r)}
                                      style={{
                                        ...smallBtn,
                                        background: '#EFF6FF',
                                        color: '#1D4ED8',
                                        border: '1px solid #BFDBFE',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 5,
                                        fontWeight: 700,
                                        padding: '7px 12px',
                                        borderRadius: 7,
                                      }}
                                      title='Update monthly salary, deductions, bank details or status'
                                    >
                                      <Edit size={13} /> Edit Month Record
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                    {monthlyRecords.length === 0 && !loadingMonthlyPayroll && (
                      <div
                        style={{
                          textAlign: 'center',
                          padding: 40,
                          color: '#9CA3AF',
                        }}
                      >
                        No staff records available for this month.
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Sub-tab 2: History & Report Archives */}
            {salarySubTab === 'history' && (
              <div style={card}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 16,
                  }}
                >
                  <div>
                    <h3
                      style={{
                        margin: '0 0 4px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <History size={18} color='#FF7F50' />
                      Historical Payroll Records & Report Archive
                    </h3>
                    <p style={{ margin: 0, fontSize: 13, color: '#64748B' }}>
                      Track previous months&apos; payroll payouts, audits, and
                      generate past bank advice reports instantly.
                    </p>
                  </div>
                  <LoaderButton
                    loading={loadingHistory}
                    onClick={fetchPayrollHistory}
                    style={{
                      ...smallBtn,
                      padding: '8px 14px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <RefreshCw size={13} /> Refresh Archives
                  </LoaderButton>
                </div>

                {loadingHistory ? (
                  <div style={{ textAlign: 'center', padding: 40 }}>
                    <Spinner size={24} color='#ff7f50' />
                  </div>
                ) : payrollHistory.length === 0 ? (
                  <div
                    style={{
                      textAlign: 'center',
                      padding: 40,
                      color: '#9CA3AF',
                    }}
                  >
                    No saved monthly records yet. Open &quot;Monthly
                    Schedule&quot; to review or save a month&apos;s payroll.
                  </div>
                ) : (
                  <div style={{ display: 'grid', gap: 14 }}>
                    {/* All-Time Payroll Archive Summary Bar */}
                    {(() => {
                      const totalMonths = payrollHistory.length;
                      const allGross = payrollHistory.reduce(
                        (sum, h) =>
                          sum +
                          (Number(h.totalBasic) || 0) +
                          (Number(h.totalAllowances) || 0),
                        0,
                      );
                      const allLoanDed = payrollHistory.reduce((sum, h) => {
                        const recs = Array.isArray(h.records) ? h.records : [];
                        const loanDed =
                          h.totalLoanDeductions !== undefined
                            ? Number(h.totalLoanDeductions) || 0
                            : h.batch?.totalLoanDeductionsNaira !== undefined
                              ? Number(h.batch.totalLoanDeductionsNaira) || 0
                              : recs.reduce(
                                  (s: number, r: any) =>
                                    s + (Number(r.loanDeduction) || 0),
                                  0,
                                );
                        return sum + loanDed;
                      }, 0);
                      const allNet = payrollHistory.reduce(
                        (sum, h) =>
                          sum +
                          (Number(h.totalNet ?? h.batch?.totalNetAmountNaira) ||
                            0),
                        0,
                      );
                      return (
                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns:
                              'repeat(auto-fit, minmax(180px, 1fr))',
                            gap: 12,
                            marginBottom: 4,
                          }}
                        >
                          <div
                            style={{
                              background: '#F8FAFC',
                              border: '1px solid #E2E8F0',
                              borderRadius: 10,
                              padding: '12px 14px',
                            }}
                          >
                            <div
                              style={{
                                fontSize: 11,
                                fontWeight: 700,
                                color: '#64748B',
                                textTransform: 'uppercase',
                              }}
                            >
                              Months Recorded
                            </div>
                            <div
                              style={{
                                fontSize: 20,
                                fontWeight: 900,
                                color: '#0F172A',
                                marginTop: 2,
                              }}
                            >
                              {totalMonths}
                            </div>
                          </div>
                          <div
                            style={{
                              background: '#EFF6FF',
                              border: '1px solid #BFDBFE',
                              borderRadius: 10,
                              padding: '12px 14px',
                            }}
                          >
                            <div
                              style={{
                                fontSize: 11,
                                fontWeight: 700,
                                color: '#1E40AF',
                                textTransform: 'uppercase',
                              }}
                            >
                              Total Gross Payroll
                            </div>
                            <div
                              style={{
                                fontSize: 20,
                                fontWeight: 900,
                                color: '#1E3A8A',
                                marginTop: 2,
                              }}
                            >
                              ₦{allGross.toLocaleString()}
                            </div>
                          </div>
                          <div
                            style={{
                              background: '#F5F3FF',
                              border: '1px solid #DDD6FE',
                              borderRadius: 10,
                              padding: '12px 14px',
                            }}
                          >
                            <div
                              style={{
                                fontSize: 11,
                                fontWeight: 700,
                                color: '#6D28D9',
                                textTransform: 'uppercase',
                              }}
                            >
                              Loan Deductions Recovered
                            </div>
                            <div
                              style={{
                                fontSize: 20,
                                fontWeight: 900,
                                color: '#4C1D95',
                                marginTop: 2,
                              }}
                            >
                              ₦{allLoanDed.toLocaleString()}
                            </div>
                          </div>
                          <div
                            style={{
                              background: '#ECFDF5',
                              border: '1px solid #A7F3D0',
                              borderRadius: 10,
                              padding: '12px 14px',
                            }}
                          >
                            <div
                              style={{
                                fontSize: 11,
                                fontWeight: 700,
                                color: '#065F46',
                                textTransform: 'uppercase',
                              }}
                            >
                              Total Net Salaries Paid
                            </div>
                            <div
                              style={{
                                fontSize: 20,
                                fontWeight: 900,
                                color: '#047857',
                                marginTop: 2,
                              }}
                            >
                              ₦{allNet.toLocaleString()}
                            </div>
                          </div>
                        </div>
                      );
                    })()}

                    {/* Month-by-Month Expandable History Cards */}
                    {payrollHistory.map((item) => {
                      const monthStr = item.month || item._id || '';
                      const [yr = '', mo = ''] = monthStr.split('-');
                      const mName =
                        MONTHS_LIST.find((m) => m.value === mo)?.name ||
                        item.monthName ||
                        mo;
                      const records: any[] = Array.isArray(item.records)
                        ? item.records
                        : [];
                      const batch = item.batch || null;
                      const staffCount =
                        item.staffCount ??
                        item.count ??
                        (records.length || batch?.totalStaff || 0);
                      const totalBasic = Number(item.totalBasic) || 0;
                      const totalAllowances = Number(item.totalAllowances) || 0;
                      const totalGross = totalBasic + totalAllowances;
                      const totalDeductions = Number(item.totalDeductions) || 0;
                      const totalLoanDeductions =
                        item.totalLoanDeductions !== undefined
                          ? Number(item.totalLoanDeductions) || 0
                          : batch?.totalLoanDeductionsNaira !== undefined
                            ? Number(batch.totalLoanDeductionsNaira) || 0
                            : records.reduce(
                                (s, r) => s + (Number(r.loanDeduction) || 0),
                                0,
                              );
                      const totalNet =
                        Number(item.totalNet ?? batch?.totalNetAmountNaira) ||
                        0;

                      const paidCount =
                        item.paidCount ??
                        batch?.successCount ??
                        records.filter(
                          (r) =>
                            r.status === 'paid' ||
                            r.transferStatus === 'success',
                        ).length;
                      const processingCount =
                        item.processingCount ??
                        batch?.processingCount ??
                        records.filter((r) => r.transferStatus === 'processing')
                          .length;
                      const failedCount =
                        item.failedCount ??
                        batch?.failedCount ??
                        records.filter(
                          (r) =>
                            r.transferStatus === 'failed' ||
                            r.transferStatus === 'reversed',
                        ).length;

                      const derivedStatus =
                        batch?.status ||
                        item.status ||
                        (staffCount > 0 && paidCount === staffCount
                          ? 'completed'
                          : failedCount > 0
                            ? 'partial_failed'
                            : processingCount > 0
                              ? 'processing'
                              : Array.isArray(item.statuses) &&
                                  item.statuses.length === 1
                                ? item.statuses[0]
                                : Array.isArray(item.statuses) &&
                                    item.statuses.includes('paid')
                                  ? 'partial_paid'
                                  : 'pending');

                      const lastDisbursedAt =
                        batch?.lastDisbursedAt ||
                        item.lastDisbursedAt ||
                        item.latestUpdate ||
                        null;

                      const isExpanded = !!expandedHistoryMonths[monthStr];

                      const statusBadgeStyle =
                        derivedStatus === 'completed' ||
                        derivedStatus === 'paid'
                          ? { bg: '#DCFCE7', color: '#166534' }
                          : derivedStatus === 'partial_failed' ||
                              derivedStatus === 'failed'
                            ? { bg: '#FEE2E2', color: '#991B1B' }
                            : derivedStatus === 'processing' ||
                                derivedStatus === 'approved' ||
                                derivedStatus === 'partial_paid' ||
                                derivedStatus === 'partial paid'
                              ? { bg: '#DBEAFE', color: '#1E40AF' }
                              : { bg: '#FEF3C7', color: '#92400E' };

                      const filteredRecords = records.filter((r) => {
                        const q = historySearch.trim().toLowerCase();
                        const matchesQuery =
                          !q ||
                          String(r.staffName || '')
                            .toLowerCase()
                            .includes(q) ||
                          String(r.employeeId || '')
                            .toLowerCase()
                            .includes(q) ||
                          String(r.department || '')
                            .toLowerCase()
                            .includes(q) ||
                          String(r.transferReference || '')
                            .toLowerCase()
                            .includes(q) ||
                          String(r.accountNumber || '')
                            .toLowerCase()
                            .includes(q);
                        if (!matchesQuery) return false;
                        if (historyStatusFilter === 'all') return true;
                        if (historyStatusFilter === 'paid') {
                          return (
                            r.status === 'paid' ||
                            r.transferStatus === 'success'
                          );
                        }
                        if (historyStatusFilter === 'processing') {
                          return r.transferStatus === 'processing';
                        }
                        if (historyStatusFilter === 'failed') {
                          return (
                            r.transferStatus === 'failed' ||
                            r.transferStatus === 'reversed'
                          );
                        }
                        return (
                          r.status !== 'paid' &&
                          r.transferStatus !== 'success' &&
                          r.transferStatus !== 'processing' &&
                          r.transferStatus !== 'failed' &&
                          r.transferStatus !== 'reversed'
                        );
                      });

                      return (
                        <div
                          key={monthStr}
                          style={{
                            border: isExpanded
                              ? '1.5px solid #93C5FD'
                              : '1px solid #E2E8F0',
                            borderRadius: 12,
                            background: '#FFFFFF',
                            overflow: 'hidden',
                            boxShadow: isExpanded
                              ? '0 4px 14px rgba(37, 99, 235, 0.08)'
                              : 'none',
                          }}
                        >
                          {/* Month Summary Header */}
                          <div
                            style={{
                              padding: '14px 16px',
                              background: isExpanded ? '#F8FAFC' : '#FFFFFF',
                              display: 'flex',
                              flexWrap: 'wrap',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: 12,
                            }}
                          >
                            <div
                              onClick={() =>
                                setExpandedHistoryMonths((prev) => ({
                                  ...prev,
                                  [monthStr]: !prev[monthStr],
                                }))
                              }
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 10,
                                cursor: 'pointer',
                                minWidth: 220,
                              }}
                            >
                              <ChevronRight
                                size={18}
                                color='#475569'
                                style={{
                                  transform: isExpanded
                                    ? 'rotate(90deg)'
                                    : 'rotate(0deg)',
                                  transition: 'transform 0.15s ease',
                                  flexShrink: 0,
                                }}
                              />
                              <div>
                                <div
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 8,
                                    flexWrap: 'wrap',
                                  }}
                                >
                                  <span
                                    style={{
                                      fontWeight: 800,
                                      fontSize: 15,
                                      color: '#0F172A',
                                    }}
                                  >
                                    {mName} {yr}
                                  </span>
                                  <span
                                    style={{
                                      padding: '3px 9px',
                                      borderRadius: 999,
                                      fontSize: 10.5,
                                      fontWeight: 700,
                                      textTransform: 'capitalize',
                                      background: statusBadgeStyle.bg,
                                      color: statusBadgeStyle.color,
                                    }}
                                  >
                                    {String(derivedStatus).replace(/_/g, ' ')}
                                  </span>
                                </div>
                                <div
                                  style={{
                                    fontSize: 11.5,
                                    color: '#64748B',
                                    marginTop: 2,
                                  }}
                                >
                                  Ref: 360-PAYROLL-{yr}
                                  {mo}
                                  {lastDisbursedAt
                                    ? ` · Last Disbursed: ${new Date(lastDisbursedAt).toLocaleString('en-NG')}`
                                    : ''}
                                  {batch?.triggeredBy
                                    ? ` · By ${batch.triggeredBy}`
                                    : ''}
                                </div>
                              </div>
                            </div>

                            {/* Key Financial & Transfer Counters */}
                            <div
                              style={{
                                display: 'flex',
                                flexWrap: 'wrap',
                                gap: 14,
                                alignItems: 'center',
                                fontSize: 12,
                              }}
                            >
                              <div>
                                <div
                                  style={{
                                    fontSize: 10,
                                    color: '#64748B',
                                    fontWeight: 700,
                                    textTransform: 'uppercase',
                                  }}
                                >
                                  Gross
                                </div>
                                <div
                                  style={{ fontWeight: 700, color: '#0F172A' }}
                                >
                                  ₦{totalGross.toLocaleString()}
                                </div>
                              </div>
                              <div>
                                <div
                                  style={{
                                    fontSize: 10,
                                    color: '#6D28D9',
                                    fontWeight: 700,
                                    textTransform: 'uppercase',
                                  }}
                                >
                                  Loan Ded.
                                </div>
                                <div
                                  style={{ fontWeight: 700, color: '#6D28D9' }}
                                >
                                  {totalLoanDeductions > 0
                                    ? `-₦${totalLoanDeductions.toLocaleString()}`
                                    : '₦0'}
                                </div>
                              </div>
                              <div>
                                <div
                                  style={{
                                    fontSize: 10,
                                    color: '#1E3A8A',
                                    fontWeight: 700,
                                    textTransform: 'uppercase',
                                  }}
                                >
                                  Net Paid
                                </div>
                                <div
                                  style={{
                                    fontWeight: 900,
                                    color: '#1E3A8A',
                                    fontSize: 13.5,
                                  }}
                                >
                                  ₦{totalNet.toLocaleString()}
                                </div>
                              </div>
                              <div
                                style={{
                                  display: 'flex',
                                  gap: 5,
                                  flexWrap: 'wrap',
                                }}
                              >
                                <span
                                  style={{
                                    background: '#DCFCE7',
                                    color: '#166534',
                                    padding: '3px 8px',
                                    borderRadius: 999,
                                    fontSize: 11,
                                    fontWeight: 700,
                                  }}
                                >
                                  Paid: {paidCount}/{staffCount}
                                </span>
                                {processingCount > 0 && (
                                  <span
                                    style={{
                                      background: '#DBEAFE',
                                      color: '#1E40AF',
                                      padding: '3px 8px',
                                      borderRadius: 999,
                                      fontSize: 11,
                                      fontWeight: 700,
                                    }}
                                  >
                                    Processing: {processingCount}
                                  </span>
                                )}
                                {failedCount > 0 && (
                                  <span
                                    style={{
                                      background: '#FEE2E2',
                                      color: '#991B1B',
                                      padding: '3px 8px',
                                      borderRadius: 999,
                                      fontSize: 11,
                                      fontWeight: 700,
                                    }}
                                  >
                                    Failed: {failedCount}
                                  </span>
                                )}
                              </div>
                              <div style={{ display: 'flex', gap: 6 }}>
                                <button
                                  type='button'
                                  onClick={() =>
                                    setExpandedHistoryMonths((prev) => ({
                                      ...prev,
                                      [monthStr]: !prev[monthStr],
                                    }))
                                  }
                                  style={{
                                    ...smallBtn,
                                    background: isExpanded
                                      ? '#1E293B'
                                      : '#F1F5F9',
                                    color: isExpanded ? '#FFFFFF' : '#334155',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 4,
                                  }}
                                >
                                  {isExpanded ? 'Hide Breakdown' : 'Breakdown'}
                                </button>
                                <button
                                  type='button'
                                  onClick={() => {
                                    if (yr) setSelectedYear(yr);
                                    if (mo) setSelectedMonth(mo);
                                    setSalarySubTab('schedule');
                                  }}
                                  style={{
                                    ...smallBtn,
                                    background: '#EFF6FF',
                                    color: '#1D4ED8',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 4,
                                  }}
                                >
                                  <Eye size={12} /> View Schedule
                                </button>
                              </div>
                            </div>
                          </div>

                          {/* Expandable Per-Staff Payment Breakdown */}
                          {isExpanded && (
                            <div
                              style={{
                                borderTop: '1px solid #E2E8F0',
                                padding: 14,
                                background: '#FFFFFF',
                              }}
                            >
                              {records.length === 0 ? (
                                <div
                                  style={{
                                    textAlign: 'center',
                                    padding: '18px 12px',
                                    color: '#64748B',
                                    fontSize: 12.5,
                                  }}
                                >
                                  Summary totals archived (Basic: ₦
                                  {totalBasic.toLocaleString()} · Allowances: +₦
                                  {totalAllowances.toLocaleString()} ·
                                  Deductions: -₦
                                  {totalDeductions.toLocaleString()}). Click{' '}
                                  <strong>View Schedule</strong> to inspect
                                  individual staff records for {mName} {yr}.
                                </div>
                              ) : (
                                <>
                                  <div
                                    style={{
                                      display: 'flex',
                                      flexWrap: 'wrap',
                                      justifyContent: 'space-between',
                                      alignItems: 'center',
                                      gap: 10,
                                      marginBottom: 12,
                                    }}
                                  >
                                    <div
                                      style={{
                                        position: 'relative',
                                        flex: 1,
                                        minWidth: 200,
                                        maxWidth: 340,
                                      }}
                                    >
                                      <Search
                                        size={14}
                                        style={{
                                          position: 'absolute',
                                          left: 10,
                                          top: '50%',
                                          transform: 'translateY(-50%)',
                                          color: '#94A3B8',
                                        }}
                                      />
                                      <input
                                        type='text'
                                        value={historySearch}
                                        onChange={(e) =>
                                          setHistorySearch(e.target.value)
                                        }
                                        placeholder='Search staff, ID, or transfer ref...'
                                        style={{
                                          ...inp,
                                          paddingLeft: 32,
                                          fontSize: 12,
                                          background: '#F8FAFC',
                                        }}
                                      />
                                    </div>
                                    <div
                                      style={{
                                        display: 'flex',
                                        gap: 6,
                                        flexWrap: 'wrap',
                                      }}
                                    >
                                      {(
                                        [
                                          'all',
                                          'paid',
                                          'processing',
                                          'failed',
                                          'pending',
                                        ] as const
                                      ).map((st) => (
                                        <button
                                          key={st}
                                          type='button'
                                          onClick={() =>
                                            setHistoryStatusFilter(st)
                                          }
                                          style={{
                                            ...smallBtn,
                                            padding: '5px 10px',
                                            fontSize: 11,
                                            textTransform: 'capitalize',
                                            background:
                                              historyStatusFilter === st
                                                ? '#1E293B'
                                                : '#F1F5F9',
                                            color:
                                              historyStatusFilter === st
                                                ? '#FFFFFF'
                                                : '#475569',
                                          }}
                                        >
                                          {st}
                                        </button>
                                      ))}
                                    </div>
                                  </div>

                                  <div style={{ overflowX: 'auto' }}>
                                    <table
                                      style={{
                                        width: '100%',
                                        borderCollapse: 'collapse',
                                        textAlign: 'left',
                                        fontSize: 12,
                                      }}
                                    >
                                      <thead>
                                        <tr
                                          style={{
                                            background: '#F8FAFC',
                                            borderBottom: '1.5px solid #E2E8F0',
                                          }}
                                        >
                                          <th style={{ padding: '8px 10px' }}>
                                            Staff
                                          </th>
                                          <th style={{ padding: '8px 10px' }}>
                                            Bank &amp; Account
                                          </th>
                                          <th
                                            style={{
                                              padding: '8px 10px',
                                              textAlign: 'right',
                                            }}
                                          >
                                            Gross (₦)
                                          </th>
                                          <th
                                            style={{
                                              padding: '8px 10px',
                                              textAlign: 'right',
                                            }}
                                          >
                                            Loan Ded.
                                          </th>
                                          <th
                                            style={{
                                              padding: '8px 10px',
                                              textAlign: 'right',
                                            }}
                                          >
                                            Net Paid (₦)
                                          </th>
                                          <th
                                            style={{
                                              padding: '8px 10px',
                                              textAlign: 'center',
                                            }}
                                          >
                                            Paystack Status
                                          </th>
                                          <th style={{ padding: '8px 10px' }}>
                                            Transfer Ref &amp; Paid At
                                          </th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {filteredRecords.map((r, idx) => {
                                          const gross =
                                            (Number(r.basicSalary) || 0) +
                                            (Number(r.allowances) || 0);
                                          const tStatus =
                                            r.transferStatus ||
                                            (r.status === 'paid'
                                              ? 'success'
                                              : 'not_initiated');
                                          const tColor =
                                            tStatus === 'success'
                                              ? {
                                                  bg: '#DCFCE7',
                                                  fg: '#166534',
                                                }
                                              : tStatus === 'processing'
                                                ? {
                                                    bg: '#DBEAFE',
                                                    fg: '#1E40AF',
                                                  }
                                                : tStatus === 'failed' ||
                                                    tStatus === 'reversed'
                                                  ? {
                                                      bg: '#FEE2E2',
                                                      fg: '#991B1B',
                                                    }
                                                  : {
                                                      bg: '#F1F5F9',
                                                      fg: '#475569',
                                                    };
                                          return (
                                            <tr
                                              key={
                                                r._id ||
                                                r.staffId ||
                                                `${monthStr}-${idx}`
                                              }
                                              style={{
                                                borderBottom:
                                                  '1px solid #F1F5F9',
                                              }}
                                            >
                                              <td
                                                style={{ padding: '9px 10px' }}
                                              >
                                                <div
                                                  style={{
                                                    fontWeight: 700,
                                                    color: '#0F172A',
                                                  }}
                                                >
                                                  {r.staffName || 'Unknown'}
                                                </div>
                                                <div
                                                  style={{
                                                    fontSize: 10.5,
                                                    color: '#64748B',
                                                  }}
                                                >
                                                  {r.employeeId || '—'} ·{' '}
                                                  {r.department ||
                                                    r.role ||
                                                    r.position ||
                                                    'General'}
                                                </div>
                                              </td>
                                              <td
                                                style={{ padding: '9px 10px' }}
                                              >
                                                <div style={{ fontWeight: 600 }}>
                                                  {r.bankName || '—'}
                                                </div>
                                                <div
                                                  style={{
                                                    fontFamily: 'monospace',
                                                    fontSize: 11,
                                                    color: '#0284C7',
                                                  }}
                                                >
                                                  {r.accountNumber || '—'}
                                                </div>
                                              </td>
                                              <td
                                                style={{
                                                  padding: '9px 10px',
                                                  textAlign: 'right',
                                                }}
                                              >
                                                ₦{gross.toLocaleString()}
                                              </td>
                                              <td
                                                style={{
                                                  padding: '9px 10px',
                                                  textAlign: 'right',
                                                }}
                                              >
                                                {Number(r.loanDeduction) > 0 ? (
                                                  <div>
                                                    <span
                                                      style={{
                                                        color: '#6D28D9',
                                                        fontWeight: 700,
                                                      }}
                                                    >
                                                      -₦
                                                      {Number(
                                                        r.loanDeduction,
                                                      ).toLocaleString()}
                                                    </span>
                                                    {r.loanInstallmentLabel && (
                                                      <div
                                                        style={{
                                                          fontSize: 10,
                                                          color: '#7C3AED',
                                                        }}
                                                      >
                                                        {r.loanInstallmentLabel}
                                                      </div>
                                                    )}
                                                  </div>
                                                ) : (
                                                  <span
                                                    style={{ color: '#94A3B8' }}
                                                  >
                                                    —
                                                  </span>
                                                )}
                                              </td>
                                              <td
                                                style={{
                                                  padding: '9px 10px',
                                                  textAlign: 'right',
                                                  fontWeight: 800,
                                                  color: '#1E3A8A',
                                                }}
                                              >
                                                ₦
                                                {(
                                                  Number(r.netSalary) || 0
                                                ).toLocaleString()}
                                              </td>
                                              <td
                                                style={{
                                                  padding: '9px 10px',
                                                  textAlign: 'center',
                                                }}
                                              >
                                                <span
                                                  style={{
                                                    padding: '3px 8px',
                                                    borderRadius: 999,
                                                    fontSize: 10.5,
                                                    fontWeight: 700,
                                                    textTransform: 'capitalize',
                                                    background: tColor.bg,
                                                    color: tColor.fg,
                                                  }}
                                                >
                                                  {String(tStatus).replace(
                                                    /_/g,
                                                    ' ',
                                                  )}
                                                </span>
                                                {r.transferFailureReason && (
                                                  <div
                                                    style={{
                                                      fontSize: 10,
                                                      color: '#B91C1C',
                                                      marginTop: 3,
                                                      maxWidth: 160,
                                                      marginInline: 'auto',
                                                    }}
                                                  >
                                                    {r.transferFailureReason}
                                                  </div>
                                                )}
                                              </td>
                                              <td
                                                style={{ padding: '9px 10px' }}
                                              >
                                                <div
                                                  style={{
                                                    fontFamily: 'monospace',
                                                    fontSize: 11,
                                                    color: '#334155',
                                                  }}
                                                >
                                                  {r.transferReference || '—'}
                                                </div>
                                                <div
                                                  style={{
                                                    fontSize: 10.5,
                                                    color: '#64748B',
                                                  }}
                                                >
                                                  {r.paidAt
                                                    ? new Date(
                                                        r.paidAt,
                                                      ).toLocaleString('en-NG')
                                                    : 'Not paid yet'}
                                                </div>
                                              </td>
                                            </tr>
                                          );
                                        })}
                                        {filteredRecords.length === 0 && (
                                          <tr>
                                            <td
                                              colSpan={7}
                                              style={{
                                                padding: 20,
                                                textAlign: 'center',
                                                color: '#94A3B8',
                                              }}
                                            >
                                              No staff payment records match the
                                              current filter.
                                            </td>
                                          </tr>
                                        )}
                                      </tbody>
                                    </table>
                                  </div>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ── VIEW 3: DOCUMENTS ───────────────────────────────────────────── */}
        {activeTab === 'documents' &&
          (() => {
            const filteredDocStaff = staff.filter((s) => {
              if (!docStaffSearch.trim()) return true;
              const q = docStaffSearch.toLowerCase().trim();
              const docTitles = (s.documents || [])
                .map((d) => d.title || '')
                .join(' ');
              const hay = [
                s.name,
                s.email,
                s.employeeId,
                s.phone,
                s.department,
                s.position,
                docTitles,
              ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();
              return hay.includes(q);
            });
            const filteredAttachedDocs = (
              selectedStaffForDocs?.documents || []
            ).filter((doc) => {
              if (!docFileSearch.trim()) return true;
              return String(doc.title || '')
                .toLowerCase()
                .includes(docFileSearch.toLowerCase().trim());
            });
            return (
              <div className='staff-doc-layout'>
                <div style={card}>
                  <h4 style={{ margin: '0 0 10px' }}>
                    Select Staff Member ({filteredDocStaff.length})
                  </h4>
                  <div style={{ position: 'relative', marginBottom: 10 }}>
                    <Search
                      size={14}
                      color='#94A3B8'
                      style={{
                        position: 'absolute',
                        left: 10,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        pointerEvents: 'none',
                      }}
                    />
                    <input
                      type='text'
                      value={docStaffSearch}
                      onChange={(e) => setDocStaffSearch(e.target.value)}
                      placeholder='Search name, email, ID, phone, or doc title…'
                      style={{
                        ...inp,
                        width: '100%',
                        padding: '8px 30px 8px 32px',
                        fontSize: 12.5,
                        background: '#F8FAFC',
                        boxSizing: 'border-box',
                      }}
                    />
                    {docStaffSearch && (
                      <button
                        type='button'
                        onClick={() => setDocStaffSearch('')}
                        style={{
                          position: 'absolute',
                          right: 8,
                          top: '50%',
                          transform: 'translateY(-50%)',
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          color: '#64748B',
                          display: 'flex',
                        }}
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                      maxHeight: '60vh',
                      overflowY: 'auto',
                    }}
                  >
                    {filteredDocStaff.length === 0 ? (
                      <div
                        style={{
                          textAlign: 'center',
                          padding: 20,
                          color: '#94A3B8',
                          fontSize: 12.5,
                        }}
                      >
                        No matching staff or document found.
                      </div>
                    ) : (
                      filteredDocStaff.map((s) => (
                        <div
                          key={s.$id}
                          onClick={() => {
                            setSelectedStaffForDocs(s);
                            setDocFileSearch('');
                          }}
                          style={{
                            padding: 12,
                            borderRadius: 8,
                            cursor: 'pointer',
                            background:
                              selectedStaffForDocs?.$id === s.$id
                                ? '#EFF6FF'
                                : '#F9FAFB',
                            border:
                              selectedStaffForDocs?.$id === s.$id
                                ? '2px solid #3B82F6'
                                : '1px solid #E5E7EB',
                            transition: 'all 0.15s',
                          }}
                        >
                          <div style={{ fontWeight: 700 }}>{s.name}</div>
                          <div style={{ fontSize: 12, color: '#666' }}>
                            {s.department || 'General'} · {s.employeeId || '—'}
                          </div>
                          {s.email && (
                            <div
                              style={{
                                fontSize: 11,
                                color: '#64748B',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {s.email}
                            </div>
                          )}
                          <div
                            style={{ fontSize: 11, color: '#3B82F6', marginTop: 3 }}
                          >
                            {(s.documents || []).length} document(s)
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
            <div style={card}>
              {selectedStaffForDocs ? (
                <div>
                  <h3 style={{ margin: '0 0 8px' }}>
                    Documents — {selectedStaffForDocs.name}
                  </h3>
                  <p
                    style={{ margin: '0 0 18px', color: '#666', fontSize: 13 }}
                  >
                    Store employment letters, CVs, government IDs, guarantor
                    forms, certificates.
                  </p>
                  <form
                    onSubmit={handleUploadDocument}
                    style={{
                      background: '#F3F4F6',
                      padding: 16,
                      borderRadius: 12,
                      marginBottom: 22,
                      display: 'grid',
                      gap: 12,
                    }}
                  >
                    <h4 style={{ margin: 0, fontSize: 14 }}>
                      + Attach New Document
                    </h4>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        gap: 12,
                      }}
                    >
                      <input
                        placeholder='Document title…'
                        required
                        value={docTitle}
                        onChange={(e) => setDocTitle(e.target.value)}
                        style={inp}
                      />
                      <input
                        type='file'
                        required
                        onChange={(e) =>
                          setDocFile(e.target.files?.[0] || null)
                        }
                        style={inp}
                      />
                    </div>
                    <LoaderButton
                      type='submit'
                      loading={uploadingDoc}
                      style={{
                        ...btn,
                        alignSelf: 'flex-start',
                        padding: '8px 16px',
                      }}
                    >
                      Upload Document
                    </LoaderButton>
                  </form>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 10,
                      marginBottom: 12,
                    }}
                  >
                    <h4 style={{ margin: 0, fontSize: 14 }}>
                      Attached Files ({filteredAttachedDocs.length}
                      {docFileSearch
                        ? ` of ${(selectedStaffForDocs.documents || []).length}`
                        : ''}
                      )
                    </h4>
                    {(selectedStaffForDocs.documents || []).length > 0 && (
                      <div style={{ position: 'relative', minWidth: 220 }}>
                        <Search
                          size={13}
                          color='#94A3B8'
                          style={{
                            position: 'absolute',
                            left: 9,
                            top: '50%',
                            transform: 'translateY(-50%)',
                            pointerEvents: 'none',
                          }}
                        />
                        <input
                          type='text'
                          value={docFileSearch}
                          onChange={(e) => setDocFileSearch(e.target.value)}
                          placeholder='Filter documents by title…'
                          style={{
                            ...inp,
                            padding: '6px 26px 6px 28px',
                            fontSize: 12,
                            background: '#F8FAFC',
                            width: '100%',
                            boxSizing: 'border-box',
                          }}
                        />
                        {docFileSearch && (
                          <button
                            type='button'
                            onClick={() => setDocFileSearch('')}
                            style={{
                              position: 'absolute',
                              right: 6,
                              top: '50%',
                              transform: 'translateY(-50%)',
                              background: 'none',
                              border: 'none',
                              cursor: 'pointer',
                              color: '#64748B',
                              display: 'flex',
                            }}
                          >
                            <X size={12} />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  {(selectedStaffForDocs.documents || []).length === 0 ? (
                    <div
                      style={{
                        color: '#aaa',
                        fontSize: 13,
                        fontStyle: 'italic',
                      }}
                    >
                      No documents attached yet.
                    </div>
                  ) : filteredAttachedDocs.length === 0 ? (
                    <div
                      style={{
                        color: '#94A3B8',
                        fontSize: 13,
                        fontStyle: 'italic',
                      }}
                    >
                      No documents match “{docFileSearch}”.
                    </div>
                  ) : (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                      }}
                    >
                      {filteredAttachedDocs.map(
                        (doc, idx) => {
                          const origIdx = (
                            selectedStaffForDocs.documents || []
                          ).findIndex(
                            (d) =>
                              d.fileUrl === doc.fileUrl &&
                              d.title === doc.title,
                          );
                          const deleteIdx = origIdx >= 0 ? origIdx : idx;
                          return (
                          <div
                            key={idx}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              padding: '10px 14px',
                              background: '#F9FAFB',
                              borderRadius: 8,
                              border: '1px solid #E5E7EB',
                            }}
                          >
                            <div>
                              <div style={{ fontWeight: 600, fontSize: 13 }}>
                                {doc.title}
                              </div>
                              <div style={{ fontSize: 11, color: '#888' }}>
                                {doc.uploadedAt
                                  ? new Date(
                                      doc.uploadedAt,
                                    ).toLocaleDateString()
                                  : ''}
                              </div>
                            </div>
                            <div style={{ display: 'flex', gap: 8 }}>
                              <button
                                onClick={() =>
                                  window.open(doc.fileUrl, '_blank')
                                }
                                style={{
                                  ...smallBtn,
                                  background: '#EFF6FF',
                                  color: '#1D4ED8',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                }}
                              >
                                <Eye size={12} /> View
                              </button>
                              <button
                                onClick={async () => {
                                  try {
                                    const res = await fetch(doc.fileUrl);
                                    const blob = await res.blob();
                                    const url = URL.createObjectURL(blob);
                                    const a = document.createElement('a');
                                    a.href = url;
                                    const ext =
                                      doc.fileUrl
                                        .split('.')
                                        .pop()
                                        ?.split('?')[0] || 'file';
                                    a.download = `${doc.title.replace(/\s+/g, '_')}.${ext}`;
                                    document.body.appendChild(a);
                                    a.click();
                                    document.body.removeChild(a);
                                    URL.revokeObjectURL(url);
                                  } catch {
                                    window.open(doc.fileUrl, '_blank');
                                  }
                                }}
                                style={{
                                  ...smallBtn,
                                  background: '#D1FAE5',
                                  color: '#059669',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                }}
                              >
                                <Download size={12} /> Download
                              </button>
                              <LoaderButton
                                onClick={() => handleDeleteDocument(deleteIdx)}
                                style={{
                                  ...smallBtn,
                                  background: '#FEE2E2',
                                  color: '#DC2626',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                }}
                              >
                                <Trash2 size={12} />
                              </LoaderButton>
                            </div>
                          </div>
                          );
                        },
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div
                  style={{ textAlign: 'center', padding: 40, color: '#9CA3AF' }}
                >
                  Select a staff member to manage documents.
                </div>
              )}
            </div>
          </div>
            );
          })()}

        {/* ── VIEW 4: STAFF FORM SUBMISSIONS (PENDING REVIEW & APPROVAL) ── */}
        {activeTab === 'submissions' && (
          <div style={card}>
            {/* Top Toolbar */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 14,
                marginBottom: 20,
              }}
            >
              <div>
                <h3
                  style={{
                    margin: '0 0 4px',
                    fontSize: 18,
                    fontWeight: 800,
                    color: '#0F172A',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <FileText size={18} color='#FF7F50' />
                  Staff Profile & Document Submissions
                </h3>
                <p style={{ margin: 0, fontSize: 13, color: '#64748B' }}>
                  Review, verify, and approve incoming soft-copies, passport
                  photos, and bank account updates from staff.
                </p>
              </div>

              {/* Status Filter Pills & Search */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  flexWrap: 'wrap',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    background: '#F1F5F9',
                    padding: 3,
                    borderRadius: 10,
                    gap: 2,
                  }}
                >
                  {(['pending', 'all', 'approved', 'rejected'] as const).map(
                    (st) => (
                      <button
                        key={st}
                        onClick={() => setSubmissionFilter(st)}
                        style={{
                          border: 'none',
                          background:
                            submissionFilter === st ? '#FFFFFF' : 'transparent',
                          color:
                            submissionFilter === st ? '#0F172A' : '#64748B',
                          fontWeight: submissionFilter === st ? 700 : 500,
                          padding: '6px 12px',
                          borderRadius: 8,
                          fontSize: 12,
                          cursor: 'pointer',
                          boxShadow:
                            submissionFilter === st
                              ? '0 1px 3px rgba(0,0,0,0.1)'
                              : 'none',
                          textTransform: 'capitalize',
                        }}
                      >
                        {st === 'pending'
                          ? `Pending (${pendingSubmissionsCount})`
                          : st}
                      </button>
                    ),
                  )}
                </div>

                <div style={{ position: 'relative' }}>
                  <Search
                    size={14}
                    style={{
                      position: 'absolute',
                      left: 10,
                      top: 10,
                      color: '#94A3B8',
                    }}
                  />
                  <input
                    type='text'
                    placeholder='Search name, phone, dept...'
                    value={submissionSearch}
                    onChange={(e) => setSubmissionSearch(e.target.value)}
                    style={{
                      ...inp,
                      paddingLeft: 30,
                      width: 200,
                      fontSize: 12,
                      height: 34,
                    }}
                  />
                </div>

                <button
                  onClick={fetchSubmissions}
                  title='Refresh Submissions'
                  style={{
                    ...smallBtn,
                    background: '#F1F5F9',
                    color: '#334155',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <RefreshCw
                    size={12}
                    className={loadingSubmissions ? 'animate-spin' : ''}
                  />{' '}
                  Refresh
                </button>
              </div>
            </div>

            {/* Public Link Bar */}
            <div
              style={{
                background: '#FFFBEB',
                border: '1px solid #FDE68A',
                borderRadius: 12,
                padding: '12px 16px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 10,
                marginBottom: 20,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  fontSize: 13,
                }}
              >
                <span
                  style={{
                    background: '#FF7F50',
                    color: '#fff',
                    padding: '2px 8px',
                    borderRadius: 6,
                    fontSize: 11,
                    fontWeight: 800,
                  }}
                >
                  PUBLIC WEB LINK
                </span>
                <span style={{ color: '#9A3412', fontWeight: 600 }}>
                  Official staff portal link (hosted on main website):
                </span>
                <code
                  style={{
                    background: '#FFEDD5',
                    padding: '3px 8px',
                    borderRadius: 6,
                    color: '#C2410C',
                    fontSize: 12,
                    fontWeight: 700,
                  }}
                >
                  https://www.360degreeglobalestate.org/staff-form
                </code>
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(
                      'https://www.360degreeglobalestate.org/staff-form',
                    );
                    setSuccessMsg(
                      'Public link copied to clipboard! (https://www.360degreeglobalestate.org/staff-form)',
                    );
                  }}
                  style={{
                    ...smallBtn,
                    background: '#EA580C',
                    color: '#fff',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <FileText size={12} /> Copy Link
                </button>
                <a
                  href='https://www.360degreeglobalestate.org/staff-form'
                  target='_blank'
                  rel='noopener noreferrer'
                  style={{
                    ...smallBtn,
                    background: '#9A3412',
                    color: '#fff',
                    textDecoration: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <ExternalLink size={12} /> Open Form
                </a>
              </div>
            </div>

            {/* Submissions Table */}
            <div className='staff-table-wrap'>
              {loadingSubmissions ? (
                <div style={{ textAlign: 'center', padding: '60px 0' }}>
                  <Spinner size={24} color='#ff7f50' />
                  <div
                    style={{ marginTop: 12, color: '#64748B', fontSize: 13 }}
                  >
                    Loading submissions...
                  </div>
                </div>
              ) : submissions.length === 0 ? (
                <div
                  style={{
                    textAlign: 'center',
                    padding: '60px 0',
                    color: '#64748B',
                  }}
                >
                  <FileText
                    size={36}
                    color='#CBD5E1'
                    style={{ margin: '0 auto 10px' }}
                  />
                  <div
                    style={{ fontWeight: 700, fontSize: 16, color: '#1E293B' }}
                  >
                    No Submissions Found
                  </div>
                  <div style={{ fontSize: 13, marginTop: 4 }}>
                    {submissionFilter === 'pending'
                      ? 'There are currently no pending staff submissions awaiting review.'
                      : 'No records found matching your current filter or search criteria.'}
                  </div>
                </div>
              ) : (
                <table
                  style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    fontSize: 13,
                  }}
                >
                  <thead>
                    <tr
                      style={{
                        background: '#F8FAFC',
                        borderBottom: '2px solid #E2E8F0',
                        textAlign: 'left',
                        color: '#475569',
                        fontSize: 11.5,
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em',
                      }}
                    >
                      <th style={{ padding: '12px 14px' }}>Passport</th>
                      <th style={{ padding: '12px 14px' }}>Staff Member</th>
                      <th style={{ padding: '12px 14px' }}>Contact</th>
                      <th style={{ padding: '12px 14px' }}>
                        Department & Position
                      </th>
                      <th style={{ padding: '12px 14px' }}>
                        Bank & Stated Salary
                      </th>
                      <th style={{ padding: '12px 14px' }}>Documents</th>
                      <th style={{ padding: '12px 14px' }}>Status</th>
                      <th style={{ padding: '12px 14px', textAlign: 'right' }}>
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {submissions.map((sub) => {
                      const statusColor =
                        sub.status === 'approved'
                          ? { bg: '#DCFCE7', text: '#15803D' }
                          : sub.status === 'rejected'
                            ? { bg: '#FEE2E2', text: '#B91C1C' }
                            : { bg: '#FEF3C7', text: '#B45309' };

                      return (
                        <tr
                          key={sub._id}
                          style={{ borderBottom: '1px solid #F1F5F9' }}
                        >
                          {/* Passport */}
                          <td style={{ padding: '12px 14px' }}>
                            {sub.photoUrl ? (
                              <img
                                src={sub.photoUrl}
                                alt={sub.name}
                                style={{
                                  width: 44,
                                  height: 52,
                                  objectFit: 'cover',
                                  borderRadius: 6,
                                  border: '1px solid #E2E8F0',
                                }}
                              />
                            ) : (
                              <div
                                style={{
                                  width: 44,
                                  height: 52,
                                  background: '#F1F5F9',
                                  borderRadius: 6,
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  color: '#94A3B8',
                                }}
                              >
                                <User size={18} />
                              </div>
                            )}
                          </td>

                          {/* Staff Name */}
                          <td style={{ padding: '12px 14px' }}>
                            <div
                              style={{
                                fontWeight: 700,
                                color: '#0F172A',
                                fontSize: 14,
                              }}
                            >
                              {sub.name}
                            </div>
                            {sub.employeeId && (
                              <div
                                style={{
                                  fontSize: 11,
                                  color: '#64748B',
                                  fontFamily: 'monospace',
                                }}
                              >
                                ID: {sub.employeeId}
                              </div>
                            )}
                            <div style={{ fontSize: 10.5, color: '#94A3B8' }}>
                              Submitted:{' '}
                              {new Date(sub.createdAt).toLocaleDateString()}
                            </div>
                          </td>

                          {/* Contact */}
                          <td style={{ padding: '12px 14px' }}>
                            <div style={{ color: '#334155', fontWeight: 600 }}>
                              {sub.phone}
                            </div>
                            <div style={{ fontSize: 12, color: '#64748B' }}>
                              {sub.email || '—'}
                            </div>
                          </td>

                          {/* Department & Position */}
                          <td style={{ padding: '12px 14px' }}>
                            <div style={{ fontWeight: 600, color: '#0F172A' }}>
                              {sub.department || 'General'}
                            </div>
                            <div style={{ fontSize: 12, color: '#64748B' }}>
                              {sub.position || 'Staff'}
                            </div>
                          </td>

                          {/* Bank & Salary */}
                          <td style={{ padding: '12px 14px' }}>
                            <div style={{ fontWeight: 600, color: '#0F172A' }}>
                              {sub.bankName || '—'}
                            </div>
                            <div
                              style={{
                                fontSize: 12,
                                fontFamily: 'monospace',
                                color: '#475569',
                              }}
                            >
                              {sub.accountNumber || '—'}
                            </div>
                            <div
                              style={{
                                fontSize: 11.5,
                                color: '#059669',
                                fontWeight: 700,
                                marginTop: 2,
                              }}
                            >
                              ₦{Number(sub.salary || 0).toLocaleString()} /mo
                            </div>
                          </td>

                          {/* Documents */}
                          <td style={{ padding: '12px 14px' }}>
                            {sub.documents && sub.documents.length > 0 ? (
                              <div
                                style={{
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: 3,
                                }}
                              >
                                <span
                                  style={{
                                    background: '#EFF6FF',
                                    color: '#1D4ED8',
                                    padding: '2px 8px',
                                    borderRadius: 6,
                                    fontSize: 11,
                                    fontWeight: 700,
                                    width: 'fit-content',
                                  }}
                                >
                                  {sub.documents.length} File
                                  {sub.documents.length > 1 ? 's' : ''}
                                </span>
                                <span
                                  style={{ fontSize: 10.5, color: '#64748B' }}
                                >
                                  {sub.documents[0].title}
                                </span>
                              </div>
                            ) : (
                              <span style={{ color: '#94A3B8', fontSize: 12 }}>
                                No files
                              </span>
                            )}
                          </td>

                          {/* Status */}
                          <td style={{ padding: '12px 14px' }}>
                            <span
                              style={{
                                background: statusColor.bg,
                                color: statusColor.text,
                                padding: '4px 10px',
                                borderRadius: 999,
                                fontSize: 11.5,
                                fontWeight: 700,
                                textTransform: 'capitalize',
                              }}
                            >
                              {sub.status}
                            </span>
                          </td>

                          {/* Actions */}
                          <td
                            style={{ padding: '12px 14px', textAlign: 'right' }}
                          >
                            <div
                              style={{
                                display: 'inline-flex',
                                gap: 6,
                                alignItems: 'center',
                              }}
                            >
                              <button
                                onClick={() => {
                                  setReviewingSubmission(sub);
                                  setShowRejectInput(false);
                                  setRejectReason('');
                                }}
                                style={{
                                  ...smallBtn,
                                  background: '#1E293B',
                                  color: '#fff',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                }}
                              >
                                <Eye size={12} /> Review & Verify
                              </button>

                              {sub.status === 'pending' && (
                                <button
                                  onClick={() =>
                                    handleApproveSubmission(sub._id)
                                  }
                                  title='Quick Approve & Add to Staff'
                                  style={{
                                    ...smallBtn,
                                    background: '#DCFCE7',
                                    color: '#15803D',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                  }}
                                >
                                  <Check size={12} />
                                </button>
                              )}

                              <button
                                onClick={() => handleDeleteSubmission(sub._id)}
                                title='Delete Submission'
                                style={{
                                  ...smallBtn,
                                  background: '#FEE2E2',
                                  color: '#DC2626',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                }}
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* ── VIEW 5: STAFF LOAN REQUESTS ─────────────────────────────────── */}
        {activeTab === 'loans' && (
          <div style={card}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 14,
                marginBottom: 18,
              }}
            >
              <div>
                <h3
                  style={{
                    margin: '0 0 4px',
                    fontSize: 18,
                    fontWeight: 800,
                    color: '#0F172A',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <Banknote size={18} color='#7C3AED' /> Staff Loan Requests
                  (Max 30% Salary · 10% × 3 Months)
                </h3>
                <p style={{ margin: 0, fontSize: 13, color: '#64748B' }}>
                  Pre-verified by the automated eligibility engine. Approved
                  loans automatically sync monthly 10% deductions to Payroll.
                </p>
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  flexWrap: 'wrap',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    background: '#F1F5F9',
                    padding: 3,
                    borderRadius: 10,
                    gap: 2,
                  }}
                >
                  {(
                    [
                      'pending',
                      'approved',
                      'disbursed',
                      'repaid',
                      'rejected',
                      'all',
                    ] as const
                  ).map((st) => (
                    <button
                      key={st}
                      onClick={() => setLoanFilter(st)}
                      style={{
                        border: 'none',
                        background:
                          loanFilter === st ? '#FFFFFF' : 'transparent',
                        color: loanFilter === st ? '#0F172A' : '#64748B',
                        fontWeight: loanFilter === st ? 700 : 500,
                        padding: '6px 10px',
                        borderRadius: 8,
                        fontSize: 12,
                        cursor: 'pointer',
                        textTransform: 'capitalize',
                      }}
                    >
                      {st === 'pending' ? `Pending (${pendingLoansCount})` : st}
                    </button>
                  ))}
                </div>
                <input
                  type='text'
                  placeholder='Search name, ID, phone...'
                  value={loanSearch}
                  onChange={(e) => setLoanSearch(e.target.value)}
                  style={{ ...inp, width: 190, fontSize: 12, height: 34 }}
                />
                <button
                  onClick={fetchLoans}
                  style={{
                    ...smallBtn,
                    background: '#F1F5F9',
                    color: '#334155',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <RefreshCw size={12} /> Refresh
                </button>
              </div>
            </div>

            {/* Public Staff Loan & Leave Portal Link Bar */}
            <div
              style={{
                background: '#F5F3FF',
                border: '1px solid #DDD6FE',
                borderRadius: 12,
                padding: '12px 16px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 10,
                marginBottom: 18,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  fontSize: 13,
                  flexWrap: 'wrap',
                }}
              >
                <span
                  style={{
                    background: '#7C3AED',
                    color: '#fff',
                    padding: '2px 8px',
                    borderRadius: 6,
                    fontSize: 11,
                    fontWeight: 800,
                  }}
                >
                  STAFF REQUEST PORTAL
                </span>
                <code
                  style={{
                    background: '#EDE9FE',
                    padding: '3px 8px',
                    borderRadius: 6,
                    color: '#5B21B6',
                    fontSize: 12,
                    fontWeight: 700,
                  }}
                >
                  https://www.360degreeglobalestate.org/staff-requests
                </code>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(
                      'https://www.360degreeglobalestate.org/staff-requests',
                    );
                    setSuccessMsg('Staff Loan & Leave Portal link copied!');
                  }}
                  style={{
                    ...smallBtn,
                    background: '#7C3AED',
                    color: '#fff',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <FileText size={12} /> Copy Portal Link
                </button>
                <a
                  href='https://www.360degreeglobalestate.org/staff-requests'
                  target='_blank'
                  rel='noopener noreferrer'
                  style={{
                    ...smallBtn,
                    background: '#4C1D95',
                    color: '#fff',
                    textDecoration: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <ExternalLink size={12} /> Open Portal
                </a>
              </div>
            </div>

            <div className='staff-table-wrap'>
              {loadingLoans ? (
                <div style={{ textAlign: 'center', padding: 48 }}>
                  <Spinner size={24} color='#7C3AED' />
                </div>
              ) : loans.length === 0 ? (
                <div
                  style={{ textAlign: 'center', padding: 48, color: '#94A3B8' }}
                >
                  No loan requests found for this filter.
                </div>
              ) : (
                <table
                  style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    fontSize: 13,
                  }}
                >
                  <thead>
                    <tr
                      style={{
                        background: '#F8FAFC',
                        borderBottom: '2px solid #E2E8F0',
                        textAlign: 'left',
                        color: '#475569',
                        fontSize: 11.5,
                        textTransform: 'uppercase',
                      }}
                    >
                      <th style={{ padding: '12px 14px' }}>Staff Member</th>
                      <th style={{ padding: '12px 14px' }}>
                        Requested / Limit
                      </th>
                      <th style={{ padding: '12px 14px' }}>
                        3-Month Deduction
                      </th>
                      <th style={{ padding: '12px 14px' }}>Balance</th>
                      <th style={{ padding: '12px 14px' }}>Status</th>
                      <th style={{ padding: '12px 14px', textAlign: 'right' }}>
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {loans.map((loan) => {
                      const pct =
                        loan.basicSalary > 0
                          ? Math.round(
                              (loan.amountRequested / loan.basicSalary) * 100,
                            )
                          : 0;
                      const stBg =
                        loan.status === 'repaid'
                          ? '#DCFCE7'
                          : loan.status === 'disbursed'
                            ? '#DBEAFE'
                            : loan.status === 'approved'
                              ? '#E0E7FF'
                              : loan.status === 'rejected'
                                ? '#FEE2E2'
                                : '#FEF3C7';
                      const stColor =
                        loan.status === 'repaid'
                          ? '#15803D'
                          : loan.status === 'disbursed'
                            ? '#1D4ED8'
                            : loan.status === 'approved'
                              ? '#4338CA'
                              : loan.status === 'rejected'
                                ? '#B91C1C'
                                : '#B45309';
                      return (
                        <tr
                          key={loan._id}
                          style={{ borderBottom: '1px solid #F1F5F9' }}
                        >
                          <td style={{ padding: '12px 14px' }}>
                            <div style={{ fontWeight: 700, color: '#0F172A' }}>
                              {loan.name}
                            </div>
                            <div style={{ fontSize: 11.5, color: '#64748B' }}>
                              {loan.employeeId} · {loan.department}
                            </div>
                            {loan.phone && (
                              <div
                                style={{
                                  fontSize: 11.5,
                                  color: '#0284C7',
                                  fontWeight: 600,
                                }}
                              >
                                📞 {loan.phone}
                              </div>
                            )}
                          </td>
                          <td style={{ padding: '12px 14px' }}>
                            <div style={{ fontWeight: 800, color: '#0F172A' }}>
                              ₦{Number(loan.amountRequested).toLocaleString()}
                            </div>
                            <div style={{ fontSize: 11, color: '#64748B' }}>
                              {pct}% of ₦
                              {Number(loan.basicSalary).toLocaleString()} (Max:
                              ₦{Number(loan.maxEligibleAmount).toLocaleString()}
                              )
                            </div>
                          </td>
                          <td style={{ padding: '12px 14px' }}>
                            <div style={{ fontWeight: 700, color: '#7C3AED' }}>
                              ₦{Number(loan.monthlyDeduction).toLocaleString()}{' '}
                              / mo
                            </div>
                            <div style={{ fontSize: 11, color: '#64748B' }}>
                              3 months · Start:{' '}
                              {loan.startDeductionMonth || 'Next'}
                            </div>
                          </td>
                          <td
                            style={{
                              padding: '12px 14px',
                              fontWeight: 700,
                              color:
                                loan.remainingBalance > 0
                                  ? '#B91C1C'
                                  : '#15803D',
                            }}
                          >
                            ₦
                            {Number(
                              loan.remainingBalance || 0,
                            ).toLocaleString()}
                          </td>
                          <td style={{ padding: '12px 14px' }}>
                            <span
                              style={{
                                background: stBg,
                                color: stColor,
                                padding: '4px 10px',
                                borderRadius: 999,
                                fontSize: 11.5,
                                fontWeight: 700,
                                textTransform: 'capitalize',
                              }}
                            >
                              {loan.status}
                            </span>
                          </td>
                          <td
                            style={{ padding: '12px 14px', textAlign: 'right' }}
                          >
                            <div style={{ display: 'inline-flex', gap: 6 }}>
                              <button
                                onClick={() => {
                                  setReviewingLoan(loan);
                                  setLoanApproveAmount(
                                    loan.approvedAmount || loan.amountRequested,
                                  );
                                  setLoanStartMonth(
                                    loan.startDeductionMonth ||
                                      `${selectedYear}-${selectedMonth}`,
                                  );
                                  setShowLoanRejectInput(false);
                                  setLoanRejectReason('');
                                }}
                                style={{
                                  ...smallBtn,
                                  background: '#1E293B',
                                  color: '#fff',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                }}
                              >
                                <Eye size={12} /> Review
                              </button>
                              <button
                                onClick={() => handleDeleteLoan(loan._id)}
                                style={{
                                  ...smallBtn,
                                  background: '#FEE2E2',
                                  color: '#DC2626',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                }}
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* ── VIEW 6: STAFF LEAVE & EMERGENCY LEAVE REQUESTS ──────────────── */}
        {activeTab === 'leaves' && (
          <div style={card}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 14,
                marginBottom: 18,
              }}
            >
              <div>
                <h3
                  style={{
                    margin: '0 0 4px',
                    fontSize: 18,
                    fontWeight: 800,
                    color: '#0F172A',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <CalendarOff size={18} color='#EA580C' /> Staff Leave &amp;
                  Emergency Leave Requests (Max 3 Days)
                </h3>
                <p style={{ margin: 0, fontSize: 13, color: '#64748B' }}>
                  Review standard leaves and emergency leaves with live camera
                  proof. Approving automatically syncs &quot;On Leave&quot;
                  dates to Attendance.
                </p>
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  flexWrap: 'wrap',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    background: '#F1F5F9',
                    padding: 3,
                    borderRadius: 10,
                    gap: 2,
                  }}
                >
                  {(['pending', 'all', 'approved', 'rejected'] as const).map(
                    (st) => (
                      <button
                        key={st}
                        onClick={() => setLeaveFilter(st)}
                        style={{
                          border: 'none',
                          background:
                            leaveFilter === st ? '#FFFFFF' : 'transparent',
                          color: leaveFilter === st ? '#0F172A' : '#64748B',
                          fontWeight: leaveFilter === st ? 700 : 500,
                          padding: '6px 10px',
                          borderRadius: 8,
                          fontSize: 12,
                          cursor: 'pointer',
                          textTransform: 'capitalize',
                        }}
                      >
                        {st === 'pending'
                          ? `Pending (${pendingLeavesCount})`
                          : st}
                      </button>
                    ),
                  )}
                </div>
                <select
                  value={leaveCategoryFilter}
                  onChange={(e) =>
                    setLeaveCategoryFilter(e.target.value as any)
                  }
                  style={{
                    ...inp,
                    width: 150,
                    fontSize: 12,
                    height: 34,
                    padding: '4px 8px',
                  }}
                >
                  <option value='all'>All Types</option>
                  <option value='standard'>Standard Leave</option>
                  <option value='emergency'>Emergency Leave</option>
                </select>
                <input
                  type='text'
                  placeholder='Search staff, reason...'
                  value={leaveSearch}
                  onChange={(e) => setLeaveSearch(e.target.value)}
                  style={{ ...inp, width: 180, fontSize: 12, height: 34 }}
                />
                <button
                  onClick={fetchLeaves}
                  style={{
                    ...smallBtn,
                    background: '#F1F5F9',
                    color: '#334155',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <RefreshCw size={12} /> Refresh
                </button>
              </div>
            </div>

            <div className='staff-table-wrap'>
              {loadingLeaves ? (
                <div style={{ textAlign: 'center', padding: 48 }}>
                  <Spinner size={24} color='#EA580C' />
                </div>
              ) : leaves.length === 0 ? (
                <div
                  style={{ textAlign: 'center', padding: 48, color: '#94A3B8' }}
                >
                  No leave requests found for this filter.
                </div>
              ) : (
                <table
                  style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    fontSize: 13,
                  }}
                >
                  <thead>
                    <tr
                      style={{
                        background: '#F8FAFC',
                        borderBottom: '2px solid #E2E8F0',
                        textAlign: 'left',
                        color: '#475569',
                        fontSize: 11.5,
                        textTransform: 'uppercase',
                      }}
                    >
                      <th style={{ padding: '12px 14px' }}>Staff Member</th>
                      <th style={{ padding: '12px 14px' }}>Category</th>
                      <th style={{ padding: '12px 14px' }}>Dates &amp; Days</th>
                      <th style={{ padding: '12px 14px' }}>Live Evidence</th>
                      <th style={{ padding: '12px 14px' }}>Status</th>
                      <th style={{ padding: '12px 14px', textAlign: 'right' }}>
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {leaves.map((lv) => {
                      const isEmerg = lv.leaveCategory === 'emergency';
                      const stBg =
                        lv.status === 'approved'
                          ? '#DCFCE7'
                          : lv.status === 'rejected'
                            ? '#FEE2E2'
                            : '#FEF3C7';
                      const stColor =
                        lv.status === 'approved'
                          ? '#15803D'
                          : lv.status === 'rejected'
                            ? '#B91C1C'
                            : '#B45309';
                      return (
                        <tr
                          key={lv._id}
                          style={{ borderBottom: '1px solid #F1F5F9' }}
                        >
                          <td style={{ padding: '12px 14px' }}>
                            <div style={{ fontWeight: 700, color: '#0F172A' }}>
                              {lv.name}
                            </div>
                            <div style={{ fontSize: 11.5, color: '#64748B' }}>
                              {lv.employeeId} · {lv.department}
                            </div>
                            {lv.phone && (
                              <div
                                style={{
                                  fontSize: 11.5,
                                  color: '#0284C7',
                                  fontWeight: 600,
                                }}
                              >
                                📞 {lv.phone}
                              </div>
                            )}
                          </td>
                          <td style={{ padding: '12px 14px' }}>
                            <span
                              style={{
                                background: isEmerg ? '#FEE2E2' : '#EFF6FF',
                                color: isEmerg ? '#DC2626' : '#1D4ED8',
                                padding: '4px 10px',
                                borderRadius: 999,
                                fontSize: 11,
                                fontWeight: 800,
                                textTransform: 'uppercase',
                              }}
                            >
                              {isEmerg ? '🚨 Emergency' : 'Standard Leave'}
                            </span>
                          </td>
                          <td style={{ padding: '12px 14px' }}>
                            <div style={{ fontWeight: 700, color: '#0F172A' }}>
                              {lv.startDate} → {lv.endDate}
                            </div>
                            <div style={{ fontSize: 11.5, color: '#64748B' }}>
                              {lv.totalDays} day(s)
                            </div>
                          </td>
                          <td style={{ padding: '12px 14px' }}>
                            {lv.liveEvidence && lv.liveEvidence.length > 0 ? (
                              <span
                                style={{
                                  background: '#ECFDF5',
                                  color: '#047857',
                                  border: '1px solid #A7F3D0',
                                  padding: '3px 9px',
                                  borderRadius: 999,
                                  fontSize: 11.5,
                                  fontWeight: 700,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                }}
                              >
                                <Camera size={12} /> {lv.liveEvidence.length}{' '}
                                Live Proof
                              </span>
                            ) : (
                              <span style={{ color: '#94A3B8', fontSize: 12 }}>
                                None
                              </span>
                            )}
                          </td>
                          <td style={{ padding: '12px 14px' }}>
                            <span
                              style={{
                                background: stBg,
                                color: stColor,
                                padding: '4px 10px',
                                borderRadius: 999,
                                fontSize: 11.5,
                                fontWeight: 700,
                                textTransform: 'capitalize',
                              }}
                            >
                              {lv.status}
                            </span>
                          </td>
                          <td
                            style={{ padding: '12px 14px', textAlign: 'right' }}
                          >
                            <div style={{ display: 'inline-flex', gap: 6 }}>
                              <button
                                onClick={() => {
                                  setReviewingLeave(lv);
                                  setShowLeaveRejectInput(false);
                                  setLeaveRejectReason('');
                                }}
                                style={{
                                  ...smallBtn,
                                  background: '#1E293B',
                                  color: '#fff',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                }}
                              >
                                <Eye size={12} /> Review &amp; Proof
                              </button>
                              <button
                                onClick={() => handleDeleteLeave(lv._id)}
                                style={{
                                  ...smallBtn,
                                  background: '#FEE2E2',
                                  color: '#DC2626',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                }}
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* ── MODAL: REVIEW STAFF LOAN REQUEST ────────────────────────────── */}
        {reviewingLoan && (
          <div style={overlayStyle}>
            <div
              style={{
                ...modalStyle,
                maxWidth: 680,
                maxHeight: '90vh',
                overflowY: 'auto',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  borderBottom: '1px solid #E2E8F0',
                  paddingBottom: 14,
                  marginBottom: 18,
                }}
              >
                <div>
                  <h3
                    style={{
                      margin: 0,
                      fontSize: 19,
                      fontWeight: 800,
                      color: '#0F172A',
                    }}
                  >
                    Review Staff Loan Request
                  </h3>
                  <p
                    style={{
                      margin: '3px 0 0',
                      fontSize: 12.5,
                      color: '#64748B',
                    }}
                  >
                    {reviewingLoan.name} ({reviewingLoan.employeeId}) ·{' '}
                    {reviewingLoan.department} · 📞{' '}
                    {reviewingLoan.phone || 'N/A'}
                  </p>
                </div>
                <button
                  onClick={() => setReviewingLoan(null)}
                  style={{
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: '#64748B',
                  }}
                >
                  <X size={20} />
                </button>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 12,
                  marginBottom: 16,
                }}
              >
                <div
                  style={{
                    background: '#F8FAFC',
                    border: '1px solid #E2E8F0',
                    borderRadius: 10,
                    padding: 14,
                  }}
                >
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      color: '#64748B',
                      textTransform: 'uppercase',
                    }}
                  >
                    Loan Terms &amp; Salary Check
                  </div>
                  <div
                    style={{
                      fontSize: 13,
                      marginTop: 8,
                      display: 'grid',
                      gap: 5,
                    }}
                  >
                    <div>
                      Monthly Salary:{' '}
                      <strong>
                        ₦{Number(reviewingLoan.basicSalary).toLocaleString()}
                      </strong>
                    </div>
                    <div>
                      Max Limit (30%):{' '}
                      <strong style={{ color: '#15803D' }}>
                        ₦
                        {Number(
                          reviewingLoan.maxEligibleAmount,
                        ).toLocaleString()}
                      </strong>
                    </div>
                    <div>
                      Amount Requested:{' '}
                      <strong style={{ color: '#7C3AED', fontSize: 15 }}>
                        ₦
                        {Number(reviewingLoan.amountRequested).toLocaleString()}
                      </strong>
                    </div>
                    <div>
                      Repayment:{' '}
                      <strong>
                        10%/mo × 3 Months (₦
                        {Math.round(
                          (loanApproveAmount || reviewingLoan.amountRequested) /
                            3,
                        ).toLocaleString()}
                        /mo)
                      </strong>
                    </div>
                  </div>
                </div>
                <div
                  style={{
                    background: '#F8FAFC',
                    border: '1px solid #E2E8F0',
                    borderRadius: 10,
                    padding: 14,
                  }}
                >
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      color: '#64748B',
                      textTransform: 'uppercase',
                    }}
                  >
                    Disbursement Bank &amp; Guarantor
                  </div>
                  <div
                    style={{
                      fontSize: 13,
                      marginTop: 8,
                      display: 'grid',
                      gap: 5,
                    }}
                  >
                    <div>
                      Bank: <strong>{reviewingLoan.bankName || '—'}</strong>
                    </div>
                    <div>
                      Acct No:{' '}
                      <strong style={{ fontFamily: 'monospace' }}>
                        {reviewingLoan.accountNumber || '—'}
                      </strong>
                    </div>
                    <div>
                      Acct Name:{' '}
                      <strong>
                        {reviewingLoan.accountName || reviewingLoan.name}
                      </strong>
                    </div>
                    {reviewingLoan.guarantorName && (
                      <div>
                        Guarantor:{' '}
                        <strong>{reviewingLoan.guarantorName}</strong> (
                        {reviewingLoan.guarantorPhone || '—'})
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div
                style={{
                  background: '#FFFBEB',
                  border: '1px solid #FDE68A',
                  borderRadius: 10,
                  padding: 12,
                  marginBottom: 16,
                  fontSize: 13,
                }}
              >
                <strong style={{ color: '#92400E' }}>Purpose / Reason:</strong>
                <div style={{ marginTop: 4, color: '#1E293B' }}>
                  {reviewingLoan.purpose}
                </div>
              </div>

              {reviewingLoan.status === 'pending' && (
                <div
                  style={{
                    background: '#F5F3FF',
                    border: '1px solid #DDD6FE',
                    borderRadius: 10,
                    padding: 14,
                    marginBottom: 16,
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: 12,
                  }}
                >
                  <label style={lbl}>
                    Approved Loan Amount (Max ₦
                    {Number(reviewingLoan.maxEligibleAmount).toLocaleString()})
                    <input
                      type='number'
                      min={1}
                      max={reviewingLoan.maxEligibleAmount}
                      value={loanApproveAmount}
                      onChange={(e) =>
                        setLoanApproveAmount(
                          Math.min(
                            reviewingLoan.maxEligibleAmount,
                            Number(e.target.value),
                          ),
                        )
                      }
                      style={inp}
                    />
                  </label>
                  <label style={lbl}>
                    Start Payroll Deduction Month (YYYY-MM)
                    <input
                      type='month'
                      value={loanStartMonth}
                      onChange={(e) => setLoanStartMonth(e.target.value)}
                      style={inp}
                    />
                  </label>
                </div>
              )}

              {reviewingLoan.repaymentSchedule &&
                reviewingLoan.repaymentSchedule.length > 0 && (
                  <div style={{ marginBottom: 16 }}>
                    <div
                      style={{
                        fontSize: 12,
                        fontWeight: 800,
                        color: '#475569',
                        marginBottom: 8,
                      }}
                    >
                      3-Month Payroll Deduction Schedule
                    </div>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(3, 1fr)',
                        gap: 8,
                      }}
                    >
                      {reviewingLoan.repaymentSchedule.map((item) => (
                        <div
                          key={item.month}
                          style={{
                            background:
                              item.status === 'deducted'
                                ? '#DCFCE7'
                                : '#F8FAFC',
                            border: '1px solid #E2E8F0',
                            borderRadius: 8,
                            padding: 10,
                            fontSize: 12,
                          }}
                        >
                          <div style={{ fontWeight: 800 }}>
                            Month {item.installmentNumber}: {item.month}
                          </div>
                          <div style={{ color: '#7C3AED', fontWeight: 800 }}>
                            ₦{Number(item.amount).toLocaleString()}
                          </div>
                          <div
                            style={{
                              fontSize: 11,
                              color:
                                item.status === 'deducted'
                                  ? '#15803D'
                                  : '#64748B',
                              textTransform: 'capitalize',
                            }}
                          >
                            {item.status}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              {showLoanRejectInput && (
                <div
                  style={{
                    background: '#FEF2F2',
                    border: '1px solid #FECACA',
                    borderRadius: 10,
                    padding: 12,
                    marginBottom: 16,
                  }}
                >
                  <textarea
                    rows={2}
                    value={loanRejectReason}
                    onChange={(e) => setLoanRejectReason(e.target.value)}
                    placeholder='Reason for rejecting loan...'
                    style={{ ...inp, width: '100%' }}
                  />
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'flex-end',
                      gap: 8,
                      marginTop: 8,
                    }}
                  >
                    <button
                      onClick={() => setShowLoanRejectInput(false)}
                      style={smallBtn}
                    >
                      Cancel
                    </button>
                    <LoaderButton
                      loading={loanActionLoading}
                      onClick={() => handleRejectLoan(reviewingLoan._id)}
                      style={{
                        ...smallBtn,
                        background: '#DC2626',
                        color: '#fff',
                      }}
                    >
                      Confirm Rejection
                    </LoaderButton>
                  </div>
                </div>
              )}

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 10,
                  borderTop: '1px solid #E2E8F0',
                  paddingTop: 14,
                }}
              >
                <div style={{ display: 'flex', gap: 8 }}>
                  {reviewingLoan.status === 'pending' &&
                    !showLoanRejectInput && (
                      <button
                        onClick={() => setShowLoanRejectInput(true)}
                        style={{
                          ...btn,
                          background: '#FEE2E2',
                          color: '#DC2626',
                          fontSize: 13,
                          padding: '8px 14px',
                        }}
                      >
                        Reject
                      </button>
                    )}
                  {reviewingLoan.status === 'approved' && (
                    <LoaderButton
                      loading={loanActionLoading}
                      onClick={() =>
                        handleUpdateLoanStatus(reviewingLoan._id, 'disbursed')
                      }
                      style={{
                        ...btn,
                        background: '#2563EB',
                        fontSize: 13,
                        padding: '8px 14px',
                      }}
                    >
                      Mark Disbursed
                    </LoaderButton>
                  )}
                  {(reviewingLoan.status === 'approved' ||
                    reviewingLoan.status === 'disbursed') && (
                    <LoaderButton
                      loading={loanActionLoading}
                      onClick={() =>
                        handleUpdateLoanStatus(reviewingLoan._id, 'repaid')
                      }
                      style={{
                        ...btn,
                        background: '#059669',
                        fontSize: 13,
                        padding: '8px 14px',
                      }}
                    >
                      Mark Fully Repaid
                    </LoaderButton>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    onClick={() => setReviewingLoan(null)}
                    style={{
                      ...btn,
                      background: '#F1F5F9',
                      color: '#475569',
                      fontSize: 13,
                      padding: '8px 14px',
                    }}
                  >
                    Close
                  </button>
                  {reviewingLoan.status === 'pending' && (
                    <>
                      <LoaderButton
                        loading={loanActionLoading}
                        onClick={() => handleApproveLoan(reviewingLoan, false)}
                        style={{
                          ...btn,
                          background: '#15803D',
                          fontSize: 13,
                          padding: '8px 16px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                        }}
                      >
                        <CheckCircle2 size={14} /> Approve Only
                      </LoaderButton>
                      <LoaderButton
                        loading={loanActionLoading}
                        onClick={() => handleApproveLoan(reviewingLoan, true)}
                        style={{
                          ...btn,
                          background: '#2563EB',
                          fontSize: 13,
                          padding: '8px 16px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                        }}
                      >
                        <Banknote size={14} /> Approve &amp; Mark Disbursed
                      </LoaderButton>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── MODAL: REVIEW STAFF LEAVE & LIVE EVIDENCE ───────────────────── */}
        {reviewingLeave && (
          <div style={overlayStyle}>
            <div
              style={{
                ...modalStyle,
                maxWidth: 740,
                maxHeight: '90vh',
                overflowY: 'auto',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  borderBottom: '1px solid #E2E8F0',
                  paddingBottom: 14,
                  marginBottom: 18,
                }}
              >
                <div>
                  <div
                    style={{ display: 'flex', alignItems: 'center', gap: 8 }}
                  >
                    <h3
                      style={{
                        margin: 0,
                        fontSize: 19,
                        fontWeight: 800,
                        color: '#0F172A',
                      }}
                    >
                      Review{' '}
                      {reviewingLeave.leaveCategory === 'emergency'
                        ? '🚨 Emergency Leave'
                        : 'Standard Leave'}{' '}
                      Request
                    </h3>
                  </div>
                  <p
                    style={{
                      margin: '3px 0 0',
                      fontSize: 12.5,
                      color: '#64748B',
                    }}
                  >
                    {reviewingLeave.name} ({reviewingLeave.employeeId}) ·{' '}
                    {reviewingLeave.department} · 📞{' '}
                    {reviewingLeave.phone || 'N/A'}
                  </p>
                </div>
                <button
                  onClick={() => setReviewingLeave(null)}
                  style={{
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: '#64748B',
                  }}
                >
                  <X size={20} />
                </button>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 12,
                  marginBottom: 16,
                }}
              >
                <div
                  style={{
                    background: '#F8FAFC',
                    border: '1px solid #E2E8F0',
                    borderRadius: 10,
                    padding: 14,
                    fontSize: 13,
                  }}
                >
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      color: '#64748B',
                      textTransform: 'uppercase',
                      marginBottom: 6,
                    }}
                  >
                    Leave Schedule
                  </div>
                  <div>
                    Dates:{' '}
                    <strong>
                      {reviewingLeave.startDate} → {reviewingLeave.endDate}
                    </strong>
                  </div>
                  <div>
                    Duration: <strong>{reviewingLeave.totalDays} Day(s)</strong>{' '}
                    (Max 3 days)
                  </div>
                  <div>
                    Attendance Synced:{' '}
                    <strong>
                      {reviewingLeave.attendanceSynced
                        ? 'Yes'
                        : 'Pending approval'}
                    </strong>
                  </div>
                </div>
                <div
                  style={{
                    background: '#F8FAFC',
                    border: '1px solid #E2E8F0',
                    borderRadius: 10,
                    padding: 14,
                    fontSize: 13,
                  }}
                >
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      color: '#64748B',
                      textTransform: 'uppercase',
                      marginBottom: 6,
                    }}
                  >
                    Contacts &amp; Handover
                  </div>
                  <div>
                    Staff Phone: <strong>{reviewingLeave.phone || '—'}</strong>
                  </div>
                  <div>
                    Emergency Phone:{' '}
                    <strong>{reviewingLeave.emergencyPhone || '—'}</strong>
                  </div>
                  <div>
                    Relief Staff:{' '}
                    <strong>{reviewingLeave.reliefStaffName || '—'}</strong>{' '}
                    {reviewingLeave.reliefStaffPhone
                      ? `(${reviewingLeave.reliefStaffPhone})`
                      : ''}
                  </div>
                </div>
              </div>

              <div
                style={{
                  background: '#FFF7ED',
                  border: '1px solid #FED7AA',
                  borderRadius: 10,
                  padding: 14,
                  marginBottom: 18,
                  fontSize: 13.5,
                }}
              >
                <strong style={{ color: '#9A3412' }}>Reason for Leave:</strong>
                <div
                  style={{ marginTop: 4, color: '#0F172A', lineHeight: 1.5 }}
                >
                  {reviewingLeave.reason}
                </div>
              </div>

              {/* Live Evidence Viewer */}
              <div style={{ marginBottom: 18 }}>
                <div
                  style={{
                    fontSize: 13,
                    fontWeight: 800,
                    color: '#0F172A',
                    marginBottom: 10,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <Camera size={16} color='#EA580C' /> Live Evidence (
                  {reviewingLeave.liveEvidence?.length || 0})
                </div>
                {reviewingLeave.liveEvidence &&
                reviewingLeave.liveEvidence.length > 0 ? (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns:
                        'repeat(auto-fit, minmax(220px, 1fr))',
                      gap: 12,
                    }}
                  >
                    {reviewingLeave.liveEvidence.map((ev, idx) => (
                      <div
                        key={idx}
                        style={{
                          background: '#F8FAFC',
                          border: '1px solid #E2E8F0',
                          borderRadius: 12,
                          overflow: 'hidden',
                        }}
                      >
                        {ev.mediaType === 'video' ? (
                          <video
                            src={ev.url}
                            controls
                            style={{
                              width: '100%',
                              maxHeight: 220,
                              background: '#000',
                              display: 'block',
                            }}
                          />
                        ) : (
                          <a
                            href={ev.url}
                            target='_blank'
                            rel='noopener noreferrer'
                          >
                            <img
                              src={ev.url}
                              alt={`Live Evidence ${idx + 1}`}
                              style={{
                                width: '100%',
                                height: 190,
                                objectFit: 'cover',
                                display: 'block',
                              }}
                            />
                          </a>
                        )}
                        <div style={{ padding: 10, fontSize: 11.5 }}>
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              marginBottom: 4,
                            }}
                          >
                            <span
                              style={{
                                background: ev.capturedLive
                                  ? '#DCFCE7'
                                  : '#FEF3C7',
                                color: ev.capturedLive ? '#15803D' : '#B45309',
                                padding: '2px 7px',
                                borderRadius: 999,
                                fontWeight: 800,
                                fontSize: 10,
                              }}
                            >
                              {ev.capturedLive ? '● LIVE CAPTURED' : 'UPLOADED'}
                            </span>
                            <span style={{ color: '#64748B', fontSize: 10.5 }}>
                              {ev.capturedAt
                                ? new Date(ev.capturedAt).toLocaleString()
                                : ''}
                            </span>
                          </div>
                          {typeof ev.latitude === 'number' &&
                            typeof ev.longitude === 'number' && (
                              <a
                                href={`https://maps.google.com/?q=${ev.latitude},${ev.longitude}`}
                                target='_blank'
                                rel='noopener noreferrer'
                                style={{
                                  color: '#2563EB',
                                  fontWeight: 700,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                  textDecoration: 'none',
                                  marginTop: 2,
                                }}
                              >
                                <MapPin size={11} /> View GPS Location (
                                {ev.latitude.toFixed(4)},{' '}
                                {ev.longitude.toFixed(4)})
                              </a>
                            )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div
                    style={{
                      padding: 14,
                      borderRadius: 10,
                      background: '#F8FAFC',
                      color: '#94A3B8',
                      fontSize: 12.5,
                      textAlign: 'center',
                    }}
                  >
                    No live camera proof attached (optional for Standard Leave).
                  </div>
                )}
              </div>

              {showLeaveRejectInput && (
                <div
                  style={{
                    background: '#FEF2F2',
                    border: '1px solid #FECACA',
                    borderRadius: 10,
                    padding: 12,
                    marginBottom: 16,
                  }}
                >
                  <textarea
                    rows={2}
                    value={leaveRejectReason}
                    onChange={(e) => setLeaveRejectReason(e.target.value)}
                    placeholder='Reason for rejecting leave...'
                    style={{ ...inp, width: '100%' }}
                  />
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'flex-end',
                      gap: 8,
                      marginTop: 8,
                    }}
                  >
                    <button
                      onClick={() => setShowLeaveRejectInput(false)}
                      style={smallBtn}
                    >
                      Cancel
                    </button>
                    <LoaderButton
                      loading={leaveActionLoading}
                      onClick={() => handleRejectLeave(reviewingLeave._id)}
                      style={{
                        ...smallBtn,
                        background: '#DC2626',
                        color: '#fff',
                      }}
                    >
                      Confirm Rejection
                    </LoaderButton>
                  </div>
                </div>
              )}

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  borderTop: '1px solid #E2E8F0',
                  paddingTop: 14,
                }}
              >
                <div>
                  {reviewingLeave.status === 'pending' &&
                    !showLeaveRejectInput && (
                      <button
                        onClick={() => setShowLeaveRejectInput(true)}
                        style={{
                          ...btn,
                          background: '#FEE2E2',
                          color: '#DC2626',
                          fontSize: 13,
                          padding: '8px 16px',
                        }}
                      >
                        Reject Leave
                      </button>
                    )}
                </div>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button
                    onClick={() => setReviewingLeave(null)}
                    style={{
                      ...btn,
                      background: '#F1F5F9',
                      color: '#475569',
                      fontSize: 13,
                      padding: '8px 16px',
                    }}
                  >
                    Close
                  </button>
                  {reviewingLeave.status === 'pending' && (
                    <LoaderButton
                      loading={leaveActionLoading}
                      onClick={() => handleApproveLeave(reviewingLeave._id)}
                      style={{
                        ...btn,
                        background: '#15803D',
                        fontSize: 13,
                        padding: '8px 18px',
                      }}
                    >
                      <CheckCircle2 size={14} /> Approve &amp; Sync Attendance
                    </LoaderButton>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── MODAL: REVIEW STAFF SUBMISSION ──────────────────────────────── */}
        {reviewingSubmission && (
          <div style={overlayStyle}>
            <div
              style={{
                ...modalStyle,
                maxWidth: 760,
                maxHeight: '90vh',
                overflowY: 'auto',
              }}
            >
              {/* Modal Header */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  marginBottom: 20,
                  borderBottom: '1px solid #E2E8F0',
                  paddingBottom: 16,
                }}
              >
                <div>
                  <div
                    style={{ display: 'flex', alignItems: 'center', gap: 8 }}
                  >
                    <h3
                      style={{
                        margin: 0,
                        fontSize: 20,
                        fontWeight: 800,
                        color: '#0F172A',
                      }}
                    >
                      Review Staff Form Submission
                    </h3>
                    <span
                      style={{
                        padding: '3px 10px',
                        borderRadius: 999,
                        fontSize: 11,
                        fontWeight: 700,
                        textTransform: 'capitalize',
                        background:
                          reviewingSubmission.status === 'approved'
                            ? '#DCFCE7'
                            : reviewingSubmission.status === 'rejected'
                              ? '#FEE2E2'
                              : '#FEF3C7',
                        color:
                          reviewingSubmission.status === 'approved'
                            ? '#15803D'
                            : reviewingSubmission.status === 'rejected'
                              ? '#B91C1C'
                              : '#B45309',
                      }}
                    >
                      {reviewingSubmission.status}
                    </span>
                  </div>
                  <p
                    style={{
                      margin: '4px 0 0',
                      fontSize: 13,
                      color: '#64748B',
                    }}
                  >
                    Submitted on{' '}
                    {new Date(reviewingSubmission.createdAt).toLocaleString()}
                  </p>
                </div>
                <button
                  onClick={() => setReviewingSubmission(null)}
                  style={{
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: '#94A3B8',
                  }}
                >
                  <X size={20} />
                </button>
              </div>

              {/* Modal Body */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 2fr',
                  gap: 24,
                  marginBottom: 24,
                }}
              >
                {/* Left: Passport photo */}
                <div>
                  <div
                    style={{
                      fontWeight: 700,
                      fontSize: 12,
                      color: '#475569',
                      textTransform: 'uppercase',
                      marginBottom: 8,
                    }}
                  >
                    Passport Photograph
                  </div>
                  <div
                    style={{
                      width: '100%',
                      height: 220,
                      borderRadius: 12,
                      border: '2px solid #E2E8F0',
                      background: '#F8FAFC',
                      overflow: 'hidden',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      position: 'relative',
                    }}
                  >
                    {reviewingSubmission.photoUrl ? (
                      <img
                        src={reviewingSubmission.photoUrl}
                        alt={reviewingSubmission.name}
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                        }}
                      />
                    ) : (
                      <div style={{ textAlign: 'center', color: '#94A3B8' }}>
                        <User size={40} style={{ margin: '0 auto 6px' }} />
                        <div style={{ fontSize: 12 }}>No photo provided</div>
                      </div>
                    )}
                  </div>
                  <div
                    style={{
                      marginTop: 8,
                      fontSize: 11.5,
                      color: '#64748B',
                      background: '#F1F5F9',
                      padding: '8px 10px',
                      borderRadius: 8,
                    }}
                  >
                    {reviewingSubmission.photoBgProcessed ? (
                      <div
                        style={{
                          color: '#059669',
                          fontWeight: 700,
                          marginBottom: 4,
                        }}
                      >
                        ✨ AI Studio White Background Applied
                      </div>
                    ) : (
                      <div
                        style={{
                          color: '#B45309',
                          fontWeight: 600,
                          marginBottom: 4,
                        }}
                      >
                        Original uploaded photo
                      </div>
                    )}
                    ✓ Check: Plain white background
                    <br />✓ Check: Head & shoulders positioned properly
                  </div>
                  {reviewingSubmission.photoUrl && (
                    <LoaderButton
                      type='button'
                      loading={processingSubmissionWhiteBg}
                      onClick={() =>
                        handleMakeSubmissionWhiteBg(reviewingSubmission)
                      }
                      style={{
                        ...btn,
                        width: '100%',
                        marginTop: 10,
                        justifyContent: 'center',
                        background:
                          'linear-gradient(135deg, #FF7F50 0%, #EA582A 100%)',
                        padding: '9px 12px',
                        fontSize: 12.5,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <Sparkles size={14} />{' '}
                      {processingSubmissionWhiteBg && whiteBgStatusText
                        ? whiteBgStatusText
                        : reviewingSubmission.photoBgProcessed
                          ? 'Re-run White Background'
                          : 'Make White Background'}
                    </LoaderButton>
                  )}
                </div>

                {/* Right: Personal & Payroll Details */}
                <div
                  style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
                >
                  <div
                    style={{
                      background: '#F8FAFC',
                      border: '1px solid #E2E8F0',
                      borderRadius: 10,
                      padding: 14,
                    }}
                  >
                    <div
                      style={{
                        fontWeight: 800,
                        fontSize: 13,
                        color: '#0F172A',
                        marginBottom: 8,
                        borderBottom: '1px solid #E2E8F0',
                        paddingBottom: 4,
                      }}
                    >
                      Personal Information
                    </div>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        gap: 8,
                        fontSize: 12.5,
                      }}
                    >
                      <div>
                        <span style={{ color: '#64748B' }}>Full Name:</span>{' '}
                        <strong style={{ color: '#0F172A' }}>
                          {reviewingSubmission.name}
                        </strong>
                      </div>
                      <div>
                        <span style={{ color: '#64748B' }}>Phone:</span>{' '}
                        <strong style={{ color: '#0F172A' }}>
                          {reviewingSubmission.phone}
                        </strong>
                      </div>
                      <div>
                        <span style={{ color: '#64748B' }}>Email:</span>{' '}
                        <span style={{ color: '#0F172A' }}>
                          {reviewingSubmission.email || '—'}
                        </span>
                      </div>
                      <div>
                        <span style={{ color: '#64748B' }}>Employee ID:</span>{' '}
                        <span
                          style={{ color: '#0F172A', fontFamily: 'monospace' }}
                        >
                          {reviewingSubmission.employeeId ||
                            'Auto-assign on approval'}
                        </span>
                      </div>
                      <div>
                        <span style={{ color: '#64748B' }}>Department:</span>{' '}
                        <strong style={{ color: '#0F172A' }}>
                          {reviewingSubmission.department || 'General'}
                        </strong>
                      </div>
                      <div>
                        <span style={{ color: '#64748B' }}>Position:</span>{' '}
                        <strong style={{ color: '#0F172A' }}>
                          {reviewingSubmission.position || 'Staff'}
                        </strong>
                      </div>
                    </div>
                  </div>

                  <div
                    style={{
                      background: '#F8FAFC',
                      border: '1px solid #E2E8F0',
                      borderRadius: 10,
                      padding: 14,
                    }}
                  >
                    <div
                      style={{
                        fontWeight: 800,
                        fontSize: 13,
                        color: '#0F172A',
                        marginBottom: 8,
                        borderBottom: '1px solid #E2E8F0',
                        paddingBottom: 4,
                      }}
                    >
                      Bank Account & Payroll Details
                    </div>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        gap: 8,
                        fontSize: 12.5,
                      }}
                    >
                      <div>
                        <span style={{ color: '#64748B' }}>Bank Name:</span>{' '}
                        <strong style={{ color: '#0F172A' }}>
                          {reviewingSubmission.bankName || '—'}
                        </strong>
                      </div>
                      <div>
                        <span style={{ color: '#64748B' }}>Account No:</span>{' '}
                        <strong
                          style={{ color: '#0F172A', fontFamily: 'monospace' }}
                        >
                          {reviewingSubmission.accountNumber || '—'}
                        </strong>
                      </div>
                      <div style={{ gridColumn: '1 / -1' }}>
                        <span style={{ color: '#64748B' }}>Account Name:</span>{' '}
                        <strong style={{ color: '#0F172A' }}>
                          {reviewingSubmission.accountName || '—'}
                        </strong>
                      </div>
                      <div style={{ gridColumn: '1 / -1', paddingTop: 4 }}>
                        <span style={{ color: '#64748B' }}>
                          Stated Monthly Salary:
                        </span>{' '}
                        <strong style={{ color: '#059669', fontSize: 15 }}>
                          ₦
                          {Number(
                            reviewingSubmission.salary || 0,
                          ).toLocaleString()}
                        </strong>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Supporting Documents Section */}
              <div
                style={{
                  marginBottom: 24,
                  borderTop: '1px solid #E2E8F0',
                  paddingTop: 16,
                }}
              >
                <div
                  style={{
                    fontWeight: 800,
                    fontSize: 14,
                    color: '#0F172A',
                    marginBottom: 10,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <FileText size={16} color='#FF7F50' />
                  Uploaded Staff Documents (
                  {reviewingSubmission.documents?.length || 0})
                </div>

                {reviewingSubmission.documents &&
                reviewingSubmission.documents.length > 0 ? (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: 10,
                    }}
                  >
                    {reviewingSubmission.documents.map((doc, idx) => (
                      <div
                        key={idx}
                        style={{
                          background: '#F8FAFC',
                          border: '1px solid #E2E8F0',
                          borderRadius: 8,
                          padding: '10px 14px',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 10,
                        }}
                      >
                        <div style={{ overflow: 'hidden' }}>
                          <div
                            style={{
                              fontWeight: 700,
                              fontSize: 12.5,
                              color: '#0F172A',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {doc.title}
                          </div>
                          <div style={{ fontSize: 10.5, color: '#94A3B8' }}>
                            {doc.fileType || 'Document'}
                          </div>
                        </div>

                        <a
                          href={doc.fileUrl}
                          target='_blank'
                          rel='noopener noreferrer'
                          style={{
                            ...smallBtn,
                            background: '#2563EB',
                            color: '#FFFFFF',
                            textDecoration: 'none',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                          }}
                        >
                          <ExternalLink size={12} /> View File
                        </a>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div
                    style={{
                      color: '#94A3B8',
                      fontSize: 13,
                      background: '#F8FAFC',
                      padding: 14,
                      borderRadius: 8,
                      textAlign: 'center',
                    }}
                  >
                    No supporting documents attached to this submission.
                  </div>
                )}
              </div>

              {/* Rejection input area if toggled */}
              {showRejectInput && (
                <div
                  style={{
                    background: '#FEF2F2',
                    border: '1px solid #FECACA',
                    borderRadius: 10,
                    padding: 14,
                    marginBottom: 18,
                  }}
                >
                  <label
                    style={{
                      display: 'block',
                      fontSize: 12,
                      fontWeight: 700,
                      color: '#991B1B',
                      marginBottom: 6,
                    }}
                  >
                    Reason for Rejection (Visible to audit):
                  </label>
                  <textarea
                    rows={2}
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder='e.g. Passport does not have white background, Bank details mismatch...'
                    style={{ ...inp, width: '100%', borderColor: '#FCA5A5' }}
                  />
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'flex-end',
                      gap: 8,
                      marginTop: 10,
                    }}
                  >
                    <button
                      onClick={() => setShowRejectInput(false)}
                      style={{
                        ...smallBtn,
                        background: '#E2E8F0',
                        color: '#334155',
                      }}
                    >
                      Cancel
                    </button>
                    <LoaderButton
                      loading={reviewActionLoading}
                      onClick={() =>
                        handleRejectSubmission(reviewingSubmission._id)
                      }
                      style={{
                        ...smallBtn,
                        background: '#DC2626',
                        color: '#fff',
                      }}
                    >
                      Confirm Rejection
                    </LoaderButton>
                  </div>
                </div>
              )}

              {/* Modal Actions */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  borderTop: '1px solid #E2E8F0',
                  paddingTop: 16,
                }}
              >
                <div>
                  {!showRejectInput &&
                    reviewingSubmission.status !== 'rejected' && (
                      <button
                        onClick={() => setShowRejectInput(true)}
                        style={{
                          ...btn,
                          background: '#FEE2E2',
                          color: '#DC2626',
                          fontSize: 13,
                          padding: '8px 16px',
                        }}
                      >
                        Reject Submission
                      </button>
                    )}
                </div>

                <div style={{ display: 'flex', gap: 10 }}>
                  <button
                    onClick={() => setReviewingSubmission(null)}
                    style={{
                      ...btn,
                      background: '#F1F5F9',
                      color: '#475569',
                      fontSize: 13,
                      padding: '8px 16px',
                    }}
                  >
                    Close
                  </button>

                  <LoaderButton
                    loading={reviewActionLoading}
                    onClick={() =>
                      handleApproveSubmission(reviewingSubmission._id)
                    }
                    style={{
                      ...btn,
                      background: '#15803D',
                      color: '#FFFFFF',
                      fontSize: 13,
                      padding: '8px 20px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <CheckCircle2 size={15} />
                    {reviewingSubmission.status === 'approved'
                      ? 'Re-Approve & Sync Profile'
                      : 'Approve & Add to Staff'}
                  </LoaderButton>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── MODAL: EDIT MONTHLY SCHEDULE RECORD ───────────────────────────── */}
        {editingMonthRecord && (
          <div style={overlayStyle}>
            <div style={{ ...modalStyle, maxWidth: 640 }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 18,
                  borderBottom: '1px solid #E2E8F0',
                  paddingBottom: 14,
                }}
              >
                <div>
                  <h3
                    style={{
                      margin: '0 0 4px',
                      fontSize: 18,
                      fontWeight: 800,
                      color: '#0F172A',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <Calendar size={18} color='#FF7F50' />
                    Update {selectedMonthName} {selectedYear} Payroll Record
                  </h3>
                  <p style={{ margin: 0, fontSize: 12.5, color: '#64748B' }}>
                    Staff:{' '}
                    <strong style={{ color: '#0F172A' }}>
                      {editingMonthRecord.staffName}
                    </strong>{' '}
                    (ID: {editingMonthRecord.employeeId || '—'}) · Dept:{' '}
                    {editingMonthRecord.department || 'General'}
                  </p>
                </div>
                <button
                  onClick={() => setEditingMonthRecord(null)}
                  style={{
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: '#64748B',
                  }}
                >
                  <X size={20} />
                </button>
              </div>

              <form
                onSubmit={handleSaveMonthRecord}
                style={{ display: 'grid', gap: 16 }}
              >
                {/* Salary Section */}
                <div
                  style={{
                    background: '#F8FAFC',
                    padding: 14,
                    borderRadius: 10,
                    border: '1px solid #E2E8F0',
                  }}
                >
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      color: '#475569',
                      textTransform: 'uppercase',
                      marginBottom: 10,
                      letterSpacing: 0.5,
                    }}
                  >
                    Salary Breakdown for {selectedMonthName} {selectedYear}
                  </div>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr 1fr',
                      gap: 12,
                    }}
                  >
                    <label style={lbl}>
                      Basic Salary (₦) *
                      <input
                        type='number'
                        min='0'
                        required
                        value={editMonthBasic}
                        onChange={(e) =>
                          setEditMonthBasic(Number(e.target.value))
                        }
                        style={{ ...inp, fontWeight: 700 }}
                      />
                    </label>

                    <label style={lbl}>
                      Allowances (₦)
                      <input
                        type='number'
                        min='0'
                        value={editMonthAllowances}
                        onChange={(e) =>
                          setEditMonthAllowances(Number(e.target.value))
                        }
                        style={{ ...inp, color: '#059669', fontWeight: 700 }}
                      />
                    </label>

                    <label style={lbl}>
                      Month Deduction (₦)
                      <input
                        type='number'
                        min='0'
                        value={editMonthDeduction}
                        onChange={(e) =>
                          setEditMonthDeduction(Number(e.target.value))
                        }
                        style={{
                          ...inp,
                          borderColor: '#FCA5A5',
                          background: '#FEF2F2',
                          color: '#DC2626',
                          fontWeight: 700,
                        }}
                      />
                    </label>
                  </div>

                  <div style={{ marginTop: 10 }}>
                    <label style={lbl}>
                      Deduction Reason / Audit Note
                      <input
                        type='text'
                        placeholder='Ex: 2 days unexcused absence, Staff loan installment, Late penalty'
                        value={editMonthDeductionReason}
                        onChange={(e) =>
                          setEditMonthDeductionReason(e.target.value)
                        }
                        style={inp}
                      />
                    </label>
                  </div>
                </div>

                {/* Bank Details Section */}
                <div
                  style={{
                    background: '#F8FAFC',
                    padding: 14,
                    borderRadius: 10,
                    border: '1px solid #E2E8F0',
                  }}
                >
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      color: '#475569',
                      textTransform: 'uppercase',
                      marginBottom: 10,
                      letterSpacing: 0.5,
                    }}
                  >
                    Bank Account Information (Paystack Transfer Ready)
                  </div>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr 1fr',
                      gap: 12,
                    }}
                  >
                    <label style={lbl}>
                      Bank Name{' '}
                      {editMonthBankCode ? (
                        <span style={{ color: '#059669' }}>
                          ({editMonthBankCode})
                        </span>
                      ) : null}
                      {paystackBanks.length > 0 ? (
                        <select
                          value={editMonthBankCode}
                          onChange={(e) => {
                            const code = e.target.value;
                            const matched = paystackBanks.find(
                              (b) => b.code === code,
                            );
                            setEditMonthBankCode(code);
                            if (matched) setEditMonthBankName(matched.name);
                          }}
                          style={inp}
                        >
                          <option value=''>
                            {editMonthBankName
                              ? `${editMonthBankName} (Select Bank)`
                              : '-- Select Bank --'}
                          </option>
                          {paystackBanks.map((b) => (
                            <option key={`${b.code}-${b.name}`} value={b.code}>
                              {b.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type='text'
                          placeholder='Ex: GTBank, Zenith, Access'
                          value={editMonthBankName}
                          onChange={(e) => setEditMonthBankName(e.target.value)}
                          style={inp}
                        />
                      )}
                    </label>

                    <label style={lbl}>
                      Account Number
                      <div style={{ display: 'flex', gap: 6 }}>
                        <input
                          type='text'
                          maxLength={10}
                          placeholder='10 digits'
                          value={editMonthAccountNumber}
                          onChange={(e) =>
                            setEditMonthAccountNumber(
                              e.target.value.replace(/\D/g, ''),
                            )
                          }
                          style={{
                            ...inp,
                            flex: 1,
                            fontFamily: 'monospace',
                            letterSpacing: 1,
                          }}
                        />
                        <LoaderButton
                          type='button'
                          loading={resolvingMonthAccount}
                          onClick={() =>
                            handleResolveBankAccount(
                              editMonthAccountNumber,
                              editMonthBankCode,
                              'month',
                            )
                          }
                          style={{
                            ...smallBtn,
                            background: '#059669',
                            color: '#fff',
                            padding: '0 10px',
                            fontSize: 11,
                          }}
                        >
                          Verify
                        </LoaderButton>
                      </div>
                    </label>

                    <label style={lbl}>
                      Account Name
                      <input
                        type='text'
                        placeholder='Name on bank account'
                        value={editMonthAccountName}
                        onChange={(e) =>
                          setEditMonthAccountName(e.target.value)
                        }
                        style={inp}
                      />
                    </label>
                  </div>
                </div>

                {/* Salary Eligibility for This Month */}
                <div
                  style={{
                    background: editMonthEligible ? '#F0FDF4' : '#FEF2F2',
                    border: editMonthEligible
                      ? '1px solid #BBF7D0'
                      : '1px solid #FECACA',
                    borderRadius: 10,
                    padding: 12,
                    display: 'grid',
                    gap: 8,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontWeight: 700,
                          fontSize: 13,
                          color: '#0F172A',
                        }}
                      >
                        Eligible for {selectedMonthName} {selectedYear} Salary
                      </div>
                      <div style={{ fontSize: 11.5, color: '#64748B' }}>
                        Disable to exclude this staff from receiving salary for
                        this month only (excluded from Paystack payout).
                      </div>
                    </div>
                    <button
                      type='button'
                      onClick={() => setEditMonthEligible((v) => !v)}
                      style={{
                        ...smallBtn,
                        padding: '7px 12px',
                        fontWeight: 800,
                        borderRadius: 8,
                        background: editMonthEligible ? '#16A34A' : '#DC2626',
                        color: '#FFF',
                        border: 'none',
                      }}
                    >
                      {editMonthEligible ? '✓ Eligible' : '✕ Not Eligible'}
                    </button>
                  </div>
                  {!editMonthEligible && (
                    <input
                      type='text'
                      placeholder='Reason (e.g. Unpaid leave, Suspended, Resigned mid-month)...'
                      value={editMonthIneligibleReason}
                      onChange={(e) =>
                        setEditMonthIneligibleReason(e.target.value)
                      }
                      style={{ ...inp, background: '#FFF' }}
                    />
                  )}
                </div>

                {/* Payment Status & Net Payout */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: 14,
                    alignItems: 'center',
                  }}
                >
                  <label style={lbl}>
                    Monthly Schedule Status
                    <select
                      value={editMonthStatus}
                      onChange={(e) =>
                        setEditMonthStatus(e.target.value as any)
                      }
                      style={{ ...inp, fontWeight: 600 }}
                    >
                      <option value='pending'>Pending Audit</option>
                      <option value='approved'>Approved for Payment</option>
                      <option value='paid'>Paid & Transferred</option>
                    </select>
                  </label>

                  <div
                    style={{
                      background:
                        'linear-gradient(135deg, #EFF6FF 0%, #DBEAFE 100%)',
                      padding: 12,
                      borderRadius: 10,
                      border: '1px solid #BFDBFE',
                    }}
                  >
                    <div
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        color: '#1E40AF',
                        textTransform: 'uppercase',
                      }}
                    >
                      Calculated Net Bank Payout
                    </div>
                    <div
                      style={{
                        fontSize: 20,
                        fontWeight: 900,
                        color: '#1E3A8A',
                        marginTop: 2,
                      }}
                    >
                      ₦
                      {Math.max(
                        0,
                        (Number(editMonthBasic) || 0) +
                          (Number(editMonthAllowances) || 0) -
                          (Number(editMonthDeduction) || 0),
                      ).toLocaleString()}
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    gap: 10,
                    justifyContent: 'flex-end',
                    marginTop: 8,
                    paddingTop: 10,
                    borderTop: '1px solid #E2E8F0',
                  }}
                >
                  <button
                    type='button'
                    onClick={() => setEditingMonthRecord(null)}
                    style={{ ...smallBtn, padding: '10px 16px' }}
                  >
                    Cancel
                  </button>
                  <LoaderButton
                    type='submit'
                    loading={savingMonthRecord}
                    style={{
                      ...btn,
                      background: '#2563EB',
                      padding: '10px 22px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <Save size={15} /> Save Monthly Record
                  </LoaderButton>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ── EXCLUDE MONTH SALARY MODAL (No window.prompt) ───────────── */}
        {excludeMonthModalRecord && (
          <div
            style={overlayStyle}
            onClick={() =>
              !togglingEligibleId && setExcludeMonthModalRecord(null)
            }
          >
            <div
              style={{ ...modalStyle, maxWidth: 460 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 14,
                }}
              >
                <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: '#0F172A' }}>
                  Exclude from {selectedMonthName} {selectedYear} Salary
                </h3>
                <button
                  type='button'
                  onClick={() => setExcludeMonthModalRecord(null)}
                  style={{ ...smallBtn, padding: '6px 10px' }}
                >
                  ✕
                </button>
              </div>
              <p style={{ margin: '0 0 12px', fontSize: 13, color: '#475569', lineHeight: 1.5 }}>
                Mark <strong>{excludeMonthModalRecord.staffName}</strong> as{' '}
                <strong>Not Eligible</strong> for {selectedMonthName} {selectedYear} salary? They will be excluded from Paystack payout for this month only.
              </p>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 6 }}>
                Reason (Optional)
              </label>
              <input
                type='text'
                value={excludeMonthReasonInput}
                onChange={(e) => setExcludeMonthReasonInput(e.target.value)}
                placeholder='e.g. Unpaid leave, Suspended, Resigned mid-month...'
                style={{ ...inp, width: '100%', marginBottom: 16 }}
                autoFocus
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button
                  type='button'
                  disabled={Boolean(togglingEligibleId)}
                  onClick={() => setExcludeMonthModalRecord(null)}
                  style={{ ...smallBtn, padding: '9px 16px' }}
                >
                  Cancel
                </button>
                <LoaderButton
                  loading={togglingEligibleId === String(excludeMonthModalRecord.staffId)}
                  onClick={() =>
                    executeToggleMonthEligibility(
                      excludeMonthModalRecord,
                      false,
                      excludeMonthReasonInput,
                    )
                  }
                  style={{
                    ...btn,
                    background: '#DC2626',
                    padding: '9px 18px',
                  }}
                >
                  Confirm Exclude
                </LoaderButton>
              </div>
            </div>
          </div>
        )}

        {/* ── SUSPEND / DISABLE STAFF MODAL (No window.prompt) ─────────── */}
        {statusModalTarget && (
          <div
            style={overlayStyle}
            onClick={() => !togglingStatusId && setStatusModalTarget(null)}
          >
            <div
              style={{ ...modalStyle, maxWidth: 460 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 14,
                }}
              >
                <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: '#0F172A' }}>
                  {statusModalTarget.nextStatus === 'suspended'
                    ? 'Suspend Staff Member'
                    : 'Disable Staff Member'}
                </h3>
                <button
                  type='button'
                  onClick={() => setStatusModalTarget(null)}
                  style={{ ...smallBtn, padding: '6px 10px' }}
                >
                  ✕
                </button>
              </div>
              <p style={{ margin: '0 0 12px', fontSize: 13, color: '#475569', lineHeight: 1.5 }}>
                You are about to{' '}
                <strong>
                  {statusModalTarget.nextStatus === 'suspended' ? 'suspend' : 'disable'}
                </strong>{' '}
                <strong>{statusModalTarget.member.name}</strong>. Their dashboard access and ID verification will be blocked immediately.
              </p>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 6 }}>
                Reason (Optional)
              </label>
              <input
                type='text'
                value={statusReasonInput}
                onChange={(e) => setStatusReasonInput(e.target.value)}
                placeholder='e.g. Disciplinary suspension, Resigned, Policy violation...'
                style={{ ...inp, width: '100%', marginBottom: 16 }}
                autoFocus
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button
                  type='button'
                  disabled={Boolean(togglingStatusId)}
                  onClick={() => setStatusModalTarget(null)}
                  style={{ ...smallBtn, padding: '9px 16px' }}
                >
                  Cancel
                </button>
                <LoaderButton
                  loading={togglingStatusId === statusModalTarget.member.$id}
                  onClick={() =>
                    executeStaffStatusUpdate(
                      statusModalTarget.member,
                      statusModalTarget.nextStatus,
                      statusReasonInput,
                    )
                  }
                  style={{
                    ...btn,
                    background:
                      statusModalTarget.nextStatus === 'suspended'
                        ? '#D97706'
                        : '#DC2626',
                    padding: '9px 18px',
                  }}
                >
                  {statusModalTarget.nextStatus === 'suspended'
                    ? 'Confirm Suspend'
                    : 'Confirm Disable'}
                </LoaderButton>
              </div>
            </div>
          </div>
        )}

        {/* ── CONFIRM PAYSTACK BULK SALARY PAYOUT MODAL ──────────────────── */}
        {showDisburseModal && payoutStatus && canManagePayroll && (
          <div style={overlayStyle}>
            <div
              style={{
                ...modalStyle,
                maxWidth: 820,
                maxHeight: '90vh',
                overflowY: 'auto',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 16,
                  borderBottom: '1px solid #E2E8F0',
                  paddingBottom: 12,
                }}
              >
                <div>
                  <h3
                    style={{
                      margin: '0 0 4px',
                      fontSize: 18,
                      fontWeight: 800,
                      color: '#065F46',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <Banknote size={20} color='#059669' />
                    Confirm Bulk Paystack Salary Payout — {
                      selectedMonthName
                    }{' '}
                    {selectedYear}
                  </h3>
                  <p style={{ margin: 0, fontSize: 12.5, color: '#64748B' }}>
                    Review every staff member&apos;s net salary and active loan
                    deductions before disbursing funds via Paystack Transfers.
                  </p>
                </div>
                <button
                  onClick={() => setShowDisburseModal(false)}
                  style={{
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: '#64748B',
                  }}
                >
                  <X size={20} />
                </button>
              </div>

              {/* Balance vs Required Summary */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr 1fr',
                  gap: 12,
                  marginBottom: 16,
                }}
              >
                <div
                  style={{
                    background: '#F0FDF4',
                    border: '1px solid #BBF7D0',
                    borderRadius: 10,
                    padding: 12,
                  }}
                >
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      color: '#15803D',
                      textTransform: 'uppercase',
                    }}
                  >
                    Total Net Payout
                  </div>
                  <div
                    style={{
                      fontSize: 20,
                      fontWeight: 900,
                      color: '#14532D',
                      marginTop: 2,
                    }}
                  >
                    ₦
                    {(
                      payoutStatus.totals?.totalEligibleNetNaira || 0
                    ).toLocaleString()}
                  </div>
                  <div style={{ fontSize: 11, color: '#166534' }}>
                    {payoutStatus.totals?.eligibleCount || 0} eligible staff
                  </div>
                </div>
                <div
                  style={{
                    background: '#F5F3FF',
                    border: '1px solid #DDD6FE',
                    borderRadius: 10,
                    padding: 12,
                  }}
                >
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      color: '#6D28D9',
                      textTransform: 'uppercase',
                    }}
                  >
                    Loan Deductions Included
                  </div>
                  <div
                    style={{
                      fontSize: 20,
                      fontWeight: 900,
                      color: '#4C1D95',
                      marginTop: 2,
                    }}
                  >
                    -₦
                    {(
                      payoutStatus.totals?.totalLoanDeductionsNaira || 0
                    ).toLocaleString()}
                  </div>
                  <div style={{ fontSize: 11, color: '#6D28D9' }}>
                    Marked repaid on transfer success
                  </div>
                </div>
                <div
                  style={{
                    background:
                      payoutStatus.paystackBalance?.available &&
                      (payoutStatus.paystackBalance?.balanceNaira || 0) >=
                        (payoutStatus.totals?.totalEligibleNetNaira || 0)
                        ? '#EFF6FF'
                        : '#FEF2F2',
                    border:
                      payoutStatus.paystackBalance?.available &&
                      (payoutStatus.paystackBalance?.balanceNaira || 0) >=
                        (payoutStatus.totals?.totalEligibleNetNaira || 0)
                        ? '1px solid #BFDBFE'
                        : '1px solid #FECACA',
                    borderRadius: 10,
                    padding: 12,
                  }}
                >
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      color: '#1E40AF',
                      textTransform: 'uppercase',
                    }}
                  >
                    Paystack NGN Balance
                  </div>
                  <div
                    style={{
                      fontSize: 20,
                      fontWeight: 900,
                      color: '#0F172A',
                      marginTop: 2,
                    }}
                  >
                    {payoutStatus.paystackBalance?.available
                      ? `₦${(payoutStatus.paystackBalance.balanceNaira || 0).toLocaleString()}`
                      : 'Unavailable'}
                  </div>
                  <div style={{ fontSize: 11, color: '#64748B' }}>
                    {payoutStatus.paystackBalance?.available &&
                    (payoutStatus.paystackBalance?.balanceNaira || 0) <
                      (payoutStatus.totals?.totalEligibleNetNaira || 0)
                      ? '⚠ Insufficient balance'
                      : 'Verified live from Paystack'}
                  </div>
                </div>
              </div>

              {/* Eligible Staff Breakdown Table */}
              <div
                style={{
                  maxHeight: 260,
                  overflowY: 'auto',
                  border: '1px solid #E2E8F0',
                  borderRadius: 10,
                  marginBottom: 14,
                }}
              >
                <table
                  style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    fontSize: 12,
                  }}
                >
                  <thead>
                    <tr
                      style={{
                        background: '#F8FAFC',
                        borderBottom: '1px solid #E2E8F0',
                        textAlign: 'left',
                      }}
                    >
                      <th style={{ padding: '8px 10px' }}>Staff</th>
                      <th style={{ padding: '8px 10px' }}>
                        Bank &amp; Account
                      </th>
                      <th style={{ padding: '8px 10px', textAlign: 'right' }}>
                        Gross
                      </th>
                      <th style={{ padding: '8px 10px', textAlign: 'right' }}>
                        Loan Ded.
                      </th>
                      <th style={{ padding: '8px 10px', textAlign: 'right' }}>
                        Total Ded.
                      </th>
                      <th style={{ padding: '8px 10px', textAlign: 'right' }}>
                        Net Payout
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...(payoutStatus.eligibleStaff || [])]
                      .sort((a: any, b: any) => {
                        const diff = (Number(b.netSalary) || 0) - (Number(a.netSalary) || 0);
                        if (diff !== 0) return diff;
                        return String(a.staffName || '').localeCompare(
                          String(b.staffName || ''),
                          undefined,
                          { sensitivity: 'base' },
                        );
                      })
                      .map(
                      (r: any, i: number) => (
                        <tr
                          key={r.staffId || i}
                          style={{ borderBottom: '1px solid #F1F5F9' }}
                        >
                          <td style={{ padding: '8px 10px', fontWeight: 700 }}>
                            {r.staffName}
                          </td>
                          <td style={{ padding: '8px 10px' }}>
                            <div>
                              {r.bankName} ({r.bankCode})
                            </div>
                            <div
                              style={{
                                fontFamily: 'monospace',
                                color: '#0284C7',
                              }}
                            >
                              {r.accountNumber}
                            </div>
                          </td>
                          <td
                            style={{ padding: '8px 10px', textAlign: 'right' }}
                          >
                            ₦
                            {(
                              (Number(r.basicSalary) || 0) +
                              (Number(r.allowances) || 0)
                            ).toLocaleString()}
                          </td>
                          <td
                            style={{
                              padding: '8px 10px',
                              textAlign: 'right',
                              color: '#7C3AED',
                              fontWeight: 700,
                            }}
                          >
                            {Number(r.loanDeduction) > 0
                              ? `-₦${Number(r.loanDeduction).toLocaleString()}`
                              : '—'}
                          </td>
                          <td
                            style={{
                              padding: '8px 10px',
                              textAlign: 'right',
                              color: '#DC2626',
                            }}
                          >
                            {Number(r.deductions) > 0
                              ? `-₦${Number(r.deductions).toLocaleString()}`
                              : '₦0'}
                          </td>
                          <td
                            style={{
                              padding: '8px 10px',
                              textAlign: 'right',
                              fontWeight: 800,
                              color: '#065F46',
                            }}
                          >
                            ₦{(Number(r.netSalary) || 0).toLocaleString()}
                          </td>
                        </tr>
                      ),
                    )}
                  </tbody>
                </table>
              </div>

              {/* Skipped / Missing Bank Warning */}
              {(payoutStatus.missingBankStaff || []).length > 0 && (
                <div
                  style={{
                    background: '#FFFBEB',
                    border: '1px solid #FDE68A',
                    borderRadius: 10,
                    padding: 12,
                    marginBottom: 14,
                    fontSize: 12,
                    color: '#92400E',
                  }}
                >
                  <strong>
                    Skipped ({payoutStatus.missingBankStaff.length} staff — fix
                    bank details before paying):
                  </strong>{' '}
                  {payoutStatus.missingBankStaff
                    .map(
                      (s: any) =>
                        `${s.staffName} (${s.skipReason || 'Missing bank'})`,
                    )
                    .join(', ')}
                </div>
              )}

              {/* Typed Confirmation Guard */}
              <div
                style={{
                  background: '#FEF2F2',
                  border: '1px solid #FECACA',
                  borderRadius: 10,
                  padding: 12,
                  marginBottom: 16,
                }}
              >
                <label style={{ ...lbl, color: '#991B1B' }}>
                  Type <strong>CONFIRM</strong> below to authorize immediate
                  Paystack bank transfers for all{' '}
                  {payoutStatus.totals?.eligibleCount || 0} eligible staff:
                  <input
                    type='text'
                    placeholder='Type CONFIRM'
                    value={disburseConfirmText}
                    onChange={(e) => setDisburseConfirmText(e.target.value)}
                    style={{
                      ...inp,
                      marginTop: 6,
                      fontWeight: 800,
                      letterSpacing: 1,
                    }}
                  />
                </label>
              </div>

              <div
                style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}
              >
                <button
                  type='button'
                  onClick={() => setShowDisburseModal(false)}
                  style={{ ...smallBtn, padding: '10px 16px' }}
                >
                  Cancel
                </button>
                <LoaderButton
                  type='button'
                  loading={disbursingPayroll}
                  disabled={
                    disburseConfirmText.trim().toUpperCase() !== 'CONFIRM'
                  }
                  onClick={handleDisburseSalaries}
                  style={{
                    ...btn,
                    background:
                      disburseConfirmText.trim().toUpperCase() === 'CONFIRM'
                        ? '#059669'
                        : '#94A3B8',
                    padding: '10px 22px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <Banknote size={16} /> Confirm &amp; Disburse Salaries
                </LoaderButton>
              </div>
            </div>
          </div>
        )}

        {/* ── ID CARD MODAL (CR80 Vertical Layout 54mm × 85.6mm) ──────────── */}
        {showCardModal && previewMembers.length > 0 && (
          <div style={overlayStyle}>
            <div style={modalStyle}>
              {/* Modal header */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  marginBottom: 20,
                  borderBottom: '1px solid #E5E7EB',
                  paddingBottom: 16,
                }}
              >
                <div>
                  <h3
                    style={{ margin: '0 0 4px', fontSize: 18, fontWeight: 800 }}
                  >
                    Official CR80 Vertical Staff ID Badges (
                    {previewMembers.length})
                  </h3>
                  <p style={{ margin: 0, fontSize: 13, color: '#666' }}>
                    Standard CR80 Portrait Badge (54mm × 85.6mm) · Corporate
                    Layout · High-Res Print & PDF
                  </p>
                </div>
                <div
                  style={{
                    display: 'flex',
                    gap: 8,
                    flexWrap: 'wrap',
                    alignItems: 'center',
                  }}
                >
                  <LoaderButton
                    onClick={() => window.print()}
                    style={{
                      ...btn,
                      padding: '8px 16px',
                      background: '#1F2937',
                      fontSize: 13,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <Printer size={14} /> Print Badges
                  </LoaderButton>
                  <LoaderButton
                    loading={downloadingPdf}
                    onClick={downloadAllAsPdf}
                    style={{
                      ...btn,
                      padding: '8px 16px',
                      background: '#7C3AED',
                      fontSize: 13,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <FileDown size={14} /> Download All (PDF)
                  </LoaderButton>
                  <LoaderButton
                    onClick={() => {
                      setShowCardModal(false);
                      setPreviewMembers([]);
                    }}
                    style={{
                      ...btn,
                      padding: '8px 14px',
                      background: '#EF4444',
                      fontSize: 13,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <X size={14} /> Close
                  </LoaderButton>
                </div>
              </div>

              {/* Position & QR Link controls */}
              <div
                className='no-print'
                style={{
                  background: '#F8FAFC',
                  border: '1px solid #CBD5E1',
                  borderRadius: 12,
                  padding: 14,
                  marginBottom: 22,
                  display: 'grid',
                  gap: 14,
                }}
              >
                <div>
                  <h4
                    style={{
                      margin: '0 0 10px',
                      fontSize: 13,
                      color: '#0F172A',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <Sliders size={15} color='#DC2626' /> Fine-Tune Element
                    Positions
                  </h4>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: 16,
                    }}
                  >
                    <div
                      style={{
                        background: '#fff',
                        padding: 10,
                        borderRadius: 8,
                        border: '1px solid #E2E8F0',
                      }}
                    >
                      <div
                        style={{
                          fontWeight: 700,
                          fontSize: 12,
                          marginBottom: 8,
                          color: '#DC2626',
                        }}
                      >
                        Passport Photo Position
                      </div>
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '1fr 1fr 1fr',
                          gap: 8,
                          fontSize: 11,
                        }}
                      >
                        <label>
                          X: {cardLayout.photoX}px
                          <input
                            type='range'
                            min='-40'
                            max='40'
                            value={cardLayout.photoX}
                            onChange={(e) =>
                              setCardLayout({
                                ...cardLayout,
                                photoX: +e.target.value,
                              })
                            }
                            style={{ width: '100%' }}
                          />
                        </label>
                        <label>
                          Y: {cardLayout.photoY}px
                          <input
                            type='range'
                            min='-60'
                            max='60'
                            value={cardLayout.photoY}
                            onChange={(e) =>
                              setCardLayout({
                                ...cardLayout,
                                photoY: +e.target.value,
                              })
                            }
                            style={{ width: '100%' }}
                          />
                        </label>
                        <label>
                          Scale: {cardLayout.photoScale}%
                          <input
                            type='range'
                            min='55'
                            max='220'
                            value={cardLayout.photoScale}
                            onChange={(e) =>
                              setCardLayout({
                                ...cardLayout,
                                photoScale: +e.target.value,
                              })
                            }
                            style={{ width: '100%' }}
                          />
                        </label>
                      </div>
                    </div>
                    <div
                      style={{
                        background: '#fff',
                        padding: 10,
                        borderRadius: 8,
                        border: '1px solid #E2E8F0',
                      }}
                    >
                      <div
                        style={{
                          fontWeight: 700,
                          fontSize: 12,
                          marginBottom: 8,
                          color: '#3D120E',
                        }}
                      >
                        Director Signature Scale
                      </div>
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '1fr',
                          gap: 8,
                          fontSize: 11,
                        }}
                      >
                        <label>
                          Scale: {cardLayout.signatureScale}%
                          <input
                            type='range'
                            min='60'
                            max='150'
                            value={cardLayout.signatureScale}
                            onChange={(e) =>
                              setCardLayout({
                                ...cardLayout,
                                signatureScale: +e.target.value,
                              })
                            }
                            style={{ width: '100%' }}
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                </div>

                {/* QR Code Environment, Base URL & Parameters Configuration */}
                <div
                  style={{
                    background: '#FFFFFF',
                    border: '1px solid #E2E8F0',
                    borderRadius: 10,
                    padding: 12,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 8,
                      marginBottom: 10,
                    }}
                  >
                    <div
                      style={{
                        fontWeight: 800,
                        fontSize: 12.5,
                        color: '#0F172A',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <QrCode size={15} color='#7C3AED' />
                      QR Code Link Environment &amp; URL Parameters (Local
                      Testing / Vercel / Production Domain)
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {(
                        [
                          {
                            id: 'domain',
                            label: '🌐 Official Domain (www.360degreeglobalestate.org)',
                          },
                          {
                            id: 'vercel',
                            label: '▲ Main Domain Alias (www.360degreeglobalestate.org)',
                          },
                          {
                            id: 'localhost_admin',
                            label: '💻 Localhost (:3000)',
                          },
                          {
                            id: 'localhost_webapp',
                            label: '💻 Localhost (:5173)',
                          },
                          { id: 'custom', label: '⚙️ Custom URL' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type='button'
                          onClick={() => handleSelectQrPreset(opt.id)}
                          style={{
                            padding: '5px 10px',
                            borderRadius: 6,
                            fontSize: 11,
                            fontWeight: 700,
                            cursor: 'pointer',
                            border:
                              qrEnvPreset === opt.id
                                ? '1.5px solid #7C3AED'
                                : '1px solid #CBD5E1',
                            background:
                              qrEnvPreset === opt.id ? '#F3E8FF' : '#F8FAFC',
                            color:
                              qrEnvPreset === opt.id ? '#6D28D9' : '#334155',
                          }}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Base URL & Route Paths */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1.4fr 1fr 1fr',
                      gap: 10,
                      marginBottom: 10,
                    }}
                  >
                    <label
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        color: '#475569',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 4,
                      }}
                    >
                      Active Base URL (Domain / Vercel / Localhost / IP)
                      <input
                        type='text'
                        value={qrBaseUrl}
                        onChange={(e) => {
                          setQrBaseUrl(e.target.value);
                          setQrEnvPreset('custom');
                          saveQrConfig({
                            qrBaseUrl: e.target.value,
                            qrEnvPreset: 'custom',
                          });
                        }}
                        placeholder='https://www.360degreeglobalestate.org or http://localhost:3000'
                        style={{
                          ...inp,
                          padding: '6px 10px',
                          fontSize: 12,
                          fontFamily: 'monospace',
                        }}
                      />
                    </label>
                    <label
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        color: '#475569',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 4,
                      }}
                    >
                      Front Attendance QR Path (use {'{id}'} or {'{empId}'})
                      <input
                        type='text'
                        value={qrAttendPath}
                        onChange={(e) => {
                          setQrAttendPath(e.target.value);
                          saveQrConfig({ qrAttendPath: e.target.value });
                        }}
                        placeholder='/attend/staff/{id}'
                        style={{
                          ...inp,
                          padding: '6px 10px',
                          fontSize: 12,
                          fontFamily: 'monospace',
                        }}
                      />
                    </label>
                    <label
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        color: '#475569',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 4,
                      }}
                    >
                      Back Verification QR Path (use {'{id}'} or {'{empId}'})
                      <input
                        type='text'
                        value={qrVerifyPath}
                        onChange={(e) => {
                          setQrVerifyPath(e.target.value);
                          saveQrConfig({ qrVerifyPath: e.target.value });
                        }}
                        placeholder='/verify/staff/{id}'
                        style={{
                          ...inp,
                          padding: '6px 10px',
                          fontSize: 12,
                          fontFamily: 'monospace',
                        }}
                      />
                    </label>
                  </div>

                  {/* Query Parameters Toggles & Custom Params */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1.4fr 1fr',
                      gap: 12,
                      alignItems: 'center',
                      background: '#F8FAFC',
                      padding: '8px 10px',
                      borderRadius: 8,
                      border: '1px solid #E2E8F0',
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          color: '#475569',
                          marginBottom: 6,
                        }}
                      >
                        Attach Staff Query Parameters to QR URL:
                      </div>
                      <div
                        style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}
                      >
                        {(
                          [
                            { key: 'empId', label: 'empId' },
                            { key: 'name', label: 'name' },
                            { key: 'dept', label: 'dept' },
                            { key: 'role', label: 'role' },
                            { key: 'phone', label: 'phone' },
                            { key: 'status', label: 'status' },
                          ] as const
                        ).map((param) => {
                          const active = qrParamFlags[param.key];
                          return (
                            <label
                              key={param.key}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                                fontSize: 11,
                                fontWeight: 700,
                                padding: '3px 8px',
                                borderRadius: 6,
                                cursor: 'pointer',
                                background: active ? '#DCFCE7' : '#FFFFFF',
                                color: active ? '#166534' : '#475569',
                                border: active
                                  ? '1px solid #86EFAC'
                                  : '1px solid #CBD5E1',
                              }}
                            >
                              <input
                                type='checkbox'
                                checked={active}
                                onChange={(e) => {
                                  const nextFlags = {
                                    ...qrParamFlags,
                                    [param.key]: e.target.checked,
                                  };
                                  setQrParamFlags(nextFlags);
                                  saveQrConfig({ qrParamFlags: nextFlags });
                                }}
                                style={{ margin: 0 }}
                              />
                              ?{param.label}=
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    <label
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        color: '#475569',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 4,
                      }}
                    >
                      Extra Custom Query Params (e.g.
                      mode=test&amp;branch=keffi)
                      <input
                        type='text'
                        value={qrCustomParams}
                        onChange={(e) => {
                          setQrCustomParams(e.target.value);
                          saveQrConfig({ qrCustomParams: e.target.value });
                        }}
                        placeholder='mode=test&branch=keffi'
                        style={{
                          ...inp,
                          padding: '6px 10px',
                          fontSize: 12,
                          fontFamily: 'monospace',
                          background: '#FFFFFF',
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* Cards Grid */}
              <div
                className='print-area-360'
                style={{
                  display: 'flex',
                  gap: 36,
                  flexWrap: 'wrap',
                  justifyContent: 'center',
                }}
              >
                {previewMembers.map((member) => {
                  const { empId, verifyUrl, attendUrl } =
                    buildStaffQrUrls(member);

                  return (
                    <div
                      key={member.$id}
                      className='card-wrapper-360'
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 10,
                        marginBottom: 36,
                      }}
                    >
                      {/* Per-card PDF button & Live QR Test Links */}
                      <div
                        className='no-print'
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: 6,
                          width: '100%',
                          maxWidth: 496,
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            gap: 8,
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            justifyContent: 'center',
                          }}
                        >
                          <LoaderButton
                            loading={downloadingIds.has(member.$id)}
                            onClick={() => downloadCardAsPdf(member)}
                            style={{
                              ...smallBtn,
                              background: '#7C3AED',
                              color: '#fff',
                              padding: '6px 14px',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                            }}
                          >
                            <FileDown size={13} /> Download PDF
                          </LoaderButton>
                          <span
                            style={{
                              fontSize: 12,
                              color: '#666',
                              fontWeight: 600,
                            }}
                          >
                            {member.name}
                          </span>
                          <a
                            href={attendUrl}
                            target='_blank'
                            rel='noopener noreferrer'
                            style={{
                              ...smallBtn,
                              background: '#EFF6FF',
                              color: '#1D4ED8',
                              border: '1px solid #BFDBFE',
                              textDecoration: 'none',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              fontSize: 11,
                              padding: '4px 9px',
                            }}
                            title={attendUrl}
                          >
                            <ExternalLink size={11} /> Test Front QR
                          </a>
                          <a
                            href={verifyUrl}
                            target='_blank'
                            rel='noopener noreferrer'
                            style={{
                              ...smallBtn,
                              background: '#FEF2F2',
                              color: '#DC2626',
                              border: '1px solid #FECACA',
                              textDecoration: 'none',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              fontSize: 11,
                              padding: '4px 9px',
                            }}
                            title={verifyUrl}
                          >
                            <ExternalLink size={11} /> Test Back QR
                          </a>
                        </div>
                        <div
                          style={{
                            width: '100%',
                            background: '#F8FAFC',
                            border: '1px solid #E2E8F0',
                            borderRadius: 6,
                            padding: '4px 8px',
                            fontSize: 10.5,
                            fontFamily: 'monospace',
                            color: '#475569',
                            display: 'grid',
                            gap: 2,
                          }}
                        >
                          <div
                            style={{
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                            title={attendUrl}
                          >
                            <strong style={{ color: '#1D4ED8' }}>
                              Front QR:
                            </strong>{' '}
                            {attendUrl}
                          </div>
                          <div
                            style={{
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                            title={verifyUrl}
                          >
                            <strong style={{ color: '#DC2626' }}>
                              Back QR:
                            </strong>{' '}
                            {verifyUrl}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: 16 }}>
                        {/* ───────── FRONT CARD (CR80 Portrait 240px × 384px) ───────── */}
                        <div
                          ref={(el) => {
                            if (!cardRefs.current[member.$id])
                              cardRefs.current[member.$id] = {
                                front: null,
                                back: null,
                              };
                            cardRefs.current[member.$id].front = el;
                          }}
                          style={frontCardStyle}
                        >
                          {/* Subtle 3D Glossy Diagonal Watermark Waves */}
                          <svg
                            viewBox='0 0 240 384'
                            style={{
                              position: 'absolute',
                              inset: 0,
                              width: '100%',
                              height: '100%',
                              pointerEvents: 'none',
                              zIndex: 0,
                            }}
                          >
                            <defs>
                              <linearGradient
                                id={`fg1-${member.$id}`}
                                x1='0%'
                                y1='0%'
                                x2='100%'
                                y2='100%'
                              >
                                <stop
                                  offset='0%'
                                  stopColor='rgba(61,18,14,0.055)'
                                />
                                <stop
                                  offset='100%'
                                  stopColor='rgba(61,18,14,0.0)'
                                />
                              </linearGradient>
                              <linearGradient
                                id={`fg2-${member.$id}`}
                                x1='100%'
                                y1='0%'
                                x2='0%'
                                y2='100%'
                              >
                                <stop
                                  offset='0%'
                                  stopColor='rgba(61,18,14,0.045)'
                                />
                                <stop
                                  offset='100%'
                                  stopColor='rgba(61,18,14,0.0)'
                                />
                              </linearGradient>
                            </defs>
                            <path
                              d='M-15,175 Q75,130 255,75 L255,155 Q100,195 -15,255 Z'
                              fill={`url(#fg1-${member.$id})`}
                            />
                            <path
                              d='M-15,280 Q110,235 255,175 L255,245 Q125,290 -15,340 Z'
                              fill={`url(#fg2-${member.$id})`}
                            />
                          </svg>

                          {/* Top Header + Curved Right Wave + Red Banner (Seamless Unit) */}
                          <div
                            style={{
                              position: 'relative',
                              height: 95,
                              flexShrink: 0,
                              zIndex: 1,
                            }}
                          >
                            {/* Seamless SVG background for the right-side brown swoosh, white curve gap, and upward-curving red banner */}
                            <svg
                              viewBox='0 0 240 95'
                              style={{
                                position: 'absolute',
                                inset: 0,
                                width: '100%',
                                height: '100%',
                                display: 'block',
                                pointerEvents: 'none',
                              }}
                              preserveAspectRatio='none'
                            >
                              {/* Dark brown upper-right swoosh */}
                              <path
                                d='M84,72 Q172,70 240,46 L240,60 Q186,71 116,72 Z'
                                fill='#3D120E'
                              />
                              {/* Red banner — flat on left under logo, curves up on right */}
                              <path
                                d='M0,72 L112,72 Q186,72 240,61.5 L240,95 L0,95 Z'
                                fill='#D11919'
                              />
                            </svg>

                            {/* Header Row: Large Circular Logo + Divider + Company Name */}
                            <div
                              style={{
                                position: 'relative',
                                zIndex: 2,
                                height: 72,
                                padding: '7px 8px 4px 10px',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 8,
                              }}
                            >
                              {/* Round Logo */}
                              <div
                                style={{
                                  width: 57,
                                  height: 57,
                                  flexShrink: 0,
                                  borderRadius: '50%',
                                  overflow: 'hidden',
                                }}
                              >
                                <img
                                  src='/no-bg.png'
                                  alt='360 Logo'
                                  style={{
                                    width: '100%',
                                    height: '100%',
                                    objectFit: 'contain',
                                  }}
                                  onError={(e: any) => {
                                    e.currentTarget.src = '/logo.png';
                                  }}
                                />
                              </div>
                              {/* Maroon Vertical Divider */}
                              <div
                                style={{
                                  width: 1.6,
                                  height: 46,
                                  background: '#3D120E',
                                  flexShrink: 0,
                                }}
                              />
                              {/* Brand Text */}
                              <div style={{ flex: 1, paddingBottom: 3 }}>
                                <div
                                  style={{
                                    fontSize: 13,
                                    fontWeight: 900,
                                    color: '#3A130E',
                                    letterSpacing: 0.2,
                                    lineHeight: 1.04,
                                  }}
                                >
                                  360 DEGREE
                                </div>
                                <div
                                  style={{
                                    fontSize: 11.8,
                                    fontWeight: 900,
                                    color: '#3A130E',
                                    letterSpacing: 0.1,
                                    lineHeight: 1.08,
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  GLOBAL ESTATE LTD.
                                </div>
                                <div
                                  style={{
                                    fontSize: 9.2,
                                    fontWeight: 800,
                                    color: '#3D120E',
                                    letterSpacing: 0.2,
                                    marginTop: 2.5,
                                    lineHeight: 1,
                                  }}
                                >
                                  RC: 6860528
                                </div>
                              </div>
                            </div>

                            {/* STAFF IDENTITY CARD Banner Text */}
                            <div
                              style={{
                                position: 'absolute',
                                left: 0,
                                right: 0,
                                bottom: 0,
                                height: 23,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                zIndex: 2,
                              }}
                            >
                              <div
                                style={{
                                  fontSize: 11.2,
                                  fontWeight: 800,
                                  color: '#FFFFFF',
                                  letterSpacing: 1.7,
                                }}
                              >
                                STAFF IDENTITY CARD
                              </div>
                            </div>
                          </div>

                          {/* Passport Photo — pure white frame with contain fit so neither head nor bottom is ever cut */}
                          <div
                            style={{
                              width: 112,
                              height: 115,
                              border: '2.2px solid #C81E1E',
                              borderRadius: 9,
                              overflow: 'hidden',
                              background: '#FFFFFF',
                              boxShadow: '0 3px 10px rgba(61,18,14,0.12)',
                              display: 'flex',
                              alignItems: 'flex-end',
                              justifyContent: 'center',
                              margin: '7px auto 5px',
                              flexShrink: 0,
                              position: 'relative',
                              zIndex: 1,
                            }}
                          >
                            {member.photoUrl ? (
                              <img
                                src={member.photoUrl}
                                alt='Staff'
                                crossOrigin='anonymous'
                                style={{
                                  width: '100%',
                                  height: '100%',
                                  objectFit: 'contain',
                                  objectPosition: 'center bottom',
                                  transform: `translate(${cardLayout.photoX}px,${cardLayout.photoY}px) scale(${cardLayout.photoScale / 100})`,
                                  transformOrigin: 'center center',
                                }}
                              />
                            ) : (
                              <User size={44} color='#CBD5E1' />
                            )}
                          </div>

                          {/* Staff Name */}
                          <div
                            style={{
                              textAlign: 'center',
                              fontSize: 13.5,
                              fontWeight: 900,
                              color: '#3D120E',
                              letterSpacing: 0.35,
                              textTransform: 'uppercase',
                              lineHeight: 1.12,
                              margin: '0 8px 3px',
                              flexShrink: 0,
                              position: 'relative',
                              zIndex: 1,
                            }}
                          >
                            {member.name}
                          </div>

                          {/* Position Pill with Crisp Flanking Horizontal Lines */}
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 8,
                              padding: '0 12px',
                              marginBottom: 5,
                              flexShrink: 0,
                              position: 'relative',
                              zIndex: 1,
                            }}
                          >
                            <div
                              style={{
                                flex: 1,
                                height: 1.5,
                                background: '#3D120E',
                              }}
                            />
                            <span
                              style={{
                                display: 'inline-block',
                                background: '#3D120E',
                                color: '#FFFFFF',
                                fontSize: 8.8,
                                fontWeight: 800,
                                padding: '2.5px 17px',
                                borderRadius: 999,
                                letterSpacing: 0.6,
                                textTransform: 'uppercase',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {(
                                member.position || 'OFFICIAL STAFF'
                              ).toUpperCase()}
                            </span>
                            <div
                              style={{
                                flex: 1,
                                height: 1.5,
                                background: '#3D120E',
                              }}
                            />
                          </div>

                          {/* 2-Column Info Grid Box */}
                          <div
                            style={{
                              margin: '0 10px 3px',
                              border: '1.3px solid #4A1C17',
                              borderRadius: 9,
                              background: '#FAF2EE',
                              display: 'flex',
                              alignItems: 'stretch',
                              flexShrink: 0,
                              overflow: 'hidden',
                              position: 'relative',
                              zIndex: 1,
                            }}
                          >
                            {/* Left column */}
                            <div style={{ flex: 1, padding: '5px 8px' }}>
                              <div
                                style={{
                                  fontSize: 6.2,
                                  fontWeight: 800,
                                  color: '#3D120E',
                                  letterSpacing: 0.2,
                                  textTransform: 'uppercase',
                                }}
                              >
                                STAFF ID
                              </div>
                              <div
                                style={{
                                  fontSize: 8.8,
                                  fontWeight: 900,
                                  color: '#2E0D0A',
                                  letterSpacing: 0.15,
                                  marginBottom: 3,
                                  lineHeight: 1.15,
                                }}
                              >
                                {empId}
                              </div>
                              <div
                                style={{
                                  fontSize: 6.2,
                                  fontWeight: 800,
                                  color: '#3D120E',
                                  letterSpacing: 0.2,
                                  textTransform: 'uppercase',
                                }}
                              >
                                PHONE
                              </div>
                              <div
                                style={{
                                  fontSize: 8.4,
                                  fontWeight: 900,
                                  color: '#2E0D0A',
                                  lineHeight: 1.15,
                                }}
                              >
                                {member.phone || '—'}
                              </div>
                            </div>
                            {/* Red centre divider (inset vertically like reference image) */}
                            <div
                              style={{
                                width: 1.3,
                                background: '#C81E1E',
                                margin: '6px 0',
                                flexShrink: 0,
                              }}
                            />
                            {/* Right column */}
                            <div
                              style={{
                                flex: 1.15,
                                padding: '5px 8px',
                                overflow: 'hidden',
                              }}
                            >
                              <div
                                style={{
                                  fontSize: 6.2,
                                  fontWeight: 800,
                                  color: '#3D120E',
                                  letterSpacing: 0.2,
                                  textTransform: 'uppercase',
                                }}
                              >
                                DEPARTMENT
                              </div>
                              <div
                                style={{
                                  fontSize: 8.4,
                                  fontWeight: 900,
                                  color: '#2E0D0A',
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  marginBottom: 3,
                                  lineHeight: 1.15,
                                }}
                              >
                                {(member.department || 'GENERAL').toUpperCase()}
                              </div>
                              <div
                                style={{
                                  fontSize: 6.2,
                                  fontWeight: 800,
                                  color: '#3D120E',
                                  letterSpacing: 0.2,
                                  textTransform: 'uppercase',
                                }}
                              >
                                STATUS
                              </div>
                              <div
                                style={{
                                  fontSize: 8.8,
                                  fontWeight: 900,
                                  color: member.active ? '#15803D' : '#C81E1E',
                                  letterSpacing: 0.25,
                                  lineHeight: 1.15,
                                }}
                              >
                                {member.active ? 'ACTIVE' : 'INACTIVE'}
                              </div>
                            </div>
                          </div>

                          {/* Bottom Row: Attendance QR (Left) + Signature & Line (Right) — NO text pills */}
                          <div
                            style={{
                              flex: 1,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              padding: '1px 18px 0 22px',
                              position: 'relative',
                              zIndex: 1,
                            }}
                          >
                            <img
                              src={`https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${encodeURIComponent(attendUrl)}`}
                              alt='QR'
                              crossOrigin='anonymous'
                              style={{
                                width: 42,
                                height: 42,
                                display: 'block',
                              }}
                            />
                            <div
                              style={{
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <img
                                src={
                                  directorSigUrl ||
                                  '/signatures/official_signature_dark.png'
                                }
                                alt='Signature'
                                crossOrigin='anonymous'
                                style={{
                                  maxHeight:
                                    (26 * cardLayout.signatureScale) / 100,
                                  maxWidth: 92,
                                  objectFit: 'contain',
                                  display: 'block',
                                  filter: 'contrast(2.2) brightness(0.2)',
                                }}
                              />
                              <div
                                style={{
                                  width: 96,
                                  borderBottom: '1.5px solid #2E0D0A',
                                  marginTop: 2,
                                }}
                              />
                            </div>
                          </div>

                          {/* Bottom Curved Red + White Line + Dark Maroon Wave Footer */}
                          <div
                            style={{
                              marginTop: 'auto',
                              flexShrink: 0,
                              position: 'relative',
                              zIndex: 1,
                            }}
                          >
                            <svg
                              viewBox='0 0 240 22'
                              style={{
                                width: '100%',
                                height: 22,
                                display: 'block',
                              }}
                              preserveAspectRatio='none'
                            >
                              {/* Red upper wave starting high on bottom-left */}
                              <path
                                d='M0,0 Q28,16 85,15 Q160,12 240,8 L240,22 L0,22 Z'
                                fill='#D11919'
                              />
                              {/* Dark brown lower wave */}
                              <path
                                d='M0,10 Q40,20 110,18 Q185,14 240,13 L240,22 L0,22 Z'
                                fill='#3D120E'
                              />
                              {/* Crisp white separating highlight curve */}
                              <path
                                d='M55,18 Q135,15 240,12'
                                fill='none'
                                stroke='#FFFFFF'
                                strokeWidth='1.2'
                              />
                            </svg>
                          </div>
                        </div>

                        {/* ───────── BACK CARD (CR80 Portrait 240px × 384px) ───────── */}
                        <div
                          ref={(el) => {
                            if (!cardRefs.current[member.$id])
                              cardRefs.current[member.$id] = {
                                front: null,
                                back: null,
                              };
                            cardRefs.current[member.$id].back = el;
                          }}
                          style={backCardStyle}
                        >
                          {/* Subtle 3D Glossy Diagonal Watermark Waves */}
                          <svg
                            viewBox='0 0 240 384'
                            style={{
                              position: 'absolute',
                              inset: 0,
                              width: '100%',
                              height: '100%',
                              pointerEvents: 'none',
                              zIndex: 0,
                            }}
                          >
                            <defs>
                              <linearGradient
                                id={`bg1-${member.$id}`}
                                x1='0%'
                                y1='0%'
                                x2='100%'
                                y2='100%'
                              >
                                <stop
                                  offset='0%'
                                  stopColor='rgba(61,18,14,0.055)'
                                />
                                <stop
                                  offset='100%'
                                  stopColor='rgba(61,18,14,0.0)'
                                />
                              </linearGradient>
                              <linearGradient
                                id={`bg2-${member.$id}`}
                                x1='100%'
                                y1='0%'
                                x2='0%'
                                y2='100%'
                              >
                                <stop
                                  offset='0%'
                                  stopColor='rgba(61,18,14,0.045)'
                                />
                                <stop
                                  offset='100%'
                                  stopColor='rgba(61,18,14,0.0)'
                                />
                              </linearGradient>
                            </defs>
                            <path
                              d='M-15,195 Q90,135 255,85 L255,165 Q110,210 -15,280 Z'
                              fill={`url(#bg1-${member.$id})`}
                            />
                            <path
                              d='M-15,295 Q115,235 255,185 L255,250 Q125,295 -15,350 Z'
                              fill={`url(#bg2-${member.$id})`}
                            />
                          </svg>

                          {/* Top Dark Maroon Header with Asymmetric Curved White & Red Wave */}
                          <div
                            style={{
                              flexShrink: 0,
                              position: 'relative',
                              zIndex: 1,
                            }}
                          >
                            <div
                              style={{
                                background: '#3D120E',
                                padding: '8px 6px 2px',
                                textAlign: 'center',
                              }}
                            >
                              <div
                                style={{
                                  fontSize: 10.4,
                                  fontWeight: 800,
                                  color: '#FFFFFF',
                                  letterSpacing: 0.35,
                                  lineHeight: 1.15,
                                }}
                              >
                                OFFICIAL IDENTIFICATION CARD
                              </div>
                              <div
                                style={{
                                  fontSize: 7.3,
                                  fontWeight: 700,
                                  color: '#F8E8E6',
                                  letterSpacing: 0.15,
                                  marginTop: 2,
                                  lineHeight: 1.15,
                                }}
                              >
                                PROPERTY OF 360 DEGREE GLOBAL ESTATE LTD.
                              </div>
                            </div>
                            <svg
                              viewBox='0 0 240 20'
                              style={{
                                width: '100%',
                                height: 20,
                                display: 'block',
                                marginTop: -1,
                              }}
                              preserveAspectRatio='none'
                            >
                              {/* Dark brown sweep extending lower on the left and arching up on the right */}
                              <path
                                d='M0,0 L240,0 L240,6 Q170,0.5 95,4.5 Q32,8 0,15 Z'
                                fill='#3D120E'
                              />
                              {/* Red wave band underneath */}
                              <path
                                d='M0,15.5 Q32,8.5 95,5 Q170,1 240,6.5 L240,15.5 Q170,11 95,12.5 Q32,14 0,20 Z'
                                fill='#D11919'
                              />
                              {/* Crisp white curve separating brown and red */}
                              <path
                                d='M0,15.2 Q32,8.2 95,4.8 Q170,0.8 240,6.2'
                                fill='none'
                                stroke='#FFFFFF'
                                strokeWidth='1.5'
                              />
                            </svg>
                          </div>

                          {/* Terms of Authorization — soft pinkish-cream box, full-width 4-line text */}
                          <div
                            style={{
                              margin: '2px 10px 6px',
                              fontSize: 6.8,
                              color: '#1A0E0C',
                              textAlign: 'center',
                              lineHeight: 1.36,
                              fontWeight: 500,
                              background: '#F9E8E3',
                              border: '1.1px solid #9A5B53',
                              borderRadius: 10,
                              padding: '6px 7px',
                              position: 'relative',
                              zIndex: 1,
                              flexShrink: 0,
                            }}
                          >
                            This card certifies that the bearer is an authorized
                            staff member of{' '}
                            <strong style={{ fontWeight: 800 }}>
                              360 Degree Global Estate Ltd.
                            </strong>{' '}
                            and is entitled to all official privileges accorded
                            to same. Must be surrendered upon termination of
                            employment or request.
                          </div>

                          {/* Verification QR — large, red rounded square border, NO "SCAN TO VERIFY" text */}
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'center',
                              alignItems: 'center',
                              margin: '2px 0 4px',
                              position: 'relative',
                              zIndex: 1,
                              flexShrink: 0,
                            }}
                          >
                            <div
                              style={{
                                padding: 6,
                                border: '2.5px solid #C81E1E',
                                borderRadius: 10,
                                background: '#FFFFFF',
                                boxShadow: '0 3px 10px rgba(200,30,30,0.1)',
                                display: 'inline-flex',
                              }}
                            >
                              <img
                                src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(verifyUrl)}`}
                                alt='Verification QR'
                                crossOrigin='anonymous'
                                style={{
                                  width: 86,
                                  height: 86,
                                  display: 'block',
                                }}
                              />
                            </div>
                          </div>

                          {/* Back Signature — Crisp Dark Ink, ONLY "Director" below line */}
                          <div
                            style={{
                              textAlign: 'center',
                              margin: '1px 0 4px',
                              position: 'relative',
                              zIndex: 1,
                              flexShrink: 0,
                            }}
                          >
                            <div
                              style={{
                                width: 135,
                                margin: '0 auto',
                                minHeight: 27,
                                display: 'flex',
                                alignItems: 'flex-end',
                                justifyContent: 'center',
                              }}
                            >
                              <img
                                src={
                                  directorSigUrl ||
                                  '/signatures/official_signature_dark.png'
                                }
                                alt='Director Signature'
                                crossOrigin='anonymous'
                                style={{
                                  maxHeight:
                                    (30 * cardLayout.signatureScale) / 100,
                                  maxWidth: 122,
                                  objectFit: 'contain',
                                  display: 'block',
                                  margin: '0 auto',
                                  filter: 'contrast(2.2) brightness(0.2)',
                                }}
                              />
                            </div>
                            <div
                              style={{
                                width: 156,
                                borderBottom: '1.5px solid #2E0D0A',
                                margin: '1px auto 2.5px',
                              }}
                            />
                            <div
                              style={{
                                fontSize: 9.5,
                                fontWeight: 800,
                                color: '#2E0D0A',
                                letterSpacing: 0.2,
                              }}
                            >
                              CEO
                            </div>
                          </div>

                          {/* Return Notice */}
                          <div
                            style={{
                              width: '90%',
                              height: 1.3,
                              background: '#C81E1E',
                              margin: '1px auto 3.5px',
                              position: 'relative',
                              zIndex: 1,
                              flexShrink: 0,
                            }}
                          />
                          <div
                            style={{
                              fontSize: 6.2,
                              color: '#23120F',
                              textAlign: 'center',
                              lineHeight: 1.34,
                              padding: '0 6px',
                              fontWeight: 600,
                              position: 'relative',
                              zIndex: 1,
                              flexShrink: 0,
                            }}
                          >
                            <div>
                              If found, please return to{' '}
                              <strong style={{ fontWeight: 800 }}>
                                360 Degree Global Estate Ltd.
                              </strong>
                              ,
                            </div>
                            <div>
                              NSUK 2nd Gate, Keffi, Nasarawa State, or the
                              nearest Police Station.
                            </div>
                            <div
                              style={{
                                fontWeight: 900,
                                fontSize: 7.8,
                                marginTop: 1.5,
                                color: '#2E0D0A',
                              }}
                            >
                              Tel: 0901 842 2692
                            </div>
                          </div>

                          {/* Barcode Stripe + Large Bold Staff ID text */}
                          <div
                            style={{
                              width: '86%',
                              margin: '3px auto 0',
                              position: 'relative',
                              zIndex: 1,
                              flexShrink: 0,
                            }}
                          >
                            <svg
                              viewBox='0 0 200 24'
                              style={{
                                width: '100%',
                                height: 22,
                                display: 'block',
                              }}
                              preserveAspectRatio='none'
                            >
                              {[
                                [0, 2],
                                [4, 1],
                                [7, 3.2],
                                [12, 1],
                                [15, 2.2],
                                [19, 1],
                                [22, 3.2],
                                [27, 1],
                                [30, 2],
                                [34, 2],
                                [38, 1],
                                [41, 3.2],
                                [46, 1],
                                [49, 2],
                                [53, 1],
                                [56, 3.2],
                                [61, 2],
                                [65, 1],
                                [68, 2],
                                [72, 3.2],
                                [77, 1],
                                [80, 2],
                                [84, 1],
                                [87, 3.2],
                                [92, 2],
                                [96, 1],
                                [99, 2],
                                [103, 3.2],
                                [108, 1],
                                [111, 2],
                                [115, 1],
                                [118, 3.2],
                                [123, 2],
                                [127, 1],
                                [130, 3.2],
                                [135, 1],
                                [138, 2],
                                [142, 2],
                                [146, 1],
                                [149, 3.2],
                                [154, 1],
                                [157, 2],
                                [161, 3.2],
                                [166, 1],
                                [169, 2],
                                [173, 1],
                                [176, 3.2],
                                [181, 2],
                                [185, 1],
                                [188, 3.2],
                                [193, 1],
                                [196, 2],
                                [199, 1],
                              ].map(([x, w], i) => (
                                <rect
                                  key={i}
                                  x={x}
                                  y={0}
                                  width={w}
                                  height={24}
                                  fill='#111111'
                                />
                              ))}
                            </svg>
                            <div
                              style={{
                                fontSize: 10.2,
                                letterSpacing: 1.4,
                                color: '#2E0D0A',
                                textAlign: 'center',
                                marginTop: 2,
                                fontWeight: 900,
                                lineHeight: 1.1,
                              }}
                            >
                              *{empId}*
                            </div>
                          </div>

                          {/* Bottom Curved Red + White Line + Dark Maroon Wave Footer */}
                          <div
                            style={{
                              marginTop: 'auto',
                              flexShrink: 0,
                              position: 'relative',
                              zIndex: 1,
                            }}
                          >
                            <svg
                              viewBox='0 0 240 20'
                              style={{
                                width: '100%',
                                height: 20,
                                display: 'block',
                              }}
                              preserveAspectRatio='none'
                            >
                              <path
                                d='M0,1.5 Q70,11 145,11.5 Q205,11.5 240,1 L240,20 L0,20 Z'
                                fill='#D11919'
                              />
                              <path
                                d='M0,9.5 Q75,17.5 150,16.5 Q205,15.5 240,7.5 L240,20 L0,20 Z'
                                fill='#3D120E'
                              />
                              <path
                                d='M0,9.2 Q75,17.2 150,16.2 Q205,15.2 240,7.2'
                                fill='none'
                                stroke='#FFFFFF'
                                strokeWidth='1.3'
                              />
                            </svg>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

// ─── Shared Styles ────────────────────────────────────────────────────────────
const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  backgroundColor: 'rgba(15, 23, 42, 0.75)',
  display: 'flex',
  justifyContent: 'center',
  alignItems: 'flex-start',
  zIndex: 1000,
  backdropFilter: 'blur(6px)',
  overflowY: 'auto',
  padding: '20px 0',
};

const modalStyle: React.CSSProperties = {
  backgroundColor: '#fff',
  padding: 24,
  borderRadius: 20,
  width: '95%',
  maxWidth: 1060,
  boxShadow: '0 24px 60px rgba(0,0,0,0.3)',
};

const frontCardStyle: React.CSSProperties = {
  width: 240,
  height: 384,
  backgroundColor: '#ffffff',
  borderRadius: 16,
  overflow: 'hidden',
  boxShadow: '0 10px 30px rgba(0,0,0,0.18)',
  display: 'flex',
  flexDirection: 'column',
  border: '1px solid rgba(0,0,0,0.08)',
  position: 'relative',
};

const backCardStyle: React.CSSProperties = {
  width: 240,
  height: 384,
  backgroundColor: '#ffffff',
  borderRadius: 16,
  overflow: 'hidden',
  boxShadow: '0 10px 30px rgba(0,0,0,0.18)',
  display: 'flex',
  flexDirection: 'column',
  border: '1px solid rgba(0,0,0,0.08)',
  position: 'relative',
};

const card: React.CSSProperties = {
  background: '#fff',
  padding: 24,
  borderRadius: 16,
  boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
  display: 'flex',
  flexDirection: 'column',
};

const inp: React.CSSProperties = {
  padding: '10px 12px',
  borderRadius: 8,
  border: '1px solid #e5e5e5',
  fontSize: 14,
  width: '100%',
  boxSizing: 'border-box',
};

const btn: React.CSSProperties = {
  padding: '10px 20px',
  borderRadius: 10,
  border: 'none',
  background: '#ff7f50',
  color: '#fff',
  fontWeight: 700,
  cursor: 'pointer',
  fontSize: 14,
};

const smallBtn: React.CSSProperties = {
  padding: '6px 12px',
  borderRadius: 6,
  border: 'none',
  background: '#f3f4f6',
  color: '#1E1E1E',
  fontSize: 12,
  fontWeight: 600,
  cursor: 'pointer',
};

const lbl: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
  fontSize: 13,
  fontWeight: 600,
  color: '#374151',
};
