import React, { useState, useEffect } from 'react';
import { CyberIcon } from '../common/CyberIcon';
import { ThreeHorizonScene } from '../Spatial3D/ThreeHorizonScene';
import { useDashboard, type UiTheme } from '../../contexts/DashboardContext';
import './MaintenanceCountdown.css';

// Scheduled auto-unlock timestamp: Tuesday, Dec 29, 2026 at 09:30:00 AM IST (+05:30)
export const TARGET_LAUNCH_TIME = new Date('2026-12-29T09:30:00+05:30').getTime();

const THEME_OPTIONS: { id: UiTheme; label: string; dotColor: string }[] = [
  { id: 'liquidity', label: 'Liquidity', dotColor: '#2DD4BF' },
  { id: 'onyx', label: 'Dalal Onyx', dotColor: '#F59E0B' },
  { id: 'emerald', label: 'Emerald', dotColor: '#00F59B' },
];

interface MaintenanceCountdownProps {
  onUnlock: () => void;
}

export function MaintenanceCountdown({ onUnlock }: MaintenanceCountdownProps) {
  const { theme, setTheme } = useDashboard();

  const [timeLeft, setTimeLeft] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    isExpired: false,
  });

  const [istTime, setIstTime] = useState('');

  useEffect(() => {
    const calculate = () => {
      const now = Date.now();
      const diff = TARGET_LAUNCH_TIME - now;

      try {
        const istFormatter = new Intl.DateTimeFormat('en-IN', {
          timeZone: 'Asia/Kolkata',
          weekday: 'short',
          day: '2-digit',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        });
        setIstTime(istFormatter.format(new Date(now)) + ' IST');
      } catch {
        setIstTime(new Date(now).toTimeString().slice(0, 8) + ' IST');
      }

      if (diff <= 0) {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: true });
        onUnlock();
        return;
      }

      const totalSec = Math.floor(diff / 1000);
      const days = Math.floor(totalSec / 86400);
      const hours = Math.floor((totalSec % 86400) / 3600);
      const minutes = Math.floor((totalSec % 3600) / 60);
      const seconds = totalSec % 60;

      setTimeLeft({ days, hours, minutes, seconds, isExpired: false });
    };

    calculate();
    const interval = setInterval(calculate, 1000);
    return () => clearInterval(interval);
  }, [onUnlock]);

  const pad = (n: number) => n.toString().padStart(2, '0');

  return (
    <div className="maintenance-wrapper">
      {/* Live 3D Spatial OS MMI Hologram WebGL Backdrop */}
      <div className="spatial-webgl-backdrop" aria-hidden="true">
        <ThreeHorizonScene bullRatio={0.62} />
      </div>
      <div className="maintenance-grid-overlay" aria-hidden="true" />

      {/* Floating Spatial Glass Header Pill */}
      <header className="maintenance-header-wrap">
        <div className="maintenance-header">
          <div className="maintenance-brand">
            <div className="maintenance-brand-mark">
              <img src="/logo.jpg" alt="MMI Logo" />
            </div>
            <div>
              <div className="maintenance-brand-title">
                MMI OS <span className="maintenance-brand-chip">SPATIAL</span>
              </div>
              <div className="maintenance-brand-subtitle">MARKET MINDS TERMINAL</div>
            </div>
          </div>

          <div className="maintenance-header-right">
            <div className="maintenance-theme-switcher" role="group" aria-label="Theme Switcher">
              {THEME_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTheme(opt.id)}
                  className={`maintenance-theme-btn ${theme === opt.id ? 'active' : ''}`}
                >
                  <span
                    className="maintenance-theme-dot"
                    style={{ backgroundColor: opt.dotColor }}
                  />
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>

            <div className="maintenance-clock tabular-nums">
              <span className="maintenance-clock-dot" />
              <span>{istTime || 'SYNCHRONIZING IST...'}</span>
            </div>
          </div>
        </div>
      </header>

      {/* Center Frosted Double-Bezel Hero Card */}
      <main className="maintenance-shell">
        <section className="maintenance-card">
          {/* Animated Motion-Graphics Radar Status Beacon */}
          <div className="maintenance-badge">
            <span className="maintenance-radar-svg" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1.5" />
                <circle cx="12" cy="12" r="4.5" stroke="currentColor" strokeOpacity="0.5" strokeWidth="1.5" />
                <circle cx="12" cy="12" r="2" fill="currentColor" />
                <path
                  className="maintenance-radar-sweep"
                  d="M12 12 L19.5 6.5"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <span>SCHEDULED UPGRADE · AUTO-UNLOCK ARMED</span>
          </div>

          {/* Architectural Display Headline */}
          <h1 className="maintenance-title">
            MMI TERMINAL IS <br />
            <span className="maintenance-highlight">UNDER MAINTENANCE</span>
          </h1>

          {/* Motion-Graphics Market Telemetry Waveform */}
          <div className="maintenance-waveform-row">
            <svg className="maintenance-wave-svg" viewBox="0 0 220 26" fill="none" aria-hidden="true">
              <path
                className="maintenance-wave-track"
                d="M2 13 H42 L52 6 L62 20 L74 4 L86 22 L98 10 L110 13 H218"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                className="maintenance-wave-pulse"
                d="M2 13 H42 L52 6 L62 20 L74 4 L86 22 L98 10 L110 13 H218"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <p className="maintenance-subtitle">
            DEPLOYING SPATIAL OS ENGINE &amp; LIVE TAPE TELEMETRY
          </p>

          {/* Live Precision Countdown Matrix */}
          <div className="countdown-grid" role="timer" aria-live="polite">
            <div className="countdown-box">
              <div className="countdown-digits tabular-nums">{pad(timeLeft.days)}</div>
              <div className="countdown-label">DAYS</div>
            </div>

            <div className="countdown-separator" aria-hidden="true">:</div>

            <div className="countdown-box">
              <div className="countdown-digits tabular-nums">{pad(timeLeft.hours)}</div>
              <div className="countdown-label">HOURS</div>
            </div>

            <div className="countdown-separator" aria-hidden="true">:</div>

            <div className="countdown-box">
              <div className="countdown-digits tabular-nums">{pad(timeLeft.minutes)}</div>
              <div className="countdown-label">MINUTES</div>
            </div>

            <div className="countdown-separator" aria-hidden="true">:</div>

            <div className="countdown-box">
              <div className="countdown-digits tabular-nums">{pad(timeLeft.seconds)}</div>
              <div className="countdown-label">SECONDS</div>
            </div>
          </div>

          {/* Explicit Tuesday 09:30 AM IST Auto-Unlock Strip */}
          <div className="maintenance-unlock-strip">
            <span className="maintenance-unlock-pill">AUTO-OPENS</span>
            <span className="maintenance-unlock-date">
              TUESDAY, DEC 29, 2026 · 09:30 AM IST
            </span>
          </div>

          {/* Updated Spatial OS Feature Teaser Bento Grid */}
          <div className="maintenance-teasers">
            <div className="teaser-card">
              <div className="teaser-icon-wrap">
                <CyberIcon name="table" size={18} />
              </div>
              <div className="teaser-title">500+ NSE Screener</div>
              <div className="teaser-desc">
                Real-time breadth distribution, price action &amp; tape velocity across cash equities.
              </div>
            </div>

            <div className="teaser-card">
              <div className="teaser-icon-wrap">
                <CyberIcon name="heatmap" size={18} />
              </div>
              <div className="teaser-title">Spatial Heatmap</div>
              <div className="teaser-desc">
                Live sector pulse matrices, capital rotation maps &amp; dynamic treemap telemetry.
              </div>
            </div>

            <div className="teaser-card">
              <div className="teaser-icon-wrap">
                <CyberIcon name="spike" size={18} />
              </div>
              <div className="teaser-title">Motion Radar Alerts</div>
              <div className="teaser-desc">
                Animated SVG volume spike callouts, day-high breakouts &amp; live alert pop-ups.
              </div>
            </div>

            <div className="teaser-card">
              <div className="teaser-icon-wrap">
                <CyberIcon name="papertrading" size={18} />
              </div>
              <div className="teaser-title">Technical &amp; Paper Desk</div>
              <div className="teaser-desc">
                Multi-timeframe charts with AI setup confluence &amp; real-time virtual execution.
              </div>
            </div>
          </div>

          {/* Auto-Unlock Notice Bar */}
          <div className="maintenance-lockdown-bar">
            <span className="maintenance-lockdown-dot" />
            <span>
              MAINTENANCE LOCK ACTIVE · ACCESS RESTORES AUTOMATICALLY ON TUESDAY AT 09:30 AM IST
            </span>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="maintenance-footer">
        <span>AUTO-UNLOCK: TUE DEC 29, 2026 @ 09:30 AM IST</span>
        <span aria-hidden="true">•</span>
        <span>MMI SPATIAL OS</span>
      </footer>
    </div>
  );
}
