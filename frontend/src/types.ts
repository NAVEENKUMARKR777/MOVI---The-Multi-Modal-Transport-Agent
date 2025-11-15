export type Direction = 'LOGIN' | 'LOGOUT'

export interface Stop {
  id: number
  name: string
  latitude: number
  longitude: number
}

export interface Path {
  id: number
  name: string
  ordered_stop_ids: number[]
}

export interface Route {
  id: number
  path_id: number
  display_name: string
  shift_time: string
  direction: Direction
  start_point: string
  end_point: string
  status: string
  capacity: number
  allowed_waitlist: number
}

export interface Trip {
  id: number
  route_id: number
  display_name: string
  booking_percentage: number
  live_status: string
  direction: string
}

export interface Vehicle {
  id: number
  license_plate: string
  type: string
  capacity: number
  status: string
}

export interface Driver {
  id: number
  name: string
  phone_number: string
}

export interface Deployment {
  id: number
  trip_id: number
  vehicle_id?: number
  driver_id?: number
}

export interface TripDetail {
  trip: Trip
  route: Route
  deployment?: Deployment | null
  vehicle?: Vehicle | null
  driver?: Driver | null
}

export interface AgentMessage {
  role: 'user' | 'assistant'
  text: string
  timestamp: number
}
