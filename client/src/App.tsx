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
  FileText,
  PhoneCall,
  BadgeCheck,
  ListChecks,
  UserRound,
  Save,
} from 'lucide-react';
import { api, useMe, useMeta, type User } from './api';
import { useLang, languages, label, roleKey } from './i18n';
import { Overview, ReportForm, MyReports, IssueMap, Notifications, Admin, Tasks, Analytics, TrackBox } from './pages';

export function LangSwitch() {
  const { lang, setLang, t } = useLang();
  return (
    <div className="lang-switch" role="group" aria-label={t('langLabel')}>
      {languages.map((l) => (
        <button key={l.code} type="button" className={lang === l.code ? 'active' : ''} onClick={() => setLang(l.code)}>
          {l.label}
        </button>
      ))}
    </div>
  );
}

function Brand() {
  const { t } = useLang();
  return (
    <Link to="/" className="site-brand" style={{ textDecoration: 'none' }}>
      <span className="emblem">
        <ShieldCheck size={28} />
      </span>
      <span>
        <span className="site-name">Capvio</span>
        <small>{t('portalName')}</small>
      </span>
    </Link>
  );
}

function Landing() {
  const { t } = useLang();
  return (
    <div className="landing">
      <div className="gov-bar">
        <div className="gov-bar-inner">
          <span className="gov-tag">{t('landBadge')}</span>
          <span className="gov-bar-text">{t('govLine')}</span>
          <LangSwitch />
        </div>
      </div>
      <div className="tricolor" />
      <header className="site-head">
        <div className="site-head-inner">
          <Brand />
          <nav className="site-nav">
            <Link className="ghost" to="/login">
              {t('landSignIn')}
            </Link>
            <Link className="btn saffron" to="/register">
              {t('landStart')}
            </Link>
          </nav>
        </div>
      </header>

      <section className="hero">
        <div className="hero-inner">
          <div className="hero-copy">
            <span className="eyebrow">{t('landBadge')}</span>
            <h1>
              {t('landTitle1')}
              <br />
              {t('landTitle2')}
            </h1>
            <p>{t('landSub')}</p>
            <div className="hero-actions">
              <Link className="btn saffron" to="/register">
                {t('landStart')} →
              </Link>
              <Link className="btn secondary" to="/login">
                {t('landSignIn')}
              </Link>
            </div>
            <ul className="hero-points">
              <li>
                <FileText size={17} /> {t('landCard1')}
              </li>
              <li>
                <ListChecks size={17} /> {t('landCard2')}
              </li>
              <li>
                <BadgeCheck size={17} /> {t('landCard3')}
              </li>
            </ul>
          </div>
          <TrackBox />
        </div>
      </section>

      <section className="steps-section">
        <div className="section-inner">
          <div className="section-title">
            <h2>{t('howTitle')}</h2>
          </div>
          <div className="steps-grid">
            <div className="step-card">
              <div className="step-num">1</div>
              <h3>{t('how1T')}</h3>
              <p>{t('how1S')}</p>
            </div>
            <div className="step-card">
              <div className="step-num">2</div>
              <h3>{t('how2T')}</h3>
              <p>{t('how2S')}</p>
            </div>
            <div className="step-card">
              <div className="step-num">3</div>
              <h3>{t('how3T')}</h3>
              <p>{t('how3S')}</p>
            </div>
          </div>
        </div>
      </section>

      <div className="helpline-band">
        <div className="section-inner">
          <h3>
            <PhoneCall size={17} /> {t('helplineTitle')}
          </h3>
          <div className="helplines">
            <span>{t('hl_emergency')}</span>
            <span>{t('hl_police')}</span>
            <span>{t('hl_fire')}</span>
            <span>{t('hl_ambulance')}</span>
            <span>{t('hl_women')}</span>
            <span>{t('hl_child')}</span>
          </div>
        </div>
      </div>

      <footer className="site-foot">
        <div className="site-foot-inner">
          <b>Capvio</b>
          <p>{t('footerNote')}</p>
        </div>
      </footer>
    </div>
  );
}

