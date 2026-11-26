'use client';

// Translucent glowing cyan/blue flower petals matching the reference screenshot
export function FloralPetals({ className = '', style = {} }) {
  return (
    <div className={`pointer-events-none select-none ${className}`} style={style} aria-hidden="true">
      <svg viewBox="0 0 200 200" className="w-full h-full drop-shadow-[0_0_15px_rgba(19,201,220,0.35)]">
        <defs>
          <linearGradient id="petalGrad1" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#087F8C" stopOpacity="0.85" />
            <stop offset="50%" stopColor="#087F8C" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#102746" stopOpacity="0.1" />
          </linearGradient>
          <linearGradient id="petalGrad2" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#087F8C" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#EAF3FF" stopOpacity="0.15" />
          </linearGradient>
        </defs>

        {/* Layered curved flower petals */}
        <g transform="translate(100, 100)">
          {/* Petal 1 */}
          <path
            d="M0,0 C-25,-60 25,-85 0,-100 C-35,-80 -45,-30 0,0 Z"
            fill="url(#petalGrad1)"
            transform="rotate(0)"
          />
          {/* Petal 2 */}
          <path
            d="M0,0 C-25,-60 25,-85 0,-100 C-35,-80 -45,-30 0,0 Z"
            fill="url(#petalGrad2)"
            transform="rotate(45)"
          />
          {/* Petal 3 */}
          <path
            d="M0,0 C-25,-60 25,-85 0,-100 C-35,-80 -45,-30 0,0 Z"
            fill="url(#petalGrad1)"
            transform="rotate(90)"
          />
          {/* Petal 4 */}
          <path
            d="M0,0 C-25,-60 25,-85 0,-100 C-35,-80 -45,-30 0,0 Z"
            fill="url(#petalGrad2)"
            transform="rotate(135)"
          />
          {/* Petal 5 */}
          <path
            d="M0,0 C-25,-60 25,-85 0,-100 C-35,-80 -45,-30 0,0 Z"
            fill="url(#petalGrad1)"
            transform="rotate(180)"
          />
          {/* Petal 6 */}
          <path
            d="M0,0 C-25,-60 25,-85 0,-100 C-35,-80 -45,-30 0,0 Z"
            fill="url(#petalGrad2)"
            transform="rotate(225)"
          />
          {/* Center glowing core */}
          <circle cx="0" cy="0" r="10" fill="#087F8C" opacity="0.6" />
        </g>
      </svg>
    </div>
  );
}

