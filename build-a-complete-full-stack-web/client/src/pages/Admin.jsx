import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, asset, errorMessage } from '../api';
import { useAuth } from '../context/AuthContext';
import { Archive, Check, CheckCircle2, Clock, FileCheck2, Package, RefreshCw, ScrollText, Shield, Trash2, UserCheck, UserX, Users, X } from 'lucide-react';

const statusClass = (status) => status === 'RETURNED' || status === 'APPROVED' ? 'pill-green' : status === 'REJECTED' ? 'pill-coral' : 'pill-amber';

export default function Admin() {
  const { user } = useAuth();
  const [stats, setStats] = useState({});
  const [users, setUsers] = useState([]);
  const [items, setItems] = useState([]);
  const [claims, setClaims] = useState([]);
  const [logs, setLogs] = useState([]);
  const [tab, setTab] = useState('lost');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState('');

  const load = async () => {
    try {
      const [statsResponse, usersResponse, itemsResponse, claimsResponse, auditResponse] = await Promise.all([
        api.get('/admin/stats'), api.get('/admin/users'), api.get('/admin/items'), api.get('/claims'), api.get('/admin/audit'),
      ]);
      setStats(statsResponse.data.stats); setUsers(usersResponse.data.users); setItems(itemsResponse.data.items);
      setClaims(claimsResponse.data.claims); setLogs(auditResponse.data.logs); setError('');
    } catch (err) { setError(errorMessage(err)); }
  };

  useEffect(() => { load(); }, []);
  const lostItems = items.filter((item) => item.type === 'LOST');
  const pendingClaims = claims.filter((claim) => claim.status === 'PENDING');
  const claimedClaims = claims.filter((claim) => ['APPROVED', 'RETURNED'].includes(claim.status));

  const decide = async (claim, status) => {
    const note = window.prompt(status === 'APPROVED' ? 'Optional approval note:' : 'Reason for rejection (optional):');
    if (note === null) return;
    setBusy(claim._id);
    try { const response = await api.patch(`/claims/${claim._id}/decision`, { status, note }); setMessage(response.data.message); await load(); }
    catch (err) { setError(errorMessage(err)); }
    finally { setBusy(''); }
  };

  const handover = async (claim) => {
    setBusy(claim._id);
    try { await api.patch(`/claims/${claim._id}/handover`); setMessage('College ID checked and handover recorded.'); await load(); }
    catch (err) { setError(errorMessage(err)); }
    finally { setBusy(''); }
  };

  const remove = async (item) => {
    if (!window.confirm(`Delete “${item.title}” and its claims?`)) return;
    try { await api.delete(`/admin/items/${item._id}`); setMessage('Item and its claims deleted.'); await load(); }
    catch (err) { setError(errorMessage(err)); }
  };

  const toggleUser = async (person) => {
    try { await api.patch(`/admin/users/${person._id}/active`, { active: !person.active }); await load(); }
    catch (err) { setError(errorMessage(err)); }
  };

  const autoFlag = async () => {
    try { const response = await api.post('/admin/items/auto-flag'); setMessage(`${response.data.updated} old item(s) marked unclaimed.`); await load(); }
    catch (err) { setError(errorMessage(err)); }
  };

  return <div className="container dashboard-page admin-page">
    <div className="dashboard-top"><div><div className="eyebrow"><Shield size={14}/> CAMPUS ADMINISTRATION</div><h1>Admin dashboard.</h1><p>Review campus listings and keep item handovers safe.</p></div><button className="button button-light" onClick={autoFlag}><RefreshCw size={15}/> Run 30-day check</button></div>
    {error && <div className="alert">{error}</div>}{message && <div className="notice">{message}<button className="admin-message-close" onClick={() => setMessage('')} aria-label="Dismiss">×</button></div>}
    <div className="admin-stats"><Stat icon={<Package/>} label="TOTAL ITEMS" value={stats.totalItems}/><Stat icon={<Archive/>} label="LOST ITEMS" value={lostItems.length}/><Stat icon={<Clock/>} label="WAITING FOR REVIEW" value={pendingClaims.length}/><Stat icon={<Users/>} label="STUDENTS" value={stats.users}/></div>
    <div className="dashboard-tabs admin-tabs">
      <Tab active={tab === 'lost'} onClick={() => setTab('lost')}>Lost items <span>{lostItems.length}</span></Tab>
      <Tab active={tab === 'claimed'} onClick={() => setTab('claimed')}>Claimed items <span>{claimedClaims.length}</span></Tab>
      <Tab active={tab === 'review'} onClick={() => setTab('review')}>Waiting for review <span>{pendingClaims.length}</span></Tab>
      <Tab active={tab === 'users'} onClick={() => setTab('users')}>People <span>{users.length}</span></Tab>
      <Tab active={tab === 'audit'} onClick={() => setTab('audit')}>Audit log <span>{logs.length}</span></Tab>
    </div>

    {tab === 'lost' && <div className="dashboard-list">{lostItems.map((item) => <div className="claim-row" key={item._id}><div className="row-icon"><Package/></div><div className="row-main"><Link to={`/items/${item._id}`}><strong>{item.title}</strong></Link><small>{item.category} · {item.location} · Posted by {item.owner?.name || 'Student'} · {new Date(item.date).toLocaleDateString()}</small></div><span className={`pill ${statusClass(item.status)}`}>{item.status.replace('_', ' ')}</span><button className="icon-danger" title="Delete item" onClick={() => remove(item)}><Trash2 size={16}/></button></div>)}{!lostItems.length && <Empty text="No lost item listings have been posted yet."/>}</div>}

    {tab === 'claimed' && <div className="dashboard-list">{claimedClaims.map((claim) => <div className="claim-row" key={claim._id}><div className="row-icon"><CheckCircle2/></div><div className="row-main"><Link to={`/items/${claim.item?._id}`}><strong>{claim.item?.title || 'Campus item'}</strong></Link><small>{claim.item?.type} · Claimed by {claim.claimer?.name || 'Student'} · {claim.claimer?.usn} · {claim.item?.location}</small></div><span className={`pill ${statusClass(claim.status)}`}>{claim.status}</span>{claim.status === 'APPROVED' && claim.item?.highValue && <button className="button button-dark button-small" disabled={busy === claim._id} onClick={() => handover(claim)}><Shield size={14}/> Confirm ID & handover</button>}</div>)}{!claimedClaims.length && <Empty text="Approved and returned claims will appear here."/>}</div>}

    {tab === 'review' && <div className="dashboard-list">{pendingClaims.map((claim) => <div className="review-card" key={claim._id}><div className="review-head"><div><div className="eyebrow">{claim.item?.type} ITEM · {claim.item?.category}</div><h3>{claim.item?.title || 'Campus item'}</h3></div><span className="pill pill-amber">WAITING FOR REVIEW</span></div><p className="claimant">Claim from <strong>{claim.claimer?.name}</strong> · {claim.claimer?.usn} · {claim.claimer?.email}</p><div className="claim-desc"><strong>Claimer's description</strong><br/>{claim.description}</div>{claim.item?.verificationQuestion && <div className="answer-row"><Shield size={16}/><span><small>{claim.item.verificationQuestion}</small><strong>{claim.answer || 'No answer provided'}</strong></span><span className={claim.answerMatch ? 'match-yes' : 'match-no'}>{claim.answerMatch ? 'Answer matches' : 'Compare manually'}</span></div>}{claim.proof?.map((proof) => <a href={asset(proof)} target="_blank" rel="noreferrer" className="proof-link" key={proof}>View proof image</a>)}{claim.item?.highValue && <p className="secure-green">High-value item: complete the handover at the designated campus desk and check the student's college ID.</p>}<div className="review-actions"><button className="button button-light" disabled={busy === claim._id} onClick={() => decide(claim, 'REJECTED')}><X size={15}/> Reject</button><button className="button button-dark" disabled={busy === claim._id} onClick={() => decide(claim, 'APPROVED')}><Check size={15}/> Approve claim</button></div></div>)}{!pendingClaims.length && <Empty text="There are no claims waiting for review."/>}</div>}

    {tab === 'users' && <div className="dashboard-list">{users.map((person) => <div className="claim-row" key={person._id}><div className="owner-avatar">{person.name?.[0]}</div><div className="row-main"><strong>{person.name}</strong><small>{person.email} · {person.usn}</small></div><span className={`pill ${person.role === 'admin' ? 'pill-green' : 'pill-neutral'}`}>{person.role}</span><span className={person.active ? 'active-label' : 'inactive-label'}>{person.active ? 'Active' : 'Inactive'}</span>{person._id !== user.id && <button className="button button-light button-small" onClick={() => toggleUser(person)}>{person.active ? <><UserX size={14}/> Deactivate</> : <><UserCheck size={14}/> Activate</>}</button>}</div>)}</div>}

    {tab === 'audit' && <div className="dashboard-list">{logs.map((log) => <div className="audit-row" key={log._id}><div className="row-icon"><ScrollText/></div><div className="row-main"><strong>{log.action.replaceAll('_', ' ')}</strong><small>{log.actor?.name || 'System'} · {log.entityType} · {log.entityId}</small></div><time>{new Date(log.createdAt).toLocaleString()}</time></div>)}{!logs.length && <Empty text="Admin actions and claim decisions will appear here."/>}</div>}
  </div>;
}

function Stat({ icon, label, value }) { return <div className="admin-stat"><span>{icon}</span><small>{label}</small><strong>{value ?? '—'}</strong></div>; }
function Tab({ active, onClick, children }) { return <button className={active ? 'active' : ''} onClick={onClick}>{children}</button>; }
function Empty({ text }) { return <div className="empty-card"><RefreshCw size={24}/><h3>All quiet on campus.</h3><p>{text}</p></div>; }
