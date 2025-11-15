const navItems = [
  { key: 'dashboard', icon: '📊' },
  { key: 'shield', icon: '🛡️' },
  { key: 'routes', icon: '🚌' },
  { key: 'chat', icon: '💬' },
  { key: 'settings', icon: '⚙️' },
]

export const SideNav = () => (
  <aside className="side-nav">
    <div className="logo">M</div>
    <nav>
      {navItems.map((item) => (
        <button type="button" key={item.key}>
          <span>{item.icon}</span>
        </button>
      ))}
    </nav>
  </aside>
)
