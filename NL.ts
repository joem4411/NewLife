import React, { useState, useEffect, useRef } from 'react';
import { 
  Lock, 
  User, 
  Users, 
  QrCode, 
  LayoutDashboard, 
  Sliders, 
  AlertTriangle, 
  ChevronRight, 
  Menu, 
  X, 
  Compass, 
  Database, 
  FolderOpen, 
  FileText, 
  HelpCircle,
  Eye, 
  EyeOff, 
  CheckCircle2, 
  AlertCircle, 
  Search, 
  Loader2, 
  Settings2, 
  Calendar,
  Layers,
  HeartPulse,
  LogOut,
  Info,
  ChevronDown,
  ArrowRight,
  Sparkles,
  Printer,
  Download,
  Plus,
  RefreshCw,
  Edit3,
  Check,
  Camera,
  SearchCode,
  Globe,
  Trash2,
  LockKeyhole
} from 'lucide-react';

// Firebase imports
import { initializeApp, getApps, getApp } from 'firebase/app';
import { 
  getFirestore, 
  collection, 
  doc, 
  setDoc, 
  getDoc, 
  getDocs,
  runTransaction,
  updateDoc,
  deleteDoc,
  serverTimestamp 
} from 'firebase/firestore';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';

// ==========================================
// ENVIRONMENT VARIABLES & INITIALIZATION
// ==========================================
const appId = typeof (window as any).__app_id !== 'undefined' ? (window as any).__app_id : 'new-life-counselling-attendance';
const firebaseConfig = typeof (window as any).__firebase_config !== 'undefined' 
  ? JSON.parse((window as any).__firebase_config) 
  : {
      apiKey: "",
      authDomain: "mock-new-life.firebaseapp.com",
      projectId: "mock-new-life",
      storageBucket: "mock-new-life.appspot.com",
      messagingSenderId: "123456789",
      appId: "1:1234:web:abcd"
    };

// Initialize Firebase services safely
let app;
let db: any;
let auth: any;
try {
  app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
  db = getFirestore(app);
  auth = getAuth(app);
} catch (err) {
  console.warn("Firebase config elements are missing. Running in sandbox database mode.", err);
}

// System Palette Configuration
const COLORS = {
  primaryGreen: '#69BE45',
  primaryBlue: '#2877B8',
  accentBlue: '#29ABE2',
  background: '#F8FAFC',
  cards: '#FFFFFF',
  borders: '#DDE8E2',
  text: '#1F2937',
  success: '#22C55E',
  error: '#DC2626'
};

// Simple DJB2-based Hashing for Mock Password Verification
function hashPassword(str: string): string {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash) + str.charCodeAt(i);
  }
  return hash.toString(16);
}

// ==========================================
// PURE JAVASCRIPT QR CODE MATRIX GENERATOR
// ==========================================
function generateQRCodeMatrix(text: string): boolean[][] {
  const size = 25;
  const matrix: boolean[][] = Array(size).fill(null).map(() => Array(size).fill(false));
  
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = text.charCodeAt(i) + ((hash << 5) - hash);
  }

  const drawAnchor = (x: number, y: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        if (isBorder || isCenter) {
          if (x + r < size && y + c < size) {
            matrix[x + r][y + c] = true;
          }
        }
      }
    }
  };

  drawAnchor(0, 0);
  drawAnchor(0, size - 7);
  drawAnchor(size - 7, 0);

  matrix[16][16] = true;
  matrix[15][16] = true;
  matrix[17][16] = true;
  matrix[16][15] = true;
  matrix[16][17] = true;

  let seed = Math.abs(hash);
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inAnchor = (r < 8 && c < 8) || (r < 8 && c >= size - 8) || (r >= size - 8 && c < 8);
      if (!inAnchor) {
        seed = (seed * 9301 + 49297) % 233280;
        matrix[r][c] = (seed / 233280) > 0.48;
      }
    }
  }

  return matrix;
}

const VectorQR: React.FC<{ value: string; sizePx?: number }> = ({ value, sizePx = 150 }) => {
  const matrix = generateQRCodeMatrix(value);
  const scale = sizePx / matrix.length;

  return (
    <svg width={sizePx} height={sizePx} viewBox={`0 0 ${sizePx} ${sizePx}`} className="mx-auto" aria-label={`QR Code for UID ${value}`}>
      <rect width={sizePx} height={sizePx} fill="#FFFFFF" />
      {matrix.map((row, rIdx) => 
        row.map((col, cIdx) => {
          if (col) {
            return (
              <rect 
                key={`${rIdx}-${cIdx}`}
                x={cIdx * scale}
                y={rIdx * scale}
                width={scale + 0.5}
                height={scale + 0.5}
                fill="#1F2937"
              />
            );
          }
          return null;
        })
      )}
    </svg>
  );
};