function AuthLayout({ children }: { children: React.ReactNode }) {
  const { t } = useLang();
  return (
    <div className="auth">
      <div className="auth-head">
        <div className="auth-head-inner">
          <Brand />
          <LangSwitch />
        </div>
      </div>
      <div className="tricolor" />
      <div className="auth-body">{children}</div>
      <p className="auth-foot">{t('footerNote')}</p>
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
    <AuthLayout>
      <form className="auth-card" onSubmit={submit}>
        <h1>{t('loginTitle')}</h1>
        <p>{t('loginSub')}</p>
        <input
          type="text"
          inputMode="text"
          autoComplete="username"
          placeholder={t('loginId')}
          aria-label={t('loginId')}
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          required
        />
        <input
          type="password"
          autoComplete="current-password"
          placeholder={t('password')}
          aria-label={t('password')}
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
    </AuthLayout>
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
    <AuthLayout>
      <form className="auth-card" onSubmit={submit}>
        <h1>{t('regTitle')}</h1>
        <p>{t('regSub')}</p>
        <input placeholder={t('name')} aria-label={t('name')} value={name} onChange={(e) => setName(e.target.value)} minLength={2} required />
        <input
          placeholder={t('mobile')}
          aria-label={t('mobile')}
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          inputMode="tel"
          pattern="[0-9+\s-]{10,15}"
        />
        <input type="email" placeholder={t('email')} aria-label={t('email')} value={email} onChange={(e) => setEmail(e.target.value)} />
        <select value={city} onChange={(e) => setCity(e.target.value)} aria-label={t('city')}>
          {(meta.data?.cities || ['Chennai']).map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <input
          type="password"
          placeholder={t('password')}
          aria-label={t('password')}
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
    </AuthLayout>
  );
}

type PageId = 'overview' | 'report' | 'mine' | 'track' | 'map' | 'notifications' | 'profile' | 'assisted' | 'admin' | 'analytics' | 'tasks';

function Profile({ user }: { user: User }) {
  const { t } = useLang();
  const meta = useMeta();
  const qc = useQueryClient();
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email || '');
  const [city, setCity] = useState(user.city || '');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setSaved('');
    try {
      const res = await api.patch('/auth/me', { name, email, city, phone: user.phone || '' });
      qc.setQueryData(['me'], res.data.user);
      setSaved(t('profSaved'));
    } catch (err: any) {
      setError(err?.response?.data?.error || t('profFail'));
    } finally {
      setBusy(false);
    }
  }
  const cities = meta.data?.cities || ['Chennai'];
  return (
    <form className="panel form-panel" onSubmit={submit}>
      <h3>{t('profTitle')}</h3>
      <p>{t('profSub')}</p>
      <div className="form-grid">
        <label>
          {t('name')}
          <input value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={80} required />
        </label>
        <label>
          {t('profMobile')}
          <input value={user.phone || '—'} readOnly disabled aria-readonly="true" />
        </label>
        <label>
          {t('profEmail')}
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          {t('city')}
          <select value={cities.includes(city) ? city : ''} onChange={(e) => setCity(e.target.value)}>
            <option value="">—</option>
            {cities.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      </div>
      <p className="muted">{t('profMobileNote')}</p>
      <button className="btn" disabled={busy}>
        <Save size={16} /> {t('profSave')}
      </button>
      {saved && <p className="success">{saved}</p>}
      {error && <p className="danger">{error}</p>}
    </form>
  );
}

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
    ['profile', t('nav_profile'), UserRound],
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
          <span className="brand-mark">
            <ShieldCheck size={22} />
          </span>
          <span>
            Capvio
            <small>{t('portalName')}</small>
          </span>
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
          {page === 'profile' && <Profile user={user} />}
          {page === 'admin' && <Admin />}
          {page === 'analytics' && <Analytics />}
          {page === 'tasks' && <Tasks />}
        </div>
        <div className="content-foot">{t('footerNote')}</div>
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
