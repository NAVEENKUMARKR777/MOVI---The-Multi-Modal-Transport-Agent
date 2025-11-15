import { useState } from 'react'

interface Props {
  title: string
  date: string
  onSwitchPage?: () => void
}

export const TopBar = ({ title, date }: Props) => {
  const [searchQuery, setSearchQuery] = useState('')

  const handleFilters = () => {
    alert('Filters - Configure search and filter options')
  }

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value)
    if (e.target.value) {
      console.log('Searching for:', e.target.value)
    }
  }

  return (
    <header className="top-bar">
      <div className="left">
        <div>
          <p className="label">{title}</p>
          <small className="subtitle">MoveInSync Shuttle</small>
        </div>
        <div className="date-picker">
          <input type="date" value={date} readOnly />
        </div>
        <select>
          <option>Route</option>
        </select>
        <input placeholder="Search Name/Id" value={searchQuery} onChange={handleSearch} />
        <button type="button" className="ghost" onClick={handleFilters}>
          Filters
        </button>
      </div>
    <div className="stats-row">
      <span>
        Vehicles Not Assigned <strong>42</strong>
      </span>
      <span>
        Trips Not Generated <strong>43</strong>
      </span>
      <span>
        Employees Scheduled <strong>11</strong>
      </span>
      <span>
        Ongoing Trips <strong>1</strong>
      </span>
    </div>
  </header>
  )
}
