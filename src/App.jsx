import { useEffect, useMemo, useState } from 'react'
import './App.css'
import { complaintDb } from './db'

const WEBHOOK_URL = '/api/complaint-redressal'

const SAMPLE_COMPLAINT_TEXT =
  'There has been no water supply in MG Road, Sector 15 for the last 3 days.'

const SAMPLE_RESULT = {
  ticket_id: 'CRT-2026-1045',
  status: 'New',
  created_at: '2026-04-02T10:20:00Z',
  output: {
    summary:
      'There has been no water supply in MG Road, Sector 15 for the last 3 days.',
    category: 'Water Supply',
    subcategory: '',
    department: 'Water Department',
    priority: 'High',
    location: 'MG Road, Sector 15',
    missing_information: false,
    follow_up_question: '',
    first_response_sla_hours: 6,
  },
}

function generateTicketId() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  const suffix = String(Math.floor(1000 + Math.random() * 9000))
  return `CRT-${y}${m}${d}-${suffix}`
}

function normalizePayload(payload) {
  const safePayload = payload && typeof payload === 'object' ? payload : {}
  return {
    ...safePayload,
    ticket_id: safePayload.ticket_id || safePayload.ticketId || generateTicketId(),
    status: safePayload.status || 'New',
    created_at: safePayload.created_at || safePayload.createdAt || new Date().toISOString(),
  }
}

function parsePossibleJson(value) {
  if (typeof value !== 'string') {
    return value
  }

  try {
    return JSON.parse(value)
  } catch {
    return value
  }
}

function getAnalysisFromPayload(payload) {
  const parsedPayload = parsePossibleJson(payload)

  if (!parsedPayload || typeof parsedPayload !== 'object') {
    return {}
  }

  const source = Array.isArray(parsedPayload) ? parsedPayload[0] : parsedPayload
  const parsedSource = parsePossibleJson(source)

  if (!parsedSource || typeof parsedSource !== 'object') {
    return {}
  }

  return (
    parsePossibleJson(parsedSource.output) ||
    parsePossibleJson(parsedSource.response?.output) ||
    parsePossibleJson(parsedSource.response) ||
    parsePossibleJson(parsedSource.data?.output) ||
    parsePossibleJson(parsedSource.data) ||
    parsedSource
  )
}

