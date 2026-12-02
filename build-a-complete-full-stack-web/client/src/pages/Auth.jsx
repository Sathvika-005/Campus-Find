import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api, errorMessage } from '../api';
import { ArrowRight, GraduationCap, ShieldCheck } from 'lucide-react';

function useCollegeDomain() {
  const [domain, setDomain] = useState('');
  useEffect(() => { api.get('/config').then((response) => setDomain(response.data.collegeEmailDomain)).catch(() => {}); }, []);
  return domain;
}

export function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const domain = useCollegeDomain();
  const [role, setRole] = useState('student');
  const [form, setForm] = useState({ name: '', usn: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => { e.preventDefault(); setError(''); setBusy(true); try { await login(form, role); nav(role === 'admin' ? '/admin' : '/dashboard'); } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); } };
  const chooseRole = (nextRole) => { setRole(nextRole); setError(''); };
  return <AuthShell title={role === 'admin' ? 'Admin login.' : 'Student login.'} sub={role === 'admin' ? 'Sign in with your campus staff account to manage CampusFind.' : 'Sign in to browse the campus lost and found board.'}>
    <div className="auth-role-toggle" role="group" aria-label="Choose login type">
      <button type="button" className={role === 'student' ? 'active' : ''} aria-pressed={role === 'student'} onClick={() => chooseRole('student')}><GraduationCap size={16} /> Student login</button>
      <button type="button" className={role === 'admin' ? 'active' : ''} aria-pressed={role === 'admin'} onClick={() => chooseRole('admin')}><ShieldCheck size={16} /> Admin login</button>
    </div>
    <form className="auth-form" onSubmit={submit}>
      {role === 'student' && <>
        <label>Full name<input required minLength="2" maxLength="80" autoComplete="name" placeholder="Your registered name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label>
        <label>USN / student ID<input required minLength="5" maxLength="20" autoCapitalize="characters" placeholder="1MV23CS001" value={form.usn} onChange={e => setForm({ ...form, usn: e.target.value })} /></label>
      </>}
      <label>{role === 'admin' ? 'Admin email' : 'College email'}<input required type="email" placeholder={domain ? `you@${domain}` : 'Your college email'} value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></label>
      <label>Password<input required type="password" minLength="8" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} /></label>
      {error && <div className="alert">{error}</div>}
      <button className="button button-dark button-full" disabled={busy}>{busy ? 'Signing in…' : role === 'admin' ? 'Log in as admin' : 'Log in as student'} <ArrowRight size={16} /></button>
    </form>
    {role === 'student' ? <p className="auth-switch">New to CampusFind? <Link to="/register">Create an account</Link></p> : <p className="auth-switch">Admin access is limited to the designated staff account.</p>}
  </AuthShell>;
}

export function Register() {
  const { register } = useAuth();
  const nav = useNavigate();
  const domain = useCollegeDomain();
  const [form, setForm] = useState({ name: '', email: '', usn: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setError('');
    if (domain && !form.email.trim().toLowerCase().endsWith(`@${domain}`)) { setError(`Registration is limited to college email addresses ending in @${domain}.`); return; }
    setBusy(true); try { await register(form); nav('/dashboard'); } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  };
  const emailPlaceholder = domain ? `you@${domain}` : 'Your college email';
  return <AuthShell title="A better way back." sub="Join your campus community on CampusFind."><form className="auth-form" onSubmit={submit}><label>Full name<input required minLength="2" maxLength="80" placeholder="Your name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label><label>College email<input required type="email" placeholder={emailPlaceholder} value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />{domain && <small className="college-email-hint">Only @{domain} college accounts can register.</small>}</label><label>USN / student ID<input required minLength="5" maxLength="20" placeholder="1MV23CS001" value={form.usn} onChange={e => setForm({ ...form, usn: e.target.value })} /></label><label>Password<input required type="password" minLength="8" placeholder="At least 8 characters" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} /></label>{error && <div className="alert">{error}</div>}<button className="button button-dark button-full" disabled={busy}>{busy ? 'Creating account…' : 'Create account'} <ArrowRight size={16} /></button></form><p className="auth-switch">Already part of CampusFind? <Link to="/login">Log in</Link></p></AuthShell>;
}

function AuthShell({ title, sub, children }) {
  return <div className="auth-page"><div className="auth-panel"><Link to="/" className="brand"><span className="brand-icon brand-image"><img src="/campusfind-logo.png" alt="" aria-hidden="true"/></span>campus<span>find</span></Link><div className="auth-copy"><div className="eyebrow"><ShieldCheck size={14} /> FOR OUR CAMPUS ONLY</div><h1>{title}</h1><p>{sub}</p></div>{children}<div className="auth-foot">A safer little campus community <span>✳</span></div></div><div className="auth-aside"><div className="aside-shape">✿</div><div className="aside-quote">“Turns out it was right where we left it.”</div><p>Every item has a story.<br />Let's help it find its way home.</p></div></div>;
}
