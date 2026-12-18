"use strict";
function YourBuilderLogo(props) {
  const { className = "", taglineVisible = true } = props;
  return (
    <div className={`yourbuilder-logo ${className}`}>
      <svg className="yourbuilder-logo-symbol" viewBox="0 0 40 40" focusable="false" aria-hidden="true">
        <circle cx="20" cy="20" r="18" fill="#07377F" opacity="0.3"/>
        <path d="M 20 10 C 20 5 35 5 35 15 C 35 25 20 35 20 35 C 20 35 5 25 5 15 C 5 5 20 10 20 10 Z" fill="none" stroke="#F47B20" stroke-width="2" stroke-linecap="round"/>
        <path d="M 20 10 C 20 5 35 5 35 15 C 35 25 20 35 20 35 C 20 35 5 25 5 15 C 5 5 20 10 20 10 Z" fill="none" stroke="#0756B5" stroke-width="2" stroke-linecap="round"/>
        <path d="M 5 15 L 10 5 L 35 5 L 40 15 L 35 25 L 10 25 Z" fill="#F47B20"/>
        <path d="M 20 20 L 8 32 L 32 32 Z" fill="#0756B5"/>
        <path d="M 20 20 C 12 25 8 30 8 35 C 8 38 12 38 20 38 C 28 38 32 38 32 35 C 32 30 28 25 20 20 Z" fill="#F47B20"/>
        <rect x="12" y="22" width="4" height="6" fill="#FFFFFF" opacity="0.8"/>
        <rect x="28" y="22" width="4" height="6" fill="#FFFFFF" opacity="0.8"/>
      </svg>
      <span className="yourbuilder-logo-copy">
        <span className="yourbuilder-name"><span className="your-word">Your</span><span className="builder-word">Builder</span></span>
        {taglineVisible && <span className="yourbuilder-logo-tagline">Build • Create • Grow</span>}
      </span>
    </div>
  );
}

// Make logo available globally for inline usage
if (typeof globalThis !== "undefined") {
  globalThis.YourBuilderLogo = YourBuilderLogo;
}

export default YourBuilderLogo;
