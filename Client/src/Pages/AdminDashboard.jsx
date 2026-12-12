import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  getDashboardStats, getPieChartData, getAllUsers, getUserDetails,
  getUserTransactions, getUserReport, toggleUserStatus, deleteUser,
  getPendingTransactions, getAllTransactions, approveTransaction, rejectTransaction,
  addProfitLoss, getProfitLossHistory, getMonthlyReport, sendNotification,
  getAllFeedback, replyToFeedback, createAccountant, getAccountants,
  toggleAccountantStatus, deleteAccountant, updateAccountantPermissions,
  getPaymentSettings, updatePaymentSettings,
  getAllExpenses, approveExpense, rejectExpense,
  getAdminSettings, updateAdminSettings,
  getAdminNotes, createAdminNote, updateAdminNote, deleteAdminNote,
  getAdminTodos, createAdminTodo, updateAdminTodo, deleteAdminTodo,
  getAdminInbox, getAdminConversation, sendAdminMessage,
  getGroupMessages, sendGroupMessage, getAdminUsers,
  getAdminUnreadCount, getStaffDirectory,
} from '../services/api';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import MessagingPanel from './MessagingPanel';
import Logo from '../components/Logo';

const PIE_COLORS = ['#b48c41', '#3d5d99', '#8b5cf6', '#ef4444', '#f59e0b', '#06b6d4'];
const PIE_TYPE_COLORS = {
  add_money: '#8b5cf6', expense: '#b48c41', profit: '#3d5d99', loss: '#ef4444',
  donation: '#f59e0b', transfer: '#06b6d4', withdraw: '#64748b',
};
const pieColor = (d, i) => PIE_TYPE_COLORS[d.key] || PIE_COLORS[i % PIE_COLORS.length];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const EXPENSE_CATEGORIES = ['food', 'transport', 'utilities', 'medical', 'education', 'entertainment', 'shopping', 'office', 'rent', 'other'];
const CATEGORY_ICONS = { food: '🍔', transport: '🚗', utilities: '💡', medical: '🏥', education: '📚', entertainment: '🎬', shopping: '🛍️', office: '🖥️', rent: '🏠', other: '📦' };
const PERMISSION_KEYS = [
  { key: 'transactions', label: 'Transactions' },
  { key: 'expenses', label: 'Expenses' },
  { key: 'feedback', label: 'Feedback' },
  { key: 'messaging', label: 'Messaging' },
  { key: 'notesTodos', label: 'Notes & Todos' },
];
const DEFAULT_PERMISSIONS = { transactions: true, expenses: true, feedback: true, messaging: true, notesTodos: true };

const txTypeColor = {
  add_money: 'text-green-600', donation: 'text-blue-600', transfer: 'text-purple-600',
  withdraw: 'text-red-600', profit: 'text-emerald-600', loss: 'text-red-600', expense: 'text-orange-600',
};
const priorityColor = {
  high: 'text-red-600 bg-red-50 border-red-200',
  medium: 'text-yellow-600 bg-yellow-50 border-yellow-200',
  low: 'text-green-600 bg-green-50 border-green-200',
};

