import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { sendAgentImage, sendAgentMessage } from '../api/movi'
import type { AgentMessage } from '../types'

const createSessionId = () => crypto.randomUUID()

type AgentHook = {
  conversation: AgentMessage[]
  isThinking: boolean
  error?: string
  sendMessage: (message: string) => Promise<void>
  sendImage: (file: File) => Promise<void>
  startVoiceInput: () => void
  stopVoiceInput: () => void
  isListening: boolean
}

export const useMoviAgent = (currentPage: string): AgentHook => {
  const [conversation, setConversation] = useState<AgentMessage[]>([])
  const [isThinking, setIsThinking] = useState(false)
  const [error, setError] = useState<string | undefined>(undefined)
  const [isListening, setIsListening] = useState(false)
  const sessionIdRef = useRef(createSessionId())
  const recognitionRef = useRef<any>(null)

  const speak = useCallback((text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.rate = 1
    window.speechSynthesis.speak(utterance)
  }, [])

  const pushMessage = useCallback((role: 'user' | 'assistant', text: string) => {
    setConversation((prev) => [...prev, { role, text, timestamp: Date.now() }])
  }, [])

  const sendMessage = useCallback(
    async (message: string) => {
      if (!message.trim()) return
      setIsThinking(true)
      setError(undefined)
      pushMessage('user', message)
      try {
        const data = await sendAgentMessage({
          message,
          current_page: currentPage,
          session_id: sessionIdRef.current,
        })
        pushMessage('assistant', data.response)
        speak(data.response)
      } catch (err) {
        setError('Unable to reach Movi right now.')
      } finally {
        setIsThinking(false)
      }
    },
    [currentPage, pushMessage, speak],
  )

  const sendImage = useCallback(
    async (file: File, message?: string) => {
      setIsThinking(true)
      setError(undefined)
      const userMessage = message?.trim() || 'Uploaded screenshot'
      pushMessage('user', userMessage)
      try {
        const data = await sendAgentImage({
          file,
          current_page: currentPage,
          session_id: sessionIdRef.current,
          message: message?.trim() || undefined,
        })
        pushMessage('assistant', data.response)
        speak(data.response)
      } catch (err) {
        setError('Unable to process the screenshot.')
      } finally {
        setIsThinking(false)
      }
    },
    [currentPage, pushMessage, speak],
  )

  useEffect(() => {
    if (typeof window === 'undefined') return
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SpeechRecognition) return
    recognitionRef.current = new SpeechRecognition()
    recognitionRef.current.continuous = false
    recognitionRef.current.interimResults = false
    recognitionRef.current.lang = 'en-US'

    recognitionRef.current.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript
      sendMessage(transcript)
    }
    recognitionRef.current.onend = () => setIsListening(false)
    recognitionRef.current.onerror = () => setIsListening(false)
  }, [sendMessage])

  const startVoiceInput = useCallback(() => {
    if (!recognitionRef.current) return
    setIsListening(true)
    recognitionRef.current.start()
  }, [])

  const stopVoiceInput = useCallback(() => {
    recognitionRef.current?.stop()
    setIsListening(false)
  }, [])

  return useMemo(
    () => ({
      conversation,
      isThinking,
      error,
      sendMessage,
      sendImage,
      startVoiceInput,
      stopVoiceInput,
      isListening,
    }),
    [conversation, error, isListening, isThinking, sendImage, sendMessage, startVoiceInput, stopVoiceInput],
  )
}
