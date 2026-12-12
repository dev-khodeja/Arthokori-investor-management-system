import { useState, useEffect, useRef, useCallback } from 'react';
import { format } from 'date-fns';
import toast      from 'react-hot-toast';
import axios      from 'axios';
import { getSocket } from '../utils/socket';

const API = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

const buildConvId = (a, b) => [a, b].sort().join('__');

const URL_RE = /(https?:\/\/[^\s]+)/g;
function MessageText({ text }) {
  if (!text) return null;
  const parts = text.split(URL_RE);
  return (
    <span className="text-sm leading-relaxed break-words whitespace-pre-wrap">
      {parts.map((p, i) =>
        URL_RE.test(p)
          ? <a key={i} href={p} target="_blank" rel="noopener noreferrer"
               className="underline opacity-90 hover:opacity-100 break-all">{p}</a>
          : p
      )}
    </span>
  );
}

const AVATAR_COLORS = {
  admin:      'bg-red-500',
  accountant: 'bg-blue-600',
  user:       'bg-emerald-500',
};
function Avatar({ name, role, size = 8 }) {
  return (
    <div className={`w-${size} h-${size} rounded-full flex items-center justify-center
      text-white text-xs font-bold flex-shrink-0 ${AVATAR_COLORS[role] || 'bg-slate-400'}`}>
      {name?.[0]?.toUpperCase() || '?'}
    </div>
  );
}

function Bubble({ msg, isMe, showAccountNo }) {
  const bubble = isMe
    ? 'bg-emerald-500 text-white rounded-br-sm'
    : msg.senderType === 'admin'
      ? 'bg-blue-100 text-slate-800 rounded-bl-sm'
      : msg.senderType === 'accountant'
        ? 'bg-purple-100 text-slate-800 rounded-bl-sm'
        : 'bg-slate-100 text-slate-800 rounded-bl-sm';

  const timeCls = isMe ? 'text-emerald-100' : 'text-slate-400';

  return (
    <div className={`flex gap-2 mb-3 ${isMe ? 'flex-row-reverse' : 'flex-row'}`}>
      {!isMe && <Avatar name={msg.senderName} role={msg.senderType} size={8} />}
      <div className={`max-w-[75%] sm:max-w-xs lg:max-w-md flex flex-col gap-0.5 ${isMe ? 'items-end' : 'items-start'}`}>
        {!isMe && (
          <div className="flex items-center gap-1.5 px-1 flex-wrap">
            <span className="text-xs font-semibold text-slate-600">{msg.senderName}</span>
            {showAccountNo && msg.senderType === 'user' && (
              <span className="text-xs text-slate-400 font-mono bg-slate-100 px-1.5 py-0.5 rounded-full">
                #{msg.senderId}
              </span>
            )}
            {msg.senderType !== 'user' && (
              <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium
                ${msg.senderType === 'admin'
                  ? 'bg-red-100 text-red-700'
                  : 'bg-purple-100 text-purple-700'}`}>
                {msg.senderType}
              </span>
            )}
          </div>
        )}
        <div className={`rounded-2xl px-4 py-2.5 shadow-sm ${bubble} relative`}>
          {msg.imageUrl && (
            <img
              src={msg.imageUrl} alt="attachment"
              onClick={() => window.open(msg.imageUrl, '_blank')}
              className="rounded-xl max-w-full mb-2 cursor-pointer hover:opacity-90 max-h-48 object-cover"
            />
          )}
          {msg.message && <MessageText text={msg.message} />}
          <p className={`text-xs mt-1 ${timeCls}`}>
            {format(new Date(msg.createdAt), 'hh:mm a · dd MMM')}
          </p>
        </div>
        {isMe && (
          <span className="text-xs text-slate-400 px-1">
            {msg.isRead ? '✓✓' : '✓'}
          </span>
        )}
      </div>
    </div>
  );
}

function AddContactModal({ viewerType, onAdd, onClose }) {
  const [acno, setAcno] = useState('');
  const [info, setInfo] = useState(null);
  const [err,  setErr]  = useState('');
  const [busy, setBusy] = useState(false);

  const lookup = async () => {
    if (!acno.trim()) return;
    setErr(''); setInfo(null);
    try {
      const r = await axios.get(
        `${API}/transactions/validate-account/${acno.trim()}`,
        { headers: { Authorization: `Bearer ${viewerType === 'user' ? localStorage.getItem('token') : localStorage.getItem('adminToken')}` } }
      );
      setInfo(r.data.data);
    } catch {
      setErr('এই account number এ কোনো user নেই');
    }
  };

  const add = async () => {
    setBusy(true);
    try {
      await axios.post(
        `${API}/contacts/add`,
        { accountNo: acno.trim() },
        { headers: { Authorization: `Bearer ${viewerType === 'user' ? localStorage.getItem('token') : localStorage.getItem('adminToken')}` } }
      );
      toast.success(`${info.fullName} কে add করা হয়েছে`);
      onAdd({ accountNo: info.accountNo, fullName: info.fullName });
      onClose();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Add করা যায়নি');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-sm shadow-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-slate-800">নতুন Contact Add করুন</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 text-xl">×</button>
        </div>
        <p className="text-xs text-slate-500 mb-3">যার সাথে chat করতে চান তার Account Number দিন</p>
        <div className="flex gap-2 mb-3">
          <input
            value={acno}
            onChange={e => { setAcno(e.target.value); setInfo(null); setErr(''); }}
            onKeyDown={e => e.key === 'Enter' && lookup()}
            placeholder="Account Number (যেমন: 0001)"
            className="flex-1 border border-slate-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-400"
          />
          <button onClick={lookup}
            className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2.5 rounded-xl text-sm font-medium transition">
            খুঁজুন
          </button>
        </div>
        {err  && <p className="text-xs text-red-500 mb-3">{err}</p>}
        {info && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 mb-4 flex items-center gap-3">
            <Avatar name={info.fullName} role="user" size={10} />
            <div>
              <p className="text-sm font-semibold text-slate-800">{info.fullName}</p>
              <p className="text-xs text-slate-500 font-mono">#{info.accountNo}</p>
            </div>
          </div>
        )}
        <div className="flex gap-2">
          <button onClick={onClose}
            className="flex-1 border border-slate-200 text-slate-600 py-2.5 rounded-xl text-sm hover:bg-slate-50 transition">
            বাতিল
          </button>
          <button onClick={add} disabled={!info || busy}
            className="flex-1 bg-emerald-600 text-white py-2.5 rounded-xl text-sm font-semibold hover:bg-emerald-700 transition disabled:opacity-50">
            {busy ? 'Adding...' : 'Add করুন'}
          </button>
        </div>
      </div>
    </div>
  );
}

function SidebarItem({ id, name, subText, active, unread, lastMsg, role, isOnline, onClick }) {
  return (
    <button onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-slate-50
        transition border-b border-slate-50
        ${active ? 'bg-emerald-50 border-l-[3px] border-l-emerald-500' : ''}`}>
      <div className="relative flex-shrink-0">
        <Avatar name={name} role={role} size={9} />
        {isOnline && (
          <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-400 rounded-full border-2 border-white" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-1">
          <p className="text-sm font-semibold text-slate-800 truncate">{name}</p>
          {unread > 0 && (
            <span className="bg-red-500 text-white text-xs font-bold px-1.5 py-0.5 rounded-full flex-shrink-0">
              {unread}
            </span>
          )}
        </div>
        <p className="text-xs text-slate-400 truncate">{lastMsg || subText}</p>
      </div>
    </button>
  );
}

export default function MessagingPanel({
  viewerType,
  viewerId,
  viewerName,
  token,
  staffList = [],
  staffDirectory = [],
  userDirectory = [],
}) {
  const endRef   = useRef(null);
  const fileRef  = useRef(null);
  const typingTm = useRef(null);

  const [tab,       setTab]       = useState('private');
  const [chatWith,  setChatWith]  = useState(null);
  const [messages,  setMessages]  = useState([]);
  const [text,      setText]      = useState('');
  const [image,     setImage]     = useState(null);
  const [sending,   setSending]   = useState(false);
  const [loading,   setLoading]   = useState(false);
  const [connected, setConnected] = useState(false);

  const [contacts,     setContacts]     = useState([]);
  const [inbox,        setInbox]        = useState([]);
  const [userInbox,    setUserInbox]    = useState([]);
  const [onlineUsers,  setOnlineUsers]  = useState({});
  const [typingMap,    setTypingMap]    = useState({});
  const [userSearch,   setUserSearch]   = useState('');
  const [showAddModal, setShowAddModal] = useState(false);

  const [sidebarOpen, setSidebarOpen] = useState(false);

  const isGroup  = tab === 'group';
  const isUser   = viewerType === 'user';

  const authHdr = useCallback(() => {
    try {
      const t = viewerType === 'user' ? localStorage.getItem('token') : localStorage.getItem('adminToken');
      return t ? { Authorization: `Bearer ${t}` } : {};
    } catch { return {}; }
  }, [viewerType]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) { console.warn('MessagingPanel: socket not initialized.'); return; }

    const onConnect    = () => setConnected(true);
    const onDisconnect = () => setConnected(false);

    const onPrivateMsg = (msg) => {
      setChatWith(cw => {
        if (cw && !isGroup) {
          const openConvId = buildConvId(viewerId, cw.id);
          if (msg.conversationId === openConvId) {
            setMessages(prev => prev.some(m => m._id === msg._id) ? prev : [...prev, msg]);
          } else { scheduleRefresh(); }
        } else { scheduleRefresh(); }
        return cw;
      });
    };

    const onGroupMsg = (msg) => {
      setTab(t => {
        if (t === 'group') {
          setMessages(prev => prev.some(m => m._id === msg._id) ? prev : [...prev, msg]);
        }
        return t;
      });
    };

    const onDeleted = ({ _id, conversationId }) => {
      setMessages(prev => prev.filter(m => m._id !== _id));
      if (conversationId) scheduleRefresh();
    };
    const onGroupDeleted = ({ _id }) => {
      setMessages(prev => prev.filter(m => m._id !== _id));
      scheduleRefresh();
    };

    const onTyping = ({ userId, name, conversationId }) => {
      if (userId === viewerId) return;
      setTypingMap(prev => ({ ...prev, [conversationId]: name }));
      setTimeout(() => {
        setTypingMap(prev => { const n = { ...prev }; delete n[conversationId]; return n; });
      }, 3500);
    };
    const onStopTyping = ({ conversationId }) => {
      setTypingMap(prev => { const n = { ...prev }; delete n[conversationId]; return n; });
    };

    const onRead = ({ conversationId }) => {
      setMessages(prev => prev.map(m => m.conversationId === conversationId ? { ...m, isRead: true } : m));
    };

    const onOnline = ({ userId, online }) => {
      setOnlineUsers(prev => ({ ...prev, [userId]: online }));
    };

    if (socket.connected) setConnected(true);

    socket.on('connect',           onConnect);
    socket.on('disconnect',        onDisconnect);
    socket.on('new_message',       onPrivateMsg);
    socket.on('new_group_message', onGroupMsg);
    socket.on('typing',            onTyping);
    socket.on('stop_typing',       onStopTyping);
    socket.on('messages_read',     onRead);
    socket.on('user_online',       onOnline);
    socket.on('message_deleted',   onDeleted);
    socket.on('group_message_deleted', onGroupDeleted);

    return () => {
      socket.off('connect', onConnect); socket.off('disconnect', onDisconnect);
      socket.off('new_message', onPrivateMsg); socket.off('new_group_message', onGroupMsg);
      socket.off('typing', onTyping); socket.off('stop_typing', onStopTyping);
      socket.off('messages_read', onRead); socket.off('user_online', onOnline);
      socket.off('message_deleted', onDeleted); socket.off('group_message_deleted', onGroupDeleted);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewerId]);

  const refreshRef = useRef(null);
  const scheduleRefresh = () => {
    if (refreshRef.current) clearTimeout(refreshRef.current);
    refreshRef.current = setTimeout(() => { refreshContacts(); refreshInbox(); }, 400);
  };

  const refreshContacts = useCallback(async () => {
    if (!isUser) return;
    try {
      const r = await axios.get(`${API}/contacts`, { headers: authHdr() });
      setContacts(r.data.data || []);
    } catch {}
  }, [isUser, authHdr]);

  const refreshInbox = useCallback(async () => {
    if (isUser) return;
    try {
      const r = await axios.get(`${API}/admin/messages/inbox`, { headers: authHdr() });
      setInbox(r.data.data || []);
    } catch {}
  }, [isUser, authHdr]);

  const refreshUserInbox = useCallback(async () => {
    if (!isUser) return;
    try {
      const r = await axios.get(`${API}/messages/inbox`, { headers: authHdr() });
      setUserInbox(r.data.data || []);
    } catch {}
  }, [isUser, authHdr]);

  useEffect(() => {
    refreshContacts();
    refreshInbox();
    refreshUserInbox();
  }, [refreshContacts, refreshInbox, refreshUserInbox]);

  const loadPrivate = useCallback(async (recipientId) => {
    setLoading(true);
    try {
      const ep = isUser ? `${API}/messages/conversation/${recipientId}` : `${API}/admin/messages/conversation/${recipientId}`;
      const r = await axios.get(ep, { headers: authHdr() });
      setMessages(r.data.data || []);
    } catch { setMessages([]); } finally { setLoading(false); }
  }, [isUser, authHdr]);

  const loadGroup = useCallback(async () => {
    setLoading(true);
    try {
      const ep = isUser ? `${API}/messages/group` : `${API}/admin/messages/group`;
      const r = await axios.get(ep, { headers: authHdr() });
      setMessages(r.data.data || []);
    } catch { setMessages([]); } finally { setLoading(false); }
  }, [isUser, authHdr]);

  const openChat = (id, name, type = 'user') => {
    setTab('private');
    setChatWith({ id, name, type });
    setMessages([]);
    setText(''); setImage(null);
    loadPrivate(id);
    getSocket()?.emit('join_conversation', { conversationId: buildConvId(viewerId, id) });
    scheduleRefresh();
    setSidebarOpen(false);
  };

  const openGroup = () => {
    setTab('group');
    setChatWith(null);
    setMessages([]);
    setText(''); setImage(null);
    loadGroup();
    setSidebarOpen(false);
  };

  const handleTyping = () => {
    if (!chatWith || isGroup) return;
    const convId = buildConvId(viewerId, chatWith.id);
    getSocket()?.emit('typing_start', { conversationId: convId });
    clearTimeout(typingTm.current);
    typingTm.current = setTimeout(() => {
      getSocket()?.emit('typing_stop', { conversationId: convId });
    }, 2500);
  };

  const handleSend = async (e) => {
    e?.preventDefault();
    if (!text.trim() && !image) return;
    if (!isGroup && !chatWith) { toast.error('কাউকে select করুন'); return; }

    setSending(true);
    const fd = new FormData();
    if (text.trim()) fd.append('message', text.trim());
    if (image)       fd.append('image', image);

    try {
      if (isGroup) {
        const ep = isUser ? `${API}/messages/group/send` : `${API}/admin/messages/group/send`;
        await axios.post(ep, fd, { headers: { ...authHdr(), 'Content-Type': 'multipart/form-data' } });
      } else {
        fd.append('recipientId', chatWith.id);
        fd.append('recipientType', chatWith.type);
        const ep = isUser ? `${API}/messages/send` : `${API}/admin/messages/send`;
        const r = await axios.post(ep, fd, { headers: { ...authHdr(), 'Content-Type': 'multipart/form-data' } });
        if (r.data?.data) {
          setMessages(prev => prev.some(m => m._id === r.data.data._id) ? prev : [...prev, r.data.data]);
        }
      }
      setText(''); setImage(null);
      if (fileRef.current) fileRef.current.value = '';
      if (chatWith) getSocket()?.emit('typing_stop', { conversationId: buildConvId(viewerId, chatWith.id) });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Message পাঠানো যায়নি');
    } finally { setSending(false); }
  };

  const searchQ = userSearch.toLowerCase();
  const filteredContacts = contacts.filter(c =>
    c.fullName?.toLowerCase().includes(searchQ) || c.accountNo?.includes(userSearch)
  );
  const filteredInbox = inbox.filter(c =>
    c.fullName?.toLowerCase().includes(searchQ) || c.otherPartyId?.includes(userSearch) || c.email?.toLowerCase().includes(searchQ)
  );
  const filteredUserInbox = userInbox.filter(c =>
    c.fullName?.toLowerCase().includes(searchQ) || c.otherPartyId?.includes(userSearch) || c.email?.toLowerCase().includes(searchQ)
  );
  const inboxMap = (() => {
    const m = new Map();
    (isUser ? filteredUserInbox : filteredInbox).forEach(c => m.set(c.otherPartyId, c));
    return m;
  })();
  const staffFromDir = (staffDirectory || []).filter(s =>
    s?.id !== viewerId && (s?.name?.toLowerCase().includes(searchQ) || s?.id?.toLowerCase().includes(searchQ) || !userSearch)
  );
  const userFromDir = (userDirectory || [])
    .filter(u => u?.accountNo && u.accountNo !== viewerId)
    .filter(u => !userSearch || u.accountNo?.includes(userSearch) || u.fullName?.toLowerCase().includes(searchQ) || u.email?.toLowerCase().includes(searchQ))
    .slice(0, 50)
    .map(u => ({ id: u.accountNo, name: u.fullName || u.accountNo, type: 'user', subText: u.email || `#${u.accountNo}` }));
  const inboxUserIds = new Set(filteredUserInbox.filter(c => c.role === 'user').map(c => c.otherPartyId));
  const contactOnlyList = filteredContacts.filter(c => !inboxUserIds.has(c.accountNo));

  const canDelete = (msg) => {
    if (!msg?._id) return false;
    if (isUser) return msg.senderType === 'user' && msg.senderId === viewerId;
    return msg.senderId === viewerId;
  };

  const deleteMessage = async (msg) => {
    if (!msg?._id || !canDelete(msg)) return toast.error('You can only delete your own messages');
    try {
      const ep = isGroup
        ? (isUser ? `${API}/messages/group/${msg._id}` : `${API}/admin/messages/group/${msg._id}`)
        : (isUser ? `${API}/messages/${msg._id}` : `${API}/admin/messages/${msg._id}`);
      await axios.delete(ep, { headers: authHdr() });
      setMessages(prev => prev.filter(m => m._id !== msg._id));
      toast.success('Message deleted');
      scheduleRefresh();
    } catch (e) { toast.error(e.response?.data?.message || 'Delete failed'); }
  };

  const currentConvId = chatWith ? buildConvId(viewerId, chatWith.id) : null;
  const isTyping = currentConvId ? !!typingMap[currentConvId] : false;
  const typingName = currentConvId ? typingMap[currentConvId] : null;

  return (
    <div className="flex flex-col h-[calc(100vh-160px)] min-h-[500px]">

      <div className="flex items-center justify-between gap-3 pb-3 flex-shrink-0">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSidebarOpen(o => !o)}
            aria-label="Toggle conversations"
            className={`w-9 h-9 rounded-xl border flex items-center justify-center
              transition-all duration-200 flex-shrink-0
              ${sidebarOpen
                ? 'bg-emerald-600 border-emerald-600 text-white shadow-md'
                : 'bg-white border-slate-200 text-slate-600 hover:border-emerald-300 hover:text-emerald-600'
              }`}
          >
            {sidebarOpen ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path d="M18 6L6 18M6 6L18 18" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path d="M4 6H20M4 12H16M4 18H12" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
              </svg>
            )}
          </button>
          <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <span className="flex items-center justify-center w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 text-lg">
              💬
            </span>
            Messages
          </h2>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span className={`w-2 h-2 rounded-full ${connected ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'}`} />
          <span className="hidden sm:inline">{connected ? 'Connected · Real-time' : 'Connecting...'}</span>
        </div>
      </div>

      <div className="flex-1 bg-white rounded-2xl border border-slate-200 overflow-hidden relative flex min-h-0">

        {sidebarOpen && (
          <div
            className="absolute inset-0 bg-black/30 z-10 sm:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        <div
          className={`
            absolute sm:relative z-20 sm:z-auto
            top-0 left-0 bottom-0
            w-72 sm:w-64
            bg-white border-r border-slate-200
            flex flex-col flex-shrink-0
            transition-transform duration-300 ease-in-out
            ${sidebarOpen ? 'translate-x-0 shadow-xl sm:shadow-none' : '-translate-x-full sm:translate-x-0'}
            ${sidebarOpen ? 'sm:flex' : 'sm:hidden'}
          `}
          style={{ height: '100%' }}
        >
          <div className="p-3 border-b border-slate-100 flex gap-2 items-center flex-shrink-0">
            <input
              value={userSearch} onChange={e => setUserSearch(e.target.value)}
              placeholder="🔍 Search..."
              className="flex-1 border border-slate-200 rounded-xl px-3 py-2 text-xs
                outline-none focus:ring-2 focus:ring-emerald-400 bg-slate-50"
            />
            <button
              onClick={() => setSidebarOpen(false)}
              className="sm:hidden w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                <path d="M18 6L6 18M6 6L18 18" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
              </svg>
            </button>
          </div>

          <button onClick={openGroup}
            className={`flex items-center gap-3 px-4 py-3 border-b border-slate-100
              hover:bg-slate-50 transition w-full text-left flex-shrink-0
              ${isGroup ? 'bg-purple-50 border-l-[3px] border-l-purple-500' : ''}`}>
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-purple-500 to-blue-500
              flex items-center justify-center text-lg flex-shrink-0">👥</div>
            <div>
              <p className="text-sm font-semibold text-slate-800">Group Chat</p>
              <p className="text-xs text-slate-400">সবাই একসাথে</p>
            </div>
          </button>

          <div className="flex-1 overflow-y-auto min-h-0">
            {isUser ? (
              <>
                <button onClick={() => setShowAddModal(true)}
                  className="w-full flex items-center gap-2 px-4 py-2.5 text-emerald-600
                    hover:bg-emerald-50 transition border-b border-slate-100 text-sm font-medium">
                  <span className="text-lg">➕</span> নতুন Contact Add
                </button>

                {staffList.length > 0 && (
                  <>
                    <div className="px-3 py-1.5 bg-slate-50">
                      <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Support Team</p>
                    </div>
                    {staffList
                      .filter(a => !userSearch || a.name?.toLowerCase().includes(searchQ) || a.id?.toLowerCase().includes(searchQ))
                      .map(a => {
                        const convo = inboxMap.get(a.id);
                        return (
                          <SidebarItem key={a.id} id={a.id} name={a.name} subText={a.type} role={a.type}
                            active={tab === 'private' && chatWith?.id === a.id}
                            unread={convo?.unreadCount || 0}
                            lastMsg={convo?.lastMessage?.message || (convo?.lastMessage?.imageUrl ? '📷 Image' : '')}
                            isOnline={!!onlineUsers[a.id]}
                            onClick={() => openChat(a.id, a.name, a.type)}
                          />
                        );
                      })}
                  </>
                )}

                {filteredUserInbox.filter(c => c.role === 'user').length > 0 && (
                  <div className="px-3 py-1.5 bg-slate-50 mt-0.5">
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Conversations</p>
                  </div>
                )}
                {filteredUserInbox.filter(c => c.role === 'user').map(c => (
                  <SidebarItem key={c.conversationId} id={c.otherPartyId} name={c.fullName}
                    subText={`#${c.otherPartyId}`} role="user"
                    active={tab === 'private' && chatWith?.id === c.otherPartyId}
                    unread={c.unreadCount || 0}
                    lastMsg={c.lastMessage?.message || (c.lastMessage?.imageUrl ? '📷 Image' : '')}
                    isOnline={!!onlineUsers[c.otherPartyId]}
                    onClick={() => openChat(c.otherPartyId, c.fullName, 'user')}
                  />
                ))}

                {contactOnlyList.length > 0 && (
                  <div className="px-3 py-1.5 bg-slate-50 mt-2">
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Contacts</p>
                  </div>
                )}
                {contactOnlyList.map(c => (
                  <SidebarItem key={c.accountNo} id={c.accountNo} name={c.fullName}
                    subText={`#${c.accountNo}`} role="user"
                    active={tab === 'private' && chatWith?.id === c.accountNo}
                    unread={c.unreadCount || 0}
                    lastMsg={c.lastMessage?.message || (c.lastMessage?.imageUrl ? '📷 Image' : '')}
                    isOnline={!!onlineUsers[c.accountNo]}
                    onClick={() => openChat(c.accountNo, c.fullName, 'user')}
                  />
                ))}

                {filteredUserInbox.length === 0 && contactOnlyList.length === 0 && staffList.length === 0 && (
                  <p className="text-xs text-slate-400 text-center py-6 px-4">
                    কোনো contact নেই।<br />➕ বাটন দিয়ে add করুন
                  </p>
                )}
              </>
            ) : (
              <>
                {staffFromDir.length > 0 && (
                  <>
                    <div className="px-3 py-1.5 bg-slate-50">
                      <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Staff</p>
                    </div>
                    {staffFromDir.map(s => {
                      const convo = inboxMap.get(s.id);
                      return (
                        <SidebarItem key={s.id} id={s.id} name={s.name} subText={s.role} role={s.role}
                          active={tab === 'private' && chatWith?.id === s.id}
                          unread={convo?.unreadCount || 0}
                          lastMsg={convo?.lastMessage?.message || (convo?.lastMessage?.imageUrl ? '📷 Image' : '')}
                          isOnline={!!onlineUsers[s.id]}
                          onClick={() => openChat(s.id, s.name, s.role)}
                        />
                      );
                    })}
                  </>
                )}

                {userFromDir.length > 0 && (
                  <>
                    <div className="px-3 py-1.5 bg-slate-50 mt-0.5">
                      <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Users</p>
                    </div>
                    {userFromDir.map(u => {
                      const convo = inboxMap.get(u.id);
                      return (
                        <SidebarItem key={`dir-${u.id}`} id={u.id} name={u.name} subText={u.subText} role="user"
                          active={tab === 'private' && chatWith?.id === u.id}
                          unread={convo?.unreadCount || 0}
                          lastMsg={convo?.lastMessage?.message || (convo?.lastMessage?.imageUrl ? '📷 Image' : '')}
                          isOnline={!!onlineUsers[u.id]}
                          onClick={() => openChat(u.id, u.name, 'user')}
                        />
                      );
                    })}
                  </>
                )}

                {filteredInbox.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-10 px-4 gap-2">
                    <span className="text-3xl">📭</span>
                    <p className="text-xs text-slate-400 text-center">
                      কোনো conversation নেই।<br />User / Staff message করলে এখানে দেখাবে।
                    </p>
                  </div>
                ) : (
                  filteredInbox.map(c => (
                    <SidebarItem key={c.conversationId} id={c.otherPartyId} name={c.fullName}
                      subText={c.role === 'user' ? `#${c.otherPartyId}` : c.email} role={c.role}
                      active={tab === 'private' && chatWith?.id === c.otherPartyId}
                      unread={c.unreadCount || 0}
                      lastMsg={c.lastMessage?.message || (c.lastMessage?.imageUrl ? '📷 Image' : '')}
                      isOnline={!!onlineUsers[c.otherPartyId]}
                      onClick={() => openChat(c.otherPartyId, c.fullName, c.role)}
                    />
                  ))
                )}
              </>
            )}
          </div>
        </div>

        <div className="flex-1 flex flex-col min-w-0 min-h-0">

          {isUser && (
            <div className="flex border-b border-slate-100 flex-shrink-0 bg-white">
              <button
                onClick={() => chatWith && (() => { setTab('private'); loadPrivate(chatWith.id); })()}
                className={`flex-1 py-3 text-sm font-medium transition
                  ${tab === 'private' ? 'border-b-2 border-emerald-600 text-emerald-700' : 'text-slate-500 hover:bg-slate-50'}`}>
                💬 Private Chat
              </button>
              <button onClick={openGroup}
                className={`flex-1 py-3 text-sm font-medium transition
                  ${isGroup ? 'border-b-2 border-purple-600 text-purple-700' : 'text-slate-500 hover:bg-slate-50'}`}>
                👥 Group Chat
              </button>
            </div>
          )}

          {!isGroup && !chatWith ? (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-400 gap-3 p-8">
              <span className="text-6xl">💬</span>
              <p className="text-base font-semibold text-slate-600">
                {isUser ? 'Contact select করুন' : 'User select করুন'}
              </p>
              <p className="text-sm text-center text-slate-400">
                উপরের <strong>☰</strong> বাটন চাপুন, তারপর contact select করুন
              </p>
              <button
                onClick={() => setSidebarOpen(true)}
                className="mt-2 bg-emerald-600 text-white px-5 py-2.5 rounded-xl text-sm font-semibold hover:bg-emerald-700 transition flex items-center gap-2"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path d="M4 6H20M4 12H16M4 18H12" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                </svg>
                Contacts দেখুন
              </button>
            </div>
          ) : (
            <>
              <div className="px-4 py-3 border-b border-slate-100 bg-white flex items-center gap-3 flex-shrink-0">
                <button
                  onClick={() => setSidebarOpen(true)}
                  className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 transition flex-shrink-0"
                  title="Contact list"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <path d="M4 6H20M4 12H16M4 18H12" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                  </svg>
                </button>

                {isGroup
                  ? <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center text-xl flex-shrink-0">👥</div>
                  : (
                    <div className="relative">
                      <Avatar name={chatWith?.name} role={chatWith?.type} size={10} />
                      {chatWith && onlineUsers[chatWith.id] && (
                        <span className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-400 rounded-full border-2 border-white" />
                      )}
                    </div>
                  )
                }
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold text-slate-800 truncate">
                      {isGroup ? 'Group Chat' : chatWith?.name}
                    </p>
                    {!isGroup && chatWith?.type && (
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full uppercase tracking-wide
                        ${chatWith.type === 'user' ? 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                          : chatWith.type === 'admin' ? 'bg-red-50 text-red-700 border border-red-100'
                          : 'bg-purple-50 text-purple-700 border border-purple-100'}`}>
                        {chatWith.type}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 truncate">
                    {isGroup ? 'সব user, admin ও accountant এখানে আছে'
                      : chatWith?.type !== 'user' ? `${chatWith?.type} · Support Team`
                      : `Account #${chatWith?.id}`}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <span className={`w-2 h-2 rounded-full ${connected ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'}`} />
                  <span className="text-xs text-slate-400">{connected ? 'Live' : 'Offline'}</span>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto min-h-0 p-4 bg-slate-50/30">
                {loading ? (
                  <div className="flex items-center justify-center h-full">
                    <div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-slate-400 gap-3">
                    <span className="text-5xl">💬</span>
                    <p className="text-sm font-medium">কোনো message নেই — শুরু করুন!</p>
                  </div>
                ) : (
                  <>
                    {messages.map((msg, i) => {
                      const isMe = isUser
                        ? (msg.senderType === 'user' && msg.senderId === viewerId)
                        : (msg.senderId === viewerId);
                      return (
                        <div key={msg._id || i} className="group relative">
                          {isMe && canDelete(msg) && (
                            <button
                              type="button"
                              onClick={() => deleteMessage(msg)}
                              className="absolute -top-1 right-6 opacity-0 group-hover:opacity-100 transition
                                text-xs bg-white border border-slate-200 rounded-full px-2 py-1 shadow-sm hover:bg-red-50 hover:text-red-600"
                              title="Delete message"
                            >
                              🗑️
                            </button>
                          )}
                          <Bubble msg={msg} isMe={isMe} showAccountNo={isGroup} />
                        </div>
                      );
                    })}

                    {isTyping && (
                      <div className="flex items-center gap-2 text-slate-400 text-xs ml-10 mb-2">
                        <div className="flex gap-1">
                          {[0, 1, 2].map(d => (
                            <span key={d}
                              className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce"
                              style={{ animationDelay: `${d * 0.15}s` }}
                            />
                          ))}
                        </div>
                        <span>{typingName} টাইপ করছে...</span>
                      </div>
                    )}
                    <div ref={endRef} />
                  </>
                )}
              </div>

              <form onSubmit={handleSend}
                className="p-3 border-t border-slate-200 bg-white flex items-end gap-2 flex-shrink-0">
                {image && (
                  <div className="relative flex-shrink-0">
                    <img src={URL.createObjectURL(image)} alt="preview"
                      className="h-12 w-12 rounded-xl object-cover border-2 border-emerald-300" />
                    <button type="button"
                      onClick={() => { setImage(null); if (fileRef.current) fileRef.current.value = ''; }}
                      className="absolute -top-1.5 -right-1.5 bg-red-500 text-white rounded-full w-5 h-5 text-xs flex items-center justify-center shadow">
                      ×
                    </button>
                  </div>
                )}
                <input
                  value={text}
                  onChange={e => { setText(e.target.value); handleTyping(); }}
                  onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                  placeholder={isGroup ? 'Group এ message লেখুন...' : 'Message লেখুন...'}
                  className="flex-1 border border-slate-200 rounded-xl px-4 py-2.5 text-sm
                    outline-none focus:ring-2 focus:ring-emerald-400 bg-slate-50"
                />
                <label className="cursor-pointer w-10 h-10 flex items-center justify-center
                  rounded-xl border border-slate-200 bg-white hover:bg-slate-100 transition text-slate-500 flex-shrink-0">
                  📎
                  <input ref={fileRef} type="file" accept="image/*" className="hidden"
                    onChange={e => setImage(e.target.files?.[0] || null)} />
                </label>
                <button type="submit"
                  disabled={sending || (!text.trim() && !image)}
                  className="flex-shrink-0 bg-emerald-600 text-white px-4 py-2.5
                    rounded-xl text-sm font-semibold hover:bg-emerald-700
                    transition disabled:opacity-50 flex items-center gap-1.5">
                  {sending
                    ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    : <>
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                        </svg>
                        <span className="hidden sm:inline">Send</span>
                      </>
                  }
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      {showAddModal && (
        <AddContactModal
          viewerType={viewerType}
          onAdd={(c) => setContacts(prev => [{ ...c, unreadCount: 0, lastMessage: null }, ...prev])}
          onClose={() => setShowAddModal(false)}
        />
      )}
    </div>
  );
}