// Medical 3D Illustration Component matching center of Hero section
export function Medical3DIllustration({ className = '' }) {
  return (
    <div className={`relative flex items-center justify-center ${className}`} aria-hidden="true">
      {/* Soft Cyan & Blue Aura Glow */}
      <div className="absolute w-44 h-44 bg-gradient-to-tr from-[#087F8C]/20 to-[#102746]/20 rounded-full blur-2xl pointer-events-none" />

      <svg viewBox="0 0 280 180" className="w-full h-full drop-shadow-[0_12px_25px_rgba(16,45,80,0.12)]">
        <defs>
          {/* Kit Gradients */}
          <linearGradient id="kitBody" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="50%" stopColor="#F8FAFC" />
            <stop offset="100%" stopColor="#E2E8F0" />
          </linearGradient>
          <linearGradient id="kitHandle" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#CBD5E1" />
            <stop offset="100%" stopColor="#94A3B8" />
          </linearGradient>
          {/* Stethoscope Gradients */}
          <linearGradient id="chestPiece" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#E2E8F0" />
            <stop offset="50%" stopColor="#CBD5E1" />
            <stop offset="100%" stopColor="#94A3B8" />
          </linearGradient>
          <linearGradient id="cyanAccent" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#087F8C" />
            <stop offset="100%" stopColor="#087F8C" />
          </linearGradient>
          {/* Flowing Silk Ribbon */}
          <linearGradient id="ribbonGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#087F8C" stopOpacity="0.7" />
            <stop offset="50%" stopColor="#087F8C" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#087F8C" stopOpacity="0.6" />
          </linearGradient>
        </defs>

        {/* Flowing Ribbon Wave Underneath */}
        <path
          d="M30,140 C80,120 120,165 190,135 C230,118 260,135 275,145 C250,155 210,148 175,160 C110,180 70,148 30,140 Z"
          fill="url(#ribbonGrad)"
        />

        {/* First Aid Medical Box */}
        <g transform="translate(145, 30)">
          {/* Box Shadow */}
          <rect x="0" y="8" width="95" height="82" rx="20" fill="#000000" opacity="0.06" filter="blur(4px)" />
          {/* Box Body */}
          <rect x="0" y="8" width="95" height="82" rx="20" fill="url(#kitBody)" stroke="#E2E8F0" strokeWidth="2" />
          {/* Metal Handle */}
          <path
            d="M30,8 C30,-8 65,-8 65,8"
            fill="none"
            stroke="url(#kitHandle)"
            strokeWidth="5"
            strokeLinecap="round"
          />
          {/* Medical Cross Symbol */}
          <rect x="41.5" y="32" width="12" height="34" rx="3" fill="url(#cyanAccent)" />
          <rect x="30.5" y="43" width="34" height="12" rx="3" fill="url(#cyanAccent)" />
          {/* Subtle gloss highlight on box */}
          <path d="M5,25 Q47,15 90,25" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
        </g>

        {/* Stethoscope */}
        <g>
          {/* Headset Metal Tubes */}
          <path
            d="M85,25 C75,5 110,5 110,25"
            fill="none"
            stroke="#94A3B8"
            strokeWidth="4"
            strokeLinecap="round"
          />
          {/* Ear tips */}
          <circle cx="85" cy="25" r="4.5" fill="#102746" />
          <circle cx="110" cy="25" r="4.5" fill="#102746" />
          {/* Yoke Spring */}
          <path d="M97,18 L97,35" stroke="#94A3B8" strokeWidth="4" />

          {/* Flexible Black/Navy Tube Flowing Gracefully */}
          <path
            d="M97,35 C70,75 75,125 125,120 C155,117 170,95 160,80"
            fill="none"
            stroke="#102746"
            strokeWidth="6"
            strokeLinecap="round"
          />

          {/* Chestpiece (Diaphragm & Bell) resting */}
          <ellipse cx="160" cy="80" rx="16" ry="14" fill="url(#chestPiece)" stroke="#94A3B8" strokeWidth="2" />
          <ellipse cx="160" cy="80" rx="9" ry="8" fill="#087F8C" opacity="0.9" />
          <ellipse cx="160" cy="80" rx="4" ry="3.5" fill="#FFFFFF" />
        </g>

        {/* Floating Glowing Cyan Plus Badges (+) */}
        {/* Top-Left Floating Badge */}
        <g transform="translate(68, 42)">
          <circle cx="0" cy="0" r="13" fill="#087F8C" />
          <circle cx="0" cy="0" r="13" fill="none" stroke="#FFFFFF" strokeWidth="2" opacity="0.6" />
          <path d="M-5,0 L5,0 M0,-5 L0,5" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
        </g>

        {/* Bottom-Right Floating Badge */}
        <g transform="translate(235, 110)">
          <circle cx="0" cy="0" r="11" fill="#087F8C" />
          <circle cx="0" cy="0" r="11" fill="none" stroke="#FFFFFF" strokeWidth="2" opacity="0.6" />
          <path d="M-4,0 L4,0 M0,-4 L0,4" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
        </g>

        {/* Micro sparkle spheres */}
        <circle cx="60" cy="85" r="2.5" fill="#087F8C" opacity="0.7" />
        <circle cx="130" cy="30" r="2" fill="#087F8C" opacity="0.6" />
        <circle cx="210" cy="35" r="3" fill="#087F8C" opacity="0.5" />
      </svg>
    </div>
  );
}
