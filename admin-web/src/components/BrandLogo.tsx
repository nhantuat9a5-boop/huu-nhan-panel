import React from 'react';

interface Props {
  size?: number;
  className?: string;
}

export const BrandLogo: React.FC<Props> = ({ size = 40, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
  >
    <defs>
      <linearGradient id="hnpGrad" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#A855F7" />
        <stop offset="50%" stopColor="#8B5CF6" />
        <stop offset="100%" stopColor="#3B82F6" />
      </linearGradient>
      <linearGradient id="hnpBg" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#16142B" />
        <stop offset="100%" stopColor="#090914" />
      </linearGradient>
    </defs>
    <polygon
      points="32,3 58,17.5 58,46.5 32,61 6,46.5 6,17.5"
      fill="url(#hnpBg)"
      stroke="url(#hnpGrad)"
      strokeWidth="2.5"
    />
    <polygon
      points="32,9 52,20.5 52,43.5 32,55 12,43.5 12,20.5"
      fill="none"
      stroke="url(#hnpGrad)"
      strokeOpacity="0.3"
      strokeWidth="1"
    />
    <path
      d="M21 20V44M21 32H31M31 20V44M36 44V20L45 44V20"
      stroke="url(#hnpGrad)"
      strokeWidth="3.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
