import React from 'react';
import { motion } from 'framer-motion';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useDashboard } from '../../contexts/DashboardContext';
import { useWatchlist } from '../../hooks/useWatchlist';
import { useAuth } from '../../context/AuthContext';
import { ProfileDropdown } from '../Topbar/ProfileDropdown';
import { audioAlerts } from '../../utils/audioAlerts';
import { CyberIcon, CyberIconName } from '../common/CyberIcon';

interface SidebarProps {
  stockCount?: number;
}

interface NavItemDef {
  id: string;
  label: string;
  icon: CyberIconName;
  badge?: string | number;
  badgeTone?: 'amber' | 'neutral';
}

export function Sidebar({ stockCount }: SidebarProps) {
  const { activeTab, setActiveTab, sidebarCollapsed, toggleSidebar } = useDashboard();
  const { profile } = useAuth();
  const { count } = useWatchlist();

  const handleTabChange = (tab: string) => {
    audioAlerts.playHapticClick();
    setActiveTab(tab);
  };

  const coreItems: NavItemDef[] = [
    { id: 'Overview', label: 'Overview', icon: 'overview' },
    { id: 'Table', label: 'Market Table', icon: 'table', badge: stockCount && stockCount > 0 ? stockCount : undefined },
    { id: 'Heatmap', label: 'Heatmap', icon: 'heatmap' },
    { id: 'Sectors', label: 'Sector Pulse', icon: 'sectors' },
  ];

  const signalItems: NavItemDef[] = [
    { id: 'Technical', label: 'Technical Screener', icon: 'technical' },
    { id: 'Watchlist', label: 'My Watchlist', icon: 'watchlist', badge: count > 0 ? count : undefined },
  ];

  const intelligenceItems: NavItemDef[] = [
    { id: 'LiveNews', label: 'Live News Alpha', icon: 'livenews' },
    { id: 'Results', label: 'Quarterly Results', icon: 'results' },
  ];

  const simItems: NavItemDef[] = [
    { id: 'PaperTrading', label: 'Paper Trading', icon: 'papertrading' },
  ];

  const renderGroup = (title: string, items: NavItemDef[]) => (
    <div className="nav-group">
      {!sidebarCollapsed && <div className="nav-label">{title}</div>}
      {items.map((item) => {
        const isActive = activeTab === item.id;
        return (
          <div
            key={item.id}
            className={`nav-item ${isActive ? 'active' : ''}`}
            onClick={() => handleTabChange(item.id)}
            title={sidebarCollapsed ? item.label : undefined}
          >
            {isActive && (
              <motion.div
                layoutId="sidebar-active-pill"
                className="sidebar-active-pill"
                transition={{ type: 'spring', duration: 0.32, bounce: 0 }}
              />
            )}
            <span className="nav-item-inner">
              <CyberIcon name={item.icon} size={18} active={isActive} />
              {!sidebarCollapsed && <span className="nav-item-label">{item.label}</span>}
              {!sidebarCollapsed && item.badge !== undefined && (
                <span className="nav-badge tabular-nums">{item.badge}</span>
              )}
            </span>
          </div>
        );
      })}
    </div>
  );

  return (
    <aside className={`sidebar ${sidebarCollapsed ? 'collapsed' : ''}`}>
      {/* Brand Header */}
      <div className="brand">
        <div
          className="brand-left"
          onClick={() => handleTabChange('Overview')}
          style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer', minWidth: 0, flex: 1 }}
        >
          <div className="brand-mark">
            <img src="/logo.jpg" alt="MMI Logo" />
          </div>
          {!sidebarCollapsed && (
            <div className="brand-text" style={{ minWidth: 0 }}>
              <div className="brand-name">Market Minds</div>
              <div className="brand-sub">TERMINAL EDITION</div>
            </div>
          )}
        </div>

        <button
          type="button"
          className="sidebar-collapse-btn"
          onClick={() => {
            audioAlerts.playHapticClick();
            toggleSidebar();
          }}
          title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {sidebarCollapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
        </button>
      </div>

      {/* Nav List */}
      <div className="nav-scroll">
        {renderGroup('Core Markets', coreItems)}
        {renderGroup('Algorithmic Signals', signalItems)}
        {renderGroup('Intelligence', intelligenceItems)}
        {renderGroup('Simulations', simItems)}
        {profile?.is_admin &&
          renderGroup('Terminal System', [
            { id: 'Admin', label: 'Admin Console', icon: 'admin' },
          ])}
      </div>

      {/* Footer User Profile */}
      <div className="sidebar-foot">
        <ProfileDropdown />
      </div>
    </aside>
  );
}
