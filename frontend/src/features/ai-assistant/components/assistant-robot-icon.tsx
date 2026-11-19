import React from 'react';

interface AssistantRobotIconProps {
  className?: string;
  size?: number;
  /**
   * 'badge': Blue circular container with friendly robot face inside (inspired by user mockup)
   * 'glyph': Pure robot mascot head glyph without the circular backdrop
   */
  variant?: 'badge' | 'glyph';
}

/**
 * Custom copyright-free robot mascot icon for KSTN Virtual Assistant.
 * Modern, friendly AI assistant with circular badge, speech-bubble contour,
 * rounded visor screen, glowing friendly eyes and top antenna.
 */
export function AssistantRobotIcon({
  className = 'size-5',
  size,
  variant = 'badge',
}: AssistantRobotIconProps) {
  const dimensionProps = size ? { height: size, width: size } : {};

  if (variant === 'glyph') {
    return (
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
        {...dimensionProps}
      >
        {/* Antenna */}
        <circle cx="32" cy="7" r="3.5" fill="currentColor" />
        <rect x="30.25" y="10" width="3.5" height="7" rx="1.75" fill="currentColor" />

        {/* Head with Speech Bubble Contour */}
        <path
          d="M32 17C20.4 17 11 25.5 11 36C11 41.2 13.4 45.9 17.3 49.3L15.8 56.5C15.5 57.7 16.8 58.6 17.8 58L25.2 53.6C27.3 54.5 29.6 55 32 55C43.6 55 53 46.5 53 36C53 25.5 43.6 17 32 17Z"
          fill="currentColor"
        />

        {/* Visor Screen */}
        <rect x="18" y="27" width="28" height="17" rx="8.5" fill="#0B132B" opacity="0.9" />

        {/* Friendly Glowing Eyes */}
        <circle cx="26" cy="35.5" r="3.25" fill="#38BDF8" />
        <circle cx="38" cy="35.5" r="3.25" fill="#38BDF8" />
        <circle cx="27" cy="34.5" r="1.1" fill="#FFFFFF" />
        <circle cx="39" cy="34.5" r="1.1" fill="#FFFFFF" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      {...dimensionProps}
    >
      <defs>
        <linearGradient
          id="kstn_bot_bg"
          x1="6"
          y1="6"
          x2="58"
          y2="58"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#1A73E8" />
          <stop offset="1" stopColor="#0B57D0" />
        </linearGradient>
        <filter
          id="kstn_bot_shadow"
          x="8"
          y="8"
          width="48"
          height="50"
          filterUnits="userSpaceOnUse"
        >
          <feDropShadow dx="0" dy="2" stdDeviation="2" floodOpacity="0.18" />
        </filter>
      </defs>

      {/* Blue Circular Badge Background */}
      <circle cx="32" cy="32" r="30" fill="url(#kstn_bot_bg)" />

      {/* Subtle Inner Highlight Ring */}
      <circle cx="32" cy="32" r="29" stroke="#FFFFFF" strokeOpacity="0.25" strokeWidth="1.5" />

      {/* Robot Mascot Group */}
      <g filter="url(#kstn_bot_shadow)">
        {/* Antenna */}
        <circle cx="32" cy="13" r="2.75" fill="#FFFFFF" />
        <rect x="30.5" y="15" width="3" height="5" rx="1.5" fill="#FFFFFF" />

        {/* Ears */}
        <rect x="10.5" y="29" width="3" height="7" rx="1.5" fill="#DDE3EA" />
        <rect x="50.5" y="29" width="3" height="7" rx="1.5" fill="#DDE3EA" />

        {/* Head with Speech Bubble Contour */}
        <path
          d="M32 20C21.5 20 13 27.6 13 37C13 41.6 15.2 45.8 18.7 48.8L17.4 54.8C17.1 55.8 18.2 56.5 19.1 56L25.8 52.2C27.7 53 29.8 53.5 32 53.5C42.5 53.5 51 45.9 51 37C51 27.6 42.5 20 32 20Z"
          fill="#FFFFFF"
        />

        {/* Visor Screen */}
        <rect x="19.5" y="28.5" width="25" height="15" rx="7.5" fill="#0B57D0" />

        {/* Friendly Expressive Eyes */}
        <circle cx="26.5" cy="36" r="3" fill="#FFFFFF" />
        <circle cx="37.5" cy="36" r="3" fill="#FFFFFF" />
        <circle cx="27.4" cy="35.1" r="1" fill="#1A73E8" />
        <circle cx="38.4" cy="35.1" r="1" fill="#1A73E8" />
      </g>
    </svg>
  );
}
