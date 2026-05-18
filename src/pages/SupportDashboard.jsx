import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ShieldCheck, Phone, Video, Mic, Square, X,
  CheckCircle2, RefreshCw, Headphones, Lock, UserCircle2, Clock,
} from 'lucide-react'
import PageHeader from '../components/ui/PageHeader.jsx'
import Loader from '../components/ui/Loader.jsx'
import { supportApi } from '../services/api.js'
import { useToast } from '../context/ToastContext.jsx'
import { useRefresh } from '../context/RefreshContext.jsx'
import { Modal } from './Tickets.jsx'

const POLL_MS = 8000

const CHANNEL_ICONS = { teams: Video, phone: Phone }

export default function SupportDashboard() {
  const toast = useToast()
  const { refreshKey, bump } = useRefresh()
  const [stats, setStats] = useState(null)
  const [items, setItems] = useState([])
  const [agents, setAgents] = useState({})
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('')
  const [openCall, setOpenCall] = useState(null) // request being acted on

  const load = () => {
    setLoading(true)
    Promise.all([
      supportApi.dashboard().catch(() => null),
      supportApi.listAll(filter || undefined).catch(() => []),
      supportApi.agents().catch(() => []),
    ]).then(([s, list, ags]) => {
      setStats(s); setItems(list)
      setAgents(Object.fromEntries(ags.map((a) => [a.id, a])))
    }).finally(() => setLoading(false))
  }
  useEffect(load, [refreshKey, filter])

  // Auto-refresh every 8s while the page is visible.
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') bump()
    }, POLL_MS)
    return () => clearInterval(id)
  }, [bump])

  const accept = async (req) => {
    try {
      await supportApi.update(req.RequestID, { status: 'accepted' })
      toast.success('Accepted', `Request #${req.RequestID} is now yours.`)
      bump()
    } catch (e) {
      toast.error('Could not accept', e?.response?.data?.detail || 'Please try again.')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Live Support · Admin & Company Side"
        title="Support Connect dashboard"
        subtitle="Active client requests across the platform. Audio + transcripts are encrypted with AES-256-GCM at rest."
        actions={
          <>
            <button onClick={bump} className="btn-ghost text-xs">
              <RefreshCw size={14} /> Refresh
            </button>
            <span className="badge bg-brand-50 text-brand-800 ring-brand-200">
              <ShieldCheck size={14} className="mr-1" /> Restricted
            </span>
          </>
        }
      />

      {/* KPI strip */}
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
        <KPI label="Pending"   n={stats?.pending}        accent="amber" />
        <KPI label="Accepted"  n={stats?.accepted}       accent="brand" />
        <KPI label="In call"   n={stats?.in_call}        accent="violet" />
        <KPI label="Closed"    n={stats?.closed}         accent="emerald" />
        <KPI label="Requests"  n={stats?.total_requests} accent="sky" />
        <KPI label="Calls"     n={stats?.total_calls}    accent="rose" />
      </div>

      {/* Filter pills */}
      <div className="flex flex-wrap gap-2">
        {['', 'pending', 'accepted', 'in_call', 'closed'].map((s) => (
          <button key={s || 'all'} onClick={() => setFilter(s)}
                  className={filter === s ? 'btn-primary text-xs !px-3 !py-1.5' : 'btn-ghost text-xs !px-3 !py-1.5'}>
            {s ? s.replace('_', ' ') : 'All'}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="card p-3 sm:p-4 overflow-hidden">
        {loading ? (
          <Loader label="Loading dashboard…" />
        ) : items.length === 0 ? (
          <div className="text-center py-10 text-slate-500">
            <Headphones className="mx-auto text-slate-300" size={28} />
            <div className="mt-2 text-sm">No support requests in this view.</div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[11px] uppercase tracking-[0.14em] text-slate-500">
                  <th className="text-left  px-3 py-2 font-bold">Request</th>
                  <th className="text-left  px-3 py-2 font-bold">Channel</th>
                  <th className="text-left  px-3 py-2 font-bold">Status</th>
                  <th className="text-left  px-3 py-2 font-bold">Agent</th>
                  <th className="text-right px-3 py-2 font-bold">Created</th>
                  <th className="text-right px-3 py-2 font-bold">Action</th>
                </tr>
              </thead>
              <tbody>
                {items.map((r) => {
                  const Icon = CHANNEL_ICONS[r.Channel] || Phone
                  const agent = agents[r.AgentUserID]
                  return (
                    <tr key={r.RequestID} className="border-t border-slate-100 dark:border-white/10">
                      <td className="px-3 py-3">
                        <div className="font-semibold text-slate-900 dark:text-white truncate max-w-xs">{r.Subject}</div>
                        <div className="text-[11px] text-slate-500">#{r.RequestID} · from user #{r.RequesterUserID} · {r.Priority}</div>
                      </td>
                      <td className="px-3 py-3">
                        <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 capitalize">
                          <Icon size={14} /> {r.Channel}
                        </span>
                      </td>
                      <td className="px-3 py-3"><StatusBadge status={r.Status} /></td>
                      <td className="px-3 py-3 text-slate-700 dark:text-slate-200">
                        {agent ? agent.full_name : <span className="text-slate-400">unassigned</span>}
                      </td>
                      <td className="px-3 py-3 text-right text-xs text-slate-500">
                        <div>{new Date(r.CreatedAt).toLocaleString()}</div>
                        {r.ScheduledAt && (
                          <div className="mt-0.5 inline-flex items-center gap-1 text-violet-700 dark:text-violet-300">
                            <Clock size={11} /> {new Date(r.ScheduledAt).toLocaleString()}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <div className="inline-flex gap-1.5">
                          <Link to={`/app/support/customer/${r.RequesterUserID}`}
                                className="btn-ghost text-xs !py-1.5" title="Open Customer 360">
                            <UserCircle2 size={14} /> 360
                          </Link>
                          {r.Status === 'pending' && (
                            <button onClick={() => accept(r)} className="btn-soft text-xs !py-1.5">
                              <CheckCircle2 size={14} /> Accept
                            </button>
                          )}
                          {(r.Status === 'accepted' || r.Status === 'in_call') && (
                            <button onClick={() => setOpenCall(r)} className="btn-primary text-xs !py-1.5">
                              <Phone size={14} /> Connect
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {openCall && (
        <CallModal request={openCall} onClose={() => { setOpenCall(null); bump() }} />
      )}
    </div>
  )
}

function KPI({ label, n, accent }) {
  const cls = {
    brand:   'bg-brand-50 text-brand-800 ring-brand-100',
    amber:   'bg-amber-50 text-amber-800 ring-amber-100',
    emerald: 'bg-emerald-50 text-emerald-800 ring-emerald-100',
    rose:    'bg-rose-50 text-rose-800 ring-rose-100',
    violet:  'bg-violet-50 text-violet-800 ring-violet-100',
    sky:     'bg-sky-50 text-sky-800 ring-sky-100',
  }[accent]
  return (
    <div className={`rounded-2xl ring-1 px-4 py-3 ${cls} shadow-soft`}>
      <div className="text-[10px] uppercase tracking-[0.16em] font-bold opacity-80">{label}</div>
      <div className="nums text-2xl font-extrabold mt-0.5">{n ?? ''}</div>
    </div>
  )
}

function StatusBadge({ status }) {
  const map = {
    pending:   'bg-amber-100  text-amber-800  ring-amber-200',
    accepted:  'bg-brand-100  text-brand-800  ring-brand-200',
    in_call:   'bg-violet-100 text-violet-800 ring-violet-200',
    closed:    'bg-emerald-100 text-emerald-800 ring-emerald-200',
    cancelled: 'bg-slate-200  text-slate-700  ring-slate-300',
  }
  return <span className={`badge ${map[status] || 'bg-slate-100 text-slate-700 ring-slate-200'}`}>{status}</span>
}

/* -------------------- Call modal -------------------- */
function CallModal({ request, onClose }) {
  const toast = useToast()
  const [hotline, setHotline] = useState('076 363 9505')
  const [transcript, setTranscript] = useState('')
  const [recording, setRecording] = useState(false)
  const [audioBlob, setAudioBlob] = useState(null)
  const [seconds, setSeconds] = useState(0)
  const [saving, setSaving] = useState(false)
  const recRef = useRef(null)
  const chunksRef = useRef([])
  const streamRef = useRef(null)
  const tickRef = useRef(null)
  const speechRef = useRef(null)
  const speechFinalRef = useRef('')   // accumulating final transcript
  const [interim, setInterim] = useState('')
  const [speechSupported] = useState(() => {
    return typeof window !== 'undefined' &&
           ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)
  })

  useEffect(() => {
    supportApi.hotline().then((h) => setHotline(h.company_hotline)).catch(() => {})
    return stopRecording
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const startSpeech = () => {
    if (!speechSupported) return
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    const rec = new SR()
    rec.continuous = true
    rec.interimResults = true
    rec.lang = 'en-US'
    speechFinalRef.current = transcript || ''
    rec.onresult = (event) => {
      let interimText = ''
      let appendedFinal = ''
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i]
        const txt = res[0].transcript
        if (res.isFinal) appendedFinal += (appendedFinal ? ' ' : '') + txt.trim()
        else             interimText  += txt
      }
      if (appendedFinal) {
        speechFinalRef.current = (speechFinalRef.current ? speechFinalRef.current + ' ' : '') + appendedFinal
        setTranscript(speechFinalRef.current)
      }
      setInterim(interimText)
    }
    rec.onerror = () => { /* ignore Web Speech is best-effort */ }
    rec.onend = () => { /* recogniser stops automatically on silence */ }
    speechRef.current = rec
    try { rec.start() } catch {}
  }

  const stopSpeech = () => {
    if (speechRef.current) {
      try { speechRef.current.stop() } catch {}
      speechRef.current = null
    }
    setInterim('')
  }

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      const rec = new MediaRecorder(stream, { mimeType: 'audio/webm' })
      chunksRef.current = []
      rec.ondataavailable = (e) => chunksRef.current.push(e.data)
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' })
        setAudioBlob(blob)
        stopMic()
      }
      recRef.current = rec
      rec.start()
      setRecording(true); setSeconds(0)
      tickRef.current = setInterval(() => setSeconds((s) => s + 1), 1000)
      startSpeech()
    } catch (e) {
      toast.error('Microphone error', 'Could not access the microphone. Check browser permissions.')
    }
  }
  const stopRecording = () => {
    if (recRef.current && recRef.current.state !== 'inactive') recRef.current.stop()
    if (tickRef.current) clearInterval(tickRef.current)
    setRecording(false)
    stopSpeech()
  }
  const stopMic = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
  }

  const submit = async (e) => {
    e.preventDefault()
    if (!audioBlob && !transcript.trim()) {
      toast.error('Nothing to save', 'Add a transcript or record audio first.')
      return
    }
    setSaving(true)
    try {
      const fd = new FormData()
      fd.append('transcript', transcript)
      fd.append('duration_seconds', String(seconds || 0))
      if (audioBlob) fd.append('audio', audioBlob, `call-${request.RequestID}.webm`)
      await supportApi.endCall(request.RequestID, fd)
      toast.success('Call captured', 'Audio and transcript encrypted and stored securely.')
      onClose()
    } catch (e) {
      toast.error('Could not save call', e?.response?.data?.detail || 'Please try again.')
    } finally {
      setSaving(false)
    }
  }

  // Build channel deep links from the (registered) target user info we have.
  const targetEmail = request.ContactEmail || ''
  const targetPhone = request.ContactPhone || hotline
  const channels = {
    teams: `https://teams.microsoft.com/l/chat/0/0?users=${encodeURIComponent(targetEmail)}`,
    phone: `tel:${targetPhone.replace(/\s/g, '')}`,
  }

  return (
    <Modal onClose={onClose} title={`Connect · #${request.RequestID}`}>
      <div className="space-y-4">
        <div className="rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 p-3">
          <div className="text-sm font-bold text-slate-900 dark:text-white">{request.Subject}</div>
          <div className="text-xs text-slate-500 mt-0.5">From user #{request.RequesterUserID} · {request.Priority} · {request.Channel}</div>
          {request.Message && (
            <p className="mt-2 text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap">{request.Message}</p>
          )}
        </div>

        <div>
          <div className="label">Open the channel</div>
          <div className="grid grid-cols-2 gap-2">
            <a href={channels.teams} target="_blank" rel="noreferrer" className="btn-ghost text-xs">
              <Video size={14} /> Teams
            </a>
            <a href={channels.phone} className="btn-ghost text-xs">
              <Phone size={14} /> Call {targetPhone}
            </a>
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            For email correspondence, use My Tickets.
          </div>
        </div>

        <form onSubmit={submit} className="space-y-3">
          <div>
            <div className="label flex items-center justify-between">
              <span>Capture call · audio is encrypted (AES-GCM)</span>
              <span className="text-[11px] font-mono">{formatTime(seconds)}</span>
            </div>
            <div className="flex items-center gap-2">
              {!recording ? (
                <button type="button" onClick={startRecording} className="btn-primary text-xs">
                  <Mic size={14} /> {audioBlob ? 'Record again' : 'Start recording'}
                </button>
              ) : (
                <button type="button" onClick={stopRecording} className="btn-danger text-xs">
                  <Square size={14} /> Stop
                </button>
              )}
              {audioBlob && !recording && (
                <span className="text-[11px] text-emerald-700 inline-flex items-center gap-1">
                  <CheckCircle2 size={12} /> Audio ready ({(audioBlob.size / 1024).toFixed(0)} KB)
                </span>
              )}
            </div>
          </div>

          <div>
            <div className="label flex items-center justify-between">
              <span>Transcript / call notes</span>
              {speechSupported ? (
                <span className={`text-[10px] uppercase tracking-widest font-bold inline-flex items-center gap-1 ${
                  recording ? 'text-rose-600' : 'text-slate-400'
                }`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${recording ? 'bg-rose-500 animate-pulse' : 'bg-slate-300'}`} />
                  {recording ? 'Live transcription on' : 'Live transcription ready'}
                </span>
              ) : (
                <span className="text-[10px] text-slate-400">Live transcription not supported in this browser</span>
              )}
            </div>
            <textarea className="input min-h-[140px]" value={transcript}
                      onChange={(e) => { setTranscript(e.target.value); speechFinalRef.current = e.target.value }}
                      placeholder="Speech-to-text will fill this in while recording. Edit freely." />
            {interim && (
              <div className="mt-1 text-[11px] italic text-slate-500">
                <span className="font-bold uppercase tracking-widest text-slate-400 mr-1">draft:</span>
                {interim}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 text-[11px] text-slate-500">
            <Lock size={12} /> AES-256-GCM encryption · stored in support.Calls (AdventureWorks_DW)
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="btn-ghost">
              <X size={14} /> Cancel
            </button>
            <button disabled={saving} className="btn-primary">
              {saving ? 'Encrypting…' : 'Save & close call'}
            </button>
          </div>
        </form>
      </div>
    </Modal>
  )
}

function formatTime(s) {
  const m = Math.floor(s / 60), sec = s % 60
  return `${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`
}
