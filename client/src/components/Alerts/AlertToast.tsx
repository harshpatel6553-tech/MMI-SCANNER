import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { StockAlert } from '../../types';
import { formatPrice, formatTime } from '../../utils/formatters';
import { useDashboard } from '../../contexts/DashboardContext';
import { audioAlerts } from '../../utils/audioAlerts';
import { X, ExternalLink } from 'lucide-react';
import { CyberIcon } from '../common/CyberIcon';
import { StockLogo } from '../common/StockLogo';
import './Alerts.css';

interface Toast extends StockAlert {
  dismissAt: number;
}

interface AlertToastProps {
  toasts: Toast[];
  onDismiss: (id: string) => void;
}

function isIndexSymbol(symbol: string): boolean {
  const s = symbol.toUpperCase();
  return (
    s.includes('NIFTY') ||
    s.includes('BANKNIFTY') ||
    s.includes('SENSEX') ||
    s.includes('INDIA VIX') ||
    s.includes('INDEX')
  );
}

function getToastLabel(alertType: StockAlert['alertType']): string {
  if (alertType === 'FNO_OI') return 'F&O BIG MONEY';
  if (alertType === 'INDEX_MILESTONE') return 'INDEX PEAK';
  if (alertType === 'DAY_HIGH') return 'DAY HIGH BREAKOUT';
  if (alertType === 'DAY_LOW') return 'DAY LOW BREAKDOWN';
  if (alertType === 'NEWS') return 'BREAKING ALPHA WIRE';
  return 'INSTITUTIONAL VOL SURGE';
}

function ToastMotionGraphic({ alertType, color }: { alertType: StockAlert['alertType']; color: string }) {
  if (alertType === 'VOLUME_SPIKE') {
    const heights = [0.35, 0.72, 0.48, 0.95, 0.62, 1.0, 0.55];
    return (
      <svg viewBox="0 0 84 32" className="toast-mg-svg" aria-hidden="true">
        {heights.map((h, i) => (
          <motion.rect
            key={i}
            x={4 + i * 11}
            width={6}
            rx={2}
            fill={color}
            initial={{ y: 28, height: 4 }}
            animate={{
              y: [28 - h * 24, 28 - h * 11, 28 - h * 26],
              height: [h * 24, h * 11, h * 26],
              opacity: [0.95, 0.55, 1],
            }}
            transition={{
              duration: 0.9,
              repeat: Infinity,
              repeatType: 'reverse',
              delay: i * 0.08,
              ease: 'easeInOut',
            }}
          />
        ))}
      </svg>
    );
  }

  if (alertType === 'NEWS') {
    return (
      <svg viewBox="0 0 84 32" className="toast-mg-svg" aria-hidden="true">
        <circle cx="42" cy="16" r="3" fill={color} />
        {[8, 14, 20].map((r, i) => (
          <motion.circle
            key={r}
            cx="42"
            cy="16"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="1.5"
            initial={{ scale: 0.4, opacity: 0.9 }}
            animate={{ scale: 1.35, opacity: 0 }}
            transition={{
              duration: 1.6,
              repeat: Infinity,
              delay: i * 0.45,
              ease: 'easeOut',
            }}
          />
        ))}
      </svg>
    );
  }

  const isLow = alertType === 'DAY_LOW';
  const pathD = isLow
    ? 'M 4 6 L 20 11 L 32 8 L 48 19 L 62 16 L 78 27'
    : 'M 4 26 L 20 20 L 34 23 L 48 12 L 62 15 L 78 5';
  const endX = 78;
  const endY = isLow ? 27 : 5;

  return (
    <svg viewBox="0 0 84 32" className="toast-mg-svg" aria-hidden="true">
      <line x1="0" y1="16" x2="84" y2="16" stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" />
      <motion.path
        d={pathD}
        fill="none"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0, opacity: 0.3 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
      />
      <motion.circle
        cx={endX}
        cy={endY}
        r="3.2"
        fill={color}
        animate={{ scale: [1, 1.5, 1], opacity: [1, 0.65, 1] }}
        transition={{ duration: 1.2, repeat: Infinity }}
      />
      <motion.circle
        cx={endX}
        cy={endY}
        r="7"
        fill="none"
        stroke={color}
        strokeWidth="1.2"
        initial={{ scale: 0.5, opacity: 0.9 }}
        animate={{ scale: 1.8, opacity: 0 }}
        transition={{ duration: 1.3, repeat: Infinity }}
      />
    </svg>
  );
}

