import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useMoviAgent } from '../hooks/useMoviAgent'

interface Props {
  currentPage: string
}

export const MoviChat = ({ currentPage }: Props) => {
  const { conversation, isThinking, error, sendMessage, sendImage, startVoiceInput, stopVoiceInput, isListening } =
    useMoviAgent(currentPage)
  const [draft, setDraft] = useState('')
  const [isExpanded, setIsExpanded] = useState(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const chatRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight })
  }, [conversation])

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (chatRef.current && !chatRef.current.contains(event.target as Node) && isExpanded) {
        setIsExpanded(false)
      }
    }

    if (isExpanded) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isExpanded])

  const handleSubmit = async (evt: FormEvent) => {
    evt.preventDefault()
    if (!draft.trim()) return
    await sendMessage(draft.trim())
    setDraft('')
  }

  const handleBubbleClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    setIsExpanded(true)
  }

  const getPageDisplayName = (page: string) => {
    if (page === 'busDashboard') return 'Bus Dashboard'
    if (page === 'manageRoute') return 'Manage Route'
    return page
  }

  if (!isExpanded) {
    return (
      <div className="movi-bubble" onClick={handleBubbleClick} ref={chatRef}>
        <div className="bubble-icon">
          <span className="stars">✨</span>
        </div>
      </div>
    )
  }

  return (
    <div className="movi-chat expanded" ref={chatRef}>
      <header>
        <div>
          <p className="label">Movi Assistant</p>
          <p className="subtitle">Aware of {getPageDisplayName(currentPage)}</p>
        </div>
        <div className="header-actions">
          <button type="button" className={isListening ? 'voice active' : 'voice'} onClick={isListening ? stopVoiceInput : startVoiceInput}>
            🎤
          </button>
          <button type="button" className="camera" onClick={() => fileInputRef.current?.click()}>
            📷
          </button>
        </div>
      </header>
      <div className="messages" ref={scrollRef}>
        {conversation.length === 0 && <p className="placeholder">Ask Movi anything about your transport ops.</p>}
        {conversation.map((msg) => (
          <div key={msg.timestamp} className={`bubble ${msg.role}`}>
            <span>{msg.text}</span>
          </div>
        ))}
        {isThinking && <div className="bubble assistant">Thinking…</div>}
      </div>
      {error && <p className="error">{error}</p>}
      <footer>
        <form onSubmit={handleSubmit}>
          <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Type or speak to Movi" />
          <button type="submit" className="primary" disabled={isThinking}>
            Send
          </button>
        </form>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file) {
              // Send image with current draft message if available
              void sendImage(file, draft.trim() || undefined)
              setDraft('') // Clear draft after sending
              event.target.value = ''
            }
          }}
        />
      </footer>
    </div>
  )
}
