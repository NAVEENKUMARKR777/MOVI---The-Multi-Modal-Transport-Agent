import { useEffect, useState } from 'react'
import { fetchRoutes } from '../api/movi'
import type { Route } from '../types'
import { MoviChat } from '../components/MoviChat'

export const ManageRoute = () => {
  const [routes, setRoutes] = useState<Route[]>([])
  const [tab, setTab] = useState<'active' | 'deactivated'>('active')
  const [currentPage, setCurrentPage] = useState(1)
  const [rowsPerPage] = useState(25)
  const [editingRoute, setEditingRoute] = useState<Route | null>(null)
  const [editForm, setEditForm] = useState<Partial<Route>>({})

  useEffect(() => {
    void (async () => {
      const data = await fetchRoutes()
      setRoutes(data)
    })()
  }, [])

  const filteredRoutes = routes.filter((route) => {
    if (tab === 'active') {
      return route.status === 'active'
    }
    return route.status === 'deactivated'
  })

  const totalPages = Math.ceil(filteredRoutes.length / rowsPerPage)
  const startIndex = (currentPage - 1) * rowsPerPage
  const endIndex = startIndex + rowsPerPage
  const paginatedRoutes = filteredRoutes.slice(startIndex, endIndex)

  const handleHistory = () => {
    // Generate history log
    const historyData = filteredRoutes.map(route => ({
      route_id: route.id,
      route_name: route.display_name,
      status: route.status,
      last_modified: new Date().toISOString(),
      changes: 'View change log'
    }))
    
    // Create and download history
    const blob = new Blob([JSON.stringify(historyData, null, 2)], { type: 'application/json' })
    const link = document.createElement('a')
    const url = URL.createObjectURL(blob)
    link.setAttribute('href', url)
    link.setAttribute('download', `route-history-${tab}-${new Date().toISOString().split('T')[0]}.json`)
    link.style.visibility = 'hidden'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const handleDownload = () => {
    // Generate CSV content
    const headers = ['Route ID', 'Route Name', 'Direction', 'Shift Time', 'Start Point', 'End Point', 'Capacity', 'Allowed Waitlist', 'Status']
    const rows = filteredRoutes.map(route => [
      route.id,
      route.display_name,
      route.direction,
      route.shift_time,
      route.start_point,
      route.end_point,
      route.capacity,
      route.allowed_waitlist,
      route.status
    ])
    
    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n')
    
    // Create blob and download
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    const url = URL.createObjectURL(blob)
    link.setAttribute('href', url)
    link.setAttribute('download', `${tab}-routes-${new Date().toISOString().split('T')[0]}.csv`)
    link.style.visibility = 'hidden'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const handleAddRoute = () => {
    const routeName = prompt('Enter new route name:')
    if (routeName) {
      const newRoute: Route = {
        id: Date.now(), // Temporary ID
        path_id: 1,
        display_name: routeName,
        shift_time: '10:00',
        direction: 'LOGIN',
        start_point: 'Gavipuram',
        end_point: 'Temple',
        status: 'active',
        capacity: 0,
        allowed_waitlist: 0
      }
      // Add to local state (in real app, this would call API)
      setRoutes([...routes, newRoute])
      console.log('New route created:', newRoute)
      alert(`Route "${routeName}" has been added to the list.`)
    }
  }

  const handleRouteAction = (route: Route, action: string) => {
    if (action === 'Edit') {
      setEditingRoute(route)
      setEditForm({
        id: route.id,
        path_id: route.path_id,
        display_name: route.display_name,
        shift_time: route.shift_time,
        direction: route.direction,
        start_point: route.start_point,
        end_point: route.end_point,
        capacity: route.capacity,
        allowed_waitlist: route.allowed_waitlist,
        status: route.status
      })
    } else if (action === 'Deactivate' || action === 'Activate') {
      const isActivating = action === 'Activate'
      const confirmAction = confirm(
        isActivating 
          ? `Activate route "${route.display_name}"?`
          : `Deactivate route "${route.display_name}"?`
      )
      if (confirmAction) {
        setRoutes(routes.map(r => r.id === route.id ? { ...r, status: isActivating ? 'active' : 'deactivated' } : r))
        alert(`Route "${route.display_name}" has been ${isActivating ? 'activated' : 'deactivated'}.`)
      }
    } else if (action === 'Delete') {
      const confirmAction = confirm(`Delete route "${route.display_name}"? This action cannot be undone.`)
      if (confirmAction) {
        setRoutes(routes.filter(r => r.id !== route.id))
        alert(`Route "${route.display_name}" has been deleted.`)
      }
    }
  }

  const handleSaveEdit = () => {
    if (!editingRoute) return
    
    const updatedRoute: Route = {
      ...editingRoute,
      ...editForm
    } as Route
    
    setRoutes(routes.map(r => r.id === editingRoute.id ? updatedRoute : r))
    setEditingRoute(null)
    setEditForm({})
    alert(`Route "${updatedRoute.display_name}" has been updated.`)
  }

  const handleCancelEdit = () => {
    setEditingRoute(null)
    setEditForm({})
  }

  const handlePrevPage = () => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1)
    }
  }

  const handleNextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage(currentPage + 1)
    }
  }

  return (
    <section className="manage-route">
      <header>
        <div className="tabs">
          <button type="button" className={tab === 'active' ? 'active' : ''} onClick={() => { setTab('active'); setCurrentPage(1) }}>
            Active Routes
          </button>
          <button type="button" className={tab === 'deactivated' ? 'active' : ''} onClick={() => { setTab('deactivated'); setCurrentPage(1) }}>
            Deactivated Routes
          </button>
        </div>
        <div className="toolbar">
          <button type="button" onClick={handleHistory}>History</button>
          <button type="button" onClick={handleDownload}>Download</button>
          <button type="button" className="primary" onClick={handleAddRoute}>
            + Routes
          </button>
        </div>
      </header>
      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>Route ID</th>
              <th>Route Name</th>
              <th>Direction</th>
              <th>Shift Time</th>
              <th>Route Start Point</th>
              <th>Route End Point</th>
              <th>Capacity</th>
              <th>Allowed Waitlist</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {paginatedRoutes.map((route) => (
              <tr key={route.id}>
                <td>{route.id}</td>
                <td>{route.display_name}</td>
                <td>{route.direction}</td>
                <td>{route.shift_time}</td>
                <td>{route.start_point}</td>
                <td>{route.end_point}</td>
                <td>{route.capacity}</td>
                <td>{route.allowed_waitlist}</td>
                <td>
                  <button
                    type="button"
                    className="icon"
                    onClick={(e) => {
                      e.stopPropagation()
                      const menu = document.createElement('div')
                      menu.style.position = 'absolute'
                      menu.style.background = '#fff'
                      menu.style.border = '1px solid #e4e9f8'
                      menu.style.borderRadius = '8px'
                      menu.style.padding = '8px'
                      menu.style.boxShadow = '0 4px 12px rgba(0,0,0,0.1)'
                      menu.style.zIndex = '1000'
                      
                      const editBtn = document.createElement('button')
                      editBtn.textContent = 'Edit'
                      editBtn.style.display = 'block'
                      editBtn.style.width = '100%'
                      editBtn.style.padding = '8px'
                      editBtn.style.border = 'none'
                      editBtn.style.background = 'transparent'
                      editBtn.style.cursor = 'pointer'
                      editBtn.onclick = () => {
                        handleRouteAction(route, 'Edit')
                        document.body.removeChild(menu)
                      }
                      
                      const deactivateBtn = document.createElement('button')
                      const actionText = route.status === 'active' ? 'Deactivate' : 'Activate'
                      deactivateBtn.textContent = actionText
                      deactivateBtn.style.display = 'block'
                      deactivateBtn.style.width = '100%'
                      deactivateBtn.style.padding = '8px'
                      deactivateBtn.style.border = 'none'
                      deactivateBtn.style.background = 'transparent'
                      deactivateBtn.style.cursor = 'pointer'
                      deactivateBtn.onclick = () => {
                        handleRouteAction(route, actionText)
                        document.body.removeChild(menu)
                      }
                      
                      const deleteBtn = document.createElement('button')
                      deleteBtn.textContent = 'Delete'
                      deleteBtn.style.display = 'block'
                      deleteBtn.style.width = '100%'
                      deleteBtn.style.padding = '8px'
                      deleteBtn.style.border = 'none'
                      deleteBtn.style.background = 'transparent'
                      deleteBtn.style.cursor = 'pointer'
                      deleteBtn.style.color = '#c84747'
                      deleteBtn.onclick = () => {
                        handleRouteAction(route, 'Delete')
                        document.body.removeChild(menu)
                      }
                      
                      menu.appendChild(editBtn)
                      menu.appendChild(deactivateBtn)
                      menu.appendChild(deleteBtn)
                      
                      const rect = (e.target as HTMLElement).getBoundingClientRect()
                      menu.style.left = `${rect.right - 120}px`
                      menu.style.top = `${rect.bottom + 5}px`
                      
                      document.body.appendChild(menu)
                      
                      const closeMenu = (event: MouseEvent) => {
                        if (!menu.contains(event.target as Node)) {
                          document.body.removeChild(menu)
                          document.removeEventListener('click', closeMenu)
                        }
                      }
                      setTimeout(() => document.addEventListener('click', closeMenu), 0)
                    }}
                  >
                    ⋮
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="panel-footer route">
          <div>Showing {startIndex + 1} - {Math.min(endIndex, filteredRoutes.length)} of {filteredRoutes.length} items</div>
          <div className="pager">
            <button type="button" className="ghost" onClick={handlePrevPage} disabled={currentPage === 1}>&lt;</button>
            <button type="button" className="ghost" onClick={handleNextPage} disabled={currentPage >= totalPages}>&gt;</button>
          </div>
        </div>
      </div>
      
      {/* Edit Route Modal */}
      {editingRoute && (
        <div className="modal-overlay" onClick={handleCancelEdit}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>Edit Route - {editingRoute.display_name}</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '16px' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '4px', fontSize: '13px', color: '#4e5b7c', fontWeight: '500' }}>
                  Route ID
                </label>
                <input
                  type="number"
                  value={editForm.id || ''}
                  onChange={(e) => setEditForm({ ...editForm, id: parseInt(e.target.value) })}
                  style={{ width: '100%', padding: '8px 12px', border: '1px solid #d5dbea', borderRadius: '8px', fontSize: '13px' }}
                />
              </div>
              
              <div>
                <label style={{ display: 'block', marginBottom: '4px', fontSize: '13px', color: '#4e5b7c', fontWeight: '500' }}>
                  Route Name
                </label>
                <input
                  type="text"
                  value={editForm.display_name || ''}
                  onChange={(e) => setEditForm({ ...editForm, display_name: e.target.value })}
                  style={{ width: '100%', padding: '8px 12px', border: '1px solid #d5dbea', borderRadius: '8px', fontSize: '13px' }}
                />
              </div>
              
              <div>
                <label style={{ display: 'block', marginBottom: '4px', fontSize: '13px', color: '#4e5b7c', fontWeight: '500' }}>
                  Direction
                </label>
                <select
                  value={editForm.direction || 'LOGIN'}
                  onChange={(e) => setEditForm({ ...editForm, direction: e.target.value as 'LOGIN' | 'LOGOUT' })}
                  style={{ width: '100%', padding: '8px 12px', border: '1px solid #d5dbea', borderRadius: '8px', fontSize: '13px' }}
                >
                  <option value="LOGIN">LOGIN</option>
                  <option value="LOGOUT">LOGOUT</option>
                </select>
              </div>
              
              <div>
                <label style={{ display: 'block', marginBottom: '4px', fontSize: '13px', color: '#4e5b7c', fontWeight: '500' }}>
                  Shift Time
                </label>
                <input
                  type="text"
                  value={editForm.shift_time || ''}
                  onChange={(e) => setEditForm({ ...editForm, shift_time: e.target.value })}
                  placeholder="e.g., 19:45"
                  style={{ width: '100%', padding: '8px 12px', border: '1px solid #d5dbea', borderRadius: '8px', fontSize: '13px' }}
                />
              </div>
              
              <div>
                <label style={{ display: 'block', marginBottom: '4px', fontSize: '13px', color: '#4e5b7c', fontWeight: '500' }}>
                  Route Start Point
                </label>
                <input
                  type="text"
                  value={editForm.start_point || ''}
                  onChange={(e) => setEditForm({ ...editForm, start_point: e.target.value })}
                  style={{ width: '100%', padding: '8px 12px', border: '1px solid #d5dbea', borderRadius: '8px', fontSize: '13px' }}
                />
              </div>
              
              <div>
                <label style={{ display: 'block', marginBottom: '4px', fontSize: '13px', color: '#4e5b7c', fontWeight: '500' }}>
                  Route End Point
                </label>
                <input
                  type="text"
                  value={editForm.end_point || ''}
                  onChange={(e) => setEditForm({ ...editForm, end_point: e.target.value })}
                  style={{ width: '100%', padding: '8px 12px', border: '1px solid #d5dbea', borderRadius: '8px', fontSize: '13px' }}
                />
              </div>
              
              <div>
                <label style={{ display: 'block', marginBottom: '4px', fontSize: '13px', color: '#4e5b7c', fontWeight: '500' }}>
                  Capacity
                </label>
                <input
                  type="number"
                  value={editForm.capacity || 0}
                  onChange={(e) => setEditForm({ ...editForm, capacity: parseInt(e.target.value) || 0 })}
                  style={{ width: '100%', padding: '8px 12px', border: '1px solid #d5dbea', borderRadius: '8px', fontSize: '13px' }}
                />
              </div>
              
              <div>
                <label style={{ display: 'block', marginBottom: '4px', fontSize: '13px', color: '#4e5b7c', fontWeight: '500' }}>
                  Allowed Waitlist
                </label>
                <input
                  type="number"
                  value={editForm.allowed_waitlist || 0}
                  onChange={(e) => setEditForm({ ...editForm, allowed_waitlist: parseInt(e.target.value) || 0 })}
                  style={{ width: '100%', padding: '8px 12px', border: '1px solid #d5dbea', borderRadius: '8px', fontSize: '13px' }}
                />
              </div>
            </div>
            
            <div style={{ marginTop: '24px', display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
              <button type="button" className="ghost" onClick={handleCancelEdit}>
                Cancel
              </button>
              <button type="button" className="primary" onClick={handleSaveEdit}>
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
      
      <MoviChat currentPage="manageRoute" />
    </section>
  )
}