export function AlertToast({ toasts, onDismiss }: AlertToastProps) {
  const { setActiveTab, setSelectedStock, isAlertPanelOpen } = useDashboard();

  const handleToastClick = (toast: Toast, e: React.MouseEvent) => {
    e.stopPropagation();
    audioAlerts.playHapticClick();
    if (toast.alertType === 'NEWS') {
      setActiveTab('LiveNews');
    } else {
      setSelectedStock(toast.symbol || 'NIFTY');
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: '84px',
        right: isAlertPanelOpen ? '464px' : '22px',
        zIndex: 99999,
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        pointerEvents: 'none',
        width: '382px',
        maxWidth: '92vw',
        perspective: '1000px',
        transition: 'right 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      <AnimatePresence initial={false}>
        {toasts.slice(0, 3).map((toast) => {
          const isHigh = toast.alertType === 'DAY_HIGH';
          const isLow = toast.alertType === 'DAY_LOW';
          const isNews = toast.alertType === 'NEWS';
          const isIdx = isIndexSymbol(toast.symbol) || toast.alertType === 'INDEX_MILESTONE';
          const label = getToastLabel(toast.alertType);
          const durationSec = isIdx ? 7.5 : 6.0;

          const accentColor = isHigh
            ? 'var(--up)'
            : isLow
            ? 'var(--down)'
            : isNews
            ? 'var(--gold)'
            : 'var(--cyan)';

          return (
            <motion.div
              key={toast.id}
              data-testid="alert-toast-item"
              initial={{ opacity: 0, x: 96, scale: 0.86, rotateX: -20 }}
              animate={{ opacity: 1, x: 0, scale: 1, rotateX: 0 }}
              exit={{ opacity: 0, x: 80, scale: 0.9, rotateX: 12 }}
              transition={{ type: 'spring', stiffness: 390, damping: 24 }}
              onClick={(e) => handleToastClick(toast, e)}
              className="toast-holo-card pointer-events-auto cursor-pointer group"
              style={{ ['--toast-accent' as any]: accentColor }}
            >
              {/* Rotating Conic Holographic Foil Border */}
              <div className="toast-holo-border" />

              <div className="toast-holo-inner">
                {/* Corner Reticle Brackets */}
                <span className="toast-corner tl" />
                <span className="toast-corner tr" />
                <span className="toast-corner bl" />
                <span className="toast-corner br" />

                {/* Sweeping Light Streak */}
                <div className="alert-light-streak" />

                {/* Top Row: Sonar Icon + Type + Motion Graphic */}
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <div className="flex items-center gap-2">
                    <div className="relative flex items-center justify-center w-6 h-6">
                      <span
                        className="absolute inset-0 rounded-full animate-ping opacity-55"
                        style={{ background: accentColor }}
                      />
                      <span
                        className="toast-sonar-ring"
                        style={{ borderColor: accentColor }}
                      />
                      <CyberIcon
                        name={isHigh ? 'pulse_up' : isLow ? 'pulse_down' : isNews ? 'livenews' : 'spike'}
                        size={15}
                        active={true}
                      />
                    </div>

                    <span
                      className="text-[10px] font-extrabold tracking-wider px-2 py-0.5 rounded-full font-mono"
                      style={{
                        background: 'rgba(255,255,255,0.06)',
                        color: accentColor,
                        border: `1px solid ${accentColor}`,
                        boxShadow: `0 0 12px ${accentColor}33`,
                      }}
                    >
                      {label}
                    </span>

                    {isIdx && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 font-mono">
                        INDEX
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono font-semibold text-slate-400 tabular-nums">
                      {formatTime(toast.createdAt)}
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        audioAlerts.playHapticClick();
                        onDismiss(toast.id);
                      }}
                      className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors"
                    >
                      <X size={13} />
                    </button>
                  </div>
                </div>

                {/* Body: Symbol / News + Live SVG Motion Graphic */}
                {isNews ? (
                  <div className="flex items-center justify-between gap-3 mt-1">
                    <div className="flex flex-col gap-1 min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <StockLogo symbol={toast.symbol} name={toast.name} size={20} className="shrink-0" />
                        <span className="font-mono font-extrabold text-xs text-amber-400 tracking-tight">
                          {toast.symbol}
                        </span>
                      </div>
                      <div className="text-[12px] font-medium text-slate-100 leading-snug line-clamp-2">
                        {toast.name}
                      </div>
                    </div>
                    <div className="toast-mg-box">
                      <ToastMotionGraphic alertType={toast.alertType} color={accentColor} />
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <StockLogo symbol={toast.symbol} name={toast.name} size={28} className="shrink-0" />
                      <div className="flex flex-col min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-extrabold text-sm text-white tracking-tight">
                            {toast.symbol}
                          </span>
                          <span className="text-[11px] text-slate-400 truncate max-w-[115px]">{toast.name}</span>
                        </div>
                        {toast.details && (
                          <span
                            className="text-[10.5px] font-medium mt-0.5 font-mono truncate"
                            style={{ color: accentColor }}
                          >
                            {toast.details}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="toast-mg-box">
                      <ToastMotionGraphic alertType={toast.alertType} color={accentColor} />
                    </div>

                    {toast.price > 0 && (
                      <div className="flex flex-col items-end shrink-0">
                        <span className="font-mono font-extrabold text-sm text-white tabular-nums">
                          {formatPrice(toast.price)}
                        </span>
                        {toast.changePercent !== undefined && (
                          <span
                            className={`text-[10.5px] font-mono font-bold tabular-nums ${
                              toast.changePercent >= 0 ? 'text-[#00E599]' : 'text-[#FF3B69]'
                            }`}
                          >
                            {toast.changePercent >= 0 ? '+' : ''}
                            {toast.changePercent.toFixed(2)}%
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Hover Footer */}
                <div className="mt-2.5 pt-2 border-t border-white/10 flex items-center justify-between text-[9.5px] text-slate-400 group-hover:text-white transition-colors">
                  <span className="font-mono tracking-wider">
                    {toast.alertType === 'NEWS' ? 'OPEN LIVE NEWS ALPHA' : 'INSPECT LIVE STOCK TELEMETRY'}
                  </span>
                  <ExternalLink size={10} />
                </div>

                {/* Laser Fuse Countdown Bar with Spark Head */}
                <motion.div
                  className="toast-laser-fuse"
                  initial={{ scaleX: 1 }}
                  animate={{ scaleX: 0 }}
                  transition={{ duration: durationSec, ease: 'linear' }}
                  style={{ background: accentColor, boxShadow: `0 0 12px ${accentColor}` }}
                />
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
