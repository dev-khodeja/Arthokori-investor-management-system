import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  getPendingTransactions, getAllTransactions,
  approveTransaction, rejectTransaction,
  getAllFeedback, replyToFeedback,
  getAdminNotes, createAdminNote, updateAdminNote, deleteAdminNote,
  getAdminTodos, createAdminTodo, updateAdminTodo, deleteAdminTodo,
  getAllExpenses, approveExpense, rejectExpense,
  getAdminUsers,
  getAdminInbox, getAdminConversation, sendAdminMessage,
  getGroupMessages, sendGroupMessage,
  getAdminUnreadCount, getStaffDirectory,
} from '../services/api';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import MessagingPanel from './MessagingPanel';
import Logo from '../components/Logo';

const txTypeColor = {
  add_money: 'text-emerald-600', donation: 'text-blue-600', transfer: 'text-purple-600',
  withdraw: 'text-red-600', profit: 'text-emerald-600', loss: 'text-red-600', expense: 'text-orange-600',
};
const priorityColor = {
  high: 'text-red-600 bg-red-50 border-red-200',
  medium: 'text-yellow-600 bg-yellow-50 border-yellow-200',
  low: 'text-green-600 bg-green-50 border-green-200',
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const CATEGORY_ICONS = {
  food: '🍔', transport: '🚗', utilities: '💡', medical: '🏥', education: '📚',
  entertainment: '🎬', shopping: '🛍️', office: '🖥️', rent: '🏠', other: '📦',
};

export default function AccountantDashboard() {
  const navigate = useNavigate();
  const { admin, logout } = useAuth();
  const [activeTab, setActiveTab] = useState('pending');
  const [loading, setLoading] = useState(true);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const sidebarRef = useRef(null);

  const [pendingTx, setPendingTx] = useState([]);
  const [allTx, setAllTx] = useState([]);
  const [feedbacks, setFeedbacks] = useState([]);
  const [txFilter, setTxFilter] = useState({ status: '', type: '' });

  const [allUsers, setAllUsers] = useState([]);

  const [staffDirectory, setStaffDirectory] = useState([]);
  const [unreadMsgCount, setUnreadMsgCount] = useState(0);

  const token = localStorage.getItem('adminToken');

  const [notes, setNotes] = useState([]);
  const [todos, setTodos] = useState([]);
  const [noteModal, setNoteModal] = useState(false);
  const [editNote, setEditNote] = useState(null);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteReminder, setNoteReminder] = useState('');
  const [newTodo, setNewTodo] = useState('');
  const [todoPriority, setTodoPriority] = useState('medium');
  const [editTodo, setEditTodo] = useState(null);
  const [editTodoText, setEditTodoText] = useState('');

  const [expenses, setExpenses] = useState([]);
  const [expenseFilter, setExpenseFilter] = useState({ status: 'pending', month: '', year: new Date().getFullYear() });
  const [expRejectModal, setExpRejectModal] = useState(null);
  const [expRejectReason, setExpRejectReason] = useState('');

  const [reportYear, setReportYear] = useState(new Date().getFullYear());
  const [reportMonth, setReportMonth] = useState('');
  const [reportData, setReportData] = useState([]);
  const [reportLoading, setReportLoading] = useState(false);

  const [rejectModal, setRejectModal] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [feedbackReplyModal, setFeedbackReplyModal] = useState(null);
  const [replyText, setReplyText] = useState('');

  useEffect(() => {
    const h = (e) => {
      if (sidebarOpen && sidebarRef.current && !sidebarRef.current.contains(e.target))
        setSidebarOpen(false);
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [sidebarOpen]);

  useEffect(() => {
    document.body.style.overflow = sidebarOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [sidebarOpen]);

  useEffect(() => {
    if (!admin || admin.role !== 'accountant') { navigate('/accountant/login'); return; }
    loadPending();
  }, [admin]);

  useEffect(() => {
    getAdminUsers({ limit: 200 }).then(r => setAllUsers(r.data.data || [])).catch(() => { });
  }, []);

  useEffect(() => {
    if (activeTab === 'feedback') loadFeedback();
    if (activeTab === 'all-transactions') loadAllTx();
    if (activeTab === 'notes') loadNotes();
    if (activeTab === 'todos') loadTodos();
    if (activeTab === 'expenses') loadExpenses();
    if (activeTab === 'reports') loadReport();
    if (activeTab === 'messaging') loadMessagingMeta();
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

  const loadMessagingMeta = async () => {
    try {
      const r = await getStaffDirectory();
      setStaffDirectory(r.data.data || []);
      try {
        const u = await getAdminUnreadCount();
        setUnreadMsgCount(Number(u.data?.count || 0));
      } catch { }
    } catch { }
  };

  useEffect(() => { if (activeTab === 'all-transactions') loadAllTx(); }, [txFilter]);
  useEffect(() => { if (activeTab === 'expenses') loadExpenses(); }, [expenseFilter]);
  useEffect(() => { if (activeTab === 'reports') loadReport(); }, [reportYear, reportMonth]);

  const loadPending = async () => {
    try {
      const res = await getPendingTransactions();
      setPendingTx(res.data.data || []);
    } catch (err) {
      if (err.response?.status === 401) navigate('/accountant/login');
    } finally { setLoading(false); }
  };

  const loadAllTx = async () => {
    try {
      const params = {};
      if (txFilter.status) params.status = txFilter.status;
      if (txFilter.type) params.type = txFilter.type;
      const res = await getAllTransactions(params);
      setAllTx(res.data.data || []);
    } catch { }
  };

  const loadFeedback = async () => { try { const r = await getAllFeedback(); setFeedbacks(r.data.data || []); } catch { } };
  const loadNotes = async () => { try { const r = await getAdminNotes(); setNotes(r.data.data || []); } catch { } };
  const loadTodos = async () => { try { const r = await getAdminTodos(); setTodos(r.data.data || []); } catch { } };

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

  const loadReport = async () => {
    setReportLoading(true);
    try {
      const params = { status: 'approved' };
      if (reportYear) params.year = reportYear;
      if (reportMonth) params.month = reportMonth;
      const res = await getAllTransactions(params);
      const txs = res.data.data || [];
      const map = {};
      txs.forEach(tx => {
        if (!map[tx.accountNo]) map[tx.accountNo] = {
          accountNo: tx.accountNo,
          fullName: tx.user?.fullName || tx.accountNo,
          add_money: 0, donation: 0, withdraw: 0, expense: 0, profit: 0, loss: 0, transfer: 0, total: 0,
        };
        map[tx.accountNo][tx.type] = (map[tx.accountNo][tx.type] || 0) + tx.amount;
        if (['add_money', 'profit'].includes(tx.type))
          map[tx.accountNo].total += tx.amount;
        else
          map[tx.accountNo].total -= tx.amount;
      });
      setReportData(Object.values(map));
    } catch { toast.error('Failed to load report'); }
    finally { setReportLoading(false); }
  };

  const handleApprove = async (id) => {
    try {
      await approveTransaction(id);
      toast.success('Transaction approved!');
      loadPending();
      if (activeTab === 'all-transactions') loadAllTx();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const handleReject = async () => {
    try {
      await rejectTransaction(rejectModal, rejectReason);
      toast.success('Transaction rejected');
      setRejectModal(null); setRejectReason('');
      loadPending();
      if (activeTab === 'all-transactions') loadAllTx();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const handleExpenseApprove = async (id) => {
    try {
      await approveExpense(id);
      toast.success('Expense approved!');
      loadExpenses();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const handleExpenseReject = async () => {
    try {
      await rejectExpense(expRejectModal, expRejectReason);
      toast.success('Expense rejected');
      setExpRejectModal(null); setExpRejectReason('');
      loadExpenses();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const handleFeedbackReply = async () => {
    if (!replyText.trim()) { toast.error('Enter a reply'); return; }
    try {
      await replyToFeedback(feedbackReplyModal._id, replyText);
      toast.success('Reply sent!');
      setFeedbackReplyModal(null); setReplyText('');
      loadFeedback();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const openNoteModal = (note = null) => {
    setEditNote(note); setNoteTitle(note?.title || '');
    setNoteContent(note?.content || ''); setNoteReminder(''); setNoteModal(true);
  };
  const saveNote = async () => {
    if (!noteTitle.trim() || !noteContent.trim()) { toast.error('Title and content required'); return; }
    try {
      const payload = { title: noteTitle, content: noteContent };
      if (noteReminder) payload.reminderAt = noteReminder;
      if (editNote) { await updateAdminNote(editNote._id, payload); toast.success('Note updated'); }
      else { await createAdminNote(payload); toast.success('Note created'); }
      setNoteModal(false); loadNotes();
    } catch { toast.error('Failed to save note'); }
  };
  const handleDeleteNote = async (id) => {
    if (!window.confirm('Delete this note?')) return;
    try { await deleteAdminNote(id); toast.success('Deleted'); loadNotes(); } catch { toast.error('Failed'); }
  };

  const handleAddTodo = async (e) => {
    e.preventDefault();
    if (!newTodo.trim()) return;
    try { await createAdminTodo({ task: newTodo, priority: todoPriority }); setNewTodo(''); setTodoPriority('medium'); loadTodos(); }
    catch { toast.error('Failed'); }
  };
  const toggleTodo = async (todo) => {
    try { await updateAdminTodo(todo._id, { ...todo, completed: !todo.completed }); loadTodos(); }
    catch { toast.error('Failed'); }
  };
  const handleDeleteTodo = async (id) => {
    try { await deleteAdminTodo(id); loadTodos(); } catch { toast.error('Failed'); }
  };
  const saveEditTodo = async (todo) => {
    if (!editTodoText.trim()) return;
    try {
      await updateAdminTodo(todo._id, { ...todo, task: editTodoText });
      toast.success('Task updated');
      setEditTodo(null); setEditTodoText('');
      loadTodos();
    } catch { toast.error('Failed to update'); }
  };

  const exportReportCSV = () => {
    if (!reportData.length) return;
    const headers = ['Account No', 'Name', 'Add Money', 'Donation', 'Withdraw', 'Expense', 'Profit', 'Loss', 'Net'];
    const rows = reportData.map(r => [r.accountNo, r.fullName, r.add_money, r.donation, r.withdraw, r.expense, r.profit, r.loss, r.total.toFixed(2)]);
    const csv = [headers, ...rows].map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `report-${reportYear}${reportMonth ? `-${reportMonth}` : ''}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleTabChange = (tabId) => { setActiveTab(tabId); setSidebarOpen(false); };

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-200 border-t-blue-600" />
    </div>
  );

  const allTabs = [
    { id: 'pending', label: 'Pending', icon: '⏳', badge: pendingTx.length > 0 ? pendingTx.length : null, permission: 'transactions' },
    { id: 'all-transactions', label: 'Transactions', icon: '💳', permission: 'transactions' },
    { id: 'expenses', label: 'Expenses', icon: '💸', permission: 'expenses' },
    { id: 'reports', label: 'Reports', icon: '📊' },
    { id: 'messaging', label: 'Messages', icon: '💬', badge: unreadMsgCount > 0 ? (unreadMsgCount > 99 ? '99+' : unreadMsgCount) : null, permission: 'messaging' },
    { id: 'feedback', label: 'Feedback', icon: '📩', permission: 'feedback' },
    { id: 'notes', label: 'Notes', icon: '📝', permission: 'notesTodos' },
    { id: 'todos', label: 'Todos', icon: '✅', permission: 'notesTodos' },
  ];
  const tabs = allTabs.filter(t =>
    (!t.permission || admin?.role !== 'accountant' || admin?.permissions?.[t.permission] !== false)
  );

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
              <p className="font-bold text-white text-sm heading-premium">Accountant Panel</p>
              <p className="text-[#e6cf98]/80 text-xs">{admin?.name}</p>
            </div>
          </div>
          <button onClick={() => setSidebarOpen(false)}
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-white/15 text-white hover:bg-white/25 transition-colors">✕</button>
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
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium mb-1 transition-all duration-200 ease-premium ${activeTab === tab.id ? 'bg-[#0f1a33] text-[#f3e3b8] shadow-premium' : 'text-slate-600 hover:bg-slate-100 hover:translate-x-0.5'
                }`}>
              <span className="text-base">{tab.icon}</span>
              <span className="flex-1 text-left">{tab.label}</span>
              {tab.badge && (
                <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${activeTab === tab.id ? 'bg-white text-blue-700' : 'bg-red-500 text-white'
                  }`}>{tab.badge}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-100">
          <button onClick={() => { logout(); navigate('/accountant/login'); }}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-red-500 hover:bg-red-50 transition">
            <span>🚪</span> Logout
          </button>
        </div>
      </div>

      <div className="bg-[#fbfaf6]/90 backdrop-blur-md border-b border-slate-200 sticky top-0 z-30 shadow-premium">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)}
              className="md:hidden relative p-2 text-slate-600 hover:bg-slate-100 rounded-lg transition">
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <path d="M2.5 5H17.5M2.5 10H17.5M2.5 15H17.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
              {pendingTx.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center">
                  {pendingTx.length > 9 ? '9+' : pendingTx.length}
                </span>
              )}
            </button>
            <div className="flex items-center gap-3">
              <span className="hidden sm:inline"><Logo variant="dark" size="sm" /></span>
              <div className="sm:border-l sm:border-slate-200 sm:pl-3">
                <p className="font-display font-semibold text-slate-900 text-base">Accountant Desk</p>
                <p className="text-xs text-slate-400">{admin?.name}</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {pendingTx.length > 0 && (
              <span className="hidden sm:inline bg-red-500 text-white text-xs font-bold px-2.5 py-1 rounded-full animate-pulse">
                {pendingTx.length} pending
              </span>
            )}
            <button onClick={() => { logout(); navigate('/accountant/login'); }}
              className="text-sm text-red-500 hover:text-red-700 hover:bg-red-50 px-3 py-1.5 rounded-lg transition hidden sm:block">
              Logout
            </button>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 overflow-x-auto hidden md:block">
          <div className="flex gap-0.5">
            {tabs.map(tab => (
              <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium whitespace-nowrap border-b-2 transition-all duration-200 ease-premium ${activeTab === tab.id ? 'border-blue-600 text-blue-700 bg-blue-50/60' : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50'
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

      <div className="max-w-7xl mx-auto px-4 py-6">

        {activeTab !== 'messaging' && (
          <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 mb-5 flex items-center gap-2 text-sm text-blue-700">
            <span>ℹ️</span>
            <span>Accountant view — investor personal details and balances are hidden for privacy.</span>
          </div>
        )}

        {activeTab === 'pending' && (
          <div className="space-y-4">
            <h2 className="text-xl heading-premium text-slate-800">Pending Transactions</h2>
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-premium">
              {pendingTx.length === 0 ? (
                <div className="text-center py-16 text-slate-400">
                  <p className="text-4xl mb-3">✅</p>
                  <p className="text-sm">No pending transactions!</p>
                </div>
              ) : (
                pendingTx.map(tx => (
                  <div key={tx._id} className="p-4 border-b border-slate-100 last:border-0 flex items-start gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-sm font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-lg">{tx.accountNo}</span>
                        <span className={`text-sm capitalize font-medium ${txTypeColor[tx.type]}`}>{tx.type.replace(/_/g, ' ')}</span>
                        <span className="font-bold text-slate-800 text-sm">৳{tx.amount.toLocaleString()}</span>
                      </div>
                      {tx.phone && <p className="text-xs text-slate-500 mt-1">📱 {tx.phone}</p>}
                      {tx.description && <p className="text-xs text-slate-400 mt-0.5">{tx.description}</p>}
                      <p className="text-xs text-slate-400 mt-1">{format(new Date(tx.createdAt), 'dd MMM yyyy, hh:mm a')}</p>
                      {tx.proofUrl && (
                        <a href={tx.proofUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-500 hover:underline mt-1 block">
                          📎 View Payment Proof
                        </a>
                      )}
                    </div>
                    <div className="flex gap-2 flex-shrink-0">
                      <button onClick={() => handleApprove(tx._id)}
                        className="btn-premium bg-emerald-500 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-emerald-600 hover:-translate-y-0.5 shadow-premium transition">
                        ✓ Approve
                      </button>
                      <button onClick={() => setRejectModal(tx._id)}
                        className="bg-red-100 text-red-700 px-4 py-2 rounded-xl text-sm font-medium hover:bg-red-200 transition">
                        ✕ Reject
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === 'all-transactions' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <h2 className="text-xl font-bold text-slate-800">All Transactions</h2>
              <div className="flex gap-2">
                <select value={txFilter.status} onChange={e => setTxFilter(f => ({ ...f, status: e.target.value }))}
                  className="border border-slate-200 rounded-xl px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-500">
                  <option value="">All Status</option>
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </select>
                <select value={txFilter.type} onChange={e => setTxFilter(f => ({ ...f, type: e.target.value }))}
                  className="border border-slate-200 rounded-xl px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-500">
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
                        <span className={`text-sm capitalize ${txTypeColor[tx.type]}`}>{tx.type.replace(/_/g, ' ')}</span>
                        <span className="font-bold text-slate-800 text-sm">৳{tx.amount.toLocaleString()}</span>
                      </div>
                      {tx.phone && <p className="text-xs text-slate-400">📱 {tx.phone}</p>}
                      <p className="text-xs text-slate-400">{format(new Date(tx.createdAt), 'dd MMM yyyy')}</p>
                      {tx.proofUrl && (
                        <a href={tx.proofUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-500 hover:underline">📎 View Proof</a>
                      )}
                    </div>
                    <span className={`text-xs px-2.5 py-1 rounded-full font-medium flex-shrink-0 ${tx.status === 'approved' ? 'bg-emerald-100 text-emerald-700' :
                        tx.status === 'rejected' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                      }`}>{tx.status}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === 'expenses' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <h2 className="text-xl font-bold text-slate-800">Expense Requests</h2>
              <div className="flex gap-2 flex-wrap">
                <select value={expenseFilter.status} onChange={e => setExpenseFilter(f => ({ ...f, status: e.target.value }))}
                  className="border border-slate-200 rounded-xl px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-500">
                  <option value="">All Status</option>
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </select>
                <select value={expenseFilter.month} onChange={e => setExpenseFilter(f => ({ ...f, month: e.target.value }))}
                  className="border border-slate-200 rounded-xl px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-500">
                  <option value="">All Months</option>
                  {MONTHS.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
                </select>
                <select value={expenseFilter.year} onChange={e => setExpenseFilter(f => ({ ...f, year: e.target.value }))}
                  className="border border-slate-200 rounded-xl px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-500">
                  {[2024, 2025, 2026, 2027].map(y => <option key={y} value={y}>{y}</option>)}
                </select>
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              {expenses.length === 0 ? (
                <div className="text-center py-16 text-slate-400">
                  <p className="text-4xl mb-3">💸</p>
                  <p className="text-sm">No expense requests found</p>
                </div>
              ) : (
                expenses.map(exp => (
                  <div key={exp._id} className="p-4 border-b border-slate-100 last:border-0 flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-orange-50 flex items-center justify-center text-xl flex-shrink-0">
                      {CATEGORY_ICONS[exp.category] || '📦'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs text-slate-500 bg-slate-50 px-2 py-0.5 rounded">{exp.accountNo}</span>
                        <span className="text-sm font-medium text-orange-600 capitalize">{exp.category}</span>
                        <span className="font-bold text-slate-800 text-sm">৳{exp.amount.toLocaleString()}</span>
                      </div>
                      {exp.description && <p className="text-xs text-slate-500 mt-1">{exp.description}</p>}
                      <p className="text-xs text-slate-400 mt-1">{MONTHS[(exp.month || 1) - 1]} {exp.year} · {format(new Date(exp.createdAt), 'dd MMM yyyy')}</p>
                      {exp.status === 'rejected' && exp.rejectionReason && (
                        <p className="text-xs text-red-500 mt-1">Reason: {exp.rejectionReason}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${exp.status === 'approved' ? 'bg-emerald-100 text-emerald-700' :
                          exp.status === 'rejected' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                        }`}>{exp.status}</span>
                      {exp.status === 'pending' && (
                        <>
                          <button onClick={() => handleExpenseApprove(exp._id)}
                            className="bg-emerald-500 text-white px-3 py-1.5 rounded-xl text-xs font-medium hover:bg-emerald-600 transition">✓</button>
                          <button onClick={() => { setExpRejectModal(exp._id); setExpRejectReason(''); }}
                            className="bg-red-100 text-red-700 px-3 py-1.5 rounded-xl text-xs font-medium hover:bg-red-200 transition">✕</button>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === 'reports' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <h2 className="text-xl font-bold text-slate-800">Transaction Reports</h2>
              <div className="flex gap-2 flex-wrap items-center">
                <select value={reportMonth} onChange={e => setReportMonth(e.target.value)}
                  className="border border-slate-200 rounded-xl px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-500">
                  <option value="">All Months</option>
                  {MONTHS.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
                </select>
                <select value={reportYear} onChange={e => setReportYear(e.target.value)}
                  className="border border-slate-200 rounded-xl px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-500">
                  {[2024, 2025, 2026, 2027].map(y => <option key={y} value={y}>{y}</option>)}
                </select>
                <button onClick={exportReportCSV}
                  className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-xs font-medium hover:bg-emerald-700 transition">
                  ⬇️ Export CSV
                </button>
              </div>
            </div>
            {reportData.length > 0 && (() => {
              const totals = reportData.reduce((acc, r) => {
                acc.add_money += r.add_money || 0; acc.donation += r.donation || 0;
                acc.withdraw += r.withdraw || 0; acc.expense += r.expense || 0;
                acc.profit += r.profit || 0; acc.loss += r.loss || 0;
                return acc;
              }, { add_money: 0, donation: 0, withdraw: 0, expense: 0, profit: 0, loss: 0 });
              return (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  {[
                    { label: 'Add Money', val: totals.add_money, color: 'emerald' },
                    { label: 'Donation', val: totals.donation, color: 'blue' },
                    { label: 'Withdraw', val: totals.withdraw, color: 'red' },
                    { label: 'Expense', val: totals.expense, color: 'orange' },
                    { label: 'Profit', val: totals.profit, color: 'emerald' },
                    { label: 'Loss', val: totals.loss, color: 'red' },
                  ].map(s => (
                    <div key={s.label} className="bg-white rounded-xl border border-slate-200 p-3 text-center">
                      <p className="text-xs text-slate-500 mb-1">{s.label}</p>
                      <p className={`font-bold text-sm text-${s.color}-600`}>৳{s.val.toLocaleString()}</p>
                    </div>
                  ))}
                </div>
              );
            })()}
            {reportData.length > 0 && (
              <div className={`rounded-xl p-4 flex items-center justify-between ${reportData.reduce((a, r) => a + r.total, 0) >= 0 ? 'bg-emerald-50 border border-emerald-200' : 'bg-red-50 border border-red-200'
                }`}>
                <span className="font-semibold text-sm text-slate-700">Net — {reportMonth ? MONTHS[reportMonth - 1] : 'All'} {reportYear}</span>
                <span className={`text-xl font-bold ${reportData.reduce((a, r) => a + r.total, 0) >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                  ৳{reportData.reduce((a, r) => a + r.total, 0).toLocaleString()}
                </span>
              </div>
            )}
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="overflow-x-auto">
                {reportLoading ? (
                  <div className="text-center py-10"><div className="animate-spin rounded-full h-8 w-8 border-4 border-blue-200 border-t-blue-600 mx-auto" /></div>
                ) : reportData.length === 0 ? (
                  <div className="text-center py-12 text-slate-400">
                    <p className="text-4xl mb-3">📊</p>
                    <p className="text-sm">No data for selected period</p>
                  </div>
                ) : (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200">
                        {['Account', 'Add Money', 'Donation', 'Withdraw', 'Expense', 'Profit', 'Loss', 'Net'].map(h => (
                          <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-slate-500">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {reportData.map(r => (
                        <tr key={r.accountNo} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                          <td className="px-4 py-3"><span className="font-mono text-xs bg-slate-100 px-2 py-0.5 rounded">{r.accountNo}</span></td>
                          <td className="px-4 py-3 text-emerald-600 font-medium">৳{(r.add_money || 0).toLocaleString()}</td>
                          <td className="px-4 py-3 text-blue-600 font-medium">৳{(r.donation || 0).toLocaleString()}</td>
                          <td className="px-4 py-3 text-red-600 font-medium">৳{(r.withdraw || 0).toLocaleString()}</td>
                          <td className="px-4 py-3 text-orange-600 font-medium">৳{(r.expense || 0).toLocaleString()}</td>
                          <td className="px-4 py-3 text-emerald-600 font-medium">৳{(r.profit || 0).toLocaleString()}</td>
                          <td className="px-4 py-3 text-red-600 font-medium">৳{(r.loss || 0).toLocaleString()}</td>
                          <td className={`px-4 py-3 font-bold ${r.total >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                            ৳{r.total.toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'messaging' && (
          <MessagingPanel
            viewerType="accountant"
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
                <div className="text-center py-12 text-slate-400">
                  <p className="text-4xl mb-3">💬</p>
                  <p className="text-sm">No feedback yet</p>
                </div>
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
                          className="text-sm bg-blue-100 text-blue-700 hover:bg-blue-200 px-3 py-1.5 rounded-lg flex-shrink-0 transition">
                          Reply
                        </button>
                      )}
                    </div>
                    {fb.reply && (
                      <div className="mt-3 bg-emerald-50 border border-emerald-100 rounded-xl p-3">
                        <p className="text-xs font-semibold text-emerald-700 mb-1">Reply:</p>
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
              <h2 className="text-xl font-bold text-slate-800">My Notes</h2>
              <button onClick={() => openNoteModal()}
                className="bg-blue-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-blue-700 transition">
                + New Note
              </button>
            </div>
            {notes.length === 0 ? (
              <div className="text-center py-16 text-slate-400">
                <p className="text-4xl mb-3">📝</p>
                <p className="text-sm">No notes yet.</p>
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
            <h2 className="text-xl font-bold text-slate-800">My Todo List</h2>
            <form onSubmit={handleAddTodo} className="bg-white rounded-2xl border border-slate-200 p-4 flex gap-3 flex-wrap">
              <input value={newTodo} onChange={e => setNewTodo(e.target.value)} placeholder="Add a new task..."
                className="flex-1 min-w-48 border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500" />
              <select value={todoPriority} onChange={e => setTodoPriority(e.target.value)}
                className="border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500">
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
              <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-blue-700 transition">Add</button>
            </form>
            <div className="space-y-2">
              {todos.length === 0 ? (
                <div className="text-center py-12 text-slate-400">
                  <p className="text-4xl mb-2">✅</p>
                  <p className="text-sm">No tasks yet</p>
                </div>
              ) : (
                todos.map(todo => (
                  <div key={todo._id} className={`bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3 ${todo.completed ? 'opacity-60' : ''}`}>
                    <button onClick={() => toggleTodo(todo)}
                      className={`w-6 h-6 rounded-full border-2 flex-shrink-0 flex items-center justify-center transition ${todo.completed ? 'bg-blue-500 border-blue-500 text-white text-xs' : 'border-slate-300 hover:border-blue-400'
                        }`}>
                      {todo.completed && '✓'}
                    </button>
                    {editTodo === todo._id ? (
                      <div className="flex-1 flex gap-2">
                        <input value={editTodoText} onChange={e => setEditTodoText(e.target.value)}
                          onKeyDown={e => { if (e.key === 'Enter') saveEditTodo(todo); if (e.key === 'Escape') setEditTodo(null); }}
                          className="flex-1 border border-blue-300 rounded-lg px-2 py-1 text-sm outline-none focus:ring-2 focus:ring-blue-500" autoFocus />
                        <button onClick={() => saveEditTodo(todo)} className="text-xs bg-blue-600 text-white px-2 py-1 rounded-lg hover:bg-blue-700">Save</button>
                        <button onClick={() => setEditTodo(null)} className="text-xs bg-slate-100 text-slate-600 px-2 py-1 rounded-lg">Cancel</button>
                      </div>
                    ) : (
                      <p className={`flex-1 text-sm font-medium ${todo.completed ? 'line-through text-slate-400' : 'text-slate-800'}`}>{todo.task}</p>
                    )}
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium border ${priorityColor[todo.priority]}`}>{todo.priority}</span>
                    {editTodo !== todo._id && (
                      <button onClick={() => { setEditTodo(todo._id); setEditTodoText(todo.task); }}
                        className="text-slate-300 hover:text-blue-500 transition">✏️</button>
                    )}
                    <button onClick={() => handleDeleteTodo(todo._id)} className="text-slate-300 hover:text-red-500 transition">🗑️</button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {rejectModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
            <h3 className="text-lg font-bold text-slate-800 mb-4">Reject Transaction</h3>
            <textarea value={rejectReason} onChange={e => setRejectReason(e.target.value)}
              placeholder="Reason for rejection (optional)..." rows={3}
              className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-red-500 resize-none" />
            <div className="flex gap-3 mt-4">
              <button onClick={() => setRejectModal(null)} className="flex-1 border border-slate-200 text-slate-700 py-2.5 rounded-xl hover:bg-slate-50 text-sm transition">Cancel</button>
              <button onClick={handleReject} className="flex-1 bg-red-600 text-white py-2.5 rounded-xl font-medium hover:bg-red-700 text-sm transition">Reject</button>
            </div>
          </div>
        </div>
      )}

      {expRejectModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
            <h3 className="text-lg font-bold text-slate-800 mb-4">Reject Expense</h3>
            <textarea value={expRejectReason} onChange={e => setExpRejectReason(e.target.value)}
              placeholder="Reason for rejection (optional)..." rows={3}
              className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-red-500 resize-none" />
            <div className="flex gap-3 mt-4">
              <button onClick={() => setExpRejectModal(null)} className="flex-1 border border-slate-200 text-slate-700 py-2.5 rounded-xl hover:bg-slate-50 text-sm transition">Cancel</button>
              <button onClick={handleExpenseReject} className="flex-1 bg-red-600 text-white py-2.5 rounded-xl font-medium hover:bg-red-700 text-sm transition">Reject</button>
            </div>
          </div>
        </div>
      )}

      {feedbackReplyModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
            <h3 className="text-lg font-bold text-slate-800 mb-2">Reply to Feedback</h3>
            <p className="text-sm text-slate-600 bg-slate-50 rounded-xl p-3 mb-4">{feedbackReplyModal.message}</p>
            <textarea value={replyText} onChange={e => setReplyText(e.target.value)} placeholder="Write your reply..." rows={4}
              className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-emerald-500 resize-none" />
            <div className="flex gap-3 mt-4">
              <button onClick={() => setFeedbackReplyModal(null)} className="flex-1 border border-slate-200 text-slate-700 py-2.5 rounded-xl hover:bg-slate-50 text-sm transition">Cancel</button>
              <button onClick={handleFeedbackReply} className="flex-1 bg-emerald-600 text-white py-2.5 rounded-xl font-medium hover:bg-emerald-700 text-sm transition">Send Reply</button>
            </div>
          </div>
        </div>
      )}

      {noteModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6">
            <h3 className="text-lg font-bold text-slate-800 mb-4">{editNote ? 'Edit Note' : 'New Note'}</h3>
            <div className="space-y-4">
              <input value={noteTitle} onChange={e => setNoteTitle(e.target.value)} placeholder="Note title..."
                className="w-full border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500 font-medium text-sm" />
              <textarea value={noteContent} onChange={e => setNoteContent(e.target.value)} placeholder="Note content..." rows={5}
                className="w-full border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500 resize-none text-sm" />
              <div>
                <label className="text-xs font-medium text-slate-600 block mb-1">⏰ Email Reminder (optional)</label>
                <input type="datetime-local" value={noteReminder} onChange={e => setNoteReminder(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-amber-500" />
              </div>
              <div className="flex gap-3">
                <button onClick={() => setNoteModal(false)} className="flex-1 border border-slate-200 text-slate-700 py-2.5 rounded-xl hover:bg-slate-50 text-sm transition">Cancel</button>
                <button onClick={saveNote} className="flex-1 bg-blue-600 text-white py-2.5 rounded-xl font-medium hover:bg-blue-700 text-sm transition">
                  {editNote ? 'Update' : 'Save'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
