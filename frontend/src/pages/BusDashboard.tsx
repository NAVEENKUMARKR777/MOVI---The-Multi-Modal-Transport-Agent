import { useEffect, useMemo, useState } from 'react'
import { fetchTrips } from '../api/movi'
import type { TripDetail } from '../types'
import { MoviChat } from '../components/MoviChat'

export const BusDashboard = () => {
  const [trips, setTrips] = useState<TripDetail[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [pausedTrips, setPausedTrips] = useState<Set<number>>(new Set())
  const [showVehicleModal, setShowVehicleModal] = useState(false)
  const [showBookingModal, setShowBookingModal] = useState(false)
  const [selectedDrivers, setSelectedDrivers] = useState<Record<number, number>>({})
  const [isMapExpanded, setIsMapExpanded] = useState(false)

  useEffect(() => {
    void (async () => {
      const data = await fetchTrips()
      setTrips(data)
      setSelectedId(data[0]?.trip.id ?? null)
    })()
  }, [])

  const selected = useMemo(() => trips.find((item) => item.trip.id === selectedId), [selectedId, trips])
  
  const availableVehicles = [
    { id: 1, license_plate: 'KA-01-1001', type: 'Bus', capacity: 40, status: 'available' },
    { id: 2, license_plate: 'KA-02-2002', type: 'Bus', capacity: 35, status: 'available' },
    { id: 3, license_plate: 'MH-12-3456', type: 'Van', capacity: 12, status: 'available' },
  ]
  
  const availableDrivers = [
    { id: 1, name: 'Amit', phone: '+91-900000001' },
    { id: 2, name: 'Sahana', phone: '+91-900000002' },
    { id: 3, name: 'Ravi', phone: '+91-900000003' },
  ]

  const handleTrackRoute = () => {
    if (!selected) {
      alert('Please select a trip first')
      return
    }
    // Open route tracking in new window or show map
    const routeInfo = `Route: ${selected.route.display_name}\nFrom: ${selected.route.start_point}\nTo: ${selected.route.end_point}\nStatus: ${selected.trip.live_status}`
    console.log('Tracking route:', routeInfo)
    // In a real app, this would open a map view or tracking interface
    window.open(`https://www.google.com/maps/dir/${selected.route.start_point}/${selected.route.end_point}`, '_blank')
  }

  const handleGenerateTripsheet = () => {
    if (!selected) {
      alert('Please select a trip first')
      return
    }
    
    // Generate tripsheet content
    const tripsheet = {
      trip_id: selected.trip.id,
      trip_name: selected.trip.display_name,
      route: selected.route.display_name,
      date: new Date().toLocaleDateString(),
      shift_time: selected.route.shift_time,
      start_point: selected.route.start_point,
      end_point: selected.route.end_point,
      vehicle: selected.vehicle ? {
        license_plate: selected.vehicle.license_plate,
        type: selected.vehicle.type
      } : 'Not Assigned',
      driver: selected.driver ? {
        name: selected.driver.name,
        phone: selected.driver.phone_number
      } : 'Not Assigned',
      booking_percentage: selected.trip.booking_percentage,
      status: selected.trip.live_status
    }
    
    // Create and download tripsheet
    const blob = new Blob([JSON.stringify(tripsheet, null, 2)], { type: 'application/json' })
    const link = document.createElement('a')
    const url = URL.createObjectURL(blob)
    link.setAttribute('href', url)
    link.setAttribute('download', `tripsheet-${selected.trip.display_name.replace(/\s+/g, '-')}.json`)
    link.style.visibility = 'hidden'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const handleMergeRoute = () => {
    alert('Merge Route feature - Select multiple routes to merge')
  }

  const handleManageVehicles = () => {
    if (!selected) {
      alert('Please select a trip first')
      return
    }
    setShowVehicleModal(true)
  }

  const handleAssignVehicle = (vehicleId: number, driverId: number) => {
    if (!selected) return
    
    const vehicle = availableVehicles.find(v => v.id === vehicleId)
    const driver = availableDrivers.find(d => d.id === driverId)
    
    if (vehicle && driver) {
      // Update local state
      setTrips(trips.map(tripDetail => {
        if (tripDetail.trip.id === selected.trip.id) {
          return {
            ...tripDetail,
            vehicle: {
              id: vehicle.id,
              license_plate: vehicle.license_plate,
              type: vehicle.type,
              capacity: vehicle.capacity,
              status: vehicle.status
            },
            driver: {
              id: driver.id,
              name: driver.name,
              phone_number: driver.phone
            },
            deployment: {
              id: tripDetail.deployment?.id || Date.now(),
              trip_id: tripDetail.trip.id,
              vehicle_id: vehicle.id,
              driver_id: driver.id
            }
          }
        }
        return tripDetail
      }))
      
      alert(`Vehicle ${vehicle.license_plate} and driver ${driver.name} assigned to ${selected.trip.display_name}`)
      setShowVehicleModal(false)
    }
  }

  const handleRemoveVehicle = () => {
    if (!selected) return
    
    setTrips(trips.map(tripDetail => {
      if (tripDetail.trip.id === selected.trip.id) {
        return {
          ...tripDetail,
          vehicle: null,
          driver: null,
          deployment: null
        }
      }
      return tripDetail
    }))
    
    alert(`Vehicle removed from ${selected.trip.display_name}`)
    setShowVehicleModal(false)
  }

  const handleManageBookings = () => {
    if (!selected) {
      alert('Please select a trip first')
      return
    }
    setShowBookingModal(true)
  }

  const handleDownloadBookings = () => {
    if (!selected) return
    
    const bookingsData = {
      trip_id: selected.trip.id,
      trip_name: selected.trip.display_name,
      route: selected.route.display_name,
      booking_percentage: selected.trip.booking_percentage,
      total_capacity: selected.route.capacity || 0,
      booked_seats: Math.round((selected.route.capacity || 0) * (selected.trip.booking_percentage / 100)),
      available_seats: Math.round((selected.route.capacity || 0) * (1 - selected.trip.booking_percentage / 100)),
      status: selected.trip.live_status,
      bookings: [
        { id: 1, employee_name: 'John Doe', seat_number: 1, booking_time: new Date().toISOString() },
        { id: 2, employee_name: 'Jane Smith', seat_number: 2, booking_time: new Date().toISOString() },
      ].slice(0, Math.round((selected.route.capacity || 0) * (selected.trip.booking_percentage / 100))),
      exported_at: new Date().toISOString()
    }
    
    const blob = new Blob([JSON.stringify(bookingsData, null, 2)], { type: 'application/json' })
    const link = document.createElement('a')
    const url = URL.createObjectURL(blob)
    link.setAttribute('href', url)
    link.setAttribute('download', `bookings-${selected.trip.display_name.replace(/\s+/g, '-')}.json`)
    link.style.visibility = 'hidden'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    setShowBookingModal(false)
  }

  const handlePauseOperations = () => {
    if (!selected) {
      alert('Please select a trip first')
      return
    }
    
    const isPaused = pausedTrips.has(selected.trip.id)
    const action = confirm(
      isPaused 
        ? `Resume operations for ${selected.trip.display_name}?`
        : `Pause operations for ${selected.trip.display_name}?`
    )
    
    if (action) {
      const newPausedTrips = new Set(pausedTrips)
      if (isPaused) {
        newPausedTrips.delete(selected.trip.id)
        alert(`Operations resumed for ${selected.trip.display_name}`)
      } else {
        newPausedTrips.add(selected.trip.id)
        alert(`Operations paused for ${selected.trip.display_name}`)
      }
      setPausedTrips(newPausedTrips)
      
      // Update trip status in UI
      setTrips(trips.map(tripDetail => {
        if (tripDetail.trip.id === selected.trip.id) {
          return {
            ...tripDetail,
            trip: {
              ...tripDetail.trip,
              live_status: isPaused 
                ? tripDetail.trip.live_status.replace('PAUSED', '').trim() || '00:01 IN'
                : `PAUSED - ${tripDetail.trip.live_status}`
            }
          }
        }
        return tripDetail
      }))
    }
  }

  const handleDownload = () => {
    if (!selected) {
      alert('Please select a trip first')
      return
    }
    
    // Generate JSON data for the selected trip
    const tripData = {
      trip: {
        id: selected.trip.id,
        display_name: selected.trip.display_name,
        booking_percentage: selected.trip.booking_percentage,
        live_status: selected.trip.live_status,
        direction: selected.trip.direction
      },
      route: {
        id: selected.route.id,
        display_name: selected.route.display_name,
        shift_time: selected.route.shift_time,
        start_point: selected.route.start_point,
        end_point: selected.route.end_point,
        capacity: selected.route.capacity
      },
      vehicle: selected.vehicle ? {
        license_plate: selected.vehicle.license_plate,
        type: selected.vehicle.type,
        capacity: selected.vehicle.capacity
      } : null,
      driver: selected.driver ? {
        name: selected.driver.name,
        phone_number: selected.driver.phone_number
      } : null,
      downloaded_at: new Date().toISOString()
    }
    
    // Create blob and download
    const blob = new Blob([JSON.stringify(tripData, null, 2)], { type: 'application/json' })
    const link = document.createElement('a')
    const url = URL.createObjectURL(blob)
    link.setAttribute('href', url)
    link.setAttribute('download', `trip-${selected.trip.id}-${selected.trip.display_name.replace(/\s+/g, '-')}.json`)
    link.style.visibility = 'hidden'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  return (
    <section className="bus-dashboard">
      <div className="panel list">
        <div className="panel-header">
          <h2>Route</h2>
          <div>
            <button type="button" onClick={handleTrackRoute}>Track Route</button>
            <button type="button" onClick={handleGenerateTripsheet}>Generate Tripsheet</button>
            <button type="button" onClick={handleMergeRoute}>Merge Route</button>
          </div>
        </div>
        <div className="trip-table">
          {trips.map((detail) => (
            <button
              key={detail.trip.id}
              className={detail.trip.id === selectedId ? 'trip-row active' : 'trip-row'}
              onClick={() => setSelectedId(detail.trip.id)}
            >
              <span className="name">{detail.trip.display_name}</span>
              <span className={detail.trip.direction === 'IN' ? 'badge in' : 'badge out'}>{detail.trip.live_status}</span>
              <span className="booked">{detail.trip.booking_percentage}% booked</span>
            </button>
          ))}
        </div>
        <div className="panel-footer">
          <span>Rows per page:</span>
          <select>
            <option>25</option>
          </select>
        </div>
      </div>
      <div className="panel detail">
        {selected ? (
          <>
            <header>
              <div>
                <h3>{selected.trip.display_name}</h3>
                <p>
                  Duration: 23:12 - {selected.trip.live_status.split(' ')[0]}
                </p>
                <p>Planned capacity {selected.route.capacity || 'N/A'}</p>
              </div>
              <>
                {isMapExpanded && (
                  <div className="map-backdrop" onClick={() => setIsMapExpanded(false)} />
                )}
                <div className={`map-card ${isMapExpanded ? 'expanded' : ''}`}>
                  <div 
                    className="map-container"
                    onClick={() => !isMapExpanded && setIsMapExpanded(true)}
                    style={{ cursor: isMapExpanded ? 'default' : 'pointer', position: 'relative' }}
                  >
                    <iframe
                      width="100%"
                      height={isMapExpanded ? "500" : "200"}
                      style={{ border: 0, borderRadius: '12px', pointerEvents: isMapExpanded ? 'auto' : 'none' }}
                      loading="lazy"
                      allowFullScreen
                      referrerPolicy="no-referrer-when-downgrade"
                      src={`https://www.google.com/maps?q=${encodeURIComponent(selected.route.start_point)}+to+${encodeURIComponent(selected.route.end_point)}&output=embed`}
                    />
                  </div>
                  <div className="legend">
                    <span className="pill">{selected.route.start_point}</span>
                    <span className="pill warning">{selected.route.end_point}</span>
                  </div>
                  {isMapExpanded && (
                    <button 
                      type="button" 
                      className="ghost" 
                      onClick={(e) => {
                        e.stopPropagation()
                        setIsMapExpanded(false)
                      }}
                      style={{ marginTop: '8px', width: '100%' }}
                    >
                      Collapse Map
                    </button>
                  )}
                </div>
              </>
            </header>
            <div className="actions">
              <button type="button" className="primary" onClick={handleManageVehicles}>
                Manage Vehicles
              </button>
              <button type="button" className="ghost" onClick={handleManageBookings}>
                Manage Bookings
              </button>
              <button type="button" className="ghost" onClick={handlePauseOperations}>
                {pausedTrips.has(selected.trip.id) ? 'Resume Operations' : 'Pause Operations'}
              </button>
              <button type="button" className="ghost" onClick={handleDownload}>
                Download
              </button>
            </div>
            <div className="empty-state">
              {selected.vehicle ? (
                <div>
                  <p>Vehicle: {selected.vehicle.license_plate} ({selected.vehicle.type})</p>
                  {selected.driver && <p>Driver: {selected.driver.name}</p>}
                </div>
              ) : (
                'Vehicle not assigned yet'
              )}
            </div>
            
            {/* Vehicle Management Modal */}
            {showVehicleModal && selected && (
              <div className="modal-overlay" onClick={() => setShowVehicleModal(false)}>
                <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                  <h3>Manage Vehicles - {selected.trip.display_name}</h3>
                  {selected.vehicle ? (
                    <div>
                      <p><strong>Current Vehicle:</strong> {selected.vehicle.license_plate} ({selected.vehicle.type})</p>
                      {selected.driver && <p><strong>Current Driver:</strong> {selected.driver.name}</p>}
                      <div style={{ marginTop: '16px', display: 'flex', gap: '8px' }}>
                        <button type="button" className="ghost" onClick={handleRemoveVehicle}>Remove Vehicle</button>
                        <button type="button" className="primary" onClick={() => handleAssignVehicle(availableVehicles[0].id, availableDrivers[0].id)}>
                          Change Vehicle
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <p>No vehicle assigned</p>
                      <div style={{ marginTop: '16px' }}>
                        <p><strong>Available Vehicles:</strong></p>
                        {availableVehicles.map(vehicle => (
                          <div key={vehicle.id} style={{ margin: '8px 0', padding: '8px', border: '1px solid #e4e9f8', borderRadius: '8px' }}>
                            <p>{vehicle.license_plate} - {vehicle.type} (Capacity: {vehicle.capacity})</p>
                            <select 
                              style={{ marginRight: '8px' }} 
                              value={selectedDrivers[vehicle.id] || availableDrivers[0].id}
                              onChange={(e) => setSelectedDrivers({ ...selectedDrivers, [vehicle.id]: parseInt(e.target.value) })}
                            >
                              {availableDrivers.map(driver => (
                                <option key={driver.id} value={driver.id}>{driver.name}</option>
                              ))}
                            </select>
                            <button 
                              type="button" 
                              className="primary" 
                              onClick={() => handleAssignVehicle(vehicle.id, selectedDrivers[vehicle.id] || availableDrivers[0].id)}
                            >
                              Assign
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  <button type="button" className="ghost" onClick={() => setShowVehicleModal(false)} style={{ marginTop: '16px' }}>
                    Close
                  </button>
                </div>
              </div>
            )}
            
            {/* Booking Management Modal */}
            {showBookingModal && selected && (
              <div className="modal-overlay" onClick={() => setShowBookingModal(false)}>
                <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                  <h3>Manage Bookings - {selected.trip.display_name}</h3>
                  <div>
                    <p><strong>Booking Status:</strong> {selected.trip.booking_percentage}% booked</p>
                    <p><strong>Total Capacity:</strong> {selected.route.capacity || 'N/A'}</p>
                    <p><strong>Booked Seats:</strong> {Math.round((selected.route.capacity || 0) * (selected.trip.booking_percentage / 100))}</p>
                    <p><strong>Available Seats:</strong> {Math.round((selected.route.capacity || 0) * (1 - selected.trip.booking_percentage / 100))}</p>
                    <p><strong>Trip Status:</strong> {selected.trip.live_status}</p>
                  </div>
                  <div style={{ marginTop: '16px', display: 'flex', gap: '8px' }}>
                    <button type="button" className="primary" onClick={handleDownloadBookings}>
                      Download Booking Report
                    </button>
                    <button type="button" className="ghost" onClick={() => setShowBookingModal(false)}>
                      Close
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        ) : (
          <p>Select a trip to see details.</p>
        )}
      </div>
      <MoviChat currentPage="busDashboard" />
    </section>
  )
}