function Modal({ onClose, children, wide = false }) {
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className={`bg-white rounded-2xl shadow-2xl w-full ${wide ? 'max-w-3xl' : 'max-w-md'} max-h-[90vh] overflow-y-auto p-6`}
        onClick={e => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}

function StatusBadge({ status }) {
  const map = {
    approved: 'bg-emerald-100 text-emerald-700', rejected: 'bg-red-100 text-red-700',
    pending: 'bg-amber-100 text-amber-700', active: 'bg-emerald-100 text-emerald-700', inactive: 'bg-red-100 text-red-700',
  };
  return <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${map[status] || 'bg-slate-100 text-slate-700'}`}>{status}</span>;
}

export default function AdminDashboard() {
  const navigate = useNavigate();
  const { admin, logout } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const sidebarRef = useRef(null);

  const [stats, setStats] = useState(null);
  const [pieData, setPieData] = useState([]);
  const [users, setUsers] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [pendingTx, setPendingTx] = useState([]);
  const [allTx, setAllTx] = useState([]);
  const [feedbacks, setFeedbacks] = useState([]);
  const [accountants, setAccountants] = useState([]);
  const [monthlyReport, setMonthlyReport] = useState([]);
  const [plHistory, setPlHistory] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [searchUser, setSearchUser] = useState('');
  const [reportYear, setReportYear] = useState(new Date().getFullYear());
  const [reportMonth, setReportMonth] = useState(new Date().getMonth() + 1);
  const [txFilter, setTxFilter] = useState({ status: '', type: '' });

  const [donationData, setDonationData] = useState({ total: 0, list: [] });

  const [adminNotes, setAdminNotes] = useState([]);
  const [adminTodos, setAdminTodos] = useState([]);
  const [noteModal, setNoteModal] = useState(false);
  const [editNote, setEditNote] = useState(null);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteReminder, setNoteReminder] = useState('');
  const [newTodo, setNewTodo] = useState('');
  const [todoPriority, setTodoPriority] = useState('medium');
  const [editTodo, setEditTodo] = useState(null);
  const [editTodoText, setEditTodoText] = useState('');

  const [inbox, setInbox] = useState([]);
  const [staffDirectory, setStaffDirectory] = useState([]);
  const [unreadMsgCount, setUnreadMsgCount] = useState(0);
  const [activeConvo, setActiveConvo] = useState(null);
  const [messages, setMessages] = useState([]);
  const [msgText, setMsgText] = useState('');
  const [msgImage, setMsgImage] = useState(null);
  const [msgLoading, setMsgLoading] = useState(false);
  const messagesEndRef = useRef(null);

  const [settingsModal, setSettingsModal] = useState(false);
  const [settingsData, setSettingsData] = useState({ name: '', email: '', currentPassword: '', newPassword: '', confirmPassword: '' });
  const [settingsLoading, setSettingsLoading] = useState(false);

  const [userDetailModal, setUserDetailModal] = useState(null);
  const [userDetailTab, setUserDetailTab] = useState('overview');
  const [userTx, setUserTx] = useState([]);
  const [userReport, setUserReport] = useState([]);
  const [userDetailLoading, setUserDetailLoading] = useState(false);

  const [rejectModal, setRejectModal] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [expRejectModal, setExpRejectModal] = useState(null);
  const [expRejectReason, setExpRejectReason] = useState('');
  const [expenseFilter, setExpenseFilter] = useState({ status: '', month: '', year: '' });
  const [plModal, setPlModal] = useState(false);
  const [plData, setPlData] = useState({ accountNo: '', type: 'profit', amount: '', description: '' });
  const [plLoading, setPlLoading] = useState(false);
  const [notifModal, setNotifModal] = useState(false);
  const [notifData, setNotifData] = useState({ sendTo: 'all', specificAccount: '', title: '', message: '' });
  const [feedbackReplyModal, setFeedbackReplyModal] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [accountantModal, setAccountantModal] = useState(false);
  const [newAccountant, setNewAccountant] = useState({ name: '', email: '', password: '', permissions: { ...DEFAULT_PERMISSIONS } });
  const [permModal, setPermModal] = useState(null);
  const [permForm, setPermForm] = useState({ ...DEFAULT_PERMISSIONS });
  const [paymentSettings, setPaymentSettings] = useState(null);
  const [paymentForm, setPaymentForm] = useState({ paymentProvider: 'manual', sslcommerzStoreId: '', sslcommerzStorePassword: '', sslcommerzSandbox: true });
  const [paymentSaving, setPaymentSaving] = useState(false);

  const token = localStorage.getItem('adminToken');

  useEffect(() => {
    const h = (e) => { if (sidebarOpen && sidebarRef.current && !sidebarRef.current.contains(e.target)) setSidebarOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [sidebarOpen]);

  useEffect(() => {
    document.body.style.overflow = sidebarOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [sidebarOpen]);

  useEffect(() => {
    if (!admin || admin.role !== 'admin') { navigate('/adminlogin'); return; }
    loadOverview();
  }, [admin]);

  useEffect(() => {
    getAdminUsers({ limit: 200 }).then(r => setAllUsers(r.data.data || [])).catch(() => { });
  }, []);

  useEffect(() => {
    if (activeTab === 'users') loadUsers();
    if (activeTab === 'transactions') loadTransactions();
    if (activeTab === 'feedback') loadFeedback();
    if (activeTab === 'accountants') loadAccountants();
    if (activeTab === 'monthly-report') loadMonthlyReport();
    if (activeTab === 'profit-loss') loadPlHistory();
    if (activeTab === 'expenses') loadExpenses();
    if (activeTab === 'messaging') loadInbox();
    if (activeTab === 'notes') loadAdminNotes();
    if (activeTab === 'todos') loadAdminTodos();
    if (activeTab === 'donations') loadDonations();
    if (activeTab === 'paymentSettings') loadPaymentSettings();
  }, [activeTab]);

  useEffect(() => {
    let tm = null;
    const tick = async () => {
      try {
        const r = await getAdminUnreadCount();
        setUnreadMsgCount(Number(r.data?.count || 0));
      } catch { }
    };
    tick();
    tm = setInterval(tick, 8000);
    return () => { if (tm) clearInterval(tm); };
  }, []);

  useEffect(() => { if (activeTab === 'monthly-report') loadMonthlyReport(); }, [reportYear, reportMonth]);
  useEffect(() => { if (activeTab === 'transactions') loadTransactions(); }, [txFilter]);
  useEffect(() => { if (activeTab === 'expenses') loadExpenses(); }, [expenseFilter]);
  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const loadOverview = async () => {
    try {
      const [statsRes, pieRes, pendingRes] = await Promise.all([getDashboardStats(), getPieChartData(), getPendingTransactions()]);
      setStats(statsRes.data.data);
      setPieData(pieRes.data.data
        .filter(d => d.total > 0)
        .map(d => ({ key: d._id, name: d._id.replace(/_/g, ' '), value: d.total }))
        .sort((a, b) => b.value - a.value));
      setPendingTx(pendingRes.data.data || []);
    } catch { toast.error('Failed to load dashboard'); }
    finally { setLoading(false); }
  };

  const loadUsers = async () => {
    try { const r = await getAllUsers({ search: searchUser }); setUsers(r.data.data || []); } catch { }
  };

  const loadTransactions = async () => {
    try {
      const params = {};
      if (txFilter.status) params.status = txFilter.status;
      if (txFilter.type) params.type = txFilter.type;
      const [pendRes, allRes] = await Promise.all([getPendingTransactions(), getAllTransactions(params)]);
      setPendingTx(pendRes.data.data || []);
      setAllTx(allRes.data.data || []);
    } catch { }
  };

  const loadFeedback = async () => { try { const r = await getAllFeedback(); setFeedbacks(r.data.data || []); } catch { } };
  const loadAccountants = async () => { try { const r = await getAccountants(); setAccountants(r.data.data || []); } catch { } };
  const loadMonthlyReport = async () => { try { const r = await getMonthlyReport(reportYear, reportMonth); setMonthlyReport(r.data.data || []); } catch { } };
  const loadPlHistory = async () => { try { const r = await getProfitLossHistory(); setPlHistory(r.data.data || []); } catch { } };
  const loadInbox = async () => {
    try {
      const [r, staff] = await Promise.all([
        getAdminInbox(),
        getStaffDirectory().catch(() => ({ data: { data: [] } })),
      ]);
      setInbox(r.data.data || []);
      setStaffDirectory(staff.data.data || []);
      try {
        const u = await getAdminUnreadCount();
        setUnreadMsgCount(Number(u.data?.count || 0));
      } catch { }
    } catch { }
  };
  const loadAdminNotes = async () => { try { const r = await getAdminNotes(); setAdminNotes(r.data.data || []); } catch { } };
  const loadAdminTodos = async () => { try { const r = await getAdminTodos(); setAdminTodos(r.data.data || []); } catch { } };

  const loadExpenses = async () => {
    try {
      const params = {};
      if (expenseFilter.status) params.status = expenseFilter.status;
      if (expenseFilter.month) params.month = expenseFilter.month;
      if (expenseFilter.year) params.year = expenseFilter.year;
      const r = await getAllExpenses(params);
      setExpenses(r.data.data || []);
    } catch { }
  };

  const loadDonations = async () => {
    try {
      const r = await getAllTransactions({ type: 'donation', status: 'approved' });
      const list = r.data.data || [];
      const total = list.reduce((s, d) => s + d.amount, 0);
      setDonationData({ total, list });
    } catch { }
  };

  const openUserDetail = async (user) => {
    setUserDetailModal(user); setUserDetailTab('overview');
    setUserTx([]); setUserReport([]); setUserDetailLoading(true);
    try {
      const [txRes, rpRes] = await Promise.all([getUserTransactions(user.accountNo), getUserReport(user.accountNo)]);
      setUserTx(txRes.data.data || []);
      setUserReport(rpRes.data.data?.monthly || rpRes.data.data || []);
    } catch { } finally { setUserDetailLoading(false); }
  };

  const openConversation = async (accountNo) => {
    setActiveConvo(accountNo);
    try { const r = await getAdminConversation(accountNo); setMessages(r.data.data || []); } catch { }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!msgText.trim() && !msgImage) return;
    setMsgLoading(true);
    try {
      const fd = new FormData();
      if (msgText.trim()) fd.append('message', msgText.trim());
      if (msgImage) fd.append('image', msgImage);
      await sendAdminMessage(fd);
      setMsgText(''); setMsgImage(null);
      const r = await getAdminConversation(activeConvo);
      setMessages(r.data.data || []);
    } catch { toast.error('Failed to send message'); }
    finally { setMsgLoading(false); }
  };

  const handleApprove = async (id) => {
    try { await approveTransaction(id); toast.success('Transaction approved!'); loadOverview(); if (activeTab === 'transactions') loadTransactions(); }
    catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const handleReject = async () => {
    try {
      await rejectTransaction(rejectModal, rejectReason); toast.success('Transaction rejected');
      setRejectModal(null); setRejectReason('');
      loadOverview(); if (activeTab === 'transactions') loadTransactions();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const handleApproveExpense = async (id) => {
    try { await approveExpense(id); toast.success('Expense approved'); loadExpenses(); }
    catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const handleRejectExpense = async () => {
    try {
      await rejectExpense(expRejectModal, expRejectReason); toast.success('Expense rejected');
      setExpRejectModal(null); setExpRejectReason(''); loadExpenses();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const handleToggleUser = async (accountNo) => {
    try { await toggleUserStatus(accountNo); toast.success('Status updated'); loadUsers(); }
    catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const handleDeleteUser = async (accountNo, name) => {
    const confirm = window.prompt(`Type "DELETE" to permanently delete ${name}'s account:`);
    if (confirm !== 'DELETE') return;
    try { await deleteUser(accountNo, 'DELETE'); toast.success('User deleted'); loadUsers(); }
    catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const handleProfitLoss = async (e) => {
    e.preventDefault();
    if (plLoading) return;
    if (!plData.accountNo || !plData.amount) { toast.error('Fill all required fields'); return; }
    setPlLoading(true);
    const minDelay = new Promise(resolve => setTimeout(resolve, 1500));
    try {
      await Promise.all([addProfitLoss(plData), minDelay]); toast.success(`${plData.type} applied!`);
      setPlModal(false); setPlData({ accountNo: '', type: 'profit', amount: '', description: '' });
      loadOverview(); if (activeTab === 'profit-loss') loadPlHistory();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
    finally { setPlLoading(false); }
  };

  const handleNotification = async (e) => {
    e.preventDefault();
    if (!notifData.title || !notifData.message) { toast.error('Title and message required'); return; }
    const toAccount = notifData.sendTo === 'all' ? 'all' : notifData.specificAccount.trim();
    if (notifData.sendTo === 'specific' && !toAccount) { toast.error('Enter account number'); return; }
    try {
      await sendNotification(toAccount, { title: notifData.title, message: notifData.message });
      toast.success('Notification sent!'); setNotifModal(false);
      setNotifData({ sendTo: 'all', specificAccount: '', title: '', message: '' });
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const handleFeedbackReply = async () => {
    if (!replyText.trim()) { toast.error('Enter a reply'); return; }
    try {
      await replyToFeedback(feedbackReplyModal._id, replyText); toast.success('Reply sent!');
      setFeedbackReplyModal(null); setReplyText(''); loadFeedback();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const handleCreateAccountant = async (e) => {
    e.preventDefault();
    if (!newAccountant.name || !newAccountant.email || !newAccountant.password) { toast.error('All fields required'); return; }
    try {
      await createAccountant(newAccountant); toast.success('Accountant created! Credentials emailed.');
      setAccountantModal(false); setNewAccountant({ name: '', email: '', password: '', permissions: { ...DEFAULT_PERMISSIONS } }); loadAccountants();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const openPermissions = (acc) => { setPermModal(acc); setPermForm({ ...DEFAULT_PERMISSIONS, ...acc.permissions }); };
  const handleSavePermissions = async (e) => {
    e.preventDefault();
    try {
      await updateAccountantPermissions(permModal._id, permForm);
      toast.success('Permissions updated'); setPermModal(null); loadAccountants();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const loadPaymentSettings = async () => {
    try {
      const res = await getPaymentSettings();
      const d = res.data?.data;
      if (d) {
        setPaymentSettings(d);
        setPaymentForm({ paymentProvider: d.paymentProvider || 'manual', sslcommerzStoreId: d.sslcommerzStoreId || '', sslcommerzStorePassword: '', sslcommerzSandbox: d.sslcommerzSandbox !== false });
      }
    } catch { toast.error('Failed to load payment settings'); }
  };
  const handleSavePaymentSettings = async (e) => {
    e.preventDefault();
    setPaymentSaving(true);
    try {
      const res = await updatePaymentSettings(paymentForm);
      setPaymentSettings(res.data?.data || null);
      setPaymentForm(f => ({ ...f, sslcommerzStorePassword: '' }));
      toast.success('Payment settings saved');
    } catch (err) { toast.error(err.response?.data?.message || 'Failed to save'); }
    finally { setPaymentSaving(false); }
  };

  const openSettings = async () => {
    setSettingsData({ name: admin?.name || '', email: admin?.email || '', currentPassword: '', newPassword: '', confirmPassword: '' });
    setSettingsModal(true);
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    if (settingsData.newPassword && settingsData.newPassword !== settingsData.confirmPassword) { toast.error('New passwords do not match'); return; }
    setSettingsLoading(true);
    try {
      const payload = { name: settingsData.name, email: settingsData.email };
      if (settingsData.newPassword) { payload.currentPassword = settingsData.currentPassword; payload.newPassword = settingsData.newPassword; }
      const res = await updateAdminSettings(payload);
      if (res.data.success) {
        const stored = JSON.parse(localStorage.getItem('admin') || '{}');
        stored.name = settingsData.name; stored.email = settingsData.email;
        localStorage.setItem('admin', JSON.stringify(stored));
        toast.success('Settings saved!'); setSettingsModal(false); window.location.reload();
      }
    } catch (err) { toast.error(err.response?.data?.message || 'Failed to save'); }
    finally { setSettingsLoading(false); }
  };

  const openNoteModal = (note = null) => {
    setEditNote(note); setNoteTitle(note?.title || ''); setNoteContent(note?.content || ''); setNoteReminder(''); setNoteModal(true);
  };
  const saveNote = async () => {
    if (!noteTitle.trim() || !noteContent.trim()) { toast.error('Title and content required'); return; }
    try {
      const payload = { title: noteTitle, content: noteContent };
      if (noteReminder) payload.reminderAt = noteReminder;
      if (editNote) { await updateAdminNote(editNote._id, payload); toast.success('Note updated'); }
      else { await createAdminNote(payload); toast.success('Note created'); }
      setNoteModal(false); loadAdminNotes();
    } catch { toast.error('Failed to save note'); }
  };
  const handleDeleteNote = async (id) => {
    if (!window.confirm('Delete this note?')) return;
    try { await deleteAdminNote(id); toast.success('Deleted'); loadAdminNotes(); } catch { toast.error('Failed'); }
  };

  const handleAddTodo = async (e) => {
    e.preventDefault();
    if (!newTodo.trim()) return;
    try { await createAdminTodo({ task: newTodo, priority: todoPriority }); setNewTodo(''); setTodoPriority('medium'); loadAdminTodos(); }
    catch { toast.error('Failed'); }
  };
  const toggleTodo = async (todo) => {
    try { await updateAdminTodo(todo._id, { ...todo, completed: !todo.completed }); loadAdminTodos(); }
    catch { toast.error('Failed'); }
  };
  const handleDeleteTodo = async (id) => {
    try { await deleteAdminTodo(id); loadAdminTodos(); } catch { toast.error('Failed'); }
  };
  const startEditTodo = (todo) => { setEditTodo(todo._id); setEditTodoText(todo.task); };
  const saveEditTodo = async (todo) => {
    if (!editTodoText.trim()) return;
    try { await updateAdminTodo(todo._id, { ...todo, task: editTodoText }); toast.success('Task updated'); setEditTodo(null); setEditTodoText(''); loadAdminTodos(); }
    catch { toast.error('Failed to update'); }
  };

  const handleLogout = () => { logout(); navigate('/adminlogin'); };
  const handleTabChange = (tabId) => { setActiveTab(tabId); setSidebarOpen(false); };

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="text-center">
        <div className="animate-spin rounded-full h-16 w-16 border-4 border-emerald-200 border-t-emerald-600 mx-auto" />
        <p className="text-slate-500 mt-4 font-medium">Loading admin panel...</p>
      </div>
    </div>
  );

  const allTabs = [
    { id: 'overview', label: 'Overview', icon: '🏠', badge: null },
    { id: 'transactions', label: 'Transactions', icon: '💳', badge: pendingTx.length > 0 ? pendingTx.length : null },
    { id: 'users', label: 'Investors', icon: '👥', badge: null },
    { id: 'monthly-report', label: 'Monthly Report', icon: '📊', badge: null },
    { id: 'profit-loss', label: 'Profit / Loss', icon: '📈', badge: null },
    { id: 'expenses', label: 'Expenses', icon: '🧾', badge: null },
    { id: 'donations', label: 'Donations', icon: '💝', badge: null },
    { id: 'notifications', label: 'Notifications', icon: '🔔', badge: null },
    { id: 'messaging', label: 'Messages', icon: '💬', badge: unreadMsgCount > 0 ? (unreadMsgCount > 99 ? '99+' : unreadMsgCount) : null },
    { id: 'feedback', label: 'Feedback', icon: '📩', badge: null },
    { id: 'notes', label: 'Notes', icon: '📝', badge: null },
    { id: 'todos', label: 'Todos', icon: '✅', badge: null },
    { id: 'accountants', label: 'Accountants', icon: '👤', badge: null },
    { id: 'paymentSettings', label: 'Payment Settings', icon: '⚙️', badge: null },
  ];
  const tabs = allTabs;

  return (
    <div className="min-h-screen bg-slate-50">

      {sidebarOpen && <div className="fixed inset-0 bg-ink-950/60 backdrop-blur-sm z-40 md:hidden transition-opacity" onClick={() => setSidebarOpen(false)} />}

      <div ref={sidebarRef}
        className={`fixed top-0 left-0 h-full w-72 bg-white z-50 shadow-premium-xl transform transition-transform duration-300 ease-premium md:hidden flex flex-col ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="surface-midnight border-b border-[#cfa75c]/20 p-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Logo variant="light" size="sm" />
            <div className="border-l border-white/15 pl-3">
              <p className="font-bold text-white text-sm heading-premium">Admin Console</p>
              <p className="text-[#e6cf98]/80 text-xs">{admin?.name} · {admin?.role}</p>
            </div>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="w-8 h-8 flex items-center justify-center rounded-lg bg-white/15 text-white hover:bg-white/25 transition-colors">✕</button>
        </div>
        {pendingTx.length > 0 && (
          <div className="px-4 py-3 bg-red-50 border-b border-red-100 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
            <p className="text-xs font-semibold text-red-600">{pendingTx.length} pending transaction{pendingTx.length > 1 ? 's' : ''}</p>
          </div>
        )}
        <nav className="flex-1 overflow-y-auto py-3 px-3">
          {tabs.map(tab => (
            <button key={tab.id} onClick={() => handleTabChange(tab.id)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium mb-1 transition-all duration-200 ease-premium ${activeTab === tab.id ? 'bg-[#0f1a33] text-[#f3e3b8] shadow-premium' : 'text-slate-600 hover:bg-slate-100 hover:translate-x-0.5'}`}>
              <span className="text-base">{tab.icon}</span>
              <span className="flex-1 text-left">{tab.label}</span>
              {tab.badge && <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${activeTab === tab.id ? 'bg-white text-emerald-700' : 'bg-red-500 text-white'}`}>{tab.badge}</span>}
            </button>
          ))}
        </nav>
        <div className="p-4 border-t border-slate-100 space-y-2">
          <button onClick={() => { setSidebarOpen(false); openSettings(); }}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 transition">
            <span>⚙️</span> Settings
          </button>
          <button onClick={handleLogout} className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-red-500 hover:bg-red-50 transition">
            <span>🚪</span> Logout
          </button>
        </div>
      </div>

      <div className="bg-[#fbfaf6]/90 backdrop-blur-md border-b border-slate-200 sticky top-0 z-30 shadow-premium">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="md:hidden relative p-2 text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition" aria-label="Open menu">
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <path d="M2.5 5H17.5M2.5 10H17.5M2.5 15H17.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
              {pendingTx.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center leading-none">
                  {pendingTx.length > 9 ? '9+' : pendingTx.length}
                </span>
              )}
            </button>
            <div className="flex items-center gap-3">
              <span className="hidden sm:inline"><Logo variant="dark" size="sm" /></span>
              <div className="sm:border-l sm:border-slate-200 sm:pl-3">
                <p className="font-display font-semibold text-slate-900 text-base">Admin Console</p>
                <p className="text-xs text-slate-400">{admin?.name} · {admin?.role}</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {pendingTx.length > 0 && <span className="hidden sm:inline bg-red-500 text-white text-xs font-bold px-2.5 py-1 rounded-full animate-pulse">{pendingTx.length} pending</span>}
            <button onClick={openSettings} className="text-sm text-slate-600 hover:text-slate-800 hover:bg-slate-100 px-3 py-1.5 rounded-lg transition hidden sm:block">⚙️ Settings</button>
            <button onClick={handleLogout} className="text-sm text-red-500 hover:text-red-700 hover:bg-red-50 px-3 py-1.5 rounded-lg transition hidden sm:block">Logout</button>
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-4 overflow-x-auto hidden md:block">
          <div className="flex gap-0.5">
            {tabs.map(tab => (
              <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium whitespace-nowrap border-b-2 transition-all duration-200 ease-premium ${activeTab === tab.id ? 'border-brand-600 text-brand-700 bg-brand-50/60' : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50'}`}>
                <span>{tab.icon}</span>{tab.label}
                {tab.badge && <span className="bg-red-500 text-white text-xs font-bold px-1.5 py-0.5 rounded-full leading-none">{tab.badge}</span>}
              </button>
            ))}
          </div>
        </div>
        <div className="md:hidden px-4 py-2 border-t border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2">
            <span className="text-sm">{tabs.find(t => t.id === activeTab)?.icon}</span>
            <span className="text-sm font-semibold text-slate-700">{tabs.find(t => t.id === activeTab)?.label}</span>
            {tabs.find(t => t.id === activeTab)?.badge && <span className="bg-red-500 text-white text-xs font-bold px-1.5 py-0.5 rounded-full">{tabs.find(t => t.id === activeTab)?.badge}</span>}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-6">

        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
              {[
                { label: 'Total Investors', value: stats?.totalUsers || 0, icon: '👥', bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-100' },
                { label: 'Total Balance', value: `৳${(stats?.totalBalance || 0).toLocaleString()}`, icon: '💰', bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-100' },
                { label: 'Pending', value: stats?.pendingTransactions || 0, icon: '⏳', bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-100' },
                { label: 'Total Profit', value: `৳${(stats?.totalProfit || 0).toLocaleString()}`, icon: '📈', bg: 'bg-green-50', text: 'text-green-700', border: 'border-green-100' },
                { label: 'Total Loss', value: `৳${(stats?.totalLoss || 0).toLocaleString()}`, icon: '📉', bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-100' },
                {
                  label: 'Net P&L', value: `৳${(stats?.netPL || 0).toLocaleString()}`, icon: '💹',
                  bg: (stats?.netPL || 0) >= 0 ? 'bg-teal-50' : 'bg-orange-50',
                  text: (stats?.netPL || 0) >= 0 ? 'text-teal-700' : 'text-orange-700',
                  border: (stats?.netPL || 0) >= 0 ? 'border-teal-100' : 'border-orange-100'
                },
              ].map((s, i) => (
                <div key={i} className={`${s.bg} border ${s.border} rounded-2xl p-4 flex items-center gap-3 shadow-premium transition-all duration-200 ease-premium hover:-translate-y-0.5 hover:shadow-premium-lg`}>
                  <span className="text-2xl">{s.icon}</span>
                  <div>
                    <p className={`text-xs font-medium ${s.text} opacity-70`}>{s.label}</p>
                    <p className={`text-lg font-bold ${s.text}`}>{s.value}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-premium">
                <h3 className="font-semibold text-slate-700 mb-4 text-sm">Transaction Distribution</h3>
                {pieData.length > 0 ? (() => {
                  const pieTotal = pieData.reduce((s, d) => s + d.value, 0);
                  const pct = (v) => {
                    const p = (v / pieTotal) * 100;
                    return p > 0 && p < 1 ? '<1%' : `${Math.round(p)}%`;
                  };
                  return (
                    <div className="flex flex-col sm:flex-row items-center gap-4">
                      <div className="w-full sm:w-1/2 h-[200px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie data={pieData} cx="50%" cy="50%" innerRadius={50} outerRadius={85} paddingAngle={1} dataKey="value" nameKey="name" stroke="#fff">
                              {pieData.map((d, i) => <Cell key={d.key} fill={pieColor(d, i)} />)}
                            </Pie>
                            <Tooltip formatter={(v, n) => [`৳${v.toLocaleString()} (${pct(v)})`, n]} />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                      <ul className="w-full sm:w-1/2 space-y-2">
                        {pieData.map((d, i) => (
                          <li key={d.key} className="flex items-center gap-2 text-sm">
                            <span className="w-3 h-3 rounded-full shrink-0" style={{ background: pieColor(d, i) }} />
                            <span className="capitalize text-slate-600 flex-1 truncate">{d.name}</span>
                            <span className="font-semibold text-slate-800 tabular-nums">{pct(d.value)}</span>
                            <span className="text-xs text-slate-400 tabular-nums w-20 text-right">৳{d.value.toLocaleString()}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })() : (
                  <div className="h-48 flex items-center justify-center text-slate-400 text-sm">No data yet</div>
                )}
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-premium">
                <h3 className="font-semibold text-slate-700 mb-4 text-sm">Pending Approvals ({pendingTx.length})</h3>
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {pendingTx.length === 0 ? (
                    <p className="text-slate-400 text-center py-8 text-sm">All clear! ✅</p>
                  ) : (
                    pendingTx.slice(0, 8).map(tx => (
                      <div key={tx._id} className="flex items-center gap-2 p-3 bg-slate-50 rounded-xl">
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-mono font-semibold text-slate-600">{tx.accountNo}</p>
                          <p className={`text-xs capitalize ${txTypeColor[tx.type]}`}>{tx.type.replace(/_/g, ' ')} · ৳{tx.amount.toLocaleString()}</p>
                        </div>
                        <div className="flex gap-1">
                          <button onClick={() => handleApprove(tx._id)} className="bg-emerald-100 text-emerald-700 hover:bg-emerald-200 text-xs px-2 py-1 rounded-lg font-medium transition">✓</button>
                          <button onClick={() => setRejectModal(tx._id)} className="bg-red-100 text-red-700 hover:bg-red-200 text-xs px-2 py-1 rounded-lg font-medium transition">✕</button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { label: 'Apply P/L', icon: '📈', action: () => setPlModal(true), bg: 'bg-emerald-600 hover:bg-emerald-700' },
                { label: 'Send Notification', icon: '🔔', action: () => setNotifModal(true), bg: 'bg-blue-600 hover:bg-blue-700' },
                { label: 'Add Accountant', icon: '👤', action: () => setAccountantModal(true), bg: 'bg-orange-600 hover:bg-orange-700' },
              ].map((btn, i) => (
                <button key={i} onClick={btn.action} className={`btn-premium ${btn.bg} text-white rounded-xl p-3 flex items-center gap-2 font-medium transition shadow-premium hover:-translate-y-0.5 text-sm`}>
                  <span className="text-xl">{btn.icon}</span>{btn.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'transactions' && (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-bold text-slate-800 mb-3">Pending ({pendingTx.length})</h2>
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                {pendingTx.length === 0 ? (
                  <p className="text-slate-400 text-center py-10 text-sm">No pending transactions 🎉</p>
                ) : (
                  pendingTx.map(tx => (
                    <div key={tx._id} className="p-4 border-b border-slate-100 last:border-0 flex items-start gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-sm font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-lg">{tx.accountNo}</span>
                          <span className={`text-sm capitalize font-medium ${txTypeColor[tx.type]}`}>{tx.type.replace(/_/g, ' ')}</span>
                          <span className="text-sm font-bold text-slate-800">৳{tx.amount.toLocaleString()}</span>
                        </div>
                        {tx.fullName && <p className="text-xs text-slate-500 mt-1">👤 {tx.fullName}</p>}
                        {tx.phone && <p className="text-xs text-slate-500">📱 {tx.phone}</p>}
                        {tx.description && <p className="text-xs text-slate-400 mt-0.5">{tx.description}</p>}
                        <p className="text-xs text-slate-400 mt-1">{format(new Date(tx.createdAt), 'dd MMM yyyy, hh:mm a')}</p>
                        {tx.proofUrl && <a href={tx.proofUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-500 hover:underline">📎 View Proof</a>}
                      </div>
                      <div className="flex gap-2 flex-shrink-0">
                        <button onClick={() => handleApprove(tx._id)} className="bg-emerald-500 text-white px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-emerald-600 transition">Approve</button>
                        <button onClick={() => setRejectModal(tx._id)} className="bg-red-100 text-red-700 px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-red-200 transition">Reject</button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between flex-wrap gap-3 mb-3">
                <h2 className="text-lg font-bold text-slate-800">All Transactions</h2>
                <div className="flex gap-2 flex-wrap">
                  <select value={txFilter.status} onChange={e => setTxFilter(f => ({ ...f, status: e.target.value }))}
                    className="border border-slate-200 rounded-xl px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-emerald-500">
                    <option value="">All Status</option>
                    <option value="pending">Pending</option>
                    <option value="approved">Approved</option>
                    <option value="rejected">Rejected</option>
                  </select>
                  <select value={txFilter.type} onChange={e => setTxFilter(f => ({ ...f, type: e.target.value }))}
                    className="border border-slate-200 rounded-xl px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-emerald-500">
                    <option value="">All Types</option>
                    <option value="add_money">Add Money</option>
                    <option value="donation">Donation</option>
                    <option value="transfer">Transfer</option>
                    <option value="withdraw">Withdraw</option>
                    <option value="expense">Expense</option>
                    <option value="profit">Profit</option>
                    <option value="loss">Loss</option>
                  </select>
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                {allTx.length === 0 ? (
                  <p className="text-slate-400 text-center py-10 text-sm">No transactions found</p>
                ) : (
                  allTx.map(tx => (
                    <div key={tx._id} className="p-4 border-b border-slate-100 last:border-0 flex items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs text-slate-500 bg-slate-50 px-2 py-0.5 rounded">{tx.accountNo}</span>
                          {tx.fullName && <span className="text-xs text-slate-600">{tx.fullName}</span>}
                          <span className={`text-sm capitalize ${txTypeColor[tx.type]}`}>{tx.type.replace(/_/g, ' ')}</span>
                          <span className="font-bold text-slate-800 text-sm">৳{tx.amount.toLocaleString()}</span>
                        </div>
                        {tx.phone && <p className="text-xs text-slate-400">📱 {tx.phone}</p>}
                        <p className="text-xs text-slate-400">{format(new Date(tx.createdAt), 'dd MMM yyyy')}</p>
                        {tx.proofUrl && <a href={tx.proofUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-500 hover:underline">📎 View Proof</a>}
                      </div>
                      <StatusBadge status={tx.status} />
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'users' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <h2 className="text-xl font-bold text-slate-800">Investors</h2>
              <div className="flex gap-2">
                <input value={searchUser} onChange={e => setSearchUser(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && loadUsers()}
                  placeholder="Search by name, account or email..."
                  className="border border-slate-200 rounded-xl px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-500 w-64" />
                <button onClick={loadUsers} className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-emerald-700 transition">Search</button>
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    <th className="text-left px-4 py-3 font-semibold text-slate-600">Investor</th>
                    <th className="text-left px-4 py-3 font-semibold text-slate-600 hidden md:table-cell">Email</th>
                    <th className="text-right px-4 py-3 font-semibold text-slate-600">Balance</th>
                    <th className="text-center px-4 py-3 font-semibold text-slate-600">Status</th>
                    <th className="text-center px-4 py-3 font-semibold text-slate-600">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.length === 0 ? (
                    <tr><td colSpan={5} className="text-center py-10 text-slate-400 text-sm">No investors found</td></tr>
                  ) : (
                    users.map(user => (
                      <tr key={user._id} className="border-t border-slate-100 hover:bg-slate-50 transition cursor-pointer" onClick={() => openUserDetail(user)}>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-800">{user.fullName}</p>
                          <p className="text-xs font-mono text-slate-400 bg-slate-100 inline-block px-1.5 rounded mt-0.5">{user.accountNo}</p>
                        </td>
                        <td className="px-4 py-3 text-slate-500 hidden md:table-cell text-xs">{user.email}</td>
                        <td className="px-4 py-3 text-right font-bold text-emerald-600">৳{(user.balance || 0).toLocaleString()}</td>
                        <td className="px-4 py-3 text-center" onClick={e => e.stopPropagation()}><StatusBadge status={user.isActive ? 'active' : 'inactive'} /></td>
                        <td className="px-4 py-3 text-center" onClick={e => e.stopPropagation()}>
                          <div className="flex items-center justify-center gap-1.5 flex-wrap">
                            <button onClick={() => handleToggleUser(user.accountNo)} className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 px-2 py-1 rounded-lg transition">{user.isActive ? 'Deactivate' : 'Activate'}</button>
                            <button onClick={() => handleDeleteUser(user.accountNo, user.fullName)} className="text-xs bg-red-100 hover:bg-red-200 text-red-700 px-2 py-1 rounded-lg transition">Delete</button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-slate-400">💡 Click on a row to view investor details, transactions, and report.</p>
          </div>
        )}

        {activeTab === 'monthly-report' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <h2 className="text-xl font-bold text-slate-800">Monthly Report</h2>
              <div className="flex items-center gap-2">
                <select value={reportMonth} onChange={e => setReportMonth(Number(e.target.value))}
                  className="border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-500">
                  {MONTHS.map((m, i) => <option key={i + 1} value={i + 1}>{m}</option>)}
                </select>
                <select value={reportYear} onChange={e => setReportYear(Number(e.target.value))}
                  className="border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-500">
                  {[2023, 2024, 2025, 2026, 2027].map(y => <option key={y} value={y}>{y}</option>)}
                </select>
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              {monthlyReport.length === 0 ? (
                <p className="text-slate-400 text-center py-12 text-sm">No data for selected period</p>
              ) : (
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr>
                      <th className="text-left px-4 py-3 font-semibold text-slate-600">Investor</th>
                      <th className="text-right px-4 py-3 font-semibold text-emerald-600">Profit</th>
                      <th className="text-right px-4 py-3 font-semibold text-red-600">Loss</th>
                      <th className="text-right px-4 py-3 font-semibold text-slate-700">Net</th>
                    </tr>
                  </thead>
                  <tbody>
                    {monthlyReport.map((r, i) => (
                      <tr key={i} className="border-t border-slate-100 hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-800">{r.fullName}</p>
                          <p className="text-xs font-mono text-slate-400">{r.accountNo}</p>
                        </td>
                        <td className="px-4 py-3 text-right text-emerald-600 font-medium">৳{r.profit.toLocaleString()}</td>
                        <td className="px-4 py-3 text-right text-red-600 font-medium">৳{r.loss.toLocaleString()}</td>
                        <td className={`px-4 py-3 text-right font-bold ${r.net >= 0 ? 'text-emerald-600' : 'text-orange-600'}`}>{r.net >= 0 ? '+' : ''}৳{r.net.toLocaleString()}</td>
                      </tr>
                    ))}
                    <tr className="border-t-2 border-slate-300 bg-slate-50 font-bold">
                      <td className="px-4 py-3 text-slate-700">Total</td>
                      <td className="px-4 py-3 text-right text-emerald-700">৳{monthlyReport.reduce((s, r) => s + r.profit, 0).toLocaleString()}</td>
                      <td className="px-4 py-3 text-right text-red-700">৳{monthlyReport.reduce((s, r) => s + r.loss, 0).toLocaleString()}</td>
                      <td className={`px-4 py-3 text-right ${monthlyReport.reduce((s, r) => s + r.net, 0) >= 0 ? 'text-emerald-700' : 'text-orange-700'}`}>
                        ৳{monthlyReport.reduce((s, r) => s + r.net, 0).toLocaleString()}
                      </td>
                    </tr>
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {activeTab === 'profit-loss' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-800">Profit / Loss</h2>
              <button onClick={() => setPlModal(true)} className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-emerald-700 transition">+ Apply P/L</button>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              {plHistory.length === 0 ? (
                <div className="text-center py-16 text-slate-400">
                  <p className="text-4xl mb-3">📈</p>
                  <p className="text-sm">No profit/loss entries yet.</p>
                </div>
              ) : (
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr>
                      <th className="text-left px-4 py-3 font-semibold text-slate-600">Account</th>
                      <th className="text-left px-4 py-3 font-semibold text-slate-600">Type</th>
                      <th className="text-right px-4 py-3 font-semibold text-slate-600">Amount</th>
                      <th className="text-left px-4 py-3 font-semibold text-slate-600 hidden md:table-cell">Description</th>
                      <th className="text-left px-4 py-3 font-semibold text-slate-600">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {plHistory.map(r => (
                      <tr key={r._id} className="border-t border-slate-100 hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <p className="font-mono text-xs text-slate-600 bg-slate-100 inline-block px-2 py-0.5 rounded">{r.accountNo}</p>
                          {r.fullName && <p className="text-xs text-slate-500 mt-0.5">{r.fullName}</p>}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`text-xs px-2 py-1 rounded-full font-medium ${r.type === 'profit' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                            {r.type === 'profit' ? '📈' : '📉'} {r.type}
                          </span>
                        </td>
                        <td className={`px-4 py-3 text-right font-bold ${r.type === 'profit' ? 'text-emerald-600' : 'text-red-600'}`}>৳{r.amount.toLocaleString()}</td>
                        <td className="px-4 py-3 text-slate-500 text-xs hidden md:table-cell">{r.description || '—'}</td>
                        <td className="px-4 py-3 text-xs text-slate-400">{format(new Date(r.createdAt), 'dd MMM yyyy')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {activeTab === 'expenses' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <h2 className="text-xl font-bold text-slate-800">Expense Management</h2>
              <div className="flex gap-2 flex-wrap">
                <select value={expenseFilter.status} onChange={e => setExpenseFilter(f => ({ ...f, status: e.target.value }))}
                  className="border border-slate-200 rounded-xl px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-emerald-500">
                  <option value="">All Status</option>
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </select>
                <select value={expenseFilter.month} onChange={e => setExpenseFilter(f => ({ ...f, month: e.target.value }))}
                  className="border border-slate-200 rounded-xl px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-emerald-500">
                  <option value="">All Months</option>
                  {MONTHS_SHORT.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
                </select>
                <select value={expenseFilter.year} onChange={e => setExpenseFilter(f => ({ ...f, year: e.target.value }))}
                  className="border border-slate-200 rounded-xl px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-emerald-500">
                  <option value="">All Years</option>
                  {[2024, 2025, 2026, 2027].map(y => <option key={y} value={y}>{y}</option>)}
                </select>
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              {expenses.length === 0 ? (
                <div className="text-center py-16 text-slate-400"><p className="text-4xl mb-3">🧾</p><p className="text-sm">No expense requests</p></div>
              ) : (
                expenses.map(exp => (
                  <div key={exp._id} className="p-4 border-b border-slate-100 last:border-0 flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-orange-50 flex items-center justify-center text-xl flex-shrink-0">
                      {CATEGORY_ICONS[exp.category] || '📦'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-sm font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-lg">{exp.accountNo}</span>
                        {exp.user?.fullName && <span className="text-xs text-slate-500">{exp.user.fullName}</span>}
                        {exp.category && <span className="text-xs bg-orange-100 text-orange-700 px-2 py-0.5 rounded-full capitalize">{exp.category}</span>}
                        <span className="font-bold text-slate-800 text-sm">৳{exp.amount?.toLocaleString()}</span>
                      </div>
                      {exp.description && <p className="text-sm text-slate-600 mt-1">{exp.description}</p>}
                      {exp.month && <p className="text-xs text-slate-400 mt-1">📅 {MONTHS_SHORT[(exp.month || 1) - 1]} {exp.year}</p>}
                      <p className="text-xs text-slate-400 mt-1">{format(new Date(exp.createdAt), 'dd MMM yyyy')}</p>
                      {exp.status === 'rejected' && exp.rejectionReason && <p className="text-xs text-red-500 mt-1">Reason: {exp.rejectionReason}</p>}
                    </div>
                    <div className="flex-shrink-0 flex items-center gap-2">
                      <StatusBadge status={exp.status || 'pending'} />
                      {(!exp.status || exp.status === 'pending') && (
                        <div className="flex gap-2">
                          <button onClick={() => handleApproveExpense(exp._id)} className="bg-emerald-500 text-white px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-emerald-600 transition">Approve</button>
                          <button onClick={() => setExpRejectModal(exp._id)} className="bg-red-100 text-red-700 px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-red-200 transition">Reject</button>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === 'donations' && (
          <div className="space-y-4">
            <h2 className="text-xl font-bold text-slate-800">Total Donations</h2>
            <div className="bg-gradient-to-r from-blue-600 to-blue-700 rounded-2xl p-6 text-white flex items-center justify-between">
              <div>
                <p className="text-[#e6cf98]/80 text-sm font-medium mb-1">Total Donations Collected</p>
                <p className="text-4xl font-bold">৳{donationData.total.toLocaleString()}</p>
                <p className="text-blue-200 text-xs mt-2">{donationData.list.length} approved donation{donationData.list.length !== 1 ? 's' : ''}</p>
              </div>
              <span className="text-6xl opacity-30">💝</span>
            </div>
            {donationData.list.length > 0 && (() => {
              const byAccount = {};
              donationData.list.forEach(d => {
                if (!byAccount[d.accountNo]) byAccount[d.accountNo] = { accountNo: d.accountNo, total: 0, count: 0 };
                byAccount[d.accountNo].total += d.amount;
                byAccount[d.accountNo].count += 1;
              });
              const sorted = Object.values(byAccount).sort((a, b) => b.total - a.total);
              return (
                <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 bg-slate-50">
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Donor Summary</p>
                  </div>
                  {sorted.map((d, i) => (
                    <div key={d.accountNo} className="p-4 border-b border-slate-100 last:border-0 flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 ${i === 0 ? 'bg-yellow-100 text-yellow-700' : i === 1 ? 'bg-slate-100 text-slate-600' : 'bg-orange-50 text-orange-600'}`}>
                        {i + 1}
                      </div>
                      <div className="flex-1">
                        <p className="font-mono text-sm font-semibold text-slate-700">{d.accountNo}</p>
                        <p className="text-xs text-slate-400">{d.count} donation{d.count !== 1 ? 's' : ''}</p>
                      </div>
                      <p className="font-bold text-blue-600 text-sm">৳{d.total.toLocaleString()}</p>
                    </div>
                  ))}
                </div>
              );
            })()}
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 bg-slate-50">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">All Donation Transactions</p>
              </div>
              {donationData.list.length === 0 ? (
                <div className="text-center py-12 text-slate-400"><p className="text-4xl mb-3">💝</p><p className="text-sm">No donations yet</p></div>
              ) : (
                donationData.list.map(d => (
                  <div key={d._id} className="p-4 border-b border-slate-100 last:border-0 flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs text-slate-500 bg-slate-50 px-2 py-0.5 rounded">{d.accountNo}</span>
                        <span className="font-bold text-blue-600 text-sm">৳{d.amount.toLocaleString()}</span>
                      </div>
                      {d.description && <p className="text-xs text-slate-400 mt-0.5">{d.description}</p>}
                      <p className="text-xs text-slate-400 mt-1">{format(new Date(d.createdAt), 'dd MMM yyyy, hh:mm a')}</p>
                    </div>
                    <StatusBadge status={d.status} />
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === 'notifications' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-800">Notifications</h2>
              <button onClick={() => setNotifModal(true)} className="bg-blue-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-blue-700 transition">+ Send Notification</button>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-400">
              <p className="text-4xl mb-3">🔔</p>
              <p className="text-sm">Send targeted notifications to specific investors or broadcast to all.</p>
              <p className="text-xs mt-1">Investors receive both in-app and email notifications.</p>
            </div>
          </div>
        )}

        {activeTab === 'messaging' && (
          <MessagingPanel
            viewerType="admin"
            viewerId={admin.email}
            viewerName={admin.name}
            token={token}
            staffDirectory={staffDirectory}
            userDirectory={allUsers}
          />
        )}

        {activeTab === 'feedback' && (
          <div className="space-y-4">
            <h2 className="text-xl font-bold text-slate-800">Investor Feedback</h2>
            <div className="space-y-3">
              {feedbacks.length === 0 ? (
                <p className="text-slate-400 text-center py-12 text-sm">No feedback yet</p>
              ) : (
                feedbacks.map(fb => (
                  <div key={fb._id} className="bg-white rounded-2xl border border-slate-200 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <p className="text-xs font-mono text-slate-400 mb-1 bg-slate-50 inline-block px-2 py-0.5 rounded">{fb.accountNo}</p>
                        <p className="text-sm text-slate-700">{fb.message}</p>
                        <p className="text-xs text-slate-400 mt-1">{format(new Date(fb.createdAt), 'dd MMM yyyy')}</p>
                      </div>
                      {!fb.reply && (
                        <button onClick={() => { setFeedbackReplyModal(fb); setReplyText(''); }}
                          className="text-sm bg-blue-100 text-blue-700 hover:bg-blue-200 px-3 py-1.5 rounded-lg flex-shrink-0 transition">Reply</button>
                      )}
                    </div>
                    {fb.reply && (
                      <div className="mt-3 bg-emerald-50 border border-emerald-100 rounded-xl p-3">
                        <p className="text-xs font-semibold text-emerald-700 mb-1">Your Reply:</p>
                        <p className="text-sm text-emerald-800">{fb.reply}</p>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === 'notes' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-800">Admin Notes</h2>
              <button onClick={() => openNoteModal()} className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-emerald-700 transition">+ New Note</button>
            </div>
            {adminNotes.length === 0 ? (
              <div className="text-center py-16 text-slate-400"><p className="text-4xl mb-3">📝</p><p className="text-sm">No notes yet. Create your first note!</p></div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {adminNotes.map(note => (
                  <div key={note._id} className="bg-white rounded-2xl border border-slate-200 p-4 hover:shadow-md transition">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <h3 className="font-semibold text-slate-800 line-clamp-1 text-sm">{note.title}</h3>
                      <div className="flex gap-1 flex-shrink-0">
                        <button onClick={() => openNoteModal(note)} className="text-slate-400 hover:text-blue-600 transition">✏️</button>
                        <button onClick={() => handleDeleteNote(note._id)} className="text-slate-400 hover:text-red-600 transition">🗑️</button>
                      </div>
                    </div>
                    <p className="text-sm text-slate-600 line-clamp-3">{note.content}</p>
                    {note.reminderAt && <p className="text-xs text-amber-600 mt-2 bg-amber-50 px-2 py-1 rounded-lg">⏰ {format(new Date(note.reminderAt), 'dd MMM yyyy, hh:mm a')}</p>}
                    <p className="text-xs text-slate-400 mt-2">{format(new Date(note.updatedAt), 'dd MMM yyyy')}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'todos' && (
          <div className="space-y-4">
            <h2 className="text-xl font-bold text-slate-800">Admin Todo List</h2>
            <form onSubmit={handleAddTodo} className="bg-white rounded-2xl border border-slate-200 p-4 flex gap-3 flex-wrap">
              <input value={newTodo} onChange={e => setNewTodo(e.target.value)} placeholder="Add a new task..."
                className="flex-1 min-w-48 border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-500" />
              <select value={todoPriority} onChange={e => setTodoPriority(e.target.value)}
                className="border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-500">
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
              <button type="submit" className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-emerald-700 transition">Add</button>
            </form>
            <div className="space-y-2">
              {adminTodos.length === 0 ? (
                <div className="text-center py-12 text-slate-400"><p className="text-4xl mb-2">✅</p><p className="text-sm">No tasks yet</p></div>
              ) : (
                adminTodos.map(todo => (
                  <div key={todo._id} className={`bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3 ${todo.completed ? 'opacity-60' : ''}`}>
                    <button onClick={() => toggleTodo(todo)}
                      className={`w-6 h-6 rounded-full border-2 flex-shrink-0 flex items-center justify-center transition ${todo.completed ? 'bg-emerald-500 border-emerald-500 text-white text-xs' : 'border-slate-300 hover:border-emerald-400'}`}>
                      {todo.completed && '✓'}
                    </button>
                    {editTodo === todo._id ? (
                      <div className="flex-1 flex gap-2">
                        <input value={editTodoText} onChange={e => setEditTodoText(e.target.value)}
                          onKeyDown={e => { if (e.key === 'Enter') saveEditTodo(todo); if (e.key === 'Escape') setEditTodo(null); }}
                          className="flex-1 border border-emerald-300 rounded-lg px-2 py-1 text-sm outline-none focus:ring-2 focus:ring-emerald-500" autoFocus />
                        <button onClick={() => saveEditTodo(todo)} className="text-xs bg-emerald-600 text-white px-2 py-1 rounded-lg hover:bg-emerald-700">Save</button>
                        <button onClick={() => setEditTodo(null)} className="text-xs bg-slate-100 text-slate-600 px-2 py-1 rounded-lg hover:bg-slate-200">Cancel</button>
                      </div>
                    ) : (
                      <p className={`flex-1 text-sm font-medium ${todo.completed ? 'line-through text-slate-400' : 'text-slate-800'}`}>{todo.task}</p>
                    )}
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium border ${priorityColor[todo.priority]}`}>{todo.priority}</span>
                    {editTodo !== todo._id && (
                      <button onClick={() => startEditTodo(todo)} className="text-slate-300 hover:text-blue-500 transition">✏️</button>
                    )}
                    <button onClick={() => handleDeleteTodo(todo._id)} className="text-slate-300 hover:text-red-500 transition">🗑️</button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === 'accountants' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-800">Accountant Management</h2>
              <button onClick={() => setAccountantModal(true)} className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-emerald-700 transition">+ Add Accountant</button>
            </div>
            <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 text-sm text-blue-700">
              ℹ️ Accountants login at <strong>/accountant/login</strong>. Credentials are emailed automatically.
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              {accountants.length === 0 ? (
                <p className="text-slate-400 text-center py-12 text-sm">No accountants yet</p>
              ) : (
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr>
                      <th className="text-left px-4 py-3 font-semibold text-slate-600">Name</th>
                      <th className="text-left px-4 py-3 font-semibold text-slate-600">Email</th>
                      <th className="text-center px-4 py-3 font-semibold text-slate-600">Status</th>
                      <th className="text-center px-4 py-3 font-semibold text-slate-600">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {accountants.map(acc => (
                      <tr key={acc._id} className="border-t border-slate-100 hover:bg-slate-50 transition">
                        <td className="px-4 py-3 font-semibold text-slate-800">{acc.name}</td>
                        <td className="px-4 py-3 text-slate-500">{acc.email}</td>
                        <td className="px-4 py-3 text-center"><StatusBadge status={acc.isActive ? 'active' : 'inactive'} /></td>
                        <td className="px-4 py-3 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <button onClick={() => openPermissions(acc)}
                              className="text-xs bg-indigo-100 hover:bg-indigo-200 text-indigo-700 px-2 py-1 rounded-lg transition">Permissions</button>
                            <button onClick={() => toggleAccountantStatus(acc._id).then(() => { toast.success('Updated'); loadAccountants(); }).catch(() => toast.error('Failed'))}
                              className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 px-2 py-1 rounded-lg transition">{acc.isActive ? 'Deactivate' : 'Activate'}</button>
                            <button onClick={() => { if (window.confirm(`Delete accountant ${acc.name}?`)) { deleteAccountant(acc._id).then(() => { toast.success('Deleted'); loadAccountants(); }).catch(() => toast.error('Failed')); } }}
                              className="text-xs bg-red-100 hover:bg-red-200 text-red-700 px-2 py-1 rounded-lg transition">Delete</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {activeTab === 'paymentSettings' && (
          <div className="space-y-4 max-w-2xl">
            <div>
              <h2 className="text-xl font-bold text-slate-800">Payment Settings</h2>
              <p className="text-sm text-slate-500">Choose how investors add money and donate.</p>
            </div>
            <form onSubmit={handleSavePaymentSettings} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <h3 className="font-semibold text-slate-700 text-sm">Payment Gateway</h3>
              <p className="text-xs text-slate-500">
                By default, Add Money requests are manual (user submits proof, you approve). Connect your own SSLCommerz merchant account to accept real online payments instead — approval then happens automatically once SSLCommerz confirms payment.
              </p>
              <div>
                <label className="text-sm font-medium text-slate-700 block mb-1">Provider</label>
                <select value={paymentForm.paymentProvider} onChange={e => setPaymentForm({ ...paymentForm, paymentProvider: e.target.value })}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500">
                  <option value="manual">Manual (proof upload + approval)</option>
                  <option value="sslcommerz">SSLCommerz (bKash, cards, bank — real payments)</option>
                </select>
              </div>
              {paymentForm.paymentProvider === 'sslcommerz' && (
                <>
                  <div>
                    <label className="text-sm font-medium text-slate-700 block mb-1">Store ID</label>
                    <input value={paymentForm.sslcommerzStoreId} onChange={e => setPaymentForm({ ...paymentForm, sslcommerzStoreId: e.target.value })}
                      className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500" />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-slate-700 block mb-1">
                      Store Password {paymentSettings?.sslcommerzStorePasswordSet && <span className="text-emerald-600 font-normal">(already set — leave blank to keep it)</span>}
                    </label>
                    <input type="password" value={paymentForm.sslcommerzStorePassword} onChange={e => setPaymentForm({ ...paymentForm, sslcommerzStorePassword: e.target.value })}
                      placeholder={paymentSettings?.sslcommerzStorePasswordSet ? '••••••••' : ''}
                      className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500" />
                  </div>
                  <label className="flex items-center gap-2 text-sm text-slate-700">
                    <input type="checkbox" checked={paymentForm.sslcommerzSandbox} onChange={e => setPaymentForm({ ...paymentForm, sslcommerzSandbox: e.target.checked })} className="w-4 h-4 accent-emerald-600" />
                    Sandbox / test mode (turn off to accept real live payments)
                  </label>
                  <div className="bg-amber-50 border border-amber-200 rounded-xl px-3 py-2.5 text-xs text-amber-700">
                    ⚠️ Get store credentials from your SSLCommerz merchant panel. Keep sandbox mode on until you've tested a full payment.
                  </div>
                </>
              )}
              <button type="submit" disabled={paymentSaving}
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-xl text-sm font-medium transition disabled:opacity-50">
                {paymentSaving ? 'Saving...' : 'Save Payment Settings'}
              </button>
            </form>
          </div>
        )}
      </div>

      {rejectModal && (
        <Modal onClose={() => setRejectModal(null)}>
          <h3 className="text-lg font-bold text-slate-800 mb-4">Reject Transaction</h3>
          <textarea value={rejectReason} onChange={e => setRejectReason(e.target.value)} placeholder="Reason (optional)..." rows={3}
            className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-red-500 resize-none" />
          <div className="flex gap-3 mt-4">
            <button onClick={() => setRejectModal(null)} className="flex-1 border border-slate-200 text-slate-700 py-2.5 rounded-xl hover:bg-slate-50 text-sm transition">Cancel</button>
            <button onClick={handleReject} className="flex-1 bg-red-600 text-white py-2.5 rounded-xl font-medium hover:bg-red-700 text-sm transition">Reject</button>
          </div>
        </Modal>
      )}

      {expRejectModal && (
        <Modal onClose={() => setExpRejectModal(null)}>
          <h3 className="text-lg font-bold text-slate-800 mb-4">Reject Expense</h3>
          <textarea value={expRejectReason} onChange={e => setExpRejectReason(e.target.value)} placeholder="Reason (optional)..." rows={3}
            className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-red-500 resize-none" />
          <div className="flex gap-3 mt-4">
            <button onClick={() => setExpRejectModal(null)} className="flex-1 border border-slate-200 text-slate-700 py-2.5 rounded-xl hover:bg-slate-50 text-sm transition">Cancel</button>
            <button onClick={handleRejectExpense} className="flex-1 bg-red-600 text-white py-2.5 rounded-xl font-medium hover:bg-red-700 text-sm transition">Reject</button>
          </div>
        </Modal>
      )}

      {plModal && (
        <Modal onClose={() => { if (!plLoading) setPlModal(false); }}>
          <h3 className="text-lg font-bold text-slate-800 mb-4">Apply Profit / Loss</h3>
          <form onSubmit={handleProfitLoss} className="space-y-4">
            <div>
              <label className="text-sm font-medium text-slate-700 block mb-1">Account Number *</label>
              <input value={plData.accountNo} onChange={e => setPlData({ ...plData, accountNo: e.target.value })}
                placeholder="e.g. 0001" className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500 font-mono" required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium text-slate-700 block mb-1">Type *</label>
                <select value={plData.type} onChange={e => setPlData({ ...plData, type: e.target.value })}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500">
                  <option value="profit">📈 Profit</option>
                  <option value="loss">📉 Loss</option>
                </select>
              </div>
              <div>
                <label className="text-sm font-medium text-slate-700 block mb-1">Amount (৳) *</label>
                <input type="number" value={plData.amount} onChange={e => setPlData({ ...plData, amount: e.target.value })}
                  placeholder="0" min="1" className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500" required />
              </div>
            </div>
            <input value={plData.description} onChange={e => setPlData({ ...plData, description: e.target.value })}
              placeholder="Description (optional)..." className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500" />
            <div className="flex gap-3">
              <button type="button" onClick={() => setPlModal(false)} disabled={plLoading} className="flex-1 border border-slate-200 text-slate-700 py-2.5 rounded-xl hover:bg-slate-50 text-sm transition disabled:opacity-50 disabled:cursor-not-allowed">Cancel</button>
              <button type="submit" disabled={plLoading} className="flex-1 bg-emerald-600 text-white py-2.5 rounded-xl font-medium hover:bg-emerald-700 text-sm transition disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2">
                {plLoading && <span className="animate-spin rounded-full h-4 w-4 border-2 border-white/40 border-t-white" />}
                {plLoading ? 'Applying...' : 'Apply'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {notifModal && (
        <Modal onClose={() => setNotifModal(false)}>
          <h3 className="text-lg font-bold text-slate-800 mb-4">Send Notification</h3>
          <form onSubmit={handleNotification} className="space-y-4">
            <select value={notifData.sendTo} onChange={e => setNotifData({ ...notifData, sendTo: e.target.value })}
              className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500">
              <option value="all">📢 All Investors</option>
              <option value="specific">👤 Specific Investor</option>
            </select>
            {notifData.sendTo === 'specific' && (
              <input value={notifData.specificAccount} onChange={e => setNotifData({ ...notifData, specificAccount: e.target.value })}
                placeholder="Account number..." className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500 font-mono" />
            )}
            <input value={notifData.title} onChange={e => setNotifData({ ...notifData, title: e.target.value })}
              placeholder="Notification title" className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500" required />
            <textarea value={notifData.message} onChange={e => setNotifData({ ...notifData, message: e.target.value })}
              placeholder="Message..." rows={3} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500 resize-none" required />
            <div className="flex gap-3">
              <button type="button" onClick={() => setNotifModal(false)} className="flex-1 border border-slate-200 text-slate-700 py-2.5 rounded-xl hover:bg-slate-50 text-sm transition">Cancel</button>
              <button type="submit" className="flex-1 bg-blue-600 text-white py-2.5 rounded-xl font-medium hover:bg-blue-700 text-sm transition">Send</button>
            </div>
          </form>
        </Modal>
      )}

      {feedbackReplyModal && (
        <Modal onClose={() => setFeedbackReplyModal(null)}>
          <h3 className="text-lg font-bold text-slate-800 mb-2">Reply to Feedback</h3>
          <p className="text-sm text-slate-600 bg-slate-50 rounded-xl p-3 mb-4">{feedbackReplyModal.message}</p>
          <textarea value={replyText} onChange={e => setReplyText(e.target.value)} placeholder="Write your reply..." rows={4}
            className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-emerald-500 resize-none" />
          <div className="flex gap-3 mt-4">
            <button onClick={() => setFeedbackReplyModal(null)} className="flex-1 border border-slate-200 text-slate-700 py-2.5 rounded-xl hover:bg-slate-50 text-sm transition">Cancel</button>
            <button onClick={handleFeedbackReply} className="flex-1 bg-emerald-600 text-white py-2.5 rounded-xl font-medium hover:bg-emerald-700 text-sm transition">Send Reply</button>
          </div>
        </Modal>
      )}

      {accountantModal && (
        <Modal onClose={() => setAccountantModal(false)}>
          <h3 className="text-lg font-bold text-slate-800 mb-4">Add New Accountant</h3>
          <form onSubmit={handleCreateAccountant} className="space-y-4">
            <input value={newAccountant.name} onChange={e => setNewAccountant({ ...newAccountant, name: e.target.value })}
              placeholder="Full Name" className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500" required />
            <input type="email" value={newAccountant.email} onChange={e => setNewAccountant({ ...newAccountant, email: e.target.value })}
              placeholder="Email Address" className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500" required />
            <div>
              <input type="password" value={newAccountant.password} onChange={e => setNewAccountant({ ...newAccountant, password: e.target.value })}
                placeholder="Password (8+ chars, uppercase, number, special)" className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500" required />
              <p className="text-xs text-slate-400 mt-1">Must be 8+ chars with uppercase, lowercase, number, and special character</p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-700 mb-2">Permissions</p>
              <div className="grid grid-cols-2 gap-2">
                {PERMISSION_KEYS.map(({ key, label }) => (
                  <label key={key} className="flex items-center gap-2 text-sm text-slate-600 border border-slate-100 rounded-lg px-3 py-2">
                    <input type="checkbox" checked={newAccountant.permissions[key] !== false}
                      onChange={e => setNewAccountant({ ...newAccountant, permissions: { ...newAccountant.permissions, [key]: e.target.checked } })}
                      className="w-4 h-4 accent-emerald-600" />
                    {label}
                  </label>
                ))}
              </div>
            </div>
            <div className="bg-blue-50 border border-blue-200 rounded-xl px-3 py-2.5 text-xs text-blue-700">
              ℹ️ Login credentials will be emailed automatically. They log in at <strong>/accountant/login</strong>.
            </div>
            <div className="flex gap-3">
              <button type="button" onClick={() => setAccountantModal(false)} className="flex-1 border border-slate-200 text-slate-700 py-2.5 rounded-xl hover:bg-slate-50 text-sm transition">Cancel</button>
              <button type="submit" className="flex-1 bg-emerald-600 text-white py-2.5 rounded-xl font-medium hover:bg-emerald-700 text-sm transition">Create</button>
            </div>
          </form>
        </Modal>
      )}

      {permModal && (
        <Modal onClose={() => setPermModal(null)}>
          <h3 className="text-lg font-bold text-slate-800 mb-1">Permissions — {permModal.name}</h3>
          <p className="text-xs text-slate-400 mb-4">Controls which sections this accountant can access.</p>
          <form onSubmit={handleSavePermissions} className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              {PERMISSION_KEYS.map(({ key, label }) => (
                <label key={key} className="flex items-center gap-2 text-sm text-slate-600 border border-slate-100 rounded-lg px-3 py-2">
                  <input type="checkbox" checked={permForm[key] !== false}
                    onChange={e => setPermForm({ ...permForm, [key]: e.target.checked })}
                    className="w-4 h-4 accent-emerald-600" />
                  {label}
                </label>
              ))}
            </div>
            <div className="flex gap-3">
              <button type="button" onClick={() => setPermModal(null)} className="flex-1 border border-slate-200 text-slate-700 py-2.5 rounded-xl hover:bg-slate-50 text-sm transition">Cancel</button>
              <button type="submit" className="flex-1 bg-emerald-600 text-white py-2.5 rounded-xl font-medium hover:bg-emerald-700 text-sm transition">Save</button>
            </div>
          </form>
        </Modal>
      )}

      {settingsModal && (
        <Modal onClose={() => setSettingsModal(false)}>
          <h3 className="text-lg font-bold text-slate-800 mb-4">⚙️ Admin Settings</h3>
          <form onSubmit={handleSaveSettings} className="space-y-4">
            <div>
              <label className="text-sm font-medium text-slate-700 block mb-1">Display Name</label>
              <input value={settingsData.name} onChange={e => setSettingsData({ ...settingsData, name: e.target.value })}
                placeholder="Your name" className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500" required />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 block mb-1">Email Address</label>
              <input type="email" value={settingsData.email} onChange={e => setSettingsData({ ...settingsData, email: e.target.value })}
                placeholder="admin@email.com" className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500" required />
            </div>
            <div className="border-t border-slate-100 pt-4">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Change Password (optional)</p>
              <div className="space-y-3">
                <input type="password" value={settingsData.currentPassword} onChange={e => setSettingsData({ ...settingsData, currentPassword: e.target.value })}
                  placeholder="Current password" className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500" />
                <input type="password" value={settingsData.newPassword} onChange={e => setSettingsData({ ...settingsData, newPassword: e.target.value })}
                  placeholder="New password" className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500" />
                <input type="password" value={settingsData.confirmPassword} onChange={e => setSettingsData({ ...settingsData, confirmPassword: e.target.value })}
                  placeholder="Confirm new password" className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500" />
                {settingsData.newPassword && settingsData.confirmPassword && (
                  <p className={`text-xs ${settingsData.newPassword === settingsData.confirmPassword ? 'text-emerald-600' : 'text-red-500'}`}>
                    {settingsData.newPassword === settingsData.confirmPassword ? '✓ Passwords match' : '✗ Passwords do not match'}
                  </p>
                )}
              </div>
            </div>
            <div className="flex gap-3">
              <button type="button" onClick={() => setSettingsModal(false)} className="flex-1 border border-slate-200 text-slate-700 py-2.5 rounded-xl hover:bg-slate-50 text-sm transition">Cancel</button>
              <button type="submit" disabled={settingsLoading} className="flex-1 bg-emerald-600 text-white py-2.5 rounded-xl font-medium hover:bg-emerald-700 text-sm transition disabled:opacity-50">
                {settingsLoading ? 'Saving...' : 'Save Settings'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {noteModal && (
        <Modal onClose={() => setNoteModal(false)}>
          <h3 className="text-lg font-bold text-slate-800 mb-4">{editNote ? 'Edit Note' : 'New Note'}</h3>
          <div className="space-y-4">
            <input value={noteTitle} onChange={e => setNoteTitle(e.target.value)} placeholder="Note title..."
              className="w-full border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-emerald-500 font-medium text-sm" />
            <textarea value={noteContent} onChange={e => setNoteContent(e.target.value)} placeholder="Note content..." rows={5}
              className="w-full border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-emerald-500 resize-none text-sm" />
            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">⏰ Email Reminder (optional)</label>
              <input type="datetime-local" value={noteReminder} onChange={e => setNoteReminder(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-amber-500" />
            </div>
            <div className="flex gap-3">
              <button onClick={() => setNoteModal(false)} className="flex-1 border border-slate-200 text-slate-700 py-2.5 rounded-xl hover:bg-slate-50 text-sm transition">Cancel</button>
              <button onClick={saveNote} className="flex-1 bg-emerald-600 text-white py-2.5 rounded-xl font-medium hover:bg-emerald-700 text-sm transition">{editNote ? 'Update' : 'Save'}</button>
            </div>
          </div>
        </Modal>
      )}

      {userDetailModal && (
        <Modal onClose={() => setUserDetailModal(null)} wide>
          <div className="flex items-start justify-between mb-4">
            <div>
              <h3 className="text-lg font-bold text-slate-800">{userDetailModal.fullName}</h3>
              <p className="text-xs font-mono text-slate-400 bg-slate-100 inline-block px-2 py-0.5 rounded mt-1">{userDetailModal.accountNo}</p>
            </div>
            <StatusBadge status={userDetailModal.isActive ? 'active' : 'inactive'} />
          </div>
          <div className="flex gap-1 border-b border-slate-200 mb-4 overflow-x-auto">
            {['overview', 'transactions', 'report'].map(t => (
              <button key={t} onClick={() => setUserDetailTab(t)}
                className={`px-4 py-2 text-xs font-medium capitalize whitespace-nowrap border-b-2 -mb-px transition ${userDetailTab === t ? 'border-emerald-600 text-emerald-700' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>
                {t}
              </button>
            ))}
          </div>
          {userDetailLoading ? (
            <div className="flex items-center justify-center py-10"><div className="animate-spin rounded-full h-8 w-8 border-4 border-emerald-200 border-t-emerald-600" /></div>
          ) : (
            <>
              {userDetailTab === 'overview' && (
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { label: 'Email', value: userDetailModal.email },
                    { label: 'Phone', value: userDetailModal.phone || '—' },
                    { label: 'Balance', value: `৳${(userDetailModal.balance || 0).toLocaleString()}` },
                    { label: 'Joined', value: userDetailModal.createdAt ? format(new Date(userDetailModal.createdAt), 'dd MMM yyyy') : '—' },
                  ].map((item, i) => (
                    <div key={i} className="bg-slate-50 rounded-xl p-3">
                      <p className="text-xs text-slate-500 font-medium">{item.label}</p>
                      <p className="text-sm font-semibold text-slate-800 mt-0.5">{item.value}</p>
                    </div>
                  ))}
                  <div className="col-span-2 flex gap-2 pt-2">
                    <button onClick={() => handleToggleUser(userDetailModal.accountNo)}
                      className="flex-1 text-sm bg-slate-100 hover:bg-slate-200 text-slate-700 py-2 rounded-xl transition">
                      {userDetailModal.isActive ? 'Deactivate Account' : 'Activate Account'}
                    </button>
                  </div>
                </div>
              )}
              {userDetailTab === 'transactions' && (
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {userTx.length === 0 ? (
                    <p className="text-slate-400 text-center py-8 text-sm">No transactions</p>
                  ) : (
                    userTx.map(tx => (
                      <div key={tx._id} className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`text-sm capitalize ${txTypeColor[tx.type]}`}>{tx.type.replace(/_/g, ' ')}</span>
                            <span className="font-bold text-slate-800 text-sm">৳{tx.amount.toLocaleString()}</span>
                          </div>
                          <p className="text-xs text-slate-400">{format(new Date(tx.createdAt), 'dd MMM yyyy')}</p>
                        </div>
                        <StatusBadge status={tx.status} />
                      </div>
                    ))
                  )}
                </div>
              )}
              {userDetailTab === 'report' && (
                <div className="max-h-72 overflow-y-auto">
                  {(!userReport || userReport.length === 0) ? (
                    <p className="text-slate-400 text-center py-8 text-sm">No report data</p>
                  ) : (
                    <table className="w-full text-sm">
                      <thead className="bg-slate-50">
                        <tr>
                          <th className="text-left px-3 py-2 text-xs font-semibold text-slate-600">Month</th>
                          <th className="text-right px-3 py-2 text-xs font-semibold text-emerald-600">Profit</th>
                          <th className="text-right px-3 py-2 text-xs font-semibold text-red-600">Loss</th>
                          <th className="text-right px-3 py-2 text-xs font-semibold text-slate-700">Net</th>
                        </tr>
                      </thead>
                      <tbody>
                        {userReport.map((r, i) => (
                          <tr key={i} className="border-t border-slate-100">
                            <td className="px-3 py-2 text-xs text-slate-600">{MONTHS[(r.month || 1) - 1]} {r.year}</td>
                            <td className="px-3 py-2 text-right text-xs text-emerald-600 font-medium">৳{(r.profit || 0).toLocaleString()}</td>
                            <td className="px-3 py-2 text-right text-xs text-red-600 font-medium">৳{(r.loss || 0).toLocaleString()}</td>
                            <td className={`px-3 py-2 text-right text-xs font-bold ${(r.net || 0) >= 0 ? 'text-emerald-600' : 'text-orange-600'}`}>
                              {(r.net || 0) >= 0 ? '+' : ''}৳{(r.net || 0).toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}
            </>
          )}
        </Modal>
      )}
    </div>
  );
}