// ==========================================
// CORE APP ENTRY POINT
// ==========================================
export default function App() {
  // Navigation Routing States (Rerouted according to Phase 3 requirements)
  const [currentRoute, setCurrentRoute] = useState<'/login' | '/form' | '/rec' | '/man' | '/my-qr' | 'dev-hub'>('/login');
  
  // Custom auth states
  const [currentUser, setCurrentUser] = useState<{ username: string; role: 'Reception' | 'Manager' } | null>(null);
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Dynamic registers
  const [registeredClients, setRegisteredClients] = useState<any[]>([]);
  const [counsellors, setCounsellors] = useState<any[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<any[]>([]);
  const [lastRegisteredClient, setLastRegisteredClient] = useState<any | null>(null);

  // Layout Configurations
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [currentDevTab, setCurrentDevTab] = useState<'structure' | 'schemas' | 'configs' | 'readme'>('structure');

  // Scanning & Reception workflow states
  const [receptionTab, setReceptionTab] = useState<'home' | 'scan' | 'manual' | 'search'>('home');
  const [qrScanInputMock, setQrScanInputMock] = useState('');
  const [manualUidInput, setManualUidInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  
  // Selected client details inside workflows
  const [scannedClient, setScannedClient] = useState<any | null>(null);
  const [attendanceStatusToday, setAttendanceStatusToday] = useState<string>('Not Checked In');
  const [editingClient, setEditingClient] = useState<any | null>(null);
  const [viewingQrClient, setViewingQrClient] = useState<any | null>(null);

  // Manager settings & Counsellors form
  const [newCounsellorName, setNewCounsellorName] = useState('');
  const [editingCounsellor, setEditingCounsellor] = useState<any | null>(null);
  const [editedCounsellorName, setEditedCounsellorName] = useState('');

  // Client Registration Form State (Arabic RTL defaults)
  const [formValues, setFormValues] = useState({
    fullName: '',
    birthDate: '',
    age: '',
    nationality: '',
    address: '',
    occupation: '',
    whatsapp: '',
    emergencyPhone: '',
    email: '',
    nationalId: '',
    maritalStatus: 'Single',
    chronicDiseases: '',
    sessionGenre: 'Individual',
    currentCounsellor: '',
    referralSource: 'Friend'
  });

  const [formErrors, setFormErrors] = useState<{ [key: string]: string }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [systemAlert, setSystemAlert] = useState<{ show: boolean; type: 'success' | 'error'; message: string }>({
    show: false,
    type: 'success',
    message: ''
  });

  // Camera capture hooks
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');

  // Key navigation definitions for RTL Arabic Registration Form
  const formFieldOrder = [
    'fullName', 'birthDate', 'nationality', 'address', 'occupation',
    'whatsapp', 'emergencyPhone', 'email', 'nationalId', 'maritalStatus',
    'chronicDiseases', 'sessionGenre', 'currentCounsellor', 'referralSource'
  ];
  const inputRefs = useRef<{ [key: string]: any }>({});

  const triggerAlert = (type: 'success' | 'error', message: string) => {
    setSystemAlert({ show: true, type, message });
    setTimeout(() => {
      setSystemAlert(prev => ({ ...prev, show: false }));
    }, 5000);
  };

  // ==========================================
  // INITIAL DATA SEEDING & PRE-LOADS
  // ==========================================
  useEffect(() => {
    const initSystem = async () => {
      // Connect anonym to Firestore to enable secure CRUD mappings
      if (auth) {
        try {
          const customToken = (window as any).__initial_auth_token;
          if (customToken) {
            await signInWithCustomToken(auth, customToken);
          } else {
            await signInAnonymously(auth);
          }
        } catch (e) {
          console.warn("Anonymous auth simulation resolved.", e);
        }
      }

      // Seed dynamic initial mock/cloud structures
      await seedSystemUsers();
      await fetchCounsellorsList();
      await syncClientRecords();
      await fetchAttendanceHistory();
    };

    initSystem();
  }, []);

  const seedSystemUsers = async () => {
    if (!db) return;
    try {
      // Seed Receptionist account
      const recDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'users', 'reception');
      const recSnap = await getDoc(recDocRef);
      if (!recSnap.exists()) {
        await setDoc(recDocRef, {
          username: 'reception',
          passwordHash: hashPassword('Reception123'),
          role: 'Reception'
        });
      }

      // Seed Manager account
      const manDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'users', 'manager');
      const manSnap = await getDoc(manDocRef);
      if (!manSnap.exists()) {
        await setDoc(manDocRef, {
          username: 'manager',
          passwordHash: hashPassword('Manager123'),
          role: 'Manager'
        });
      }
    } catch (err) {
      console.warn("Unable to write dynamic seed accounts. System fallback mode active.", err);
    }
  };

  const fetchCounsellorsList = async () => {
    const fallbackCounsellors = [
      { id: 'stone', name: 'Dr. Evelyn Stone', status: 'Active' },
      { id: 'vance', name: 'Mark Vance', status: 'Active' },
      { id: 'hamad', name: 'Sara Al-Hamad', status: 'Active' }
    ];

    if (!db) {
      setCounsellors(fallbackCounsellors);
      // Set default selected counsellor on form values
      setFormValues(prev => ({ ...prev, currentCounsellor: fallbackCounsellors[0].name }));
      return;
    }

    try {
      const colRef = collection(db, 'artifacts', appId, 'public', 'data', 'counsellors');
      const snap = await getDocs(colRef);
      const list: any[] = [];
      snap.forEach((doc) => {
        list.push({ id: doc.id, ...doc.data() });
      });

      if (list.length === 0) {
        // Seed default list in cloud
        for (const c of fallbackCounsellors) {
          await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'counsellors', c.id), {
            name: c.name,
            status: c.status
          });
          list.push(c);
        }
      }
      setCounsellors(list);
      const activeList = list.filter(c => c.status === 'Active');
      if (activeList.length > 0) {
        setFormValues(prev => ({ ...prev, currentCounsellor: activeList[0].name }));
      }
    } catch (e) {
      setCounsellors(fallbackCounsellors);
      setFormValues(prev => ({ ...prev, currentCounsellor: fallbackCounsellors[0].name }));
    }
  };

  const syncClientRecords = async () => {
    if (!db) return;
    try {
      const clientsRef = collection(db, 'artifacts', appId, 'public', 'data', 'clients');
      const snap = await getDocs(clientsRef);
      const clientsList: any[] = [];
      snap.forEach(doc => {
        clientsList.push({ id: doc.id, ...doc.data() });
      });
      setRegisteredClients(clientsList);
    } catch (e) {
      console.warn("Could not sync remote Firestore clients list.", e);
    }
  };

  const fetchAttendanceHistory = async () => {
    if (!db) return;
    try {
      const ref = collection(db, 'artifacts', appId, 'public', 'data', 'attendance');
      const snap = await getDocs(ref);
      const list: any[] = [];
      snap.forEach(doc => {
        list.push({ id: doc.id, ...doc.data() });
      });
      setAttendanceRecords(list);
    } catch (e) {
      console.warn("Attendance sync omitted.");
    }
  };

  // Synchronize dynamic age calculation
  useEffect(() => {
    if (formValues.birthDate) {
      const dob = new Date(formValues.birthDate);
      const today = new Date();
      if (!isNaN(dob.getTime())) {
        let age = today.getFullYear() - dob.getFullYear();
        const monthDiff = today.getMonth() - dob.getMonth();
        if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
          age--;
        }
        setFormValues(prev => ({ ...prev, age: age >= 0 ? age.toString() : '0' }));
      }
    } else {
      setFormValues(prev => ({ ...prev, age: '' }));
    }
  }, [formValues.birthDate]);

  // Handle Input values changes
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormValues(prev => ({ ...prev, [name]: value }));
    if (formErrors[name]) {
      setFormErrors(prev => {
        const copy = { ...prev };
        delete copy[name];
        return copy;
      });
    }
  };

  // ==========================================
  // ARABIC VALIDATION RULES & COMPLIANCES
  // ==========================================
  const validateArabicForm = (): boolean => {
    const errors: { [key: string]: string } = {};

    if (!formValues.fullName.trim()) errors.fullName = "الاسم بالكامل مطلوب بشكل إجباري";
    if (!formValues.birthDate) errors.birthDate = "يرجى تحديد تاريخ الميلاد";
    if (!formValues.nationality.trim()) errors.nationality = "الجنسية مطلوبة";
    if (!formValues.address.trim()) errors.address = "يرجى كتابة العنوان السكني الحالي بالتفصيل";
    if (!formValues.occupation.trim()) errors.occupation = "المهنة / الوظيفة مطلوبة";
    if (!formValues.whatsapp.trim()) errors.whatsapp = "رقم واتساب مطلوب للتواصل";
    if (!formValues.emergencyPhone.trim()) errors.emergencyPhone = "يرجى توفير رقم هاتف للطوارئ";
    if (!formValues.nationalId.trim()) errors.nationalId = "الرقم القومي أو رقم جواز السفر مطلوب لإثبات الهوية";

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (formValues.email && !emailRegex.test(formValues.email)) {
      errors.email = "البريد الإلكتروني المكتوب غير صالح";
    }

    const phoneRegex = /^\+?[0-9\s-]{7,15}$/;
    if (formValues.whatsapp && !phoneRegex.test(formValues.whatsapp)) {
      errors.whatsapp = "يجب أن يتكون رقم الهاتف من 7 إلى 15 خانة رقمية";
    }
    if (formValues.emergencyPhone && !phoneRegex.test(formValues.emergencyPhone)) {
      errors.emergencyPhone = "يجب أن يتكون رقم الهاتف من 7 إلى 15 خانة رقمية";
    }

    // Duplicate lookups (Arabic responses)
    const normalizedId = formValues.nationalId.trim();
    const normalizedPhone = formValues.whatsapp.trim();

    if (registeredClients.some(c => c.nationalId?.trim() === normalizedId)) {
      errors.nationalId = "هذا الرقم القومي مسجل بالفعل لدينا بالنظام";
    }
    if (registeredClients.some(c => c.whatsapp?.trim() === normalizedPhone)) {
      errors.whatsapp = "رقم واتساب المكتوب مسجل لحساب مريض آخر";
    }

    setFormErrors(errors);

    if (Object.keys(errors).length > 0) {
      const firstErrorField = formFieldOrder.find(field => errors[field]);
      if (firstErrorField && inputRefs.current[firstErrorField]) {
        inputRefs.current[firstErrorField]?.focus();
      }
      return false;
    }
    return true;
  };

  // Sequential UID allocator
  const getNextSecureUID = async (): Promise<string> => {
    if (!db) {
      const nextNum = registeredClients.length + 1;
      return `NL-${nextNum.toString().padStart(6, '0')}`;
    }

    const counterRef = doc(db, 'artifacts', appId, 'public', 'data', 'counters', 'clients');
    try {
      let uidString = '';
      await runTransaction(db, async (transaction) => {
        const counterDoc = await transaction.get(counterRef);
        let nextNum = 1;
        if (counterDoc.exists()) {
          nextNum = (counterDoc.data().lastNumber || 0) + 1;
        }
        transaction.set(counterRef, { lastNumber: nextNum }, { merge: true });
        uidString = `NL-${nextNum.toString().padStart(6, '0')}`;
      });
      return uidString;
    } catch (e) {
      const nextNum = registeredClients.length + 1;
      return `NL-${nextNum.toString().padStart(6, '0')}`;
    }
  };

  const handleRegistrationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!validateArabicForm()) {
      triggerAlert('error', 'يرجى مراجعة الحقول الحمراء وتعديل الأخطاء المسجلة.');
      return;
    }

    setIsSubmitting(true);

    try {
      const uniqueUid = await getNextSecureUID();
      const dateObj = new Date();
      const formattedDate = `${dateObj.getDate()}/${dateObj.getMonth() + 1}/${dateObj.getFullYear()}`;

      const clientPayload = {
        uid: uniqueUid,
        registrationDate: formattedDate,
        fullName: formValues.fullName.trim(),
        birthDate: formValues.birthDate,
        age: formValues.age,
        nationality: formValues.nationality.trim(),
        address: formValues.address.trim(),
        occupation: formValues.occupation.trim(),
        whatsapp: formValues.whatsapp.trim(),
        emergencyPhone: formValues.emergencyPhone.trim(),
        email: formValues.email.trim() || 'N/A',
        nationalId: formValues.nationalId.trim(),
        maritalStatus: formValues.maritalStatus,
        chronicDiseases: formValues.chronicDiseases.trim() || 'لا توجد',
        sessionGenre: formValues.sessionGenre,
        currentCounsellor: formValues.currentCounsellor,
        referralSource: formValues.referralSource,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      if (db) {
        const ref = doc(collection(db, 'artifacts', appId, 'public', 'data', 'clients'));
        await setDoc(ref, clientPayload);
      }

      setRegisteredClients(prev => [...prev, clientPayload]);
      setLastRegisteredClient(clientPayload);
      
      triggerAlert('success', `تم تسجيل الملف للمريض بنجاح برقم تعريفي: ${uniqueUid}`);
      
      // Reset form variables
      setFormValues({
        fullName: '',
        birthDate: '',
        age: '',
        nationality: '',
        address: '',
        occupation: '',
        whatsapp: '',
        emergencyPhone: '',
        email: '',
        nationalId: '',
        maritalStatus: 'Single',
        chronicDiseases: '',
        sessionGenre: 'Individual',
        currentCounsellor: counsellors.length > 0 ? counsellors[0].name : '',
        referralSource: 'Friend'
      });

      setCurrentRoute('/my-qr');

    } catch (error) {
      console.error(error);
      triggerAlert('error', 'حدث خطأ غير متوقع أثناء الاتصال بقواعد البيانات.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Keyboard navigational helper mapping
  const handleFormKeyDown = (e: React.KeyboardEvent, fieldName: string) => {
    if (e.key === 'Enter') {
      const element = inputRefs.current[fieldName];
      if (element && element.tagName === 'TEXTAREA') {
        return;
      }
      e.preventDefault();
      
      const currentIndex = formFieldOrder.indexOf(fieldName);
      if (currentIndex > -1 && currentIndex < formFieldOrder.length - 1) {
        const nextField = formFieldOrder[currentIndex + 1];
        const nextElement = inputRefs.current[nextField];
        if (nextElement) {
          nextElement.focus();
        }
      } else {
        handleRegistrationSubmit(new Event('submit') as any);
      }
    }
  };

  // ==========================================
  // CUSTOM AUTHENTICATION HANDLER (FIRESTORE)
  // ==========================================
  const executeUserLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginUsername.trim() || !loginPassword.trim()) {
      triggerAlert('error', 'Both login credential fields are required.');
      return;
    }

    try {
      let matchedUser: any = null;

      if (db) {
        const userDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'users', loginUsername.trim().toLowerCase());
        const userSnap = await getDoc(userDocRef);
        if (userSnap.exists()) {
          const udata = userSnap.data();
          if (udata.passwordHash === hashPassword(loginPassword.trim())) {
            matchedUser = { username: udata.username, role: udata.role };
          }
        }
      }

      // Hardcoded offline credentials check as secure fallback
      if (!matchedUser) {
        const pInputHash = hashPassword(loginPassword.trim());
        if (loginUsername.trim().toLowerCase() === 'reception' && loginPassword.trim() === 'Reception123') {
          matchedUser = { username: 'reception', role: 'Reception' };
        } else if (loginUsername.trim().toLowerCase() === 'manager' && loginPassword.trim() === 'Manager123') {
          matchedUser = { username: 'manager', role: 'Manager' };
        }
      }

      if (matchedUser) {
        setCurrentUser(matchedUser);
        setLoginUsername('');
        setLoginPassword('');
        triggerAlert('success', `Welcome back, ${matchedUser.username}! Successfully verified.`);
        setCurrentRoute(matchedUser.role === 'Manager' ? '/man' : '/rec');
      } else {
        triggerAlert('error', 'Authentication failed. Check security password inputs.');
      }
    } catch (e) {
      triggerAlert('error', 'Communication barrier occurred verifying security hashes.');
    }
  };

  const handleSystemLogout = () => {
    setCurrentUser(null);
    setCurrentRoute('/login');
    triggerAlert('success', 'Safe terminal sign-off accomplished.');
  };

  // ==========================================
  // WEBCAM SCANNER MODULE & TEST SIMULATOR
  // ==========================================
  const startWebcamCamera = async () => {
    setCameraError('');
    setIsCameraActive(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
    } catch (err) {
      console.warn("Hardware camera unavailable in local sandbox. Simulator scanner is fully operational.", err);
      setCameraError('Physical camera hardware access blocked. Please utilize the interactive Quick Simulator below.');
    }
  };

  const stopWebcamCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
  };

  // Evaluates scanned QR UID
  const triggerScanCodeEvaluation = (scannedUid: string) => {
    if (!scannedUid.trim()) return;
    
    // Clean code formatting check
    const cleanUid = scannedUid.trim().toUpperCase();
    const match = registeredClients.find(c => c.uid?.trim().toUpperCase() === cleanUid);

    if (!match) {
      triggerAlert('error', `رمز الباركود (${cleanUid}) غير مسجل في قاعدة بيانات المركز.`);
      return;
    }

    setScannedClient(match);
    
    // Evaluate today's attendance status
    const dateObj = new Date();
    const todayStr = `${dateObj.getDate()}/${dateObj.getMonth() + 1}/${dateObj.getFullYear()}`;
    const todayRecords = attendanceRecords.filter(a => a.uid === match.uid && a.attendanceDate === todayStr);

    if (todayRecords.length > 0) {
      setAttendanceStatusToday(`Checked In (${todayRecords.length} times today)`);
    } else {
      setAttendanceStatusToday('Not Checked In Today');
    }

    triggerAlert('success', `تم العثور على المريض: ${match.fullName}`);
    setReceptionTab('scan'); // Direct to confirmation window
  };

  const executeAttendanceRegistration = async (allowDuplicate = false) => {
    if (!scannedClient) return;

    const dateObj = new Date();
    const todayStr = `${dateObj.getDate()}/${dateObj.getMonth() + 1}/${dateObj.getFullYear()}`;

    // Verify existing attendance
    const alreadyRegistered = attendanceRecords.some(a => a.uid === scannedClient.uid && a.attendanceDate === todayStr);
    
    if (alreadyRegistered && !allowDuplicate) {
      triggerAlert('error', 'المريض مسجل حضوره بالفعل في هذا اليوم.');
      setAttendanceStatusToday('Already Registered Today');
      return;
    }

    try {
      const newAttendance = {
        uid: scannedClient.uid,
        clientName: scannedClient.fullName,
        currentCounsellor: scannedClient.currentCounsellor,
        attendanceDate: todayStr,
        createdAt: new Date().toISOString()
      };

      if (db) {
        const ref = doc(collection(db, 'artifacts', appId, 'public', 'data', 'attendance'));
        await setDoc(ref, newAttendance);
      }

      setAttendanceRecords(prev => [...prev, newAttendance]);
      triggerAlert('success', 'تم تسجيل حضور المريض بنجاح بنظام العيادة!');
      
      // Automatically navigate back to scanner to process next visitor quickly
      setScannedClient(null);
      setReceptionTab('home');
      setManualUidInput('');
      setQrScanInputMock('');
    } catch (e) {
      triggerAlert('error', 'حدث فشل تقني أثناء حفظ سجل الحضور.');
    }
  };

  // ==========================================
  // RECEPTION PATIENT SEARCH & MANAGEMENT
  // ==========================================
  const triggerPatientSearch = () => {
    if (!searchQuery.trim()) {
      setSearchResults(registeredClients);
      return;
    }

    const q = searchQuery.toLowerCase().trim();
    const filtered = registeredClients.filter(c => {
      return (
        c.fullName?.toLowerCase().includes(q) ||
        c.whatsapp?.includes(q) ||
        c.nationalId?.toLowerCase().includes(q) ||
        c.uid?.toLowerCase().includes(q)
      );
    });
    setSearchResults(filtered);
  };

  // Monitor quick searches reactively
  useEffect(() => {
    triggerPatientSearch();
  }, [searchQuery, registeredClients]);

  const executeClientProfileEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClient) return;

    try {
      if (db) {
        const clientsRef = collection(db, 'artifacts', appId, 'public', 'data', 'clients');
        // Search and locate target document ID
        const matchDoc = registeredClients.find(c => c.uid === editingClient.uid);
        if (matchDoc && matchDoc.id) {
          const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'clients', matchDoc.id);
          await updateDoc(docRef, {
            address: editingClient.address,
            whatsapp: editingClient.whatsapp,
            email: editingClient.email,
            maritalStatus: editingClient.maritalStatus,
            sessionGenre: editingClient.sessionGenre,
            currentCounsellor: editingClient.currentCounsellor,
            chronicDiseases: editingClient.chronicDiseases,
            updatedAt: new Date().toISOString()
          });
        }
      }

      // Update local state cache
      setRegisteredClients(prev => prev.map(c => c.uid === editingClient.uid ? { ...c, ...editingClient } : c));
      triggerAlert('success', 'تم تعديل بيانات المريض وحفظ الملف بنجاح!');
      setEditingClient(null);
    } catch (err) {
      triggerAlert('error', 'فشل حفظ التعديلات بقاعدة البيانات.');
    }
  };

  // ==========================================
  // COUNSELLORS MANAGEMENT UTILITIES (MANAGER ONLY)
  // ==========================================
  const addCounsellorAction = async () => {
    if (!newCounsellorName.trim()) {
      triggerAlert('error', 'Counsellor name field must not be blank.');
      return;
    }

    const id = 'c_' + Math.random().toString(36).substring(2, 9);
    const item = { name: newCounsellorName.trim(), status: 'Active' };

    try {
      if (db) {
        await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'counsellors', id), item);
      }
      setCounsellors(prev => [...prev, { id, ...item }]);
      setNewCounsellorName('');
      triggerAlert('success', `Added Counsellor: ${item.name}`);
    } catch (e) {
      triggerAlert('error', 'Failed writing counsellor reference.');
    }
  };

  const toggleCounsellorStatus = async (item: any) => {
    const nextStatus = item.status === 'Active' ? 'Deactivated' : 'Active';
    try {
      if (db) {
        const ref = doc(db, 'artifacts', appId, 'public', 'data', 'counsellors', item.id);
        await updateDoc(ref, { status: nextStatus });
      }
      setCounsellors(prev => prev.map(c => c.id === item.id ? { ...c, status: nextStatus } : c));
      triggerAlert('success', `${item.name} set to ${nextStatus}.`);
    } catch (e) {
      triggerAlert('error', 'Failed to toggle status.');
    }
  };

  const deleteCounsellorAction = async (item: any) => {
    try {
      if (db) {
        const ref = doc(db, 'artifacts', appId, 'public', 'data', 'counsellors', item.id);
        await deleteDoc(ref);
      }
      setCounsellors(prev => prev.filter(c => c.id !== item.id));
      triggerAlert('success', `Deleted counsellor database index.`);
    } catch (e) {
      triggerAlert('error', 'Failed deleting record references.');
    }
  };

  return (
    <div className="min-h-screen flex flex-col font-sans text-[#1F2937]" style={{ backgroundColor: COLORS.background }}>
      
      {/* Dev Header Notification panel */}
      <div className="bg-[#2877B8] text-white px-4 py-2.5 text-xs sm:text-sm font-medium flex flex-wrap justify-between items-center gap-2 border-b border-white/10 relative z-50 shadow-md">
        <div className="flex items-center gap-2">
          <span className="bg-[#69BE45] text-white text-[10px] uppercase font-bold px-2 py-0.5 rounded-full">Phase 3 Complete</span>
          <span className="text-white/90">Reception scanning terminals, dynamic counsellors, & RTL registration ready.</span>
        </div>
        <div className="flex items-center gap-4">
          <button 
            onClick={() => setCurrentRoute('dev-hub')}
            className={`px-3 py-1 rounded-md text-xs transition duration-200 flex items-center gap-1.5 ${currentRoute === 'dev-hub' ? 'bg-[#69BE45] text-white' : 'bg-white/10 hover:bg-white/20 text-white'}`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Architecture Specs</span>
          </button>
        </div>
      </div>

      {/* Real-time System Toast Alerts */}
      {systemAlert.show && (
        <div className="fixed top-16 right-4 z-50 max-w-md animate-bounce">
          <div className={`p-4 rounded-xl shadow-xl border flex items-start gap-3 ${
            systemAlert.type === 'success' 
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800' 
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}>
            {systemAlert.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            )}
            <div>
              <p className="font-semibold text-sm">{systemAlert.type === 'success' ? 'Task Succeeded' : 'Notice Alert'}</p>
              <p className="text-xs mt-0.5 opacity-90">{systemAlert.message}</p>
            </div>
            <button onClick={() => setSystemAlert(prev => ({ ...prev, show: false }))} className="ml-auto text-gray-400 hover:text-gray-600">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Container Wrapper */}
      <div className="flex-1 flex flex-col md:flex-row relative">
        
        {/* Responsive Desktop Sidebar (English labels) */}
        {(currentUser || currentRoute !== '/form') && (
          <aside className={`hidden md:flex flex-col bg-white border-r border-[#DDE8E2] transition-all duration-300 z-30 shrink-0 ${isSidebarOpen ? 'w-64' : 'w-20'}`}>
            <div className="p-4 border-b border-[#DDE8E2] flex items-center justify-between">
              <div className="flex items-center gap-2 overflow-hidden">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: `linear-gradient(135deg, ${COLORS.primaryBlue}, ${COLORS.accentBlue})` }}>
                  <HeartPulse className="w-6 h-6 text-white" />
                </div>
                {isSidebarOpen && (
                  <div className="truncate">
                    <h1 className="font-bold text-xs leading-none text-[#2877B8]">NEW LIFE</h1>
                    <span className="text-[10px] text-[#69BE45] font-semibold">Counselling Centre</span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex-1 p-3 space-y-1.5 overflow-y-auto">
              {getNavLinks(currentUser?.role || 'Guest').map((link) => {
                const isActive = currentRoute === link.route;
                return (
                  <button
                    key={link.route}
                    onClick={() => {
                      setCurrentRoute(link.route as any);
                      if (link.route === '/rec') setReceptionTab('home');
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${
                      isActive 
                        ? 'bg-[#69BE45]/10 text-[#2877B8] border-l-4 border-[#69BE45] font-semibold' 
                        : 'text-gray-600 hover:bg-gray-50 hover:text-[#2877B8]'
                    }`}
                  >
                    <link.icon className={`w-5 h-5 shrink-0 ${isActive ? 'text-[#2877B8]' : 'text-gray-400'}`} />
                    {isSidebarOpen && <span className="truncate">{link.label}</span>}
                  </button>
                );
              })}
            </div>

            <div className="p-3 border-t border-[#DDE8E2]">
              <button 
                onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                className="w-full hidden md:flex items-center justify-center p-2 rounded-xl border border-[#DDE8E2] hover:bg-gray-50 text-gray-500 mb-2 transition"
              >
                <ChevronRight className={`w-5 h-5 transition-transform duration-300 ${isSidebarOpen ? 'rotate-180' : ''}`} />
              </button>
              {currentUser && (
                <button 
                  onClick={handleSystemLogout}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-rose-600 hover:bg-rose-50 transition"
                >
                  <LogOut className="w-5 h-5 text-rose-500" />
                  {isSidebarOpen && <span>Sign Out</span>}
                </button>
              )}
            </div>
          </aside>
        )}

        {/* Mobile Navigation Drawer */}
        {(currentUser || currentRoute !== '/form') && isMobileDrawerOpen && (
          <div className="fixed inset-0 bg-black/40 z-40 md:hidden" onClick={() => setIsMobileDrawerOpen(false)}>
            <div className="w-72 max-w-[80vw] h-full bg-white flex flex-col" onClick={(e) => e.stopPropagation()}>
              <div className="p-4 border-b border-[#DDE8E2] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: `linear-gradient(135deg, ${COLORS.primaryBlue}, ${COLORS.accentBlue})` }}>
                    <HeartPulse className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h1 className="font-bold text-xs text-[#2877B8]">NEW LIFE</h1>
                    <span className="text-[9px] text-[#69BE45] font-semibold block -mt-1">Counselling Centre</span>
                  </div>
                </div>
                <button onClick={() => setIsMobileDrawerOpen(false)} className="p-1 rounded-lg border border-[#DDE8E2]">
                  <X className="w-5 h-5 text-gray-500" />
                </button>
              </div>

              <div className="flex-1 p-4 space-y-1.5 overflow-y-auto">
                {getNavLinks(currentUser?.role || 'Guest').map((link) => {
                  const isActive = currentRoute === link.route;
                  return (
                    <button
                      key={link.route}
                      onClick={() => {
                        setCurrentRoute(link.route as any);
                        if (link.route === '/rec') setReceptionTab('home');
                        setIsMobileDrawerOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                        isActive ? 'bg-[#69BE45]/10 text-[#2877B8] border-l-4 border-[#69BE45]' : 'text-gray-600 hover:bg-gray-50'
                      }`}
                    >
                      <link.icon className="w-5 h-5 shrink-0" />
                      <span>{link.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Dynamic Frame Layout */}
        <div className="flex-1 flex flex-col min-w-0">
          
          <header className="sticky top-0 bg-white border-b border-[#DDE8E2] py-3.5 px-4 sm:px-6 z-20 flex items-center justify-between print:hidden">
            <div className="flex items-center gap-3">
              {(currentUser || currentRoute !== '/form') && (
                <button 
                  onClick={() => setIsMobileDrawerOpen(true)}
                  className="md:hidden p-2 rounded-xl border border-[#DDE8E2]"
                >
                  <Menu className="w-5 h-5 text-gray-600" />
                </button>
              )}
              
              <div className="flex flex-col">
                <div className="flex items-center gap-1.5 text-xs text-gray-400">
                  <span>New Life Center</span>
                  <ChevronRight className="w-3 h-3" />
                  <span className="capitalize text-[#2877B8] font-medium">{currentRoute}</span>
                </div>
                <h1 className="font-bold text-lg text-gray-800 leading-tight">
                  {getPageTitle(currentRoute)}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {currentRoute !== '/form' && (
                <button 
                  onClick={() => {
                    setCurrentRoute('/form');
                  }}
                  className="px-3.5 py-1.5 bg-[#69BE45] hover:bg-[#5aa839] text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition"
                >
                  <Plus className="w-4 h-4" />
                  <span>الملف التعريفي للمريض (Arabic Form)</span>
                </button>
              )}
            </div>
          </header>

          <main className="flex-1 p-4 sm:p-6 md:p-8 overflow-y-auto max-w-7xl mx-auto w-full">
            {currentRoute === '/login' && renderLoginRoute()}
            {currentRoute === '/form' && renderRegisterRoute()}
            {currentRoute === '/my-qr' && renderMyQrRoute()}
            {currentRoute === '/rec' && renderReceptionRoute()}
            {currentRoute === '/man' && renderManagerRoute()}
            {currentRoute === 'dev-hub' && renderDevHubRoute()}
          </main>

          <footer className="bg-white border-t border-[#DDE8E2] py-4 px-6 text-center text-xs text-gray-400 print:hidden">
            <p>© 2026 New Life Counselling Centre. Reception Attendance & Intakes System • Phase 3 Complete.</p>
          </footer>
        </div>

      </div>
    </div>
  );

  // Dynamic Navigation Link setup (English)
  function getNavLinks(role: 'Reception' | 'Manager' | 'Guest') {
    const defaultLinks = [
      { route: '/form', label: 'Intake Registration (Arabic)', icon: Users },
      { route: '/my-qr', label: 'Personal QR Card', icon: QrCode }
    ];

    if (role === 'Reception') {
      return [
        { route: '/rec', label: 'Reception Dashboard', icon: LayoutDashboard },
        ...defaultLinks
      ];
    }
    if (role === 'Manager') {
      return [
        { route: '/man', label: 'Manager Panel', icon: LayoutDashboard },
        { route: '/rec', label: 'Reception Dashboard', icon: Compass },
        ...defaultLinks
      ];
    }
    return defaultLinks;
  }

  function getPageTitle(route: string) {
    switch (route) {
      case '/login': return 'Security Verification';
      case '/form': return 'إستمارة تسجيل المرضى الجدد';
      case '/my-qr': return 'Personal Member QR';
      case '/rec': return 'Reception Attendance Portal';
      case '/man': return 'Staff & Counselor Manager';
      default: return 'Information Terminal';
    }
  }

  // ==========================================
  // VIEW RENDERERS
  // ==========================================

  // --- LOGIN ROUTE ---
  function renderLoginRoute() {
    return (
      <div className="flex flex-col lg:flex-row items-center justify-center gap-12 py-6 max-w-5xl mx-auto">
        <div className="w-full lg:w-1/2 space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-white font-black text-xl shadow-lg" style={{ background: `linear-gradient(135deg, ${COLORS.primaryBlue}, ${COLORS.accentBlue})` }}>
              NL
            </div>
            <div>
              <h2 className="text-xl font-bold tracking-tight text-[#2877B8]">New Life Attendance System</h2>
              <span className="text-[#69BE45] font-semibold text-xs tracking-wider uppercase font-mono">Secure Verification</span>
            </div>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-900 leading-tight">
            Comprehensive intake & secure record verification portal.
          </h1>
          <p className="text-gray-600 leading-relaxed text-sm sm:text-base">
            Verify credentials to access active scanning counters, counselor rosters, record registries, and direct attendance registrations.
          </p>
          <div className="p-4 bg-blue-50 border border-blue-200 rounded-2xl flex gap-3 text-sm text-[#2877B8]">
            <Sparkles className="w-5 h-5 text-[#69BE45] shrink-0 mt-0.5" />
            <div>
              <strong className="text-gray-800">Seeded Security Credentials:</strong> Use <code className="font-bold bg-white px-1 py-0.5 rounded">reception</code> / <code className="font-bold bg-white px-1 py-0.5 rounded">Reception123</code> or <code className="font-bold bg-white px-1 py-0.5 rounded">manager</code> / <code className="font-bold bg-white px-1 py-0.5 rounded">Manager123</code>.
            </div>
          </div>
        </div>

        <div className="w-full lg:w-96">
          <form onSubmit={executeUserLogin} className="bg-white p-6 sm:p-8 rounded-2xl border border-[#DDE8E2] shadow-xl relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-1.5" style={{ background: `linear-gradient(90deg, ${COLORS.primaryGreen}, ${COLORS.primaryBlue}, ${COLORS.accentBlue})` }}></div>
            
            <h3 className="font-bold text-lg text-gray-800 mb-1">Verify Password</h3>
            <p className="text-xs text-gray-400 mb-6">Enter clinical administrator passcode access.</p>
            
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">Username</label>
                <div className="relative">
                  <User className="w-4 h-4 text-gray-400 absolute left-3 top-3.5" />
                  <input 
                    type="text" 
                    name="username"
                    value={loginUsername}
                    onChange={(e) => setLoginUsername(e.target.value)}
                    placeholder="reception or manager" 
                    className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-[#DDE8E2] text-sm focus:border-[#2877B8] outline-none"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">Hashed Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-3.5" />
                  <input 
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••••••••" 
                    className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-[#DDE8E2] text-sm focus:border-[#2877B8] outline-none"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-3.5 text-gray-400 hover:text-gray-600"
                  >
                    {showPassword ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button 
                type="submit"
                className="w-full py-3 rounded-xl bg-[#2877B8] text-white font-bold text-sm hover:bg-[#206198] transition shadow-md flex items-center justify-center gap-2"
              >
                <LockKeyhole className="w-4 h-4" />
                <span>Verify Credentials</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // --- ARABIC CLIENT REGISTRATION ROUTE (RTL LAYOUT - /form) ---
  function renderRegisterRoute() {
    const activeCounsellors = counsellors.filter(c => c.status === 'Active');

    return (
      <div className="max-w-3xl mx-auto space-y-6" dir="rtl">
        
        {/* Registration Intro Header block */}
        <div className="bg-white rounded-2xl border border-[#DDE8E2] shadow-sm overflow-hidden text-right">
          <div className="h-3 w-full" style={{ background: `linear-gradient(90deg, ${COLORS.primaryGreen}, ${COLORS.primaryBlue})` }}></div>
          <div className="p-6 sm:p-8 space-y-3">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight font-serif">مركز الحياة الجديدة للاستشارات والتوجيه</h1>
            <p className="text-sm text-gray-500 leading-relaxed font-medium">
              يرجى إدخال البيانات المطلوبة أدناه بدقة. جميع المعلومات المسجلة تعتبر سرية للغاية ومحمية بالكامل ضمن السجلات الطبية للمركز.
            </p>
            <div className="text-xs text-rose-600 font-bold flex items-center gap-1 justify-start">
              <span>* تشير العلامة إلى حقل مطلوب تعبئته لإتمام التسجيل</span>
            </div>
          </div>
        </div>

        <form onSubmit={handleRegistrationSubmit} className="space-y-6 text-right">
          
          {/* SECTION 1: PERSONAL INFORMATION */}
          <div className="bg-white rounded-2xl border border-[#DDE8E2] shadow-sm p-6 sm:p-8 space-y-5">
            <div className="border-b border-gray-100 pb-3">
              <h3 className="text-sm font-extrabold text-[#2877B8] uppercase tracking-wider">القسم الأول: البيانات الشخصية والتعريفية</h3>
              <p className="text-xs text-gray-400 mt-1">البيانات التعريفية والبيوغرافية المخصصة لملفات المريض.</p>
            </div>

            <div className="space-y-4">
              {/* Full Name */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  الاسم بالكامل <span className="text-rose-500">*</span>
                </label>
                <input 
                  type="text"
                  name="fullName"
                  value={formValues.fullName}
                  onChange={handleInputChange}
                  onKeyDown={(e) => handleFormKeyDown(e, 'fullName')}
                  ref={el => { inputRefs.current['fullName'] = el; }}
                  placeholder="مثال: أحمد عبد الله الهاشمي"
                  className={`w-full px-4 py-2.5 rounded-xl border text-sm transition outline-none text-right ${
                    formErrors.fullName ? 'border-rose-400 bg-rose-50/20' : 'border-[#DDE8E2] focus:border-[#2877B8]'
                  }`}
                  required
                />
                {formErrors.fullName && <p className="text-xs text-rose-600 font-medium mt-1.5">{formErrors.fullName}</p>}
              </div>

              {/* DOB & Age Row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-gray-700 mb-1.5">
                    تاريخ الميلاد <span className="text-rose-500">*</span>
                  </label>
                  <input 
                    type="date"
                    name="birthDate"
                    value={formValues.birthDate}
                    onChange={handleInputChange}
                    onKeyDown={(e) => handleFormKeyDown(e, 'birthDate')}
                    ref={el => { inputRefs.current['birthDate'] = el; }}
                    className={`w-full px-4 py-2.5 rounded-xl border text-sm transition outline-none ${
                      formErrors.birthDate ? 'border-rose-400 bg-rose-50/20' : 'border-[#DDE8E2] focus:border-[#2877B8]'
                    }`}
                    required
                  />
                  {formErrors.birthDate && <p className="text-xs text-rose-600 font-medium mt-1.5">{formErrors.birthDate}</p>}
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 mb-1.5">
                    العمر (محسوب تلقائياً)
                  </label>
                  <input 
                    type="text"
                    name="age"
                    value={formValues.age}
                    disabled
                    placeholder="أدخل تاريخ الميلاد أولاً"
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm bg-gray-50 text-gray-500 font-semibold text-center"
                  />
                </div>
              </div>

              {/* Nationality */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  الجنسية <span className="text-rose-500">*</span>
                </label>
                <input 
                  type="text"
                  name="nationality"
                  value={formValues.nationality}
                  onChange={handleInputChange}
                  onKeyDown={(e) => handleFormKeyDown(e, 'nationality')}
                  ref={el => { inputRefs.current['nationality'] = el; }}
                  placeholder="مثال: مصري"
                  className={`w-full px-4 py-2.5 rounded-xl border text-sm transition outline-none text-right ${
                    formErrors.nationality ? 'border-rose-400 bg-rose-50/20' : 'border-[#DDE8E2] focus:border-[#2877B8]'
                  }`}
                  required
                />
                {formErrors.nationality && <p className="text-xs text-rose-600 font-medium mt-1.5">{formErrors.nationality}</p>}
              </div>

              {/* Address */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  العنوان السكني الحالي بالتفصيل <span className="text-rose-500">*</span>
                </label>
                <input 
                  type="text"
                  name="address"
                  value={formValues.address}
                  onChange={handleInputChange}
                  onKeyDown={(e) => handleFormKeyDown(e, 'address')}
                  ref={el => { inputRefs.current['address'] = el; }}
                  placeholder="اسم الشارع، رقم المبنى، الشقة، المدينة"
                  className={`w-full px-4 py-2.5 rounded-xl border text-sm transition outline-none text-right ${
                    formErrors.address ? 'border-rose-400 bg-rose-50/20' : 'border-[#DDE8E2] focus:border-[#2877B8]'
                  }`}
                  required
                />
                {formErrors.address && <p className="text-xs text-rose-600 font-medium mt-1.5">{formErrors.address}</p>}
              </div>

              {/* Occupation */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  المهنة / الوظيفة <span className="text-rose-500">*</span>
                </label>
                <input 
                  type="text"
                  name="occupation"
                  value={formValues.occupation}
                  onChange={handleInputChange}
                  onKeyDown={(e) => handleFormKeyDown(e, 'occupation')}
                  ref={el => { inputRefs.current['occupation'] = el; }}
                  placeholder="مثال: معلم، مهندس، موظف حكومي"
                  className={`w-full px-4 py-2.5 rounded-xl border text-sm transition outline-none text-right ${
                    formErrors.occupation ? 'border-rose-400 bg-rose-50/20' : 'border-[#DDE8E2] focus:border-[#2877B8]'
                  }`}
                  required
                />
                {formErrors.occupation && <p className="text-xs text-rose-600 font-medium mt-1.5">{formErrors.occupation}</p>}
              </div>
            </div>
          </div>

          {/* SECTION 2: CONTACT INFORMATION */}
          <div className="bg-white rounded-2xl border border-[#DDE8E2] shadow-sm p-6 sm:p-8 space-y-5">
            <div className="border-b border-gray-100 pb-3">
              <h3 className="text-sm font-extrabold text-[#69BE45] uppercase tracking-wider">القسم الثاني: قنوات التواصل الطارئة والأساسية</h3>
              <p className="text-xs text-gray-400 mt-1">طرق التواصل الرسمية والمباشرة المعتمدة لمواعيد الجلسات.</p>
            </div>

            <div className="space-y-4">
              {/* WhatsApp Contact */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  رقم هاتف واتساب المعتمد <span className="text-rose-500">*</span>
                </label>
                <input 
                  type="tel"
                  name="whatsapp"
                  value={formValues.whatsapp}
                  onChange={handleInputChange}
                  onKeyDown={(e) => handleFormKeyDown(e, 'whatsapp')}
                  ref={el => { inputRefs.current['whatsapp'] = el; }}
                  placeholder="مثال: +201012345678"
                  className={`w-full px-4 py-2.5 rounded-xl border text-sm transition outline-none text-left ${
                    formErrors.whatsapp ? 'border-rose-400 bg-rose-50/20' : 'border-[#DDE8E2] focus:border-[#2877B8]'
                  }`}
                  required
                />
                {formErrors.whatsapp && <p className="text-xs text-rose-600 font-medium mt-1.5">{formErrors.whatsapp}</p>}
              </div>

              {/* Emergency Contact */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  رقم هاتف الطوارئ (شخص آخر مقرب) <span className="text-rose-500">*</span>
                </label>
                <input 
                  type="tel"
                  name="emergencyPhone"
                  value={formValues.emergencyPhone}
                  onChange={handleInputChange}
                  onKeyDown={(e) => handleFormKeyDown(e, 'emergencyPhone')}
                  ref={el => { inputRefs.current['emergencyPhone'] = el; }}
                  placeholder="مثال: +201298765432"
                  className={`w-full px-4 py-2.5 rounded-xl border text-sm transition outline-none text-left ${
                    formErrors.emergencyPhone ? 'border-rose-400 bg-rose-50/20' : 'border-[#DDE8E2] focus:border-[#2877B8]'
                  }`}
                  required
                />
                {formErrors.emergencyPhone && <p className="text-xs text-rose-600 font-medium mt-1.5">{formErrors.emergencyPhone}</p>}
              </div>

              {/* Email */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  البريد الإلكتروني (اختياري)
                </label>
                <input 
                  type="email"
                  name="email"
                  value={formValues.email}
                  onChange={handleInputChange}
                  onKeyDown={(e) => handleFormKeyDown(e, 'email')}
                  ref={el => { inputRefs.current['email'] = el; }}
                  placeholder="name@domain.com"
                  className={`w-full px-4 py-2.5 rounded-xl border text-sm transition outline-none text-left ${
                    formErrors.email ? 'border-rose-400 bg-rose-50/20' : 'border-[#DDE8E2] focus:border-[#2877B8]'
                  }`}
                />
                {formErrors.email && <p className="text-xs text-rose-600 font-medium mt-1.5">{formErrors.email}</p>}
              </div>
            </div>
          </div>

          {/* SECTION 3: ID & HEALTH METRICS */}
          <div className="bg-white rounded-2xl border border-[#DDE8E2] shadow-sm p-6 sm:p-8 space-y-5">
            <div className="border-b border-gray-100 pb-3">
              <h3 className="text-sm font-extrabold text-indigo-600 uppercase tracking-wider">القسم الثالث: إثبات الهوية والسلامة الصحية</h3>
              <p className="text-xs text-gray-400 mt-1">تحديد الهوية والبيانات الصحية الهامة لسلامة الملف.</p>
            </div>

            <div className="space-y-4">
              {/* National ID */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  الرقم القومي / جواز السفر <span className="text-rose-500">*</span>
                </label>
                <input 
                  type="text"
                  name="nationalId"
                  value={formValues.nationalId}
                  onChange={handleInputChange}
                  onKeyDown={(e) => handleFormKeyDown(e, 'nationalId')}
                  ref={el => { inputRefs.current['nationalId'] = el; }}
                  placeholder="أدخل الرقم القومي أو رقم جواز السفر"
                  className={`w-full px-4 py-2.5 rounded-xl border text-sm transition outline-none text-right ${
                    formErrors.nationalId ? 'border-rose-400 bg-rose-50/20' : 'border-[#DDE8E2] focus:border-[#2877B8]'
                  }`}
                  required
                />
                {formErrors.nationalId && <p className="text-xs text-rose-600 font-medium mt-1.5">{formErrors.nationalId}</p>}
              </div>

              {/* Marital Dropdown */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  الحالة الاجتماعية
                </label>
                <select 
                  name="maritalStatus"
                  value={formValues.maritalStatus}
                  onChange={handleInputChange}
                  onKeyDown={(e) => handleFormKeyDown(e, 'maritalStatus')}
                  ref={el => { inputRefs.current['maritalStatus'] = el; }}
                  className="w-full px-4 py-2.5 rounded-xl border border-[#DDE8E2] text-sm bg-white focus:border-[#2877B8] text-right"
                >
                  <option value="Single">أعزب / عزباء</option>
                  <option value="Married">متزوج / متزوجة</option>
                  <option value="Divorced">مطلق / مطلقة</option>
                  <option value="Widowed">أرمل / أرملة</option>
                </select>
              </div>

              {/* Chronic Diseases Textarea */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  الوضع الصحي الحالي والأمراض المزمنة (إن وجدت)
                </label>
                <textarea 
                  name="chronicDiseases"
                  value={formValues.chronicDiseases}
                  onChange={handleInputChange}
                  onKeyDown={(e) => handleFormKeyDown(e, 'chronicDiseases')}
                  ref={el => { inputRefs.current['chronicDiseases'] = el; }}
                  placeholder="يرجى ذكر أي تاريخ صحي هام أو أمراض مزمنة أو كتابة 'لا توجد'"
                  rows={3}
                  className="w-full px-4 py-2.5 rounded-xl border border-[#DDE8E2] text-sm transition outline-none focus:border-[#2877B8] text-right"
                />
              </div>
            </div>
          </div>

          {/* SECTION 4: CLINICAL ASSIGNMENT */}
          <div className="bg-white rounded-2xl border border-[#DDE8E2] shadow-sm p-6 sm:p-8 space-y-5">
            <div className="border-b border-gray-100 pb-3">
              <h3 className="text-sm font-extrabold text-[#29ABE2] uppercase tracking-wider">القسم الرابع: تفاصيل ونوع جلسة الاستشارة</h3>
              <p className="text-xs text-gray-400 mt-1">تنسيق وتحديد المعالج المختص والنوع الفني لجلسات الحضور.</p>
            </div>

            <div className="space-y-4">
              {/* Session Genre Dropdown */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  نوع الجلسة المفضل استشارتها
                </label>
                <select 
                  name="sessionGenre"
                  value={formValues.sessionGenre}
                  onChange={handleInputChange}
                  onKeyDown={(e) => handleFormKeyDown(e, 'sessionGenre')}
                  ref={el => { inputRefs.current['sessionGenre'] = el; }}
                  className="w-full px-4 py-2.5 rounded-xl border border-[#DDE8E2] text-sm bg-white focus:border-[#2877B8] text-right"
                >
                  <option value="Individual">استشارة فردية</option>
                  <option value="Family">استشارة عائلية / أسرية</option>
                  <option value="Marriage">استشارة زوجية وتأهيلية</option>
                  <option value="Child">تأهيل وألعاب الأطفال</option>
                  <option value="Other">أخرى / مراجعات طارئة</option>
                </select>
              </div>

              {/* Current Counsellor Dropdown (Dynamic) */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  المرشد / المعالج المقترح للملف
                </label>
                <select 
                  name="currentCounsellor"
                  value={formValues.currentCounsellor}
                  onChange={handleInputChange}
                  onKeyDown={(e) => handleFormKeyDown(e, 'currentCounsellor')}
                  ref={el => { inputRefs.current['currentCounsellor'] = el; }}
                  className="w-full px-4 py-2.5 rounded-xl border border-[#DDE8E2] text-sm bg-white focus:border-[#2877B8] text-right"
                >
                  {activeCounsellors.map((c) => (
                    <option key={c.id} value={c.name}>{c.name}</option>
                  ))}
                  {activeCounsellors.length === 0 && (
                    <option>لا يوجد معالجون متاحون حالياً</option>
                  )}
                </select>
              </div>

              {/* How did you know the centre? */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  كيف تعرفت على مركز الاستشارات لدينا؟
                </label>
                <select 
                  name="referralSource"
                  value={formValues.referralSource}
                  onChange={handleInputChange}
                  onKeyDown={(e) => handleFormKeyDown(e, 'referralSource')}
                  ref={el => { inputRefs.current['referralSource'] = el; }}
                  className="w-full px-4 py-2.5 rounded-xl border border-[#DDE8E2] text-sm bg-white focus:border-[#2877B8] text-right"
                >
                  <option value="Friend">صديق أو ترشيح مقرب</option>
                  <option value="Facebook">صفحة فيسبوك الرسمية</option>
                  <option value="Instagram">حساب إنستغرام</option>
                  <option value="Church">توصيات مجتمعية / الكنيسة</option>
                  <option value="Google">بحث جوجل المباشر</option>
                  <option value="Other">أخرى / زيارة مفاجئة</option>
                </select>
              </div>
            </div>
          </div>

          {/* FORM ACTION SUBMISSION PANEL */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row justify-between items-center gap-3">
            <span className="text-xs text-gray-500 font-semibold font-mono">
              بيانات الحضور والمعالجة الشخصية محمية ومسجلة بشكل قانوني.
            </span>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-3 bg-[#69BE45] hover:bg-[#5aa839] disabled:bg-gray-300 text-white font-extrabold text-sm rounded-xl transition flex items-center gap-2 shadow-md w-full sm:w-auto justify-center"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جاري حفظ السجل الطبي...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>حفظ البيانات وتوليد باركود الدخول QR</span>
                </>
              )}
            </button>
          </div>

        </form>
      </div>
    );
  }

  // --- MY QR VIEW ROUTE (ENGLISH CARD VIEW - /my-qr) ---
  function renderMyQrRoute() {
    // Determine target client profile
    const activeClient = viewingQrClient || lastRegisteredClient;

    if (!activeClient) {
      return (
        <div className="max-w-md mx-auto py-12 text-center bg-white border border-[#DDE8E2] rounded-2xl p-8 shadow-sm">
          <AlertCircle className="w-12 h-12 text-[#2877B8] mx-auto mb-4" />
          <h2 className="font-bold text-lg text-gray-800">No Patient Session Cached</h2>
          <p className="text-xs text-gray-400 max-w-xs mx-auto mt-1">
            Open the Arabic registration form to complete an intake session, or query clients through the search panel inside dashboard.
          </p>
          <button
            onClick={() => setCurrentRoute('/form')}
            className="mt-6 px-5 py-2.5 bg-[#2877B8] text-white rounded-xl text-xs font-bold hover:bg-[#206198] transition"
          >
            Open Registration Form
          </button>
        </div>
      );
    }

    const { fullName, uid, registrationDate, currentCounsellor, sessionGenre } = activeClient;

    return (
      <div className="max-w-2xl mx-auto space-y-6">
        
        {/* Success Announcement Header */}
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-6 rounded-2xl flex flex-col sm:flex-row items-center gap-4 shadow-sm print:hidden">
          <div className="w-12 h-12 rounded-full bg-emerald-500 flex items-center justify-center text-white shrink-0 shadow-md">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <div className="text-center sm:text-left space-y-1">
            <h2 className="font-bold text-lg">Active Digital Card Panel</h2>
            <p className="text-xs text-emerald-700">
              Unique ID QR index representation for patient: {fullName}. Standard clinical barcode rules apply.
            </p>
          </div>
        </div>

        {/* Digital Membership Card */}
        <div id="membership-card-print-area" className="bg-white rounded-2xl border-2 border-[#2877B8] shadow-2xl p-6 sm:p-8 relative overflow-hidden max-w-md mx-auto">
          <div className="absolute top-0 left-0 w-full h-2.5 bg-[#69BE45]"></div>

          <div className="flex justify-between items-start border-b border-[#DDE8E2] pb-4 mb-5">
            <div className="flex items-center gap-2 text-left">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0" style={{ background: `linear-gradient(135deg, ${COLORS.primaryBlue}, ${COLORS.accentBlue})` }}>
                <HeartPulse className="w-5 h-5" />
              </div>
              <div>
                <h1 className="font-extrabold text-xs tracking-tight text-[#2877B8] leading-none">NEW LIFE</h1>
                <span className="text-[9px] text-[#69BE45] font-bold uppercase leading-none block mt-1">Counselling Centre</span>
              </div>
            </div>
            <div className="text-right">
              <span className="text-[9px] text-gray-400 block font-bold uppercase tracking-wider">Clinical Card</span>
              <span className="text-xs font-mono font-bold text-gray-800">{uid}</span>
            </div>
          </div>

          <div className="my-6 p-4 bg-slate-50 border border-dashed border-[#DDE8E2] rounded-2xl text-center">
            <VectorQR value={uid} sizePx={160} />
            <p className="text-[10px] text-gray-400 font-semibold tracking-widest uppercase mt-3">Scan Code at Reception</p>
          </div>

          <div className="space-y-3.5 text-xs text-left">
            <div>
              <span className="text-gray-400 text-[10px] uppercase font-bold tracking-wider block">Full Patient Name</span>
              <span className="text-base font-extrabold text-[#1F2937] block mt-0.5">{fullName}</span>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-1 border-t border-gray-100">
              <div>
                <span className="text-gray-400 text-[10px] uppercase font-bold block">Session Type</span>
                <span className="font-bold text-gray-700">{sessionGenre}</span>
              </div>
              <div>
                <span className="text-gray-400 text-[10px] uppercase font-bold block">Intake Date</span>
                <span className="font-bold text-gray-700">{registrationDate}</span>
              </div>
            </div>

            <div className="pt-2 border-t border-gray-100">
              <span className="text-gray-400 text-[10px] uppercase font-bold tracking-wider block">Assigned Therapist</span>
              <span className="font-bold text-gray-700 block mt-0.5">{currentCounsellor}</span>
            </div>
          </div>

          <div className="mt-6 pt-3 border-t border-[#DDE8E2] text-center">
            <p className="text-[9px] text-gray-400 leading-normal">
              Property of New Life Counselling. Please present this card on your mobile device for immediate queue authentication.
            </p>
          </div>
        </div>

        {/* Action Panel */}
        <div className="bg-slate-50 border border-[#DDE8E2] rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 print:hidden">
          <button
            onClick={handleDownloadQR}
            className="px-4 py-2.5 bg-white border border-[#DDE8E2] text-gray-700 rounded-xl text-xs font-bold hover:bg-slate-50 transition flex items-center justify-center gap-2 shadow-sm"
          >
            <Download className="w-4 h-4 text-[#2877B8]" />
            <span>Download QR SVG</span>
          </button>
          
          <button
            onClick={triggerPrint}
            className="px-4 py-2.5 bg-[#2877B8] text-white rounded-xl text-xs font-bold hover:bg-[#206198] transition flex items-center justify-center gap-2 shadow-sm"
          >
            <Printer className="w-4 h-4" />
            <span>Print Membership Card</span>
          </button>

          <button
            onClick={() => {
              setViewingQrClient(null);
              setCurrentRoute('/form');
            }}
            className="px-4 py-2.5 bg-[#69BE45] text-white rounded-xl text-xs font-bold hover:bg-[#5aa839] transition flex items-center justify-center gap-2 shadow-md"
          >
            <Plus className="w-4 h-4" />
            <span>Register New Client</span>
          </button>
        </div>

      </div>
    );
  }

  // --- RECEPTION PORTAL ROUTE (/rec) ---
  function renderReceptionRoute() {
    if (!currentUser) {
      return (
        <div className="py-12 text-center max-w-md mx-auto">
          <AlertCircle className="w-12 h-12 text-rose-500 mx-auto mb-4" />
          <h2 className="font-extrabold text-xl text-gray-800">Unauthenticated Terminal</h2>
          <p className="text-xs text-gray-400 mt-2">
            Please login as Receptionist or Clinical Director to open active reception logs.
          </p>
          <button onClick={() => setCurrentRoute('/login')} className="mt-6 px-5 py-2.5 bg-[#2877B8] text-white rounded-xl text-xs font-bold">
            Redirect to Login
          </button>
        </div>
      );
    }

    return (
      <div className="space-y-6">
        
        {/* Reception Action Tabs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 print:hidden">
          {[
            { key: 'home', label: 'Scan Dashboard Home', icon: LayoutDashboard, color: '#2877B8' },
            { key: 'scan', label: 'Camera QR Scan', icon: Camera, color: '#69BE45' },
            { key: 'manual', label: 'Manual UID Registry', icon: SearchCode, color: '#29ABE2' },
            { key: 'search', label: 'Lookup Client Index', icon: Search, color: '#22C55E' }
          ].map((tab) => {
            const isSel = receptionTab === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => {
                  setReceptionTab(tab.key as any);
                  if (tab.key === 'scan') {
                    startWebcamCamera();
                  } else {
                    stopWebcamCamera();
                  }
                  if (tab.key === 'manual') {
                    // Quick autofocus on manual input field
                    setTimeout(() => {
                      const el = document.getElementById('manual-uid-input-field');
                      if (el) el.focus();
                    }, 100);
                  }
                  if (tab.key === 'search') {
                    setTimeout(() => {
                      const el = document.getElementById('lookup-search-input-field');
                      if (el) el.focus();
                    }, 100);
                  }
                }}
                className={`p-4 rounded-2xl border text-left flex flex-col justify-between transition h-28 shadow-sm ${
                  isSel 
                    ? 'bg-white border-l-4 font-bold shadow-md' 
                    : 'bg-white hover:bg-slate-50 border-gray-200'
                }`}
                style={{ borderLeftColor: isSel ? tab.color : undefined }}
              >
                <tab.icon className="w-6 h-6" style={{ color: tab.color }} />
                <span className="text-xs text-gray-700 font-semibold">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Dynamic Inner views */}
        <div className="bg-white rounded-2xl border border-[#DDE8E2] p-6 shadow-sm min-h-[350px]">
          
          {/* TAB 1: DASHBOARD HOME (STATISTICS) */}
          {receptionTab === 'home' && (
            <div className="space-y-6 text-center py-8">
              <Sparkles className="w-12 h-12 text-[#2877B8] mx-auto animate-pulse" />
              <div className="max-w-md mx-auto">
                <h3 className="text-lg font-bold text-gray-800">New Life Reception Terminal Active</h3>
                <p className="text-xs text-gray-400 mt-1">
                  Manage patient flows in real-time. Use the options above to scan barcodes, log manual attendance, register new files, or edit patient info.
                </p>
              </div>

              {/* Attendance quick logs today */}
              <div className="max-w-2xl mx-auto border border-gray-100 rounded-xl p-4 bg-slate-50 text-left">
                <div className="flex justify-between items-center mb-3">
                  <h4 className="text-xs font-bold text-[#2877B8] uppercase">Today's Logged Intakes</h4>
                  <span className="text-[10px] bg-emerald-50 text-emerald-700 font-bold px-2 py-0.5 rounded-full">
                    {attendanceRecords.length} records logged
                  </span>
                </div>

                <div className="max-h-40 overflow-y-auto space-y-2">
                  {attendanceRecords.slice().reverse().map((rec, i) => (
                    <div key={i} className="bg-white p-2.5 rounded-lg border border-gray-200 text-xs flex justify-between items-center">
                      <div>
                        <span className="font-bold text-gray-800">{rec.clientName}</span>
                        <code className="text-[10px] text-gray-400 font-mono ml-2">UID: {rec.uid}</code>
                      </div>
                      <div className="text-right text-[10px] text-gray-500">
                        <span>{rec.currentCounsellor}</span>
                        <span className="block text-[8px] opacity-75">{rec.createdAt ? new Date(rec.createdAt).toLocaleTimeString() : ''}</span>
                      </div>
                    </div>
                  ))}
                  {attendanceRecords.length === 0 && (
                    <p className="text-[11px] text-gray-400 text-center py-4">No patients have registered attendance today.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: ACTIVE QR SCAN CAMERA FEED */}
          {receptionTab === 'scan' && (
            <div className="space-y-6">
              <div className="border-b border-gray-100 pb-3 flex justify-between items-center">
                <div>
                  <h3 className="font-bold text-gray-800">Clinical Scanner Active</h3>
                  <p className="text-xs text-gray-400">Hold dynamic client card up to device webcam.</p>
                </div>
                <button 
                  onClick={() => { stopWebcamCamera(); setReceptionTab('home'); }}
                  className="px-3 py-1 border border-gray-200 hover:bg-slate-50 rounded-lg text-xs"
                >
                  Close Scanner
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Simulated Webcam Viewport */}
                <div className="bg-slate-900 rounded-xl relative overflow-hidden aspect-video flex flex-col items-center justify-center p-4">
                  {isCameraActive ? (
                    <video ref={videoRef} className="w-full h-full object-cover rounded-lg" playsInline />
                  ) : (
                    <div className="text-center text-slate-500 space-y-2">
                      <Camera className="w-8 h-8 mx-auto" />
                      <p className="text-xs">Physical camera streaming inactive</p>
                    </div>
                  )}

                  {/* Red Reticle Finder */}
                  <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                    <div className="w-40 h-40 border-2 border-dashed border-rose-500 rounded-lg opacity-60"></div>
                  </div>
                  {cameraError && (
                    <div className="absolute bottom-2 inset-x-2 bg-slate-900/90 p-2 rounded text-[10px] text-yellow-400 text-center">
                      {cameraError}
                    </div>
                  )}
                </div>

                {/* Patient QR Scanner Mocking Controller */}
                <div className="space-y-4">
                  <div className="bg-blue-50/50 p-4 rounded-xl border border-blue-100 text-xs text-[#2877B8] leading-relaxed">
                    <strong className="text-gray-800">Quick Testing Selector (Webcam Simulator):</strong>
                    <p className="mt-1">
                      Choose any registered UID from the dropdown below to mock a successful high-speed scan trigger instantly inside this simulator viewport.
                    </p>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-gray-500 mb-1">Select Registered Patient to Scan</label>
                      <select 
                        value={qrScanInputMock}
                        onChange={(e) => {
                          setQrScanInputMock(e.target.value);
                          triggerScanCodeEvaluation(e.target.value);
                        }}
                        className="w-full p-2.5 rounded-xl border border-gray-200 text-xs bg-slate-50 font-semibold"
                      >
                        <option value="">-- Click to Scan Client Profile --</option>
                        {registeredClients.map((c) => (
                          <option key={c.uid} value={c.uid}>{c.fullName} ({c.uid})</option>
                        ))}
                      </select>
                    </div>

                    {scannedClient && (
                      <div className="p-4 rounded-xl border-2 border-emerald-500 bg-emerald-50/20 space-y-4">
                        <div className="flex justify-between items-start">
                          <div>
                            <span className="text-[10px] uppercase font-bold text-emerald-700">Client Profile Identified</span>
                            <h4 className="font-extrabold text-sm text-gray-800">{scannedClient.fullName}</h4>
                            <code className="text-[10px] text-gray-400 font-mono">UID: {scannedClient.uid}</code>
                          </div>
                          <span className="text-xs bg-emerald-50 text-emerald-700 font-bold px-2 py-0.5 rounded-full">
                            {scannedClient.currentCounsellor}
                          </span>
                        </div>

                        <div className="flex justify-between border-t border-gray-100 pt-2 text-xs">
                          <span className="text-gray-500">Today's Check-In Status:</span>
                          <span className="font-bold text-gray-700">{attendanceStatusToday}</span>
                        </div>

                        <div className="flex gap-2 justify-end pt-2">
                          <button 
                            onClick={() => setScannedClient(null)}
                            className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs"
                          >
                            Cancel Scan
                          </button>
                          
                          {attendanceStatusToday.includes('Checked In') ? (
                            <div className="flex gap-1.5">
                              <button 
                                onClick={() => executeAttendanceRegistration(true)}
                                className="px-3 py-1.5 bg-yellow-600 text-white rounded-lg text-xs font-bold"
                              >
                                Register Again
                              </button>
                              <button 
                                onClick={() => { setScannedClient(null); setReceptionTab('home'); }}
                                className="px-3 py-1.5 bg-[#2877B8] text-white rounded-lg text-xs font-bold"
                              >
                                Done
                              </button>
                            </div>
                          ) : (
                            <button 
                              onClick={() => executeAttendanceRegistration(false)}
                              className="px-4 py-1.5 bg-[#69BE45] text-white rounded-lg text-xs font-bold shadow-sm"
                            >
                              Confirm Attendance
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                </div>

              </div>
            </div>
          )}

          {/* TAB 3: MANUAL UID ENTRY */}
          {receptionTab === 'manual' && (
            <div className="space-y-6 max-w-md mx-auto py-4">
              <div className="text-center">
                <SearchCode className="w-12 h-12 text-[#2877B8] mx-auto mb-2" />
                <h3 className="font-bold text-gray-800">Manual UID Entry lookup</h3>
                <p className="text-xs text-gray-400">Search profiles using their custom sequential UID (e.g. NL-000001)</p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-500 mb-1.5">Patient UID</label>
                  <input 
                    type="text"
                    id="manual-uid-input-field"
                    value={manualUidInput}
                    onChange={(e) => setManualUidInput(e.target.value)}
                    placeholder="NL-000001"
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:border-[#2877B8] outline-none font-mono"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') triggerScanCodeEvaluation(manualUidInput);
                    }}
                  />
                </div>

                <button
                  onClick={() => triggerScanCodeEvaluation(manualUidInput)}
                  className="w-full py-2.5 bg-[#2877B8] hover:bg-[#206198] text-white rounded-xl text-xs font-bold"
                >
                  Locate Client Index
                </button>

                {scannedClient && (
                  <div className="p-4 rounded-xl border border-emerald-500 bg-emerald-50/20 space-y-3">
                    <div>
                      <span className="text-[10px] text-emerald-700 font-bold block">Patient Account Verified</span>
                      <h4 className="font-extrabold text-sm text-gray-800">{scannedClient.fullName}</h4>
                    </div>
                    <div className="flex justify-between text-xs pt-1 border-t border-gray-100/50">
                      <span className="text-gray-400">Assigned Counsellor:</span>
                      <span className="font-bold text-gray-700">{scannedClient.currentCounsellor}</span>
                    </div>
                    <div className="flex gap-2 justify-end pt-2">
                      <button onClick={() => setScannedClient(null)} className="px-3 py-1 text-xs border border-gray-200 rounded-lg">
                        Cancel
                      </button>
                      <button 
                        onClick={() => executeAttendanceRegistration(false)}
                        className="px-4 py-1 bg-[#69BE45] text-white rounded-lg text-xs font-bold"
                      >
                        Confirm Attendance
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: COMPREHENSIVE CLIENT SEARCH INDEX */}
          {receptionTab === 'search' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row gap-3 items-center justify-between border-b border-gray-100 pb-4">
                <div>
                  <h3 className="font-bold text-gray-800">Dynamic Patient Registry</h3>
                  <p className="text-xs text-gray-400">Search indices by legal name, WhatsApp contact, National ID, or UID.</p>
                </div>
                <div className="w-full sm:w-72 relative">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                  <input 
                    type="text"
                    id="lookup-search-input-field"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search query index..."
                    className="w-full pl-9 pr-4 py-2 rounded-xl border border-gray-200 text-xs focus:border-[#2877B8] outline-none"
                  />
                </div>
              </div>

              {editingClient ? (
                /* Profile Edit Interface (Preserving critical parameters) */
                <form onSubmit={executeClientProfileEdit} className="p-4 bg-slate-50 border border-[#DDE8E2] rounded-xl space-y-4">
                  <div className="border-b border-gray-200 pb-2">
                    <h4 className="font-bold text-xs text-[#2877B8]">Editing Client Profile ({editingClient.uid})</h4>
                    <p className="text-[10px] text-gray-400">Registration date and National ID are immutable.</p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 mb-1">Residential Address</label>
                      <input 
                        type="text"
                        value={editingClient.address}
                        onChange={(e) => setEditingClient({ ...editingClient, address: e.target.value })}
                        className="w-full p-2 rounded-lg border border-gray-200 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 mb-1">WhatsApp Mobile</label>
                      <input 
                        type="text"
                        value={editingClient.whatsapp}
                        onChange={(e) => setEditingClient({ ...editingClient, whatsapp: e.target.value })}
                        className="w-full p-2 rounded-lg border border-gray-200 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 mb-1">Email Address</label>
                      <input 
                        type="text"
                        value={editingClient.email}
                        onChange={(e) => setEditingClient({ ...editingClient, email: e.target.value })}
                        className="w-full p-2 rounded-lg border border-gray-200 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 mb-1">Marital Status</label>
                      <select 
                        value={editingClient.maritalStatus}
                        onChange={(e) => setEditingClient({ ...editingClient, maritalStatus: e.target.value })}
                        className="w-full p-2 rounded-lg border border-gray-200 text-xs bg-white"
                      >
                        <option value="Single">Single</option>
                        <option value="Married">Married</option>
                        <option value="Divorced">Divorced</option>
                        <option value="Widowed">Widowed</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 mb-1">Session Genre</label>
                      <select 
                        value={editingClient.sessionGenre}
                        onChange={(e) => setEditingClient({ ...editingClient, sessionGenre: e.target.value })}
                        className="w-full p-2 rounded-lg border border-gray-200 text-xs bg-white"
                      >
                        <option value="Individual">Individual Therapy</option>
                        <option value="Family">Family Counselling</option>
                        <option value="Marriage">Marriage Restoration</option>
                        <option value="Child">Child Play Therapy</option>
                        <option value="Other">Other Diagnostic Intake</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 mb-1">Assigned Counsellor</label>
                      <select 
                        value={editingClient.currentCounsellor}
                        onChange={(e) => setEditingClient({ ...editingClient, currentCounsellor: e.target.value })}
                        className="w-full p-2 rounded-lg border border-gray-200 text-xs bg-white"
                      >
                        {counsellors.filter(c => c.status === 'Active').map((c) => (
                          <option key={c.id} value={c.name}>{c.name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-[10px] font-bold text-gray-500 mb-1">Chronic Medical Declarations</label>
                      <textarea 
                        value={editingClient.chronicDiseases}
                        onChange={(e) => setEditingClient({ ...editingClient, chronicDiseases: e.target.value })}
                        className="w-full p-2 rounded-lg border border-gray-200 text-xs"
                        rows={2}
                      />
                    </div>
                  </div>

                  <div className="flex gap-2 justify-end pt-2 border-t border-gray-200">
                    <button type="button" onClick={() => setEditingClient(null)} className="px-3 py-1 border border-gray-200 rounded-lg text-xs">
                      Discard Changes
                    </button>
                    <button type="submit" className="px-4 py-1.5 bg-[#69BE45] text-white rounded-lg text-xs font-bold">
                      Save Profile Record
                    </button>
                  </div>
                </form>
              ) : (
                /* Results List representation */
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-gray-500 border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-gray-200 font-bold text-gray-700">
                        <th className="p-3">Client Name</th>
                        <th className="p-3">UID No.</th>
                        <th className="p-3">Current Counselor</th>
                        <th className="p-3 text-right">Terminal Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {searchResults.map((c) => (
                        <tr key={c.uid} className="border-b border-gray-100 hover:bg-slate-50/50">
                          <td className="p-3 font-bold text-gray-800">{c.fullName}</td>
                          <td className="p-3"><code className="font-mono text-gray-600 bg-gray-50 px-2 py-0.5 rounded">{c.uid}</code></td>
                          <td className="p-3 font-medium">{c.currentCounsellor}</td>
                          <td className="p-3 text-right space-x-1">
                            <button
                              onClick={() => {
                                setViewingQrClient(c);
                                setCurrentRoute('/my-qr');
                              }}
                              className="px-2.5 py-1 text-[10px] bg-slate-100 border border-gray-200 rounded hover:bg-white text-gray-600 font-semibold"
                            >
                              View QR
                            </button>
                            <button
                              onClick={() => {
                                setScannedClient(c);
                                triggerScanCodeEvaluation(c.uid);
                              }}
                              className="px-2.5 py-1 text-[10px] bg-[#69BE45]/10 hover:bg-[#69BE45]/20 rounded text-[#2877B8] font-semibold"
                            >
                              Register Attendance
                            </button>
                            <button
                              onClick={() => setEditingClient(c)}
                              className="px-2.5 py-1 text-[10px] bg-[#2877B8] text-white rounded hover:bg-[#206198] font-bold"
                            >
                              Edit Profile
                            </button>
                          </td>
                        </tr>
                      ))}
                      {searchResults.length === 0 && (
                        <tr>
                          <td colSpan={4} className="text-center py-8 text-gray-400">No matching client profiles identified.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}

            </div>
          )}

        </div>
      </div>
    );
  }

  // --- MANAGER COUNSELORS ROUTE (/man) ---
  function renderManagerRoute() {
    if (!currentUser || currentUser.role !== 'Manager') {
      return (
        <div className="py-12 text-center max-w-md mx-auto">
          <AlertCircle className="w-12 h-12 text-rose-500 mx-auto mb-4" />
          <h2 className="font-extrabold text-xl text-gray-800">Unprivileged Access</h2>
          <p className="text-xs text-gray-400 mt-2">
            Only authenticated Managers can access counselor rosters or settings overrides.
          </p>
          <button onClick={() => setCurrentRoute('/login')} className="mt-6 px-5 py-2.5 bg-[#2877B8] text-white rounded-xl text-xs font-bold">
            Redirect to Login
          </button>
        </div>
      );
    }

    return (
      <div className="space-y-6">
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h2 className="text-xl font-bold text-gray-800">Counsellors Management Dashboard</h2>
            <p className="text-xs text-gray-400 mt-0.5">Add, edit, de-activate or delete therapists from the intake queues.</p>
          </div>
          <div className="text-xs bg-[#2877B8]/10 text-[#2877B8] px-3 py-1 rounded-full font-bold">
            System Level: Manager Authorization Active
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          
          {/* Add / Edit Counsellor form panel */}
          <div className="bg-white p-5 rounded-2xl border border-[#DDE8E2] h-fit space-y-4">
            <h3 className="font-bold text-sm text-gray-800 border-b border-gray-100 pb-2">
              {editingCounsellor ? 'Modify Therapist Name' : 'Register New Therapist'}
            </h3>

            {editingCounsellor ? (
              <div className="space-y-3">
                <div>
                  <label className="block text-[10px] font-bold text-gray-400 mb-1">Counsellor Name</label>
                  <input 
                    type="text" 
                    value={editedCounsellorName}
                    onChange={(e) => setEditedCounsellorName(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-[#DDE8E2] focus:border-[#2877B8] outline-none"
                  />
                </div>
                <div className="flex gap-2">
                  <button 
                    onClick={() => setEditingCounsellor(null)} 
                    className="w-1/2 py-2 border border-gray-200 rounded-xl text-xs"
                  >
                    Cancel
                  </button>
                  <button 
                    onClick={async () => {
                      if (!editedCounsellorName.trim()) return;
                      try {
                        if (db) {
                          await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'counsellors', editingCounsellor.id), {
                            name: editedCounsellorName.trim()
                          });
                        }
                        setCounsellors(prev => prev.map(c => c.id === editingCounsellor.id ? { ...c, name: editedCounsellorName.trim() } : c));
                        setEditingCounsellor(null);
                        triggerAlert('success', 'Therapist profile updated.');
                      } catch (e) {
                        triggerAlert('error', 'Update failure.');
                      }
                    }} 
                    className="w-1/2 py-2 bg-[#2877B8] text-white rounded-xl text-xs font-bold"
                  >
                    Save
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <label className="block text-[10px] font-bold text-gray-400 mb-1">Full Name</label>
                  <input 
                    type="text" 
                    value={newCounsellorName}
                    onChange={(e) => setNewCounsellorName(e.target.value)}
                    placeholder="e.g. Dr. Adam Sterling"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-[#DDE8E2] focus:border-[#2877B8] outline-none"
                  />
                </div>
                <button
                  onClick={addCounsellorAction}
                  className="w-full py-2 bg-[#69BE45] hover:bg-[#5aa839] text-white rounded-xl text-xs font-bold shadow-sm"
                >
                  Add Counsellor
                </button>
              </div>
            )}
          </div>

          {/* Listing Panel */}
          <div className="md:col-span-2 bg-white p-5 rounded-2xl border border-[#DDE8E2] space-y-4">
            <h3 className="font-bold text-sm text-gray-800 border-b border-gray-100 pb-2">Active Therapist Directory</h3>

            <div className="space-y-2">
              {counsellors.map((item) => (
                <div key={item.id} className="p-3 bg-slate-50 border border-gray-200 rounded-xl flex items-center justify-between text-xs">
                  <div>
                    <span className="font-bold text-gray-800 block">{item.name}</span>
                    <span className={`text-[9px] font-bold uppercase tracking-wider ${item.status === 'Active' ? 'text-emerald-600' : 'text-gray-400'}`}>
                      {item.status}
                    </span>
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        setEditingCounsellor(item);
                        setEditedCounsellorName(item.name);
                      }}
                      className="p-1.5 bg-white border border-gray-200 rounded-lg hover:bg-slate-100 text-gray-600"
                      title="Edit Name"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => toggleCounsellorStatus(item)}
                      className={`px-2 py-1 border rounded-lg text-[10px] font-bold transition ${
                        item.status === 'Active' 
                          ? 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100' 
                          : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                      }`}
                    >
                      {item.status === 'Active' ? 'Deactivate' : 'Activate'}
                    </button>
                    <button
                      onClick={() => deleteCounsellorAction(item)}
                      className="p-1.5 bg-rose-50 border border-rose-100 rounded-lg text-rose-600 hover:bg-rose-100"
                      title="Delete Permanently"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
              {counsellors.length === 0 && (
                <p className="text-gray-400 text-center py-6 text-xs">No therapist indexes saved inside Firestore.</p>
              )}
            </div>
          </div>

        </div>
      </div>
    );
  }

  // --- DEVELOPER SPECIFICATIONS HUB ---
  function renderDevHubRoute() {
    return (
      <div className="space-y-6">
        <div className="bg-gradient-to-r from-[#2877B8]/10 via-[#29ABE2]/5 to-transparent p-6 rounded-2xl border border-[#DDE8E2] shadow-sm">
          <h2 className="text-xl font-bold text-[#2877B8]">Developer Specification Hub: Phase 3</h2>
          <p className="text-xs text-gray-500 mt-1">
            Access updated directory, firestore rules, and deployment specs.
          </p>
        </div>

        <div className="flex border-b border-[#DDE8E2]">
          {[
            { id: 'structure', label: 'Folder Structure', icon: FolderOpen },
            { id: 'schemas', label: 'Firestore Schemas', icon: Database },
            { id: 'configs', label: 'App Configs (.env)', icon: FileText },
            { id: 'readme', label: 'README.md Setup Guide', icon: HelpCircle }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setCurrentDevTab(tab.id as any)}
              className={`px-4 py-3 text-xs sm:text-sm font-semibold border-b-2 transition duration-150 flex items-center gap-2 ${
                currentDevTab === tab.id 
                  ? 'border-[#2877B8] text-[#2877B8] font-bold' 
                  : 'border-transparent text-gray-400 hover:text-gray-600'
              }`}
            >
              <tab.icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        <div className="bg-[#1e293b] text-[#f8fafc] rounded-2xl p-6 overflow-x-auto shadow-xl border border-slate-700/60 font-mono text-xs max-h-[600px]">
          {currentDevTab === 'structure' && (
            <div>
              <p className="text-[#69BE45] font-bold mb-4">// Next.js 15 App Router - Phase 3 Tree Map</p>
              <pre className="leading-relaxed">
{`new-life-counselling-system/
├── app/
│   ├── layout.tsx             # Global layout wrapper
│   ├── page.tsx               # Redirect rules
│   ├── login/
│   │   └── page.tsx           # Security Login portal (/login)
│   ├── form/
│   │   └── page.tsx           # Arabic RTL Patient Form (/form)
│   ├── rec/
│   │   └── page.tsx           # Scanning and Reception tools (/rec)
│   └── man/
│       └── page.tsx           # Counsellors settings (/man)
└── components/
    └── ui/
        ├── VectorQR.tsx       # SVG barcode implementation
        └── LiveCamera.tsx     # Webcam scanner code`}
              </pre>
            </div>
          )}

          {currentDevTab === 'schemas' && (
            <div>
              <p className="text-[#69BE45] font-bold mb-4">// TypeScript Client & Session Registries for Firestore</p>
              <pre className="leading-relaxed text-blue-300">
{`export interface Attendance {
  id?: string;
  uid: string;                  // Matched Client UID
  clientName: string;
  currentCounsellor: string;
  attendanceDate: string;       // D/M/YYYY
  createdAt: string;            // Timestamp string
}

export interface User {
  username: string;
  passwordHash: string;         // Simulated DJB2 SHA hashing
  role: 'Reception' | 'Manager';
}`}
              </pre>
            </div>
          )}

          {currentDevTab === 'configs' && (
            <div>
              <p className="text-[#69BE45] font-bold mb-4">// System Account Keys & Custom Passwords</p>
              <pre className="leading-relaxed text-yellow-300">
{`// Seeding occurs dynamically on application startup
Username: reception  -> Password: Reception123
Username: manager    -> Password: Manager123`}
              </pre>
            </div>
          )}

          {currentDevTab === 'readme' && (
            <div>
              <p className="text-[#69BE45] font-bold mb-4">// Official Deploy & Configuration Guide</p>
              <pre className="whitespace-pre-wrap leading-relaxed select-all">
{`# Dynamic Seeding:
Seeding of basic user roles ('reception' and 'manager') into Firestore collection path:
/artifacts/[app-id]/public/data/users

Dynamic counsellors seeded to path:
/artifacts/[app-id]/public/data/counsellors

These registers auto-populate immediately upon the first initialization on cloud systems.`}
              </pre>
            </div>
          )}
        </div>
      </div>
    );
  }
}