import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getUserProfile, getUserTransactions, getUserNotifications,
  markAllNotificationsRead, submitFeedback, getUserFeedback,
  addMoney, donateMoney, transferMoney, withdrawMoney,
  uploadPaymentProof, getNotes, createNote, updateNote, deleteNote,
  getTodos, createTodo, updateTodo, deleteTodo, getMonthlyPL,
  getUserMessages, sendUserMessage,
  getGroupMessages, sendGroupMessage,
  submitExpense, getUserExpenses, getUserDashboard,
  getUserAdmins, getUserAccountants,
  getUserUnreadMessageCount,
} from '../services/userApi';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend, BarChart, Bar, PieChart, Pie, Cell,
} from 'recharts';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import MessagingPanel from "./MessagingPanel";
import Logo from '../components/Logo';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const BD_PHONE_REGEX = /^(?:\+8801|01)[3-9]\d{8}$/;

const EXPENSE_CATEGORIES = [
  { value: 'food', label: 'Food & Dining', icon: '🍔' },
  { value: 'transport', label: 'Transport', icon: '🚗' },
  { value: 'utilities', label: 'Utilities', icon: '💡' },
  { value: 'medical', label: 'Medical', icon: '🏥' },
  { value: 'education', label: 'Education', icon: '📚' },
  { value: 'entertainment', label: 'Entertainment', icon: '🎬' },
  { value: 'shopping', label: 'Shopping', icon: '🛍️' },
  { value: 'office', label: 'Office', icon: '🏢' },
  { value: 'rent', label: 'Rent', icon: '🏠' },
  { value: 'other', label: 'Other', icon: '📦' },
];

const CATEGORY_COLORS = {
  food: '#f97316', transport: '#3d5d99', utilities: '#eab308',
  medical: '#ec4899', education: '#8b5cf6', entertainment: '#06b6d4',
  shopping: '#f43f5e', office: '#6b6f7e', rent: '#8c6a2c', other: '#9ca3af',
};

export default function UserDashboard() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('overview');
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const sidebarRef = useRef(null);

  const [transactions, setTransactions] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [feedbacks, setFeedbacks] = useState([]);
  const [notes, setNotes] = useState([]);
  const [todos, setTodos] = useState([]);
  const [monthlyPL, setMonthlyPL] = useState([]);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  const [staffList, setStaffList] = useState([]);
  const [unreadMsgCountApi, setUnreadMsgCountApi] = useState(0);

  const [dashSummary, setDashSummary] = useState(null);

  const [txHistoryYear, setTxHistoryYear] = useState(new Date().getFullYear());
  const [txHistoryMonth, setTxHistoryMonth] = useState(0);
  const [txHistoryView, setTxHistoryView] = useState('monthly');
  const [expenses, setExpenses] = useState([]);
  const [expenseSummary, setExpenseSummary] = useState([]);

  const [messages, setMessages] = useState([]);
  const [msgText, setMsgText] = useState('');
  const [msgImage, setMsgImage] = useState(null);
  const [msgLoading, setMsgLoading] = useState(false);
  const [msgPolling, setMsgPolling] = useState(null);
  const messagesEndRef = useRef(null);

  const [txModal, setTxModal] = useState(null);
  const [txAmount, setTxAmount] = useState('');
  const [txDesc, setTxDesc] = useState('');
  const [txPhone, setTxPhone] = useState('');
  const [txToAccount, setTxToAccount] = useState('');
  const [txLoading, setTxLoading] = useState(false);
  const [proofFile, setProofFile] = useState(null);
  const [proofUploadTxId, setProofUploadTxId] = useState(null);
  const [proofLoading, setProofLoading] = useState(false);

  const [expModal, setExpModal] = useState(false);
  const [expCategory, setExpCategory] = useState('food');
  const [expAmount, setExpAmount] = useState('');
  const [expDesc, setExpDesc] = useState('');
  const [expLoading, setExpLoading] = useState(false);

  const [noteModal, setNoteModal] = useState(false);
  const [editNote, setEditNote] = useState(null);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteReminder, setNoteReminder] = useState('');
  const [newTodo, setNewTodo] = useState('');
  const [todoPriority, setTodoPriority] = useState('medium');
  const [todoFilter, setTodoFilter] = useState('all');
  const [editTodo, setEditTodo] = useState(null);
  const [editTodoText, setEditTodoText] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const payment = params.get('payment');
    if (!payment) return;
    if (payment === 'success') toast.success('Payment completed! It will reflect once confirmed.');
    else if (payment === 'failed') toast.error('Payment failed. You can try again.');
    else if (payment === 'cancelled') toast('Payment cancelled.');
    params.delete('payment');
    const rest = params.toString();
    window.history.replaceState({}, '', window.location.pathname + (rest ? `?${rest}` : ''));
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (sidebarOpen && sidebarRef.current && !sidebarRef.current.contains(e.target)) {
        setSidebarOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [sidebarOpen]);

  useEffect(() => {
    if (sidebarOpen) document.body.style.overflow = 'hidden';
    else document.body.style.overflow = '';
    return () => { document.body.style.overflow = ''; };
  }, [sidebarOpen]);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) { navigate('/login'); return; }
    loadAll();
  }, []);

  useEffect(() => {
    if (activeTab === 'notes') loadNotes();
    if (activeTab === 'todos') loadTodos();
    if (activeTab === 'monthly-pl') loadMonthlyPL();
    if (activeTab === 'messaging') loadMessages();
    if (activeTab === 'transactions') loadTxHistory();

    if (activeTab !== 'messaging') {
      if (msgPolling) { clearInterval(msgPolling); setMsgPolling(null); }
    }
  }, [activeTab, selectedYear]);

  useEffect(() => {
    const refreshStaff = async () => {
      try {
        const [adminsRes, accRes] = await Promise.all([
          getUserAdmins().catch(() => ({ data: { data: [] } })),
          getUserAccountants().catch(() => ({ data: { data: [] } })),
        ]);
        const admins = (adminsRes?.data?.data || []).map(a => ({ id: a.email, name: a.name, type: 'admin' }));
        const accountants = (accRes?.data?.data || []).map(a => ({ id: a.email, name: a.name, type: 'accountant' }));
        const map = new Map();
        [...admins, ...accountants].forEach(s => { if (s?.id) map.set(s.id, s); });
        setStaffList(Array.from(map.values()));
      } catch { }
    };
    if (activeTab === 'messaging') refreshStaff();
  }, [activeTab]);

  useEffect(() => {
    let tm = null;
    const tick = async () => {
      try {
        const r = await getUserUnreadMessageCount();
        setUnreadMsgCountApi(Number(r.data?.count || 0));
      } catch { }
    };
    tick();
    tm = setInterval(tick, 8000);
    return () => { if (tm) clearInterval(tm); };
  }, []);

  useEffect(() => {
    if (activeTab === 'transactions') loadTxHistory();
  }, [txHistoryYear, txHistoryMonth]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    return () => { if (msgPolling) clearInterval(msgPolling); };
  }, [msgPolling]);

  const loadAll = async () => {
    try {
      const [profileRes, txRes, notifRes, fbRes, adminsRes, accRes] = await Promise.all([
        getUserProfile(), getUserTransactions(), getUserNotifications(), getUserFeedback(),
        getUserAdmins().catch(() => ({ data: { data: [] } })),
        getUserAccountants().catch(() => ({ data: { data: [] } })),
      ]);
      setUser(profileRes.data.data);
      setTransactions(txRes.data.data || []);
      setNotifications(notifRes.data.data || []);
      setFeedbacks(fbRes.data.data || []);

      const admins = (adminsRes?.data?.data || []).map(a => ({ id: a.email, name: a.name, type: 'admin' }));
      const accountants = (accRes?.data?.data || []).map(a => ({ id: a.email, name: a.name, type: 'accountant' }));
      const map = new Map();
      [...admins, ...accountants].forEach(s => { if (s?.id) map.set(s.id, s); });
      setStaffList(Array.from(map.values()));

      try {
        const dashRes = await getUserDashboard();
        setDashSummary(dashRes.data.data);
      } catch { }
    } catch (err) {
      if (err.response?.status === 401) navigate('/login');
    } finally { setLoading(false); }
  };

  const loadNotes = async () => { try { const r = await getNotes(); setNotes(r.data.data || []); } catch { } };
  const loadTodos = async () => { try { const r = await getTodos(); setTodos(r.data.data || []); } catch { } };
  const loadMonthlyPL = async () => { try { const r = await getMonthlyPL(selectedYear); setMonthlyPL(r.data.data || []); } catch { } };

  const loadTxHistory = async () => {
    try {
      const params = { year: txHistoryYear };
      if (txHistoryMonth > 0) params.month = txHistoryMonth;
      const [txRes, expRes] = await Promise.all([
        getUserTransactions(params),
        getUserExpenses(params),
      ]);
      setTransactions(txRes.data.data || []);
      setExpenses(expRes.data.data || []);
      const cats = {};
      (expRes.data.data || []).filter(e => e.status === 'approved').forEach(e => {
        cats[e.category] = (cats[e.category] || 0) + e.amount;
      });
      setExpenseSummary(Object.entries(cats).map(([name, value]) => ({ name, value })));
    } catch { }
  };

  const loadMessages = async () => {
    try {
      const r = await getUserMessages();
      setMessages(r.data.data || []);
      if (!msgPolling) {
        const interval = setInterval(async () => {
          try {
            const res = await getUserMessages();
            setMessages(res.data.data || []);
          } catch { }
        }, 5000);
        setMsgPolling(interval);
      }
    } catch { }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!msgText.trim() && !msgImage) return;
    setMsgLoading(true);
    try {
      const fd = new FormData();
      if (msgText.trim()) fd.append('message', msgText.trim());
      if (msgImage) fd.append('image', msgImage);
      await sendUserMessage(fd);
      setMsgText(''); setMsgImage(null);
      const r = await getUserMessages();
      setMessages(r.data.data || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send message');
    } finally { setMsgLoading(false); }
  };

  const openTxModal = (type) => {
    setTxModal(type); setTxAmount(''); setTxDesc(''); setTxPhone(''); setTxToAccount('');
  };

  const handleTransaction = async (e) => {
    e.preventDefault();
    if (!txAmount || Number(txAmount) <= 0) { toast.error('Enter a valid amount'); return; }
    if (!BD_PHONE_REGEX.test(txPhone)) { toast.error('Enter a valid Bangladeshi phone number'); return; }
    if (txModal === 'transfer' && !txToAccount.trim()) { toast.error('Enter recipient account number'); return; }
    try {
      setTxLoading(true);
      const data = { amount: Number(txAmount), description: txDesc, phone: txPhone };
      if (txModal === 'transfer') data.toAccountNo = txToAccount.trim();
      const fnMap = { add_money: addMoney, donation: donateMoney, transfer: transferMoney, withdraw: withdrawMoney };
      const res = await fnMap[txModal](data);
      if (res.data.success) {
        if (res.data.paymentUrl) {
          toast.success('Redirecting to payment gateway...');
          window.location.href = res.data.paymentUrl;
          return;
        }
        toast.success('Request submitted! Pending approval.');
        setTxModal(null);
        const txRes = await getUserTransactions();
        setTransactions(txRes.data.data || []);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit request');
    } finally { setTxLoading(false); }
  };

  const handleExpenseSubmit = async (e) => {
    e.preventDefault();
    if (!expAmount || Number(expAmount) <= 0) { toast.error('Enter a valid amount'); return; }
    try {
      setExpLoading(true);
      const res = await submitExpense({ category: expCategory, amount: Number(expAmount), description: expDesc });
      if (res.data.success) {
        toast.success('Expense request submitted! Pending approval.');
        setExpModal(false);
        setExpAmount(''); setExpDesc(''); setExpCategory('food');
        const txRes = await getUserTransactions();
        setTransactions(txRes.data.data || []);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit expense');
    } finally { setExpLoading(false); }
  };

  const handleProofUpload = async (transactionId) => {
    if (!proofFile) { toast.error('Select a file first'); return; }
    try {
      setProofLoading(true);
      await uploadPaymentProof(transactionId, proofFile);
      toast.success('Proof uploaded!');
      setProofUploadTxId(null); setProofFile(null);
      const txRes = await getUserTransactions();
      setTransactions(txRes.data.data || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Upload failed');
    } finally { setProofLoading(false); }
  };

  const openNoteModal = (note = null) => {
    setEditNote(note); setNoteTitle(note?.title || ''); setNoteContent(note?.content || '');
    setNoteReminder(''); setNoteModal(true);
  };

  const saveNote = async () => {
    if (!noteTitle.trim() || !noteContent.trim()) { toast.error('Title and content required'); return; }
    try {
      const payload = { title: noteTitle, content: noteContent };
      if (noteReminder) payload.reminderAt = noteReminder;
      if (editNote) { await updateNote(editNote._id, payload); toast.success('Note updated'); }
      else { await createNote(payload); toast.success('Note created'); }
      setNoteModal(false); loadNotes();
    } catch { toast.error('Failed to save note'); }
  };

  const handleDeleteNote = async (id) => {
    if (!window.confirm('Delete this note?')) return;
    try { await deleteNote(id); toast.success('Deleted'); loadNotes(); } catch { toast.error('Failed'); }
  };

  const handleAddTodo = async (e) => {
    e.preventDefault();
    if (!newTodo.trim()) return;
    try { await createTodo({ task: newTodo, priority: todoPriority }); setNewTodo(''); setTodoPriority('medium'); loadTodos(); }
    catch { toast.error('Failed to add task'); }
  };

  const toggleTodo = async (todo) => {
    try { await updateTodo(todo._id, { ...todo, completed: !todo.completed }); loadTodos(); }
    catch { toast.error('Failed'); }
  };

  const handleDeleteTodo = async (id) => {
    try { await deleteTodo(id); loadTodos(); } catch { toast.error('Failed'); }
  };

  const handleEditTodoSave = async (todo) => {
    if (!editTodoText.trim()) return;
    try {
      await updateTodo(todo._id, { ...todo, task: editTodoText.trim() });
      setEditTodo(null); setEditTodoText('');
      loadTodos();
    } catch { toast.error('Failed to update'); }
  };

  const filteredTodos = todos.filter(t => {
    if (todoFilter === 'active') return !t.completed;
    if (todoFilter === 'completed') return t.completed;
    return true;
  });

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsRead();
      const res = await getUserNotifications();
      setNotifications(res.data.data || []);
    } catch { }
  };

  const handleFeedbackSubmit = async (e) => {
    e.preventDefault();
    if (!feedbackMsg.trim()) { toast.error('Please enter a message'); return; }
    try {
      await submitFeedback({ message: feedbackMsg });
      toast.success('Feedback submitted!');
      setFeedbackMsg('');
      const res = await getUserFeedback();
      setFeedbacks(res.data.data || []);
    } catch { toast.error('Failed to submit feedback'); }
  };

  const unreadCount = notifications.filter(n => !n.isRead).length;
  const unreadMsgCount = unreadMsgCountApi || messages.filter(m => !m.isRead && m.senderRole !== 'user').length;

  const priorityColor = {
    high: 'text-red-600 bg-red-50 border-red-200',
    medium: 'text-yellow-600 bg-yellow-50 border-yellow-200',
    low: 'text-green-600 bg-green-50 border-green-200',
  };
  const txTypeColor = {
    add_money: 'text-emerald-600', donation: 'text-blue-600', transfer: 'text-purple-600',
    withdraw: 'text-red-600', profit: 'text-emerald-600', loss: 'text-red-600', expense: 'text-orange-600',
  };
  const txTypeIcon = {
    add_money: '💰', donation: '🤝', transfer: '🔄', withdraw: '💸',
    profit: '📈', loss: '📉', expense: '💳',
  };

  const plSummary = monthlyPL.reduce(
    (acc, m) => ({ profit: acc.profit + m.profit, loss: acc.loss + m.loss, net: acc.net + m.net }),
    { profit: 0, loss: 0, net: 0 }
  );

  const buildMonthlyChartData = () => {
    const map = {};
    for (let i = 1; i <= 12; i++) map[i] = { month: MONTHS[i - 1], add_money: 0, withdraw: 0, expense: 0, donation: 0 };
    transactions.filter(t => t.status === 'approved').forEach(t => {
      const m = new Date(t.createdAt).getMonth() + 1;
      if (map[m] && ['add_money', 'withdraw', 'expense', 'donation'].includes(t.type)) {
        map[m][t.type] += t.amount;
      }
    });
    return Object.values(map);
  };

  const buildYearlyChartData = () => {
    if (dashSummary?.yearly) return dashSummary.yearly.map(y => ({
      year: String(y.year),
      'Add Money': y.add_money || 0,
      Withdraw: y.withdraw || 0,
      Expense: y.expense || 0,
      Donation: y.donation || 0,
    }));
    return [];
  };

  const handleTabChange = (tabId) => { setActiveTab(tabId); setSidebarOpen(false); };

  const availableYears = [2023, 2024, 2025, 2026];

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="text-center">
        <div className="animate-spin rounded-full h-16 w-16 border-4 border-emerald-200 border-t-emerald-600 mx-auto" />
        <p className="text-slate-500 mt-4">Loading dashboard...</p>
      </div>
    </div>
  );

  const tabs = [
    { id: 'overview', label: 'Overview', icon: '🏠' },
    { id: 'transactions', label: 'Transactions', icon: '💳' },
    { id: 'monthly-pl', label: 'Monthly P&L', icon: '📊' },
    { id: 'messaging', label: 'Messages', icon: '💬', badge: unreadMsgCount > 0 ? unreadMsgCount : null },
    { id: 'notes', label: 'Notes', icon: '📝' },
    { id: 'todos', label: 'Todos', icon: '✅' },
    { id: 'notifications', label: 'Notifications', icon: '🔔', badge: unreadCount > 0 ? unreadCount : null },
    { id: 'feedback', label: 'Feedback', icon: '📩' },
  ];

  const totalBadge = (unreadCount + unreadMsgCount) || null;

  return (
    <div className="min-h-screen bg-slate-50">

      {sidebarOpen && (
        <div className="fixed inset-0 bg-ink-950/60 backdrop-blur-sm z-40 md:hidden transition-opacity" onClick={() => setSidebarOpen(false)} />
      )}

      <div
        ref={sidebarRef}
        className={`fixed top-0 left-0 h-full w-72 bg-white z-50 shadow-premium-xl transform transition-transform duration-300 ease-premium md:hidden flex flex-col ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
      >
        <div className="surface-midnight border-b border-[#cfa75c]/20 p-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Logo variant="light" size="sm" />
            <div className="border-l border-white/15 pl-3">
              <p className="font-bold text-white text-sm heading-premium">{user?.fullName}</p>
              <p className="text-[#e6cf98]/80 text-xs font-mono">{user?.accountNo}</p>
            </div>
          </div>
          <button onClick={() => setSidebarOpen(false)}
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-white/15 text-white hover:bg-white/25 transition-colors">✕</button>
        </div>

        <div className="px-5 py-4 border-b border-slate-100">
          <p className="text-xs text-slate-400">Available Balance</p>
          <p className="text-2xl heading-premium text-brand-600 mt-0.5">৳{user?.balance?.toLocaleString() || 0}</p>
        </div>

        <nav className="flex-1 overflow-y-auto py-3 px-3">
          {tabs.map(tab => (
            <button key={tab.id} onClick={() => handleTabChange(tab.id)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium mb-1 transition-all duration-200 ease-premium ${activeTab === tab.id ? 'bg-[#0f1a33] text-[#f3e3b8] shadow-premium' : 'text-slate-600 hover:bg-slate-100 hover:translate-x-0.5'
                }`}>
              <span className="text-base">{tab.icon}</span>
              <span className="flex-1 text-left">{tab.label}</span>
              {tab.badge && (
                <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${activeTab === tab.id ? 'bg-white text-emerald-700' : 'bg-red-500 text-white'}`}>
                  {tab.badge}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-100 space-y-2">
          <button onClick={() => { setSidebarOpen(false); navigate('/settings'); }}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 transition">
            <span>⚙️</span> Settings
          </button>
          <button onClick={() => { localStorage.clear(); navigate('/login'); }}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-red-500 hover:bg-red-50 transition">
            <span>🚪</span> Logout
          </button>
        </div>
      </div>

      <div className="bg-[#fbfaf6]/90 backdrop-blur-md border-b border-slate-200 sticky top-0 z-30 shadow-premium">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)}
              className="md:hidden relative p-2 text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition">
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <path d="M2.5 5H17.5M2.5 10H17.5M2.5 15H17.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
              {totalBadge && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center">
                  {totalBadge > 9 ? '9+' : totalBadge}
                </span>
              )}
            </button>
            <div className="flex items-center gap-3">
              <span className="hidden sm:inline"><Logo variant="dark" size="sm" /></span>
              <div className="sm:border-l sm:border-slate-200 sm:pl-3">
                <p className="font-bold text-slate-900 text-sm heading-premium">{user?.fullName}</p>
                <p className="text-xs text-slate-400 font-mono">{user?.accountNo}</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <p className="text-xs text-slate-400">Balance</p>
              <p className="text-xl heading-premium text-brand-600">৳{user?.balance?.toLocaleString() || 0}</p>
            </div>
            <button onClick={() => navigate('/settings')} className="p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition">⚙️</button>
            <button onClick={() => { localStorage.clear(); navigate('/login'); }}
              className="text-sm text-red-500 hover:text-red-700 hover:bg-red-50 px-3 py-1.5 rounded-lg transition hidden sm:block">
              Logout
            </button>
          </div>
        </div>

        <div className="max-w-6xl mx-auto px-4 overflow-x-auto hidden md:block">
          <div className="flex gap-0.5">
            {tabs.map(tab => (
              <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium whitespace-nowrap border-b-2 transition-all duration-200 ease-premium ${activeTab === tab.id ? 'border-brand-600 text-brand-700 bg-brand-50/60' : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50'
                  }`}>
                <span>{tab.icon}</span>
                {tab.label}
                {tab.badge && (
                  <span className="bg-red-500 text-white text-xs font-bold px-1.5 py-0.5 rounded-full">{tab.badge}</span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="md:hidden px-4 py-2 border-t border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2">
            <span className="text-sm">{tabs.find(t => t.id === activeTab)?.icon}</span>
            <span className="text-sm font-semibold text-slate-700">{tabs.find(t => t.id === activeTab)?.label}</span>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-6">

        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="surface-midnight border-b border-[#cfa75c]/20 rounded-3xl p-6 text-white shadow-premium-lg relative overflow-hidden">
              <div className="pointer-events-none absolute -top-10 -right-10 w-40 h-40 bg-white/10 rounded-full blur-2xl" />
              <p className="text-emerald-100 text-sm relative">Total Balance</p>
              <p className="text-4xl heading-premium mt-1 relative">৳{user?.balance?.toLocaleString() || 0}</p>
              <p className="text-emerald-100 text-xs mt-2 relative">{user?.email}</p>
            </div>

            {dashSummary && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Total Added', value: dashSummary.totalAddMoney, color: 'emerald', icon: '💰' },
                  { label: 'Total Donated', value: dashSummary.totalDonation, color: 'blue', icon: '🤝' },
                  { label: 'Total Expense', value: dashSummary.totalExpense, color: 'orange', icon: '💳' },
                  { label: 'Total Withdraw', value: dashSummary.totalWithdraw, color: 'red', icon: '💸' },
                ].map(card => (
                  <div key={card.label} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-premium transition-all duration-200 ease-premium hover:-translate-y-0.5 hover:shadow-premium-lg">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-lg">{card.icon}</span>
                      <p className="text-xs text-slate-500">{card.label}</p>
                    </div>
                    <p className={`font-bold text-lg text-${card.color}-600`}>৳{card.value?.toLocaleString() || 0}</p>
                  </div>
                ))}
              </div>
            )}

            <div>
              <h3 className="font-semibold text-slate-700 mb-3 text-sm">Quick Actions</h3>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {[
                  { type: 'add_money', label: 'Add Money', icon: '💰', color: 'bg-green-50 text-green-700 border-green-200', action: () => openTxModal('add_money') },
                  { type: 'donation', label: 'Donation', icon: '🤝', color: 'bg-blue-50 text-blue-700 border-blue-200', action: () => openTxModal('donation') },
                  { type: 'transfer', label: 'Transfer', icon: '🔄', color: 'bg-purple-50 text-purple-700 border-purple-200', action: () => openTxModal('transfer') },
                  { type: 'withdraw', label: 'Withdraw', icon: '💸', color: 'bg-red-50 text-red-700 border-red-200', action: () => openTxModal('withdraw') },
                  { type: 'expense', label: 'Add Expense', icon: '💳', color: 'bg-orange-50 text-orange-700 border-orange-200', action: () => setExpModal(true) },
                ].map(btn => (
                  <button key={btn.type} onClick={btn.action}
                    className={`btn-premium flex flex-col items-center gap-2 p-4 rounded-2xl border-2 ${btn.color} font-medium transition hover:-translate-y-0.5 hover:shadow-premium`}>
                    <span className="text-2xl">{btn.icon}</span>
                    <span className="text-xs text-center leading-tight">{btn.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h3 className="font-semibold text-slate-700 mb-3 text-sm">Recent Transactions</h3>
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-premium">
                {transactions.slice(0, 5).length === 0 ? (
                  <p className="text-slate-400 text-center py-8 text-sm">No transactions yet</p>
                ) : (
                  transactions.slice(0, 5).map(tx => (
                    <div key={tx._id} className="flex items-center gap-3 p-4 border-b border-slate-100 last:border-0">
                      <span className="text-2xl">{txTypeIcon[tx.type] || '💳'}</span>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-slate-800 capitalize text-sm">{tx.type.replace(/_/g, ' ')}</p>
                        <p className="text-xs text-slate-400">{format(new Date(tx.createdAt), 'dd MMM yyyy')}</p>
                      </div>
                      <div className="text-right">
                        <p className={`font-bold text-sm ${txTypeColor[tx.type]}`}>৳{tx.amount.toLocaleString()}</p>
                        <span className={`text-xs px-2 py-0.5 rounded-full ${tx.status === 'approved' ? 'bg-emerald-100 text-emerald-700' :
                          tx.status === 'rejected' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                          }`}>{tx.status}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {unreadMsgCount > 0 && (
              <button onClick={() => setActiveTab('messaging')}
                className="w-full bg-blue-50 border border-blue-200 rounded-2xl p-4 flex items-center gap-3 hover:bg-blue-100 transition">
                <span className="text-2xl">💬</span>
                <div className="flex-1 text-left">
                  <p className="font-semibold text-blue-700 text-sm">New message from support</p>
                  <p className="text-xs text-blue-500">You have {unreadMsgCount} unread message{unreadMsgCount > 1 ? 's' : ''}</p>
                </div>
                <span className="bg-red-500 text-white text-xs font-bold px-2 py-0.5 rounded-full">{unreadMsgCount}</span>
              </button>
            )}
          </div>
        )}

        {activeTab === 'transactions' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <h2 className="text-xl font-bold text-slate-800">Transaction History</h2>
              <button onClick={() => openTxModal('add_money')}
                className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-emerald-700 transition">
                + New Request
              </button>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <label className="text-xs font-medium text-slate-600">Year</label>
                  <select value={txHistoryYear} onChange={e => setTxHistoryYear(Number(e.target.value))}
                    className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500">
                    {availableYears.map(y => <option key={y} value={y}>{y}</option>)}
                  </select>
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-xs font-medium text-slate-600">Month</label>
                  <select value={txHistoryMonth} onChange={e => setTxHistoryMonth(Number(e.target.value))}
                    className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500">
                    <option value={0}>All Months</option>
                    {MONTHS.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
                  </select>
                </div>
                <div className="flex gap-2 ml-auto">
                  {['monthly', 'yearly', 'category'].map(v => (
                    <button key={v} onClick={() => setTxHistoryView(v)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition ${txHistoryView === v ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}>{v}</button>
                  ))}
                </div>
              </div>
            </div>

            {txHistoryView === 'monthly' && (
              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <h3 className="font-semibold text-slate-700 mb-4 text-sm">Monthly Breakdown — {txHistoryYear}</h3>
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={buildMonthlyChartData()}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip formatter={v => `৳${v.toLocaleString()}`} />
                    <Legend />
                    <Bar dataKey="add_money" fill="#b48c41" name="Add Money" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="withdraw" fill="#ef4444" name="Withdraw" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="expense" fill="#f97316" name="Expense" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="donation" fill="#3d5d99" name="Donation" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            {txHistoryView === 'yearly' && (
              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <h3 className="font-semibold text-slate-700 mb-4 text-sm">Yearly Comparison</h3>
                {buildYearlyChartData().length === 0 ? (
                  <p className="text-slate-400 text-center py-8 text-sm">No yearly data available</p>
                ) : (
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={buildYearlyChartData()}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis dataKey="year" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip formatter={v => `৳${v.toLocaleString()}`} />
                      <Legend />
                      <Bar dataKey="Add Money" fill="#b48c41" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="Withdraw" fill="#ef4444" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="Expense" fill="#f97316" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="Donation" fill="#3d5d99" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            )}

            {txHistoryView === 'category' && (
              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <h3 className="font-semibold text-slate-700 mb-4 text-sm">Expense by Category — {txHistoryYear}{txHistoryMonth > 0 ? ` / ${MONTHS[txHistoryMonth - 1]}` : ''}</h3>
                {expenseSummary.length === 0 ? (
                  <p className="text-slate-400 text-center py-8 text-sm">No approved expenses in this period</p>
                ) : (
                  <div className="flex flex-col sm:flex-row items-center gap-6">
                    <PieChart width={220} height={220}>
                      <Pie data={expenseSummary} cx={105} cy={105} innerRadius={55} outerRadius={95} paddingAngle={1} dataKey="value" stroke="#fff">
                        {expenseSummary.map((entry, i) => (
                          <Cell key={i} fill={CATEGORY_COLORS[entry.name] || '#9ca3af'} />
                        ))}
                      </Pie>
                      <Tooltip formatter={v => `৳${v.toLocaleString()}`} />
                    </PieChart>
                    <div className="flex-1 space-y-2 w-full">
                      {expenseSummary.sort((a, b) => b.value - a.value).map(entry => {
                        const cat = EXPENSE_CATEGORIES.find(c => c.value === entry.name);
                        const total = expenseSummary.reduce((s, e) => s + e.value, 0);
                        return (
                          <div key={entry.name} className="flex items-center gap-3">
                            <span className="text-lg">{cat?.icon || '📦'}</span>
                            <div className="flex-1">
                              <div className="flex items-center justify-between mb-0.5">
                                <span className="text-xs font-medium text-slate-700 capitalize">{cat?.label || entry.name}</span>
                                <span className="text-xs font-bold text-slate-800">৳{entry.value.toLocaleString()}</span>
                              </div>
                              <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                                <div className="h-full rounded-full" style={{
                                  width: `${(entry.value / total * 100).toFixed(1)}%`,
                                  backgroundColor: CATEGORY_COLORS[entry.name] || '#9ca3af'
                                }} />
                              </div>
                            </div>
                            <span className="text-xs text-slate-400 w-10 text-right">{(entry.value / total * 100).toFixed(0)}%</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
                <p className="text-sm font-semibold text-slate-700">All Transactions</p>
                <p className="text-xs text-slate-400">{transactions.length} records</p>
              </div>
              {transactions.length === 0 ? (
                <p className="text-slate-400 text-center py-12 text-sm">No transactions in this period</p>
              ) : (
                transactions.map(tx => (
                  <div key={tx._id} className="p-4 border-b border-slate-100 last:border-0">
                    <div className="flex items-start gap-3">
                      <span className="text-2xl mt-0.5">{txTypeIcon[tx.type] || '💳'}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-medium text-slate-800 capitalize text-sm">{tx.type.replace(/_/g, ' ')}</p>
                          <p className={`font-bold text-sm ${txTypeColor[tx.type]}`}>৳{tx.amount.toLocaleString()}</p>
                        </div>
                        {tx.description && <p className="text-xs text-slate-500 mt-0.5">{tx.description}</p>}
                        {tx.expenseCategory && (
                          <p className="text-xs text-orange-500 mt-0.5">
                            {EXPENSE_CATEGORIES.find(c => c.value === tx.expenseCategory)?.icon} {tx.expenseCategory}
                          </p>
                        )}
                        <div className="flex items-center gap-3 mt-2 flex-wrap">
                          <span className="text-xs text-slate-400">{format(new Date(tx.createdAt), 'dd MMM yyyy, hh:mm a')}</span>
                          <span className={`text-xs px-2 py-0.5 rounded-full ${tx.status === 'approved' ? 'bg-emerald-100 text-emerald-700' :
                            tx.status === 'rejected' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                            }`}>{tx.status}</span>
                          {tx.proofUrl && <a href={tx.proofUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-600 hover:underline">📎 Proof</a>}
                        </div>
                        {tx.status === 'pending' && !tx.proofUrl && !['expense', 'donation'].includes(tx.type) && (
                          <div className="mt-2">
                            {proofUploadTxId === tx._id ? (
                              <div className="flex items-center gap-2">
                                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setProofFile(e.target.files[0])} className="text-xs flex-1" />
                                <button onClick={() => handleProofUpload(tx._id)} disabled={proofLoading}
                                  className="text-xs bg-emerald-600 text-white px-3 py-1 rounded-lg disabled:opacity-50">
                                  {proofLoading ? '...' : 'Upload'}
                                </button>
                                <button onClick={() => setProofUploadTxId(null)} className="text-xs text-slate-500">Cancel</button>
                              </div>
                            ) : (
                              <button onClick={() => setProofUploadTxId(tx._id)}
                                className="text-xs text-emerald-600 border border-emerald-300 px-3 py-1 rounded-lg transition hover:bg-emerald-50">
                                📎 Upload Payment Proof
                              </button>
                            )}
                          </div>
                        )}
                        {tx.status === 'rejected' && tx.rejectionReason && (
                          <p className="text-xs text-red-500 mt-1">Reason: {tx.rejectionReason}</p>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === 'monthly-pl' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <h2 className="text-xl font-bold text-slate-800">Monthly Profit & Loss</h2>
              <select value={selectedYear} onChange={e => setSelectedYear(Number(e.target.value))}
                className="border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-500">
                {availableYears.map(y => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-center">
                <p className="text-xs text-emerald-600">Total Profit</p>
                <p className="text-xl font-bold text-emerald-700 mt-1">৳{plSummary.profit.toLocaleString()}</p>
              </div>
              <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-center">
                <p className="text-xs text-red-600">Total Loss</p>
                <p className="text-xl font-bold text-red-700 mt-1">৳{plSummary.loss.toLocaleString()}</p>
              </div>
              <div className={`${plSummary.net >= 0 ? 'bg-teal-50 border-teal-200' : 'bg-orange-50 border-orange-200'} border rounded-2xl p-4 text-center`}>
                <p className={`text-xs ${plSummary.net >= 0 ? 'text-teal-600' : 'text-orange-600'}`}>Net</p>
                <p className={`text-xl font-bold mt-1 ${plSummary.net >= 0 ? 'text-teal-700' : 'text-orange-700'}`}>
                  {plSummary.net >= 0 ? '+' : ''}৳{plSummary.net.toLocaleString()}
                </p>
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <ResponsiveContainer width="100%" height={260}>
                <LineChart data={monthlyPL.map((m, i) => ({ ...m, name: MONTHS[i] }))}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={v => `৳${v.toLocaleString()}`} />
                  <Legend />
                  <Line type="monotone" dataKey="profit" stroke="#b48c41" strokeWidth={2} dot={{ r: 3 }} name="Profit" />
                  <Line type="monotone" dataKey="loss" stroke="#ef4444" strokeWidth={2} dot={{ r: 3 }} name="Loss" />
                  <Line type="monotone" dataKey="net" stroke="#2a477f" strokeWidth={2} strokeDasharray="4 4" dot={{ r: 2 }} name="Net" />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 bg-slate-50">
                <p className="text-sm font-semibold text-slate-700">Monthly Details</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 border-b border-slate-100">
                    <tr>
                      {['Month', 'Profit', 'Loss', 'Net'].map(h => (
                        <th key={h} className="text-left px-4 py-2 text-xs font-semibold text-slate-500">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {monthlyPL.map((m, i) => (
                      <tr key={i} className="border-b border-slate-50 hover:bg-slate-50 transition">
                        <td className="px-4 py-2.5 font-medium text-slate-700">{MONTHS[i]}</td>
                        <td className="px-4 py-2.5 text-emerald-600 font-medium">৳{m.profit.toLocaleString()}</td>
                        <td className="px-4 py-2.5 text-red-600 font-medium">৳{m.loss.toLocaleString()}</td>
                        <td className={`px-4 py-2.5 font-bold ${m.net >= 0 ? 'text-teal-600' : 'text-orange-600'}`}>
                          {m.net >= 0 ? '+' : ''}৳{m.net.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'messaging' && (
          <MessagingPanel
            viewerType="user"
            viewerId={user.accountNo}
            viewerName={user.fullName}
            token={localStorage.getItem('token')}
            staffList={staffList}
          />
        )}

        {activeTab === 'notes' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-800">My Notes</h2>
              <button onClick={() => openNoteModal()}
                className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-emerald-700 transition">
                + New Note
              </button>
            </div>
            {notes.length === 0 ? (
              <div className="text-center py-16 text-slate-400">
                <p className="text-4xl mb-3">📝</p>
                <p className="text-sm">No notes yet. Create your first note!</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {notes.map(note => (
                  <div key={note._id} className="bg-white rounded-2xl border border-slate-200 p-4 hover:shadow-md transition">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <h3 className="font-semibold text-slate-800 line-clamp-1 text-sm">{note.title}</h3>
                      <div className="flex gap-1 flex-shrink-0">
                        <button onClick={() => openNoteModal(note)} className="text-slate-400 hover:text-blue-600 transition">✏️</button>
                        <button onClick={() => handleDeleteNote(note._id)} className="text-slate-400 hover:text-red-600 transition">🗑️</button>
                      </div>
                    </div>
                    <p className="text-sm text-slate-600 line-clamp-3">{note.content}</p>
                    {note.reminderAt && (
                      <p className="text-xs text-amber-600 mt-2 bg-amber-50 px-2 py-1 rounded-lg">
                        ⏰ {format(new Date(note.reminderAt), 'dd MMM yyyy, hh:mm a')}
                      </p>
                    )}
                    <p className="text-xs text-slate-400 mt-2">{format(new Date(note.updatedAt), 'dd MMM yyyy')}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'todos' && (
          <div className="space-y-4">
            <h2 className="text-xl font-bold text-slate-800">Todo List</h2>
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
            <div className="flex gap-2">
              {['all', 'active', 'completed'].map(f => (
                <button key={f} onClick={() => setTodoFilter(f)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium capitalize transition ${todoFilter === f ? 'bg-emerald-600 text-white' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                    }`}>{f}</button>
              ))}
            </div>
            <div className="space-y-2">
              {filteredTodos.length === 0 ? (
                <div className="text-center py-12 text-slate-400">
                  <p className="text-4xl mb-2">✅</p>
                  <p className="text-sm">No tasks here</p>
                </div>
              ) : (
                filteredTodos.map(todo => (
                  <div key={todo._id} className={`bg-white rounded-xl border border-slate-200 p-4 ${todo.completed ? 'opacity-60' : ''}`}>
                    {editTodo === todo._id ? (
                      <div className="flex items-center gap-2">
                        <input
                          value={editTodoText}
                          onChange={e => setEditTodoText(e.target.value)}
                          className="flex-1 border border-slate-200 rounded-lg px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
                          autoFocus
                          onKeyDown={e => { if (e.key === 'Enter') handleEditTodoSave(todo); if (e.key === 'Escape') { setEditTodo(null); setEditTodoText(''); } }}
                        />
                        <button onClick={() => handleEditTodoSave(todo)}
                          className="text-xs bg-emerald-600 text-white px-3 py-1.5 rounded-lg hover:bg-emerald-700 transition">Save</button>
                        <button onClick={() => { setEditTodo(null); setEditTodoText(''); }}
                          className="text-xs text-slate-500 border border-slate-200 px-3 py-1.5 rounded-lg hover:bg-slate-50 transition">Cancel</button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-3">
                        <button onClick={() => toggleTodo(todo)}
                          className={`w-6 h-6 rounded-full border-2 flex-shrink-0 flex items-center justify-center transition text-xs ${todo.completed ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300 hover:border-emerald-400'
                            }`}>{todo.completed && '✓'}</button>
                        <p className={`flex-1 text-sm font-medium ${todo.completed ? 'line-through text-slate-400' : 'text-slate-800'}`}>{todo.task}</p>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium border ${priorityColor[todo.priority]}`}>{todo.priority}</span>
                        {!todo.completed && (
                          <button
                            onClick={() => { setEditTodo(todo._id); setEditTodoText(todo.task); }}
                            className="text-slate-300 hover:text-blue-500 transition text-sm">✏️</button>
                        )}
                        <button onClick={() => handleDeleteTodo(todo._id)} className="text-slate-300 hover:text-red-500 transition">🗑️</button>
                      </div>
                    )}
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
              {unreadCount > 0 && (
                <button onClick={handleMarkAllRead} className="text-sm text-emerald-600 hover:underline">Mark all as read</button>
              )}
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              {notifications.length === 0 ? (
                <p className="text-slate-400 text-center py-12 text-sm">No notifications yet</p>
              ) : (
                notifications.map(notif => (
                  <div key={notif._id} className={`p-4 border-b border-slate-100 last:border-0 flex gap-3 ${!notif.isRead ? 'bg-emerald-50/50' : ''}`}>
                    <div className={`w-2 h-2 rounded-full mt-2 flex-shrink-0 ${!notif.isRead ? 'bg-emerald-500' : 'bg-slate-200'}`} />
                    <div className="flex-1">
                      <p className="font-medium text-slate-800 text-sm">{notif.title}</p>
                      <p className="text-slate-600 text-sm mt-0.5">{notif.message}</p>
                      <p className="text-xs text-slate-400 mt-1">{format(new Date(notif.createdAt), 'dd MMM yyyy, hh:mm a')}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === 'feedback' && (
          <div className="space-y-4">
            <h2 className="text-xl font-bold text-slate-800">Feedback</h2>
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <h3 className="font-semibold text-slate-700 mb-3 text-sm">Send Feedback</h3>
              <form onSubmit={handleFeedbackSubmit} className="space-y-3">
                <textarea value={feedbackMsg} onChange={e => setFeedbackMsg(e.target.value)}
                  placeholder="Write your message or suggestion here..." rows={4}
                  className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-emerald-500 resize-none" />
                <button type="submit" className="bg-emerald-600 text-white px-6 py-2.5 rounded-xl font-medium hover:bg-emerald-700 transition text-sm">
                  Submit Feedback
                </button>
              </form>
            </div>
            <div className="space-y-3">
              {feedbacks.map(fb => (
                <div key={fb._id} className="bg-white rounded-2xl border border-slate-200 p-4">
                  <p className="text-sm text-slate-700">{fb.message}</p>
                  <p className="text-xs text-slate-400 mt-1">{format(new Date(fb.createdAt), 'dd MMM yyyy')}</p>
                  {fb.reply && (
                    <div className="mt-3 bg-emerald-50 border border-emerald-100 rounded-xl p-3">
                      <p className="text-xs font-semibold text-emerald-700 mb-1">Admin Reply:</p>
                      <p className="text-sm text-emerald-800">{fb.reply}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {txModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
            <h3 className="text-lg font-bold text-slate-800 mb-4 capitalize">{txModal.replace(/_/g, ' ')} Request</h3>
            <form onSubmit={handleTransaction} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Amount (৳) *</label>
                <input type="number" value={txAmount} onChange={e => setTxAmount(e.target.value)}
                  placeholder="Enter amount" min="1"
                  className="w-full border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-emerald-500 text-lg font-semibold" autoFocus />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Phone Number * <span className="text-xs text-slate-400">(BD format)</span></label>
                <input type="tel" value={txPhone} onChange={e => setTxPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-emerald-500 text-sm" />
              </div>
              {txModal === 'transfer' && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Recipient Account Number *</label>
                  <input value={txToAccount} onChange={e => setTxToAccount(e.target.value)} placeholder="e.g. 0001"
                    className="w-full border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-purple-500 text-sm font-mono" />
                  <p className="text-xs text-slate-400 mt-1">⚠️ Only registered Arthokori accounts</p>
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Description (Optional)</label>
                <textarea value={txDesc} onChange={e => setTxDesc(e.target.value)} placeholder="Add a note..." rows={2}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2 outline-none focus:ring-2 focus:ring-emerald-500 resize-none text-sm" />
              </div>
              <p className="text-xs text-slate-500 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                {txModal === 'donation'
                  ? '⚠️ This amount will be deducted from your account balance once the donation is approved.'
                  : '⚠️ You can upload payment proof after submitting.'}
              </p>
              <div className="flex gap-3">
                <button type="button" onClick={() => setTxModal(null)}
                  className="flex-1 border border-slate-200 text-slate-700 py-3 rounded-xl font-medium hover:bg-slate-50 transition text-sm">Cancel</button>
                <button type="submit" disabled={txLoading}
                  className="flex-1 bg-emerald-600 text-white py-3 rounded-xl font-medium hover:bg-emerald-700 disabled:opacity-50 flex items-center justify-center transition text-sm">
                  {txLoading ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" /> : 'Submit Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {expModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
            <h3 className="text-lg font-bold text-slate-800 mb-4">Add Expense Request</h3>
            <form onSubmit={handleExpenseSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Category *</label>
                <div className="grid grid-cols-2 gap-2">
                  {EXPENSE_CATEGORIES.map(cat => (
                    <button
                      type="button"
                      key={cat.value}
                      onClick={() => setExpCategory(cat.value)}
                      className={`flex items-center gap-2 px-3 py-2 rounded-xl border-2 text-sm font-medium transition ${expCategory === cat.value
                        ? 'border-orange-400 bg-orange-50 text-orange-700'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                    >
                      <span>{cat.icon}</span>
                      <span className="text-xs">{cat.label}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Amount (৳) *</label>
                <input
                  type="number" value={expAmount} onChange={e => setExpAmount(e.target.value)}
                  placeholder="Enter amount" min="1" autoFocus
                  className="w-full border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-orange-400 text-lg font-semibold"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Description (Optional)</label>
                <textarea value={expDesc} onChange={e => setExpDesc(e.target.value)} placeholder="What was this expense for?" rows={2}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2 outline-none focus:ring-2 focus:ring-orange-400 resize-none text-sm" />
              </div>
              <p className="text-xs text-slate-500 bg-orange-50 border border-orange-200 rounded-xl px-3 py-2">
                ⚠️ Expense requests are reviewed by admin/accountant before approval.
              </p>
              <div className="flex gap-3">
                <button type="button" onClick={() => { setExpModal(false); setExpAmount(''); setExpDesc(''); setExpCategory('food'); }}
                  className="flex-1 border border-slate-200 text-slate-700 py-3 rounded-xl font-medium hover:bg-slate-50 transition text-sm">Cancel</button>
                <button type="submit" disabled={expLoading}
                  className="flex-1 bg-orange-500 text-white py-3 rounded-xl font-medium hover:bg-orange-600 disabled:opacity-50 flex items-center justify-center transition text-sm">
                  {expLoading ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" /> : 'Submit Expense'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {noteModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6">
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
                <button onClick={() => setNoteModal(false)} className="flex-1 border border-slate-200 text-slate-700 py-2.5 rounded-xl hover:bg-slate-50 transition text-sm">Cancel</button>
                <button onClick={saveNote} className="flex-1 bg-emerald-600 text-white py-2.5 rounded-xl font-medium hover:bg-emerald-700 transition text-sm">
                  {editNote ? 'Update Note' : 'Save Note'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
