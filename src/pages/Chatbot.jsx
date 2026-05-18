import { useEffect, useRef, useState } from 'react'
import { Send, Bot, User as UserIcon, Sparkles, RotateCcw, X } from 'lucide-react'
import PageHeader from '../components/ui/PageHeader.jsx'
import { chatApi } from '../services/api.js'

const FAQS = [
  'What is the overall KPI summary?',
  'Which product has the highest revenue?',
  'Show me revenue by territory',
  'Which month had the most orders?',
  'What is the average order value by category?',
  'Which year had the highest AOV?',
]

const INITIAL = []

export default function Chatbot() {
  const [messages, setMessages] = useState(INITIAL)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [showFaq, setShowFaq] = useState(true)
  const [faqIdx, setFaqIdx] = useState(0)
  const [historyLoading, setHistoryLoading] = useState(true)
  const [agentInfo, setAgentInfo] = useState(null)
  const endRef = useRef(null)

  // On mount: pull the role-aware welcome message and any persisted chat
  // history. The welcome message comes from the orchestrator on the
  // backend so the copy stays in sync with the agent that actually owns
  // this user. History was AES-GCM-encrypted at write time and is
  // decrypted on the way back, then mapped (Q, A) -> two message bubbles
  // so the transcript reads exactly as it was originally typed.
  useEffect(() => {
    let cancelled = false
    setHistoryLoading(true)
    Promise.all([
      chatApi.welcome().catch(() => null),
      chatApi.history().catch(() => []),
    ])
      .then(([w, rows]) => {
        if (cancelled) return
        const restored = Array.isArray(rows)
          ? [...rows].reverse().flatMap((r) => {
              const msgs = []
              if (r.question) msgs.push({ role: 'user', text: r.question })
              if (r.answer)   msgs.push({ role: 'bot',  text: r.answer, intent: r.intent })
              return msgs
            })
          : []
        // Prepend the agent welcome banner so the first bubble always
        // identifies who the user is talking to.
        if (w?.welcome) {
          setAgentInfo({ name: w.agent, label: w.label })
          setMessages([{ role: 'bot', text: w.welcome, agent: w.agent }, ...restored])
        } else if (restored.length) {
          setMessages(restored)
        }
        if (restored.length) setShowFaq(false)
      })
      .finally(() => { if (!cancelled) setHistoryLoading(false) })
    return () => { cancelled = true }
  }, [])

  // Auto-rotate FAQs every 3s while visible.
  useEffect(() => {
    if (!showFaq) return
    const t = setInterval(() => setFaqIdx((i) => (i + 1) % FAQS.length), 3000)
    return () => clearInterval(t)
  }, [showFaq])

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages, busy])

  const send = async (text) => {
    const q = (text ?? input).trim()
    if (!q || busy) return
    setInput('')
    setMessages((m) => [...m, { role: 'user', text: q }])
    setBusy(true)
    try {
      const r = await chatApi.ask(q)
      setMessages((m) => [...m, { role: 'bot', text: r.answer, intent: r.intent, data: r.data }])
    } catch (e) {
      // FastAPI's `detail` can be a string, a Pydantic validation array
      // (each entry has {type, loc, msg, ...}), or an object. React can't
      // render those directly, so flatten everything to a plain string.
      setMessages((m) => [
        ...m,
        { role: 'bot', text: errorToText(e) },
      ])
    } finally {
      setBusy(false)
    }
  }

  const onFaqClick = (q) => {
    setShowFaq(false)   // hide the FAQ banner forever (for this session)
    send(q)
  }

  const onNewChat = () => {
    setMessages(INITIAL)
    setShowFaq(true)
    setFaqIdx(0)
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={agentInfo?.label ? `AI Assistant · ${agentInfo.label}` : 'AI Assistant'}
        title="Ask anything"
        actions={
          <button onClick={onNewChat} className="btn-ghost text-xs">
            <RotateCcw size={14} /> New chat
          </button>
        }
      />

      {/* Rotating FAQ banner - original layout, reduced height only */}
      {showFaq && (
        <div className="card relative overflow-hidden px-5 py-3.5 sm:py-4 bg-gradient-to-br from-brand-50 via-white to-violet-50 border-brand-100 dark:from-brand-950/40 dark:via-slate-900 dark:to-violet-950/40 dark:border-white/10">
          <div className="absolute -top-12 -right-12 w-44 h-44 rounded-full bg-brand-300/30 blur-3xl" />
          <button
            onClick={() => setShowFaq(false)}
            className="absolute top-2.5 right-2.5 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-white/10 dark:hover:text-white transition"
            title="Hide suggestions"
          >
            <X size={16} />
          </button>

          <div className="flex items-start gap-4 relative">
            <div className="w-11 h-11 shrink-0 rounded-xl bg-gradient-to-br from-brand-500 to-violet-600 text-white grid place-items-center shadow-glow">
              <Sparkles size={20} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="eyebrow inline-flex items-center gap-1.5">
                <span>Frequently asked</span>
                <span className="text-slate-400 normal-case tracking-normal font-normal">· auto-rotating</span>
              </div>

              <button
                key={faqIdx}
                onClick={() => onFaqClick(FAQS[faqIdx])}
                className="mt-1 block w-full text-left animate-pop-in"
              >
                <span className="font-display text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-snug hover:text-brand-700 dark:hover:text-brand-300 transition">
                  {FAQS[faqIdx]}
                </span>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Tap to ask · {faqIdx + 1} of {FAQS.length}
                </span>
              </button>

              {/* Progress dots */}
              <div className="mt-2.5 flex gap-1.5">
                {FAQS.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setFaqIdx(i)}
                    className={`h-1.5 rounded-full transition-all ${
                      i === faqIdx ? 'w-7 bg-brand-600 dark:bg-brand-400' : 'w-1.5 bg-slate-300 dark:bg-white/20 hover:bg-slate-400'
                    }`}
                    aria-label={`Show question ${i + 1}`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Chat surface */}
      <div className="card flex flex-col h-[68vh] overflow-hidden">
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 bg-gradient-to-b from-slate-50/50 to-transparent dark:from-white/[0.02]">
          {messages.length === 0 && !busy && !historyLoading && (
            <div className="h-full grid place-items-center text-center text-slate-400 dark:text-slate-500">
              <div>
                <Avatar />
                <div className="mt-3 text-sm">Type a question below to get started.</div>
              </div>
            </div>
          )}
          {historyLoading && messages.length === 0 && (
            <div className="h-full grid place-items-center text-center text-slate-400 dark:text-slate-500">
              <div className="text-sm">Restoring your conversation…</div>
            </div>
          )}
          {messages.map((m, i) => <Message key={i} {...m} />)}
          {busy && (
            <div className="flex items-center gap-3 text-slate-500">
              <Avatar />
              <div className="rounded-2xl rounded-tl-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 px-4 py-2.5 shadow-soft inline-flex gap-1">
                <Dot /><Dot d=".15s" /><Dot d=".30s" />
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        <form
          onSubmit={(e) => { e.preventDefault(); send() }}
          className="border-t border-slate-200/70 dark:border-white/10 p-3 sm:p-4 flex gap-2 bg-white/80 dark:bg-slate-900/40 backdrop-blur"
        >
          <input
            className="input flex-1"
            placeholder="e.g. Which product had the most orders?"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={busy}
            autoFocus
          />
          <button className="btn-primary" disabled={busy || !input.trim()}>
            <Send size={16} /> Send
          </button>
        </form>
      </div>
    </div>
  )
}

/**
 * Turn any axios error into something safe to drop into JSX.
 *
 * FastAPI emits `detail` in three shapes:
 *   - plain string                 (HTTPException with str detail)
 *   - object  { msg, ... }         (custom exception handlers)
 *   - array   [{ type, loc, msg }] (Pydantic 422 validation errors)
 * Render the message field for objects/arrays, fall back to a generic copy.
 */
function errorToText(e) {
  const d = e?.response?.data?.detail
  if (!d) return 'Something went wrong contacting the warehouse.'
  if (typeof d === 'string') return d
  if (Array.isArray(d)) {
    return d.map((x) => x?.msg || JSON.stringify(x)).join(' · ')
  }
  if (typeof d === 'object') return d.msg || JSON.stringify(d)
  return String(d)
}


function Avatar() {
  return (
    <span className="w-9 h-9 shrink-0 rounded-full bg-gradient-to-br from-brand-500 to-violet-600 text-white grid place-items-center shadow-glow">
      <Bot size={16} />
    </span>
  )
}

function Dot({ d = '0s' }) {
  return <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-pulse-soft" style={{ animationDelay: d }} />
}

function Message({ role, text, intent }) {
  const isUser = role === 'user'
  return (
    <div className={`flex items-start gap-3 ${isUser ? 'justify-end' : ''} animate-pop-in`}>
      {!isUser && <Avatar />}
      <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
        isUser
          ? 'bg-gradient-to-br from-brand-500 to-brand-700 text-white rounded-tr-sm shadow-glow'
          : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-100 rounded-tl-sm shadow-soft'
      }`}>
        {text}
        {intent && !isUser && (
          <div className="mt-1.5 text-[10px] uppercase tracking-widest opacity-60">intent · {intent}</div>
        )}
      </div>
      {isUser && (
        <span className="w-9 h-9 shrink-0 rounded-full bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-200 grid place-items-center"><UserIcon size={16} /></span>
      )}
    </div>
  )
}
