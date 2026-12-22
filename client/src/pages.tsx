import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { Camera, Navigation, ClipboardList, FileText, Activity, CheckCircle2, Clock3 } from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { api, get, errMsg, coords, useMeta, type User } from './api';
import { useLang, categoryKey, statusKey, priorityKey, sourceKey, label } from './i18n';

// Standard Leaflet marker images come from the CDN; all complaint data comes from our API.
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

function Empty({ text }: { text: string }) {
  return (
    <div className="empty">
      <ClipboardList size={35} />
      <p>{text}</p>
    </div>
  );
}

function StatusTag({ value }: { value: string }) {
  const { t } = useLang();
  return <span className="status">{label(t, statusKey, value)}</span>;
}

/* ---------------- Public tracking ---------------- */

export function TrackBox({ inline = false }: { inline?: boolean }) {
  const { t } = useLang();
  const qc = useQueryClient();
  const [input, setInput] = useState('');
  const [ref, setRef] = useState('');
  const q = useQuery({ queryKey: ['track', ref], queryFn: () => get('/track/' + encodeURIComponent(ref)), enabled: !!ref, retry: false });
  function submit(e: React.FormEvent) {
    e.preventDefault();
    const v = input.trim().toUpperCase();
    if (!v) return;
    setRef(v);
    qc.invalidateQueries({ queryKey: ['track', v] });
  }
  const data = q.data;
  return (
    <form className={`track-card ${inline ? 'inline' : ''}`} onSubmit={submit}>
      <h3>{t('trackTitle')}</h3>
      <div className="track-row">
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder={t('trackPlaceholder')} aria-label={t('trackTitle')} />
        <button className="btn">{t('trackBtn')}</button>
      </div>
      {q.isFetching && <p className="muted">{t('loading')}</p>}
      {q.isError && <p className="danger">{t('trackNotFound')}</p>}
      {data && !q.isFetching && (
        <div className="track-result">
          <p className="mono">{data.reference}</p>
          <p>
            <b>{t('trackStatus')}:</b> <StatusTag value={data.status} />
          </p>
          <p>
            <b>{t('trackDept')}:</b> {data.department || t('notAssigned')}
          </p>
          <p>
            <b>{t('trackArea')}:</b> {[data.locality, data.city].filter(Boolean).join(', ')}
          </p>
          <p>
            <b>{t('trackReports')}:</b> {data.reportCount}
          </p>
          {data.escalated && <p className="muted">{t('trackEscalated')}</p>}
          <h4>{t('trackHistory')}</h4>
          {data.history?.length ? (
            data.history.map((h: any, i: number) => (
              <p className="history" key={i}>
                ● {label(t, statusKey, h.to)} <small>{new Date(h.createdAt).toLocaleString()}</small>
              </p>
            ))
          ) : (
            <p className="muted">{t('noHistory')}</p>
          )}
        </div>
      )}
    </form>
  );
}

/* ---------------- Overview & tables ---------------- */

export function Overview({ user, onReport }: { user: User; onReport: () => void }) {
  const { t } = useLang();
  const q = useQuery({ queryKey: ['stats'], queryFn: () => get('/stats') });
  const isDesk = user.role === 'admin' || user.role === 'verifier';
  const mine = useQuery({ queryKey: ['mine'], queryFn: () => get('/reports/mine'), enabled: !isDesk });
  const issues = useQuery({ queryKey: ['issues'], queryFn: () => get('/issues'), enabled: isDesk });
  return (
    <>
      <div className="section-header">
        <div>
          <h2>{t('ovTitle')}</h2>
          <p>{t('ovSub')}</p>
        </div>
        <button onClick={onReport} className="btn">
          {t('ovReport')}
        </button>
      </div>
      <div className="metrics">
        {(
          [
            ['met_total', 'totalReports', FileText],
            ['met_active', 'active', Activity],
            ['met_resolved', 'resolved', CheckCircle2],
            ['met_pending', 'pending', Clock3],
          ] as const
        ).map(([key, field, Icon]) => (
          <div className="metric" key={field}>
            <span className="symbol">
              <Icon size={22} />
            </span>
            <small>{t(key)}</small>
            <strong>{q.data?.[field] ?? '—'}</strong>
          </div>
        ))}
      </div>
      <div className="panel">
        <h3>{t('recent')}</h3>
        {isDesk ? (
          issues.isLoading ? (
            <p>{t('loading')}</p>
          ) : issues.data?.length ? (
            <IssueTable issues={issues.data.slice(0, 8)} />
          ) : (
            <Empty text={t('emptyReports')} />
          )
        ) : mine.isLoading ? (
          <p>{t('loading')}</p>
        ) : mine.data?.length ? (
          <ReportTable reports={mine.data.slice(0, 8)} />
        ) : (
          <Empty text={t('emptyReports')} />
        )}
      </div>
    </>
  );
}

