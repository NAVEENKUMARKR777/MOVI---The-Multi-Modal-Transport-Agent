import { api } from './client'
import type { TripDetail, Route, Path, Stop } from '../types'

export const fetchTrips = async () => {
  const { data } = await api.get<TripDetail[]>('/trips')
  return data
}

export const fetchRoutes = async () => {
  const { data } = await api.get<Route[]>('/routes')
  return data
}

export const fetchPaths = async () => {
  const { data } = await api.get<Path[]>('/paths')
  return data
}

export const fetchStops = async () => {
  const { data } = await api.get<Stop[]>('/stops')
  return data
}

export const sendAgentMessage = async (payload: {
  message: string
  current_page: string
  session_id?: string
}) => {
  const { data } = await api.post('/agent', payload)
  return data
}

export const sendAgentImage = async (payload: {
  file: File
  current_page: string
  session_id?: string
  message?: string
}) => {
  const form = new FormData()
  form.append('file', payload.file)
  form.append('current_page', payload.current_page)
  if (payload.session_id) form.append('session_id', payload.session_id)
  if (payload.message) form.append('message', payload.message)
  const { data } = await api.post('/agent/image', form)
  return data
}
