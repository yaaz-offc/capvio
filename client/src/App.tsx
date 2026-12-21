import { useState } from 'react';
import { Routes, Route, Link, Navigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  LayoutDashboard,
  ClipboardList,
  PlusCircle,
  Search,
  MapPin,
  Bell,
  Users,
  ShieldCheck,
  BarChart3,
  CheckCircle,
  LogOut,
} from 'lucide-react';
import { api, useMe, useMeta, type User } from './api';
import { useLang, languages, label, roleKey } from './i18n';
import { Overview, ReportForm, MyReports, IssueMap, Notifications, Admin, Tasks, Analytics, TrackBox } from './pages';

export function LangSwitch({ dark = false }: { dark?: boolean }) {
  const { lang, setLang, t } = useLang();
  return (
    <div className={`lang-switch ${dark ? 'lang-dark' : ''}`} role="group" aria-label={t('langLabel')}>
      {languages.map((l) => (
        <button key={l.code} type="button" className={lang === l.code ? 'active' : ''} onClick={() => setLang(l.code)}>
          {l.label}
        </button>
      ))}
    </div>
  );
}

function Landing() {
  const { t } = useLang();
  return (
    <div className="landing">
      <div className="lang-corner">
        <LangSwitch dark />
      </div>
      <div className="hero">
        <div className="logo">◉ CAPVIO</div>
        <span className="eyebrow">{t('landBadge')}</span>
        <h1>
          {t('landTitle1')}
          <br />
          {t('landTitle2')}
        </h1>
        <p>{t('landSub')}</p>
        <div className="row wrap">
          <Link className="btn" to="/register">
            {t('landStart')} →
          </Link>
          <Link className="btn secondary" to="/login">
            {t('landSignIn')}
          </Link>
        </div>
        <TrackBox />
        <div className="helplines">
          <span>{t('helplineTitle')}</span>
          <span>{t('hl_emergency')}</span>
          <span>{t('hl_police')}</span>
          <span>{t('hl_fire')}</span>
          <span>{t('hl_ambulance')}</span>
          <span>{t('hl_women')}</span>
          <span>{t('hl_child')}</span>
        </div>
      </div>
      <div className="showcase">
        <div className="giant">C</div>
        <div className="floating">
          📋 {t('landCard1')}
          <br />
          📷 {t('landCard2')}
          <br />✓ {t('landCard3')}
        </div>
      </div>
    </div>
  );
}

function Login() {
  const { t } = useLang();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.post('/auth/login', { identifier, password });
      await qc.invalidateQueries({ queryKey: ['me'] });
    } catch (err: any) {
      setError(err?.response?.data?.error || t('loginFail'));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="auth">
      <div className="lang-corner">
        <LangSwitch dark />
      </div>
      <form className="panel narrow" onSubmit={submit}>
        <h1>{t('loginTitle')}</h1>
        <p>{t('loginSub')}</p>
        <input
          type="text"
          inputMode="text"
          autoComplete="username"
          placeholder={t('loginId')}
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          required
        />
        <input
          type="password"
          autoComplete="current-password"
          placeholder={t('password')}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        <button className="btn" disabled={busy}>
          {t('loginBtn')}
        </button>
        <p className="danger">{error}</p>
        <Link to="/register">{t('noAccount')}</Link>
      </form>
    </div>
  );
}

function Register() {
  const { t } = useLang();
  const meta = useMeta();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('Chennai');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.post('/auth/register', { name, phone, email, city, password });
      await qc.invalidateQueries({ queryKey: ['me'] });
    } catch (err: any) {
      setError(err?.response?.data?.error || t('regFail'));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="auth">
      <div className="lang-corner">
        <LangSwitch dark />
      </div>
      <form className="panel narrow" onSubmit={submit}>
        <h1>{t('regTitle')}</h1>
        <p>{t('regSub')}</p>
        <input placeholder={t('name')} value={name} onChange={(e) => setName(e.target.value)} minLength={2} required />
        <input
          placeholder={t('mobile')}
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          inputMode="tel"
          pattern="[0-9+\s-]{10,15}"
        />
        <input type="email" placeholder={t('email')} value={email} onChange={(e) => setEmail(e.target.value)} />
        <select value={city} onChange={(e) => setCity(e.target.value)} aria-label={t('city')}>
          {(meta.data?.cities || ['Chennai']).map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <input
          type="password"
          placeholder={t('password')}
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        <button className="btn" disabled={busy}>
          {t('regBtn')}
        </button>
        <p className="muted">{t('regNote')}</p>
        <p className="danger">{error}</p>
        <Link to="/login">{t('haveAccount')}</Link>
      </form>
    </div>
  );
}