function ReportTable({ reports }: { reports: any[] }) {
  const { t } = useLang();
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <>
      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              <th>{t('th_ref')}</th>
              <th>{t('th_issue')}</th>
              <th>{t('th_area')}</th>
              <th>{t('th_status')}</th>
              <th>{t('th_created')}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {reports.map((r) => (
              <tr key={r._id}>
                <td className="mono">{r.reference}</td>
                <td>{label(t, categoryKey, r.category)}</td>
                <td>{[r.locality, r.city].filter(Boolean).join(', ')}</td>
                <td>
                  <StatusTag value={r.issue?.status} />
                </td>
                <td>{new Date(r.createdAt).toLocaleDateString('en-IN')}</td>
                <td>
                  <button className="link" onClick={() => setSelected(r.issue?._id)}>
                    {t('details')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {selected && <Details id={selected} close={() => setSelected(null)} />}
    </>
  );
}

function IssueTable({ issues }: { issues: any[] }) {
  const { t } = useLang();
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <>
      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              <th>{t('th_issue')}</th>
              <th>{t('th_area')}</th>
              <th>{t('th_status')}</th>
              <th>{t('th_created')}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {issues.map((i) => (
              <tr key={i._id}>
                <td>{label(t, categoryKey, i.category)}</td>
                <td>{[i.locality, i.city].filter(Boolean).join(', ')}</td>
                <td>
                  <StatusTag value={i.status} />
                </td>
                <td>{new Date(i.createdAt).toLocaleDateString('en-IN')}</td>
                <td>
                  <button className="link" onClick={() => setSelected(i._id)}>
                    {t('details')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {selected && <Details id={selected} close={() => setSelected(null)} />}
    </>
  );
}

export function MyReports() {
  const { t } = useLang();
  const meta = useMeta();
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const r = useQuery({ queryKey: ['mine'], queryFn: () => get('/reports/mine') });
  const rows = (r.data || []).filter((x: any) => (!status || x.issue?.status === status) && (!category || x.category === category));
  return (
    <div className="panel">
      <div className="section-header">
        <div>
          <h2>{t('myTitle')}</h2>
          <p>{t('mySub')}</p>
        </div>
        <div className="row wrap">
          <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label={t('th_status')}>
            <option value="">{t('allStatuses')}</option>
            {(meta.data?.statuses || []).map((s) => (
              <option key={s} value={s}>
                {label(t, statusKey, s)}
              </option>
            ))}
          </select>
          <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label={t('category')}>
            <option value="">{t('allCategories')}</option>
            {(meta.data?.categories || []).map((c) => (
              <option key={c} value={c}>
                {label(t, categoryKey, c)}
              </option>
            ))}
          </select>
        </div>
      </div>
      {r.isLoading ? <p>{t('loading')}</p> : rows.length ? <ReportTable reports={rows} /> : <Empty text={t('emptyMy')} />}
    </div>
  );
}

/* ---------------- Report form ---------------- */

function CameraCapture({ onCaptured }: { onCaptured: (file: File) => void }) {
  const { t } = useLang();
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [active, A] = useState(false);
  const [err, E] = useState('');
  useEffect(
    () => () => {
      stream.current?.getTracks().forEach((track) => track.stop());
    },
    []
  );
  async function start() {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      stream.current = s;
      if (video.current) video.current.srcObject = s;
      E('');
      A(true);
    } catch {
      E(t('cameraErr'));
    }
  }
  function snap() {
    if (!video.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.current.videoWidth;
    canvas.height = video.current.videoHeight;
    canvas.getContext('2d')?.drawImage(video.current, 0, 0);
    canvas.toBlob(
      (b) => {
        if (b) {
          onCaptured(new File([b], 'capture.jpg', { type: 'image/jpeg' }));
          stream.current?.getTracks().forEach((track) => track.stop());
          A(false);
        }
      },
      'image/jpeg',
      0.86
    );
  }
  return (
    <div className="capture">
      <video ref={video} autoPlay playsInline muted className="preview" style={{ display: active ? 'block' : 'none' }} />
      <button className="btn secondary" type="button" onClick={active ? snap : start}>
        <Camera size={16} /> {active ? t('cameraCapture') : t('cameraOpen')}
      </button>
      <p className="danger">{err}</p>
    </div>
  );
}

export function ReportForm({ user, assisted = false, onDone }: { user: User; assisted?: boolean; onDone: () => void }) {
  const { t } = useLang();
  const meta = useMeta();
  const categories = meta.data?.categories || [];
  const cities = meta.data?.cities || ['Chennai'];
  const [category, C] = useState('');
  const [city, CITY] = useState(user.city && user.city !== '' ? user.city : 'Chennai');
  const [locality, L] = useState('');
  const [landmark, K] = useState('');
  const [description, D] = useState('');
  const [resident, R] = useState('');
  const [phone, PH] = useState(user.phone || '');
  const [source, S] = useState('desk');
  const [loc, G] = useState<{ lat: number; lon: number; accuracy: number } | null>(null);
  const [locErr, LE] = useState('');
  const [file, F] = useState<File | null>(null);
  const [preview, PV] = useState('');
  const [duplicate, U] = useState('');
  const [error, E] = useState('');
  const [success, SU] = useState('');
  const [busy, B] = useState(false);
  const qc = useQueryClient();

  useEffect(() => {
    if (!category && categories.length) C(categories[0]);
  }, [categories, category]);

  const canSuggest = description.trim().length >= 8 && !!category && (!!loc || locality.trim().length >= 2);
  const dupQ = useQuery({
    queryKey: ['duplicates', category, city, locality, loc?.lat, loc?.lon, description],
    queryFn: () => {
      const p = new URLSearchParams({ category, city, locality, description });
      if (loc) {
        p.set('lat', String(loc.lat));
        p.set('lon', String(loc.lon));
      }
      return get('/issues/duplicates?' + p.toString());
    },
    enabled: canSuggest,
  });

  function pickFile(f: File | null) {
    if (!f) return;
    F(f);
    PV(URL.createObjectURL(f));
  }
  function getLocation() {
    if (!navigator.geolocation) {
      LE(t('gpsErr'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => {
        G({ lat: p.coords.latitude, lon: p.coords.longitude, accuracy: p.coords.accuracy });
        LE('');
      },
      () => LE(t('gpsDenied')),
      { enableHighAccuracy: true, timeout: 15000 }
    );
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    E('');
    if (description.trim().length < 8 || locality.trim().length < 2) {
      E(t('submitReq'));
      return;
    }
    B(true);
    try {
      let evidenceId: string | undefined;
      if (file) {
        const body = new FormData();
        body.append('image', file);
        evidenceId = (await api.post('/evidence', body)).data._id;
      }
      const data: any = {
        category,
        description,
        city,
        locality,
        landmark: landmark || undefined,
        phone: phone || undefined,
        residentName: assisted ? resident || undefined : undefined,
        source: assisted ? source : 'citizen',
        evidenceId,
        existingIssueId: duplicate || undefined,
      };
      if (loc) {
        data.latitude = loc.lat;
        data.longitude = loc.lon;
      }
      const r = (await api.post('/reports', data)).data;
      SU(r.report.reference);
      await qc.invalidateQueries();
    } catch (err: any) {
      E(errMsg(err, t('regFail')));
    } finally {
      B(false);
    }
  }

  if (success) {
    return (
      <div className="panel form-panel">
        <h2>{assisted ? t('rf_assisted') : t('rf_title')}</h2>
        <div className="success-box">
          <p>✓ {t('submitOk')}</p>
          <b className="mono">{success}</b>
          <p className="muted">{t('submitTrack')}</p>
          <button className="btn" onClick={onDone}>
            {t('nav_mine')} →
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="panel form-panel">
      <h2>{assisted ? t('rf_assisted') : t('rf_title')}</h2>
      <p>{assisted ? t('rf_assistedSub') : t('rf_sub')}</p>
      <form onSubmit={submit}>
        <div className="form-grid">
          <label>
            {t('category')}
            <select value={category} onChange={(e) => C(e.target.value)} required>
              {categories.map((x) => (
                <option key={x} value={x}>
                  {label(t, categoryKey, x)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('city')}
            <select value={city} onChange={(e) => CITY(e.target.value)}>
              {cities.map((x) => (
                <option key={x} value={x}>
                  {x}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('locality')}
            <input list="loc-list" value={locality} onChange={(e) => L(e.target.value)} required minLength={2} placeholder="Adyar" />
            <datalist id="loc-list">
              {(meta.data?.localities?.[city] || []).map((x) => (
                <option key={x} value={x} />
              ))}
            </datalist>
          </label>
          <label>
            {t('landmark')}
            <input value={landmark} onChange={(e) => K(e.target.value)} />
          </label>
          {assisted && (
            <>
              <label>
                {t('resident')}
                <input value={resident} onChange={(e) => R(e.target.value)} />
              </label>
              <label>
                {t('source')}
                <select value={source} onChange={(e) => S(e.target.value)}>
                  <option value="desk">{t('src_desk')}</option>
                  <option value="phone">{t('src_phone')}</option>
                  <option value="paper">{t('src_paper')}</option>
                </select>
              </label>
            </>
          )}
          <label>
            {t('phone')}
            <input value={phone} onChange={(e) => PH(e.target.value)} inputMode="tel" pattern="[0-9+\s-]{10,15}" />
          </label>
        </div>
        <label>
          {t('description')}
          <textarea minLength={8} required rows={4} value={description} onChange={(e) => D(e.target.value)} placeholder={t('descPlaceholder')} />
        </label>
        <div className="step">
          <b>{t('gps')}</b>
          <div className="row wrap">
            <button type="button" className="btn secondary" onClick={getLocation}>
              <Navigation size={16} /> {t('gps')}
            </button>
            {loc && (
              <span className="success">
                ✓ {loc.lat.toFixed(5)}, {loc.lon.toFixed(5)} (±{Math.round(loc.accuracy)} m)
              </span>
            )}
          </div>
          <p className="danger">{locErr}</p>
        </div>
        <div className="step">
          <b>{t('photo')}</b>
          <p className="muted">{t('photoHint')}</p>
          <div className="rf-photo">
            <CameraCapture onCaptured={pickFile} />
            <label className="btn secondary upload-btn">
              {t('uploadLabel')}
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => pickFile(e.target.files?.[0] || null)} />
            </label>
          </div>
          {preview && (
            <div>
              <img className="preview" src={preview} alt="" />
              <button
                type="button"
                className="btn secondary small"
                onClick={() => {
                  F(null);
                  PV('');
                }}
              >
                ✕
              </button>
            </div>
          )}
        </div>
        {canSuggest && (
          <div className="step">
            <b>{t('dupTitle')}</b>
            {dupQ.isFetching ? (
              <p className="muted">{t('loading')}</p>
            ) : dupQ.data?.length ? (
              <div>
                {dupQ.data.map((v: any) => (
                  <label className="duplicate" key={v._id}>
                    <input type="radio" name="duplicate" checked={duplicate === v._id} onChange={() => U(v._id)} />
                    <span>
                      {v.description.slice(0, 120)} — {Math.round(v.similarity * 100)}% ({[v.locality, v.city].filter(Boolean).join(', ')})
                      <small>{v.explanation}</small>
                    </span>
                  </label>
                ))}
                <label className="duplicate">
                  <input type="radio" name="duplicate" checked={!duplicate} onChange={() => U('')} />
                  <span>{t('dupNew')}</span>
                </label>
              </div>
            ) : (
              <p>{t('dupNone')}</p>
            )}
          </div>
        )}
        <div className="row wrap">
          <button className="btn" disabled={busy}>
            {busy ? t('submitting') : t('submit')}
          </button>
        </div>
        <p className="danger">{error}</p>
      </form>
    </div>
  );
}

/* ---------------- Map ---------------- */

export function IssueMap() {
  const { t } = useLang();
  const meta = useMeta();
  const [category, C] = useState('');
  const [status, S] = useState('');
  const q = useQuery({ queryKey: ['issues'], queryFn: () => get('/issues') });
  const issues = (q.data || []).filter((i: any) => (!category || i.category === category) && (!status || i.status === status));
  return (
    <div className="panel">
      <div className="section-header">
        <h2>{t('mapTitle')}</h2>
        <div className="row wrap">
          <select value={category} onChange={(e) => C(e.target.value)} aria-label={t('category')}>
            <option value="">{t('allCategories')}</option>
            {(meta.data?.categories || []).map((x) => (
              <option key={x} value={x}>
                {label(t, categoryKey, x)}
              </option>
            ))}
          </select>
          <select value={status} onChange={(e) => S(e.target.value)} aria-label={t('th_status')}>
            <option value="">{t('allStatuses')}</option>
            {(meta.data?.statuses || []).map((x) => (
              <option key={x} value={x}>
                {label(t, statusKey, x)}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="map">
        <MapContainer center={[13.0827, 80.2707]} zoom={7} style={{ height: '100%', width: '100%' }}>
          <TileLayer attribution="&copy; OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          {issues
            .filter((i: any) => i.location?.coordinates?.length === 2)
            .map((i: any) => (
              <Marker position={coords(i)} key={i._id}>
                <Popup>
                  <b>{label(t, categoryKey, i.category)}</b>
                  <p>{i.description}</p>
                  <StatusTag value={i.status} />
                </Popup>
              </Marker>
            ))}
        </MapContainer>
      </div>
      <p className="muted">{t('mapNote')}</p>
    </div>
  );
}

/* ---------------- Issue details ---------------- */

function Details({ id, close }: { id: string; close: () => void }) {
  const { t } = useLang();
  const q = useQuery({ queryKey: ['issue', id], queryFn: () => get('/issues/' + id) });
  const [err, E] = useState('');
  const qc = useQueryClient();
  async function confirm(confirmed: boolean) {
    try {
      await api.post(`/issues/${id}/confirm`, { confirmed });
      qc.invalidateQueries();
    } catch (e: any) {
      E(errMsg(e, t('noIssue')));
    }
  }
  const d = q.data;
  return (
    <div className="overlay" onClick={close}>
      <div className="detail" onClick={(e) => e.stopPropagation()}>
        <button className="close" onClick={close} aria-label="Close">
          ✕
        </button>
        {q.isLoading ? (
          <p>{t('loading')}</p>
        ) : d ? (
          <>
            <span className="eyebrow">{t('detailTitle')}</span>
            <h2>{label(t, categoryKey, d.issue.category)}</h2>
            <StatusTag value={d.issue.status} />
            <p>{d.issue.description}</p>
            <p>
              <b>{t('priority')}:</b> {label(t, priorityKey, d.issue.priority?.label)} ({d.issue.priority?.score}/100)
            </p>
            <p className="muted">{d.issue.priority?.reason}</p>
            <p>
              <b>{t('support')}:</b> {d.issue.reportCount}
            </p>
            <p>
              <b>{t('trackArea')}:</b> {[d.issue.locality, d.issue.city].filter(Boolean).join(', ')}
            </p>
            <p>
              <b>{t('department')}:</b> {d.issue.department?.name || t('notAssigned')}
            </p>
            <h3>{t('evidence')}</h3>
            <div className="photos">
              {d.evidence?.map((ev: any) => (
                <div key={ev._id}>
                  <img src={ev.url} alt={ev.kind} />
                  <small>{ev.kind}</small>
                </div>
              ))}
            </div>
            <h3>{t('history')}</h3>
            {d.history?.length ? (
              d.history.map((h: any) => (
                <p className="history" key={h._id}>
                  ● {label(t, statusKey, h.to)} <small>{new Date(h.createdAt).toLocaleString()}</small>
                </p>
              ))
            ) : (
              <p className="muted">{t('noHistory')}</p>
            )}
            {d.issue.status === 'Resolution Submitted' && (
              <div className="row wrap">
                <button className="btn" onClick={() => confirm(true)}>
                  {t('confirmRepair')}
                </button>
                <button className="btn secondary" onClick={() => confirm(false)}>
                  {t('disputeRepair')}
                </button>
              </div>
            )}
            <p className="danger">{err}</p>
            {d.escalations?.length > 0 && <p className="notice">{t('escNote')}</p>}
          </>
        ) : (
          <p>{t('noIssue')}</p>
        )}
      </div>
    </div>
  );
}

/* ---------------- Notifications ---------------- */

export function Notifications() {
  const { t } = useLang();
  const q = useQuery({ queryKey: ['notifications'], queryFn: () => get('/notifications') });
  const qc = useQueryClient();
  return (
    <div className="panel">
      <h2>{t('notifTitle')}</h2>
      {q.data?.length ? (
        q.data.map((n: any) => (
          <div className="notification" key={n._id}>
            <div>
              <b>{n.message}</b>
              <small>{new Date(n.createdAt).toLocaleString()}</small>
            </div>
            {!n.read && (
              <button
                className="link"
                onClick={async () => {
                  await api.post(`/notifications/${n._id}/read`);
                  qc.invalidateQueries({ queryKey: ['notifications'] });
                }}
              >
                {t('markRead')}
              </button>
            )}
          </div>
        ))
      ) : (
        <Empty text={t('emptyNotif')} />
      )}
    </div>
  );
}

/* ---------------- Admin ---------------- */

export function Admin() {
  const { t } = useLang();
  const q = useQuery({ queryKey: ['issues'], queryFn: () => get('/issues') });
  const deps = useQuery({ queryKey: ['departments'], queryFn: () => get('/departments') });
  const people = useQuery({ queryKey: ['verifiers'], queryFn: () => get('/verifiers') });
  const qc = useQueryClient();
  const [error, E] = useState('');
  const [selected, S] = useState<string | null>(null);
  async function action(id: string, path: string, payload: any) {
    try {
      await api.post(`/issues/${id}/${path}`, payload);
      await qc.invalidateQueries();
      E('');
    } catch (e: any) {
      E(errMsg(e, t('noIssue')));
    }
  }
  return (
    <div className="panel">
      <h2>{t('adminTitle')}</h2>
      <p>{t('adminSub')}</p>
      <div className="notice">{t('gwNotice')}</div>
      <p className="danger">{error}</p>
      <div className="admin-list">
        {q.data?.map((i: any) => (
          <div className="admin-card" key={i._id}>
            <div className="row spread wrap">
              <div>
                <h3>{label(t, categoryKey, i.category)}</h3>
                <p>{i.description}</p>
                <small>
                  {[i.locality, i.city].filter(Boolean).join(', ')} · {i.reportCount} {t('reportsLabel')} ·{' '}
                  {label(t, priorityKey, i.priority?.label)} ({i.priority?.score})
                </small>
              </div>
              <StatusTag value={i.status} />
            </div>
            <div className="row wrap">
              {i.status === 'Submitted' && (
                <>
                  <button className="btn small" onClick={() => action(i._id, 'verify', { approved: true })}>
                    {t('verify')}
                  </button>
                  <button className="btn small secondary" onClick={() => action(i._id, 'verify', { approved: false })}>
                    {t('reject')}
                  </button>
                </>
              )}
              {['Verified', 'Assigned', 'In Progress'].includes(i.status) && (
                <select
                  value=""
                  aria-label={t('assignPlaceholder')}
                  onChange={(e) => e.target.value && action(i._id, 'assign', { verifierId: e.target.value })}
                >
                  <option value="">{t('assignPlaceholder')}</option>
                  {people.data?.map((v: any) => (
                    <option value={v._id} key={v._id}>
                      {v.name}
                    </option>
                  ))}
                </select>
              )}
              <select
                value={i.department?._id || ''}
                aria-label={t('deptPlaceholder')}
                onChange={(e) => e.target.value && action(i._id, 'route', { departmentId: e.target.value })}
              >
                <option value="">{t('deptPlaceholder')}</option>
                {deps.data
                  ?.filter((d: any) => d.city === i.city || d.city === 'Other')
                  .map((d: any) => (
                    <option value={d._id} key={d._id}>
                      {d.name}
                    </option>
                  ))}
              </select>
              <button className="btn small secondary" onClick={() => action(i._id, 'escalate', {})}>
                {t('simulate')}
              </button>
              <button className="btn small secondary" onClick={() => S(i._id)}>
                {t('details')}
              </button>
              {i.status === 'Disputed' && (
                <button className="btn small" onClick={() => action(i._id, 'reopen', {})}>
                  {t('reopen')}
                </button>
              )}
              {i.escalated && <span className="status">{t('escalated')}</span>}
            </div>
          </div>
        ))}
      </div>
      {selected && <Details id={selected} close={() => S(null)} />}
    </div>
  );
}

/* ---------------- Field tasks ---------------- */

export function Tasks() {
  const { t } = useLang();
  const q = useQuery({ queryKey: ['tasks'], queryFn: () => get('/tasks') });
  const [err, E] = useState('');
  const qc = useQueryClient();
  async function change(i: any, mode: 'progress' | 'resolution') {
    try {
      if (mode === 'progress') {
        const note = prompt(t('progressPrompt')) || 'Work in progress';
        await api.post(`/issues/${i._id}/progress`, { note });
        qc.invalidateQueries();
      } else {
        const inp = document.createElement('input');
        inp.type = 'file';
        inp.accept = 'image/png,image/jpeg,image/webp';
        inp.onchange = async () => {
          try {
            if (!inp.files?.[0]) return;
            const f = new FormData();
            f.append('image', inp.files[0]);
            f.append('kind', 'after');
            const ev = (await api.post('/evidence', f)).data;
            await api.post(`/issues/${i._id}/resolution`, { evidenceId: ev._id, note: 'Repair evidence uploaded' });
            qc.invalidateQueries();
          } catch (e: any) {
            E(errMsg(e, t('noIssue')));
          }
        };
        inp.click();
      }
    } catch (e: any) {
      E(errMsg(e, t('noIssue')));
    }
  }
  return (
    <div className="panel">
      <h2>{t('tasksTitle')}</h2>
      <p>{t('tasksSub')}</p>
      <p className="danger">{err}</p>
      {q.data?.length ? (
        q.data.map((i: any) => (
          <div className="admin-card" key={i._id}>
            <h3>{label(t, categoryKey, i.category)}</h3>
            <p>{i.description}</p>
            <small>{[i.locality, i.city].filter(Boolean).join(', ')}</small>
            <div className="row wrap" style={{ marginTop: 10 }}>
              <StatusTag value={i.status} />
              <button className="btn small secondary" onClick={() => change(i, 'progress')}>
                {t('updateProgress')}
              </button>
              <button className="btn small" onClick={() => change(i, 'resolution')}>
                {t('submitPhoto')}
              </button>
            </div>
          </div>
        ))
      ) : (
        <Empty text={t('emptyTasks')} />
      )}
    </div>
  );
}

/* ---------------- Analytics ---------------- */

export function Analytics() {
  const { t } = useLang();
  const q = useQuery({ queryKey: ['analytics'], queryFn: () => get('/analytics') });
  if (q.isLoading) return <p>{t('anLoading')}</p>;
  if (q.isError) return <p>{t('anError')}</p>;
  const charts = [
    [t('ch_category'), 'byCategory', categoryKey],
    [t('ch_status'), 'byStatus', statusKey],
    [t('ch_source'), 'bySource', sourceKey],
    [t('ch_priority'), 'byPriority', priorityKey],
    [t('ch_city'), 'byCity', {}],
    [t('ch_monthly'), 'monthly', {}],
  ] as const;
  return (
    <div className="chart-grid">
      {charts.map(([title, key, map]) => (
        <div className="panel chart" key={key}>
          <h3>{title}</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart
              data={(q.data?.[key] || []).map((row: any) => ({ ...row, name: label(t, map as any, row._id) }))}
              margin={{ left: 0, right: 12, top: 20, bottom: 40 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" angle={-25} textAnchor="end" interval={0} height={70} tick={{ fontSize: 10 }} />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="count" fill="#137b87" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ))}
    </div>
  );
}