function App() {
  const [complaintText, setComplaintText] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [complaintHistory, setComplaintHistory] = useState([])
  const [selectedDepartment, setSelectedDepartment] = useState('')

  const canSubmit = useMemo(
    () => complaintText.trim().length >= 8 && !loading,
    [complaintText, loading],
  )

  const departments = useMemo(
    () => [...new Set(complaintHistory.map((item) => item.department).filter(Boolean))],
    [complaintHistory],
  )

  const filteredComplaints = useMemo(
    () => complaintHistory.filter((item) => item.department === selectedDepartment),
    [complaintHistory, selectedDepartment],
  )

  useEffect(() => {
    const loadHistory = async () => {
      const rows = await complaintDb.complaints
        .orderBy('createdAt')
        .reverse()
        .limit(100)
        .toArray()
      setComplaintHistory(rows)
    }

    loadHistory()
  }, [])

  useEffect(() => {
    if (!departments.length) {
      setSelectedDepartment('')
      return
    }

    if (!selectedDepartment || !departments.includes(selectedDepartment)) {
      setSelectedDepartment(departments[0])
    }
  }, [departments, selectedDepartment])

  const handleSubmit = async (event) => {
    event.preventDefault()

    if (!canSubmit) {
      return
    }

    setLoading(true)
    setError('')
    setResult(null)

    try {
      const response = await fetch(WEBHOOK_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          complaint_text: complaintText.trim(),
        }),
      })

      const rawBody = await response.text()
      let data = null

      if (rawBody) {
        try {
          data = JSON.parse(rawBody)
        } catch {
          data = { raw: rawBody }
        }
      }

      if (!response.ok) {
        const backendMessage =
          typeof data === 'object' && data && 'message' in data
            ? data.message
            : rawBody

        if (response.status === 404) {
          throw new Error(
            `Webhook not found (${response.status}). In n8n, either activate the workflow for production mode or switch to Test mode and keep the workflow waiting in the editor.`,
          )
        }

        if (response.status === 500) {
          throw new Error(
            `n8n workflow returned 500. Check n8n execution logs for the failing node. Response snippet: ${backendMessage || 'No error body returned'}`,
          )
        }

        throw new Error(
          `Request failed (${response.status}): ${backendMessage || 'No error body returned'}`,
        )
      }

      const normalizedData = normalizePayload(data)
      setResult(normalizedData)
      await addToHistory(normalizedData, complaintText.trim(), setComplaintHistory)
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : 'Unable to submit complaint right now. Please try again.',
      )
    } finally {
      setLoading(false)
    }
  }

  const analysis = getAnalysisFromPayload(result)

  return (
    <main className="page-shell">
      <section className="card">
        <p className="eyebrow">Complaint Redressal</p>
        <h1>Submit A Complaint</h1>
        <p className="subtitle">
          Enter your issue in plain language. We will send it to your n8n webhook
          and display structured analysis instantly.
        </p>

        <form onSubmit={handleSubmit} className="complaint-form">
          <label htmlFor="complaintText">Complaint Text</label>
          <textarea
            id="complaintText"
            rows={6}
            value={complaintText}
            onChange={(event) => setComplaintText(event.target.value)}
            placeholder="Example: There has been no water supply in MG Road, Sector 15 for the last 3 days."
          />

          <button type="submit" disabled={!canSubmit}>
            {loading ? 'Analyzing...' : 'Submit Complaint'}
          </button>

          <div className="quick-actions">
            <button
              type="button"
              className="ghost-btn"
              onClick={() => setComplaintText(SAMPLE_COMPLAINT_TEXT)}
            >
              Use Sample Complaint
            </button>
            <button
              type="button"
              className="ghost-btn"
              onClick={() => {
                setError('')
                const normalizedSample = normalizePayload(SAMPLE_RESULT)
                setResult(normalizedSample)
                addToHistory(
                  normalizedSample,
                  SAMPLE_COMPLAINT_TEXT,
                  setComplaintHistory,
                )
              }}
            >
              Load Sample Output
            </button>
          </div>
        </form>

        {error ? <p className="status error">Error: {error}</p> : null}

        {result ? (
          <section className="result-panel" aria-live="polite">
            <h2>AI Analysis Result</h2>
            <div className="grid">
              <ResultItem label="Ticket ID" value={result?.ticket_id} />
              <ResultItem label="Status" value={result?.status} />
              <ResultItem label="Created At" value={result?.created_at} />
              <ResultItem label="Summary" value={analysis?.summary} />
              <ResultItem label="Category" value={analysis?.category} />
              <ResultItem label="Subcategory" value={analysis?.subcategory} />
              <ResultItem label="Department" value={analysis?.department} />
              <ResultItem label="Priority" value={analysis?.priority} />
              <ResultItem label="Location" value={analysis?.location} />
              <ResultItem
                label="Missing Information"
                value={String(analysis?.missing_information ?? '')}
              />
              <ResultItem
                label="Follow-up Question"
                value={analysis?.follow_up_question}
              />
              <ResultItem
                label="First Response SLA (Hours)"
                value={String(analysis?.first_response_sla_hours ?? '')}
              />
            </div>
          </section>
        ) : (
          <p className="status hint">Submit a complaint to see the structured JSON analysis.</p>
        )}

        <section className="result-panel" aria-live="polite">
          <h2>Complaints By Department</h2>
          {!departments.length ? (
            <p className="status hint">
              No stored complaints yet. Submit complaints to build department-wise history.
            </p>
          ) : (
            <>
              <div className="department-tabs">
                {departments.map((department) => (
                  <button
                    type="button"
                    key={department}
                    className={`tab-btn ${department === selectedDepartment ? 'active' : ''}`}
                    onClick={() => setSelectedDepartment(department)}
                  >
                    {department}
                  </button>
                ))}
              </div>

              <div className="history-list">
                {filteredComplaints.map((item) => (
                  <article className="history-item" key={item.id}>
                    <div className="history-head">
                      <p>{item.summary}</p>
                      <span className={`priority-badge ${normalizePriority(item.priority)}`}>
                        {item.priority || 'Unknown'}
                      </span>
                    </div>
                    <p className="history-meta">
                      Ticket: {item.id} | 
                      {' '}
                      Category: {item.category || '-'} | Location: {item.location || '-'}
                    </p>
                    <p className="history-meta">Created: {formatDate(item.createdAt)}</p>
                  </article>
                ))}
              </div>
            </>
          )}
        </section>
      </section>
    </main>
  )
}

async function addToHistory(payload, complaintText, setComplaintHistory) {
  const analysis = getAnalysisFromPayload(payload)
  const createdAt = payload?.created_at || payload?.createdAt || new Date().toISOString()
  const entry = {
    id: payload?.ticket_id || payload?.ticketId || generateTicketId(),
    summary: analysis?.summary || complaintText,
    category: analysis?.category || '',
    department: analysis?.department || 'Unassigned Department',
    priority: analysis?.priority || 'Medium',
    location: analysis?.location || '',
    createdAt,
  }

  await complaintDb.complaints.put(entry)

  setComplaintHistory((prev) => [entry, ...prev.filter((item) => item.id !== entry.id)].slice(0, 100))
}

function normalizePriority(priority) {
  const value = String(priority || '').toLowerCase()
  if (value === 'high') {
    return 'high'
  }
  if (value === 'low') {
    return 'low'
  }
  return 'medium'
}

function formatDate(value) {
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) {
    return '-'
  }
  return parsed.toLocaleString()
}

function ResultItem({ label, value }) {
  return (
    <article className="result-item">
      <p className="label">{label}</p>
      <p className="value">{value || '-'}</p>
    </article>
  )
}

export default App
