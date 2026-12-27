import React, { useRef } from 'react';
import { motion, useMotionValue, useSpring, useTransform, type MotionValue } from 'framer-motion';
import { useDashboard } from '../../contexts/DashboardContext';
import { useWatchlist } from '../../hooks/useWatchlist';
import { useAuth } from '../../context/AuthContext';
import { audioAlerts } from '../../utils/audioAlerts';
import { CyberIcon, type CyberIconName } from '../common/CyberIcon';

interface SpatialDockProps {
  stockCount?: number;
}

interface DockItemDef {
  id: string;
  label: string;
  icon: CyberIconName;
  badge?: number;
}

function DockIconButton({
  item,
  isActive,
  mouseX,
  onSelect,
}: {
  item: DockItemDef;
  isActive: boolean;
  mouseX: MotionValue<number>;
  onSelect: (id: string) => void;
}) {
  const ref = useRef<HTMLButtonElement | null>(null);

  const distance = useTransform(mouseX, (val) => {
    const bounds = ref.current?.getBoundingClientRect() ?? { x: 0, width: 0 };
    return val - bounds.x - bounds.width / 2;
  });

  const scaleSync = useTransform(distance, [-130, 0, 130], [1, 1.38, 1]);
  const liftSync = useTransform(distance, [-130, 0, 130], [0, -10, 0]);
  const scale = useSpring(scaleSync, { stiffness: 380, damping: 24, mass: 0.35 });
  const y = useSpring(liftSync, { stiffness: 380, damping: 24, mass: 0.35 });

  return (
    <motion.button
      ref={ref}
      type="button"
      className={`spatial-dock-item ${isActive ? 'active' : ''}`}
      style={{ scale, y }}
      onClick={() => onSelect(item.id)}
      whileTap={{ scale: 0.94 }}
      aria-label={item.label}
    >
      <span className="spatial-dock-tooltip">{item.label}</span>
      <span className="spatial-dock-icon-wrap">
        <CyberIcon name={item.icon} size={20} active={isActive} />
      </span>
      {item.badge !== undefined && item.badge > 0 && (
        <span className="spatial-dock-badge tabular-nums">{item.badge > 99 ? '99+' : item.badge}</span>
      )}
      {isActive && (
        <motion.span
          layoutId="spatial-dock-indicator"
          className="spatial-dock-active-dot"
          transition={{ type: 'spring', duration: 0.3, bounce: 0 }}
        />
      )}
    </motion.button>
  );
}

export function SpatialDock({ stockCount }: SpatialDockProps) {
  const { activeTab, setActiveTab } = useDashboard();
  const { profile } = useAuth();
  const { count } = useWatchlist();
  const mouseX = useMotionValue(Infinity);

  const items: DockItemDef[] = [
    { id: 'Overview', label: 'Command Hub', icon: 'overview' },
    { id: 'Table', label: 'Market Tape', icon: 'table', badge: stockCount },
    { id: 'Heatmap', label: 'Heatmap', icon: 'heatmap' },
    { id: 'Sectors', label: 'Sectors', icon: 'sectors' },
    { id: 'Technical', label: 'Screener', icon: 'technical' },
    { id: 'Watchlist', label: 'Watchlist', icon: 'watchlist', badge: count },
    { id: 'LiveNews', label: 'News Alpha', icon: 'livenews' },
    { id: 'Results', label: 'Results', icon: 'results' },
    { id: 'PaperTrading', label: 'Paper Desk', icon: 'papertrading' },
  ];

  if (profile?.is_admin) {
    items.push({ id: 'Admin', label: 'Admin', icon: 'admin' });
  }

  const handleSelect = (id: string) => {
    audioAlerts.playHapticClick();
    setActiveTab(id);
  };

  return (
    <div className="spatial-dock-outer">
      <nav
        className="spatial-dock"
        onMouseMove={(e) => mouseX.set(e.clientX)}
        onMouseLeave={() => mouseX.set(Infinity)}
        aria-label="Primary Workspace Dock"
      >
        {items.map((item) => (
          <DockIconButton
            key={item.id}
            item={item}
            isActive={activeTab === item.id}
            mouseX={mouseX}
            onSelect={handleSelect}
          />
        ))}
      </nav>
    </div>
  );
}
