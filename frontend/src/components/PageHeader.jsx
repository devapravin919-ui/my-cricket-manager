import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import CricketBall3D from './CricketBall3D';

/**
 * Shared Emerald 3D Hero Page Header with breadcrumb, subtle cricket ground vector lines,
 * optional 3D rotating cricket ball, and right-hand action slot.
 */
export default function PageHeader({
  title,
  subtitle,
  breadcrumb,
  badge,
  icon: Icon,
  showBall = false,
  actions = null
}) {
  return (
    <section className="page-hero-banner relative overflow-hidden rounded-3xl text-white border">
      {/* Subtle Cricket Oval & Crease SVG Lines */}
      <svg
        className="absolute inset-0 w-full h-full opacity-15 pointer-events-none"
        viewBox="0 0 900 220"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <ellipse cx="760" cy="110" rx="280" ry="180" stroke="#DFF5E9" strokeWidth="2" fill="none" />
        <ellipse
          cx="760"
          cy="110"
          rx="185"
          ry="115"
          stroke="#a7f3d0"
          strokeWidth="1.5"
          strokeDasharray="7 6"
          fill="none"
        />
        <rect
          x="715"
          y="68"
          width="90"
          height="84"
          rx="6"
          stroke="#ffffff"
          strokeWidth="1.3"
          fill="rgba(255,255,255,0.06)"
        />
      </svg>

      {/* Subtle Floating Stadium Particles */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
        <span className="cricket-particle absolute top-5 left-[24%] w-2 h-2 rounded-full bg-[#DFF5E9]/60" />
        <span
          className="cricket-particle absolute bottom-6 left-[52%] w-2 h-2 rounded-full bg-[#F2B544]/60"
          style={{ animationDelay: '1.5s' }}
        />
        <span
          className="cricket-particle absolute top-7 right-[22%] w-1.5 h-1.5 rounded-full bg-white/60"
          style={{ animationDelay: '2.8s' }}
        />
      </div>

      <div className="relative z-10 px-5 py-5 sm:px-7 sm:py-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-2 min-w-0">
          {/* Breadcrumb */}
          <nav className="flex items-center gap-1.5 text-[11px] font-semibold text-[#DFF5E9]/85">
            <Link to="/" className="hover:text-white transition-colors">
              My Cricket Manager
            </Link>
            <ChevronRight className="w-3.5 h-3.5 opacity-70" />
            <span className="text-white font-bold truncate">{breadcrumb || title}</span>
            {badge && (
              <span className="ml-2 px-2 py-0.5 rounded-full bg-[#F2B544] text-[#172C24] text-[10px] font-extrabold uppercase tracking-wide">
                {badge}
              </span>
            )}
          </nav>

          <div className="flex items-center gap-3">
            {Icon && (
              <div className="w-11 h-11 rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center shrink-0 shadow-inner">
                <Icon className="w-5 h-5 text-[#DFF5E9]" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight text-white truncate">
                {title}
              </h1>
              {subtitle && (
                <p className="text-xs sm:text-sm text-[#DFF5E9]/90 mt-0.5 line-clamp-2">{subtitle}</p>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {actions}
          {showBall && (
            <div className="hidden sm:flex items-center justify-center relative">
              <div className="absolute inset-2 rounded-full bg-emerald-300/20 blur-xl pointer-events-none" />
              <CricketBall3D className="w-24 h-24 lg:w-28 lg:h-28" />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