type PageId = 'overview' | 'report' | 'mine' | 'track' | 'map' | 'notifications' | 'assisted' | 'admin' | 'analytics' | 'tasks';

function Shell({ user }: { user: User }) {
  const { t } = useLang();
  const [page, setPage] = useState<PageId>('overview');
  const qc = useQueryClient();
  const links: [PageId, string, any][] = [
    ['overview', t('nav_dashboard'), LayoutDashboard],
    ['report', t('nav_report'), PlusCircle],
    ['mine', t('nav_mine'), ClipboardList],
    ['track', t('nav_track'), Search],
    ['map', t('nav_map'), MapPin],
    ['notifications', t('nav_notifications'), Bell],
    ...(user.role === 'operator' ? ([['assisted', t('nav_assisted'), Users]] as [PageId, string, any][]) : []),
    ...(user.role === 'admin'
      ? ([
          ['admin', t('nav_admin'), ShieldCheck],
          ['analytics', t('nav_analytics'), BarChart3],
        ] as [PageId, string, any][])
      : []),
    ...(user.role === 'verifier' ? ([['tasks', t('nav_tasks'), CheckCircle]] as [PageId, string, any][]) : []),
  ];
  async function logout() {
    await api.post('/auth/logout');
    qc.clear();
    location.href = '/';
  }
  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          ◉ Capvio <small>{t('tagline')}</small>
        </div>
        <div className="menu">
          {links.map(([id, title, Icon]) => (
            <button key={id} onClick={() => setPage(id)} className={'nav ' + (page === id ? 'active' : '')}>
              <Icon size={18} />
              {title}
            </button>
          ))}
        </div>
        <div className="profile">
          <div className="avatar">{user.name.slice(0, 1).toUpperCase()}</div>
          <div>
            <b>{user.name}</b>
            <small>{label(t, roleKey, user.role)}</small>
          </div>
          <button onClick={logout} title={t('signOut')} aria-label={t('signOut')}>
            <LogOut size={18} />
          </button>
        </div>
      </aside>
      <main>
        <header>
          <div>
            <span className="eyebrow">
              {t('eyebrow')} / {label(t, roleKey, user.role).toUpperCase()}
            </span>
            <h1>{links.find((x) => x[0] === page)?.[1] || 'Capvio'}</h1>
          </div>
          <div className="topbar-right">
            <LangSwitch />
            <div className="top-pill">
              <span className="dot" /> {t('demoPill')}
            </div>
          </div>
        </header>
        <div className="content">
          {page === 'overview' && <Overview user={user} onReport={() => setPage('report')} />}
          {page === 'report' && <ReportForm user={user} onDone={() => setPage('mine')} />}
          {page === 'assisted' && <ReportForm user={user} assisted onDone={() => setPage('mine')} />}
          {page === 'mine' && <MyReports />}
          {page === 'track' && (
            <div className="panel">
              <TrackBox inline />
            </div>
          )}
          {page === 'map' && <IssueMap />}
          {page === 'notifications' && <Notifications />}
          {page === 'admin' && <Admin />}
          {page === 'analytics' && <Analytics />}
          {page === 'tasks' && <Tasks />}
        </div>
      </main>
    </div>
  );
}

export default function App() {
  const { t } = useLang();
  const me = useMe();
  if (me.isLoading) return <div className="center">{t('loading')}</div>;
  const user = me.data ?? null;
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" /> : <Login />} />
      <Route path="/register" element={user ? <Navigate to="/" /> : <Register />} />
      <Route path="/" element={user ? <Shell user={user} /> : <Landing />} />
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
}
