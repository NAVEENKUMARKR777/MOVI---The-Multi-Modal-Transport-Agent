import { BrowserRouter, Navigate, NavLink, Route, Routes } from 'react-router-dom'
import './App.css'
import { SideNav } from './components/SideNav'
import { TopBar } from './components/TopBar'
import { BusDashboard } from './pages/BusDashboard'
import { ManageRoute } from './pages/ManageRoute'

const Layout = ({ children }: { children: React.ReactNode }) => (
  <div className="app-shell">
    <SideNav />
    <div className="main-area">
      <TopBar title="MoveInSync Shuttle" date="2025-11-07" />
      <div className="page-tabs">
        <NavLink to="/bus-dashboard" className={({ isActive }) => (isActive ? 'tab active' : 'tab')}>
          busDashboard
        </NavLink>
        <NavLink to="/manage-route" className={({ isActive }) => (isActive ? 'tab active' : 'tab')}>
          manageRoute
        </NavLink>
      </div>
      <div className="page-container">{children}</div>
    </div>
  </div>
)

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/bus-dashboard"
          element={
            <Layout>
              <BusDashboard />
            </Layout>
          }
        />
        <Route
          path="/manage-route"
          element={
            <Layout>
              <ManageRoute />
            </Layout>
          }
        />
        <Route path="*" element={<Navigate to="/bus-dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
