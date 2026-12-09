import React from 'react';

interface SpriteProps {
  className?: string;
}

export const GoldCoinSprite: React.FC<SpriteProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="goldCoinGrad" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FEF08A" />
        <stop offset="50%" stopColor="#F59E0B" />
        <stop offset="100%" stopColor="#B45309" />
      </linearGradient>
    </defs>
    <circle cx="16" cy="16" r="13.5" fill="url(#goldCoinGrad)" stroke="#FDE047" strokeWidth="1.5" />
    <circle cx="16" cy="16" r="9.5" fill="#92400E" fillOpacity="0.35" stroke="#FEF9C3" strokeWidth="1.1" />
    <path
      d="M11 19L12.5 11.5L16 14.5L19.5 11.5L21 19H11Z"
      fill="#FEF9C3"
      stroke="#78350F"
      strokeWidth="0.9"
      strokeLinejoin="round"
    />
    <path d="M10.5 7.5C12.5 5.8 15.5 5.2 18.2 5.8" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" strokeOpacity="0.65" />
  </svg>
);

export const SoulCrystalSprite: React.FC<SpriteProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="soulGrad" x1="8" y1="3" x2="24" y2="29" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#E879F9" />
        <stop offset="55%" stopColor="#A855F7" />
        <stop offset="100%" stopColor="#06B6D4" />
      </linearGradient>
    </defs>
    <polygon points="16,2 25,11 22,26 16,30 10,26 7,11" fill="url(#soulGrad)" stroke="#F5D0FE" strokeWidth="1.4" strokeLinejoin="round" />
    <polygon points="16,2 25,11 16,15 7,11" fill="#F0ABFC" fillOpacity="0.45" />
    <polygon points="16,15 22,26 16,30 10,26" fill="#22D3EE" fillOpacity="0.32" />
    <path d="M16 7V24M11 12L16 15L21 12" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="1.1" strokeLinecap="round" />
  </svg>
);

export const WeaponSprite: React.FC<SpriteProps & { accent?: string }> = ({
  className = 'w-6 h-6',
  accent = '#C084FC',
}) => (
  <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
    <rect x="4" y="13" width="22" height="7" rx="2" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.3" />
    <rect x="26" y="14.5" width="7" height="4" rx="1" fill="#334155" stroke="#CBD5E1" strokeWidth="1.1" />
    <path d="M9 20L6.5 29H12L14.5 20H9Z" fill="#0F172A" stroke="#64748B" strokeWidth="1.2" strokeLinejoin="round" />
    <rect x="11" y="9" width="11" height="3.2" rx="1" fill="#334155" stroke="#94A3B8" strokeWidth="1" />
    <rect x="14" y="14.8" width="9" height="3.2" rx="1" fill={accent} />
    <circle cx="32.5" cy="16.5" r="2" fill={accent} fillOpacity="0.9" />
  </svg>
);

export const ArmorSprite: React.FC<SpriteProps & { accent?: string }> = ({
  className = 'w-6 h-6',
  accent = '#38BDF8',
}) => (
  <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
    <path
      d="M18 4L29 8.5V17.5C29 24.5 24 29.8 18 32.5C12 29.8 7 24.5 7 17.5V8.5L18 4Z"
      fill="#0F172A"
      stroke="#94A3B8"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <path
      d="M18 7.5L25.5 10.5V17.2C25.5 22.4 21.9 26.5 18 28.6C14.1 26.5 10.5 22.4 10.5 17.2V10.5L18 7.5Z"
      fill="#1E293B"
      stroke={accent}
      strokeWidth="1.2"
    />
    <path d="M18 11V24M13 15.5H23" stroke={accent} strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const PotionSprite: React.FC<SpriteProps & { type: 'regen' | 'frenzy' | 'agility' }> = ({
  className = 'w-7 h-7',
  type,
}) => {
  if (type === 'regen') {
    return (
      <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
        <rect x="14" y="4" width="8" height="4" rx="1" fill="#A16207" stroke="#FDE68A" strokeWidth="1" />
        <path d="M14.5 8H21.5V12.5L28 21.5C29.5 23.6 28 29.5 23.5 30.5H12.5C8 29.5 6.5 23.6 8 21.5L14.5 12.5V8Z" fill="#064E3B" stroke="#6EE7B7" strokeWidth="1.4" />
        <path d="M9.5 22.5C12.5 20.5 23.5 24.5 26.5 22.5C27.2 25 25.5 28.8 22.8 29.2H13.2C10.5 28.8 8.8 25 9.5 22.5Z" fill="#10B981" />
        <path d="M18 17.5V23.5M15 20.5H21" stroke="#ECFDF5" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (type === 'frenzy') {
    return (
      <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
        <rect x="14" y="4" width="8" height="4" rx="1" fill="#78350F" stroke="#FDE047" strokeWidth="1" />
        <path d="M14.5 8H21.5L23 13L29 22L24 30.5H12L7 22L13 13L14.5 8Z" fill="#451A03" stroke="#FB923C" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M18 14C20.5 17 22.5 19.5 22.5 23C22.5 26 20.5 28.5 18 28.5C15.5 28.5 13.5 26 13.5 23C13.5 20.5 15 18.5 16.2 17.2C16.2 19 17.2 20 18 14Z" fill="#F59E0B" />
        <circle cx="18" cy="24.5" r="2.1" fill="#FEF08A" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
      <rect x="14" y="4" width="8" height="4" rx="1" fill="#1E3A8A" stroke="#BAE6FD" strokeWidth="1" />
      <path d="M14.5 8H21.5L22.5 13L27.5 20L24 30.5H12L8.5 20L13.5 13L14.5 8Z" fill="#0C4A6E" stroke="#38BDF8" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M19.5 14L14 21.5H18.5L16.5 28L22.5 20H18L19.5 14Z" fill="#7DD3FC" stroke="#F0F9FF" strokeWidth="0.9" strokeLinejoin="round" />
    </svg>
  );
};

export const SkillSprite: React.FC<SpriteProps & { skillId: string }> = ({
  className = 'w-6 h-6',
  skillId,
}) => {
  switch (skillId) {
    case 'fireball':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path d="M18 4C22 10 28 14 28 21.5C28 27.5 23.5 32 18 32C12.5 32 8 27.5 8 21.5C8 15.5 12.5 11.5 15 9C15.2 12.5 17 13.5 18 4Z" fill="#C026D3" stroke="#F5D0FE" strokeWidth="1.4" />
          <path d="M18 14C20.5 17.5 23 20 23 23.5C23 26.5 20.8 29 18 29C15.2 29 13 26.5 13 23.5C13 20.5 15.5 18 18 14Z" fill="#F472B6" />
          <circle cx="18" cy="24" r="2.6" fill="#FEF08A" />
        </svg>
      );
    case 'claws':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path d="M6 25C10 17 15 11 22 6C18 14 14 21 10 29L6 25Z" fill="#A855F7" stroke="#E9D5FF" strokeWidth="1.2" />
          <path d="M13 28C17 20 22 13 29 8C25 16 21 23 17 31L13 28Z" fill="#C084FC" stroke="#F3E8FF" strokeWidth="1.2" />
          <path d="M21 29C24 23 28 17 32 13C29 19 26 25 24 31L21 29Z" fill="#7E22CE" stroke="#D8B4FE" strokeWidth="1.1" />
        </svg>
      );
    case 'shield':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path d="M18 4L29 8.5V18C29 25 24 30 18 32.5C12 30 7 25 7 18V8.5L18 4Z" fill="#0369A1" stroke="#7DD3FC" strokeWidth="1.5" />
          <circle cx="18" cy="17.5" r="5.5" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.5" />
          <path d="M18 14V21M14.5 17.5H21.5" stroke="#BAE6FD" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'meteors':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path d="M29 5L16 18M24 5L14 15M30 11L19 22" stroke="#FB923C" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="14" cy="22" r="7.5" fill="#EA580C" stroke="#FED7AA" strokeWidth="1.4" />
          <circle cx="13" cy="21" r="3.5" fill="#FEF08A" />
        </svg>
      );
    default: // frenzy
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path d="M5 24L8.5 11L14.5 17L18 8L21.5 17L27.5 11L31 24H5Z" fill="#F59E0B" stroke="#FEF08A" strokeWidth="1.5" strokeLinejoin="round" />
          <rect x="6" y="25.5" width="24" height="4" rx="1.5" fill="#B45309" stroke="#FDE047" strokeWidth="1.2" />
          <circle cx="18" cy="18.5" r="2.2" fill="#EF4444" />
        </svg>
      );
  }
};

export const StatusSprite: React.FC<SpriteProps & { status: 'frozen' | 'burned' | 'slowed' }> = ({
  className = 'w-3.5 h-3.5',
  status,
}) => {
  if (status === 'frozen') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
        <path d="M12 2V22M3.5 7L20.5 17M20.5 7L3.5 17" stroke="#67E8F9" strokeWidth="2" strokeLinecap="round" />
        <circle cx="12" cy="12" r="2.5" fill="#ECFEFF" />
      </svg>
    );
  }
  if (status === 'burned') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
        <path d="M12 2C15 6.5 19 9.5 19 14.5C19 18.5 15.8 21.5 12 21.5C8.2 21.5 5 18.5 5 14.5C5 10.5 8 7.5 9.8 6C10 8.5 11.2 9 12 2Z" fill="#F97316" stroke="#FED7AA" strokeWidth="1.2" />
        <circle cx="12" cy="15.5" r="2.4" fill="#FEF08A" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path d="M12 3C15.5 8 18 11.5 18 15C18 18.3 15.3 21 12 21C8.7 21 6 18.3 6 15C6 11.5 8.5 8 12 3Z" fill="#38BDF8" stroke="#BAE6FD" strokeWidth="1.3" />
      <path d="M9.5 15.5C9.5 17 10.6 18 12 18" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
};

export const NpcAvatarSprite: React.FC<SpriteProps & { npc: 'barnaby' | 'nyx' | 'bigotes' | 'orion' }> = ({
  className = 'w-10 h-10',
  npc,
}) => {
  if (npc === 'barnaby') {
    return (
      <svg viewBox="0 0 44 44" className={className} fill="none" aria-hidden="true">
        <rect x="2" y="2" width="40" height="40" rx="12" fill="#451A03" stroke="#F59E0B" strokeWidth="2" />
        <ellipse cx="22" cy="25" rx="11" ry="10" fill="#78350F" stroke="#B45309" strokeWidth="1.4" />
        <rect x="10" y="15" width="24" height="7" rx="3" fill="#334155" stroke="#94A3B8" strokeWidth="1.2" />
        <circle cx="16.5" cy="18.5" r="3.6" fill="#0EA5E9" stroke="#FDE047" strokeWidth="1.4" />
        <circle cx="27.5" cy="18.5" r="3.6" fill="#0EA5E9" stroke="#FDE047" strokeWidth="1.4" />
        <ellipse cx="22" cy="27" rx="3.5" ry="2.2" fill="#F43F5E" />
        <path d="M15 31H29" stroke="#FDE68A" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (npc === 'nyx') {
    return (
      <svg viewBox="0 0 44 44" className={className} fill="none" aria-hidden="true">
        <rect x="2" y="2" width="40" height="40" rx="12" fill="#2E1065" stroke="#E879F9" strokeWidth="2" />
        <path d="M10 18L22 5L34 18H10Z" fill="#581C87" stroke="#F0ABFC" strokeWidth="1.4" strokeLinejoin="round" />
        <ellipse cx="22" cy="18" rx="14" ry="3" fill="#4C1D95" stroke="#E879F9" strokeWidth="1.2" />
        <circle cx="22" cy="27" r="8.5" fill="#1E1B4B" stroke="#A855F7" strokeWidth="1.3" />
        <circle cx="19" cy="26" r="1.8" fill="#22D3EE" />
        <circle cx="25" cy="26" r="1.8" fill="#22D3EE" />
        <path d="M22 10L23.5 13L22 16L20.5 13L22 10Z" fill="#22D3EE" />
      </svg>
    );
  }
  if (npc === 'bigotes') {
    return (
      <svg viewBox="0 0 44 44" className={className} fill="none" aria-hidden="true">
        <rect x="2" y="2" width="40" height="40" rx="12" fill="#064E3B" stroke="#34D399" strokeWidth="2" />
        <path d="M14 15L12 8L18 12.5M30 15L32 8L26 12.5" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="1.3" strokeLinejoin="round" />
        <circle cx="22" cy="23" r="9.5" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.4" />
        <circle cx="18" cy="21" r="3" fill="#047857" stroke="#FACC15" strokeWidth="1.4" />
        <circle cx="26" cy="21" r="3" fill="#047857" stroke="#FACC15" strokeWidth="1.4" />
        <path d="M9 26H16M9 29H15M28 26H35M29 29H35" stroke="#94A3B8" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M20 26.5L22 28.5L24 26.5" stroke="#0F172A" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 44 44" className={className} fill="none" aria-hidden="true">
      <rect x="2" y="2" width="40" height="40" rx="12" fill="#0C4A6E" stroke="#38BDF8" strokeWidth="2" />
      <path d="M13 15L11 8L18 12.5M31 15L33 8L26 12.5" fill="#334155" stroke="#94A3B8" strokeWidth="1.3" strokeLinejoin="round" />
      <circle cx="22" cy="24" r="9.5" fill="#1E293B" stroke="#64748B" strokeWidth="1.4" />
      <rect x="12" y="15.5" width="20" height="4" rx="1.5" fill="#E11D48" stroke="#FDA4AF" strokeWidth="1" />
      <path d="M16.5 23L20.5 24.5M27.5 23L23.5 24.5" stroke="#38BDF8" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M19 30H25" stroke="#CBD5E1" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
};

export const CrownSprite: React.FC<SpriteProps> = ({ className = 'w-9 h-9' }) => (
  <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
    <path d="M6 27L9 12L16 19L20 9L24 19L31 12L34 27H6Z" fill="#FACC15" stroke="#FEF9C3" strokeWidth="1.6" strokeLinejoin="round" />
    <rect x="7" y="28.5" width="26" height="4.5" rx="2" fill="#D97706" stroke="#FDE047" strokeWidth="1.2" />
    <circle cx="20" cy="21" r="2.4" fill="#A855F7" />
    <circle cx="12.5" cy="22.5" r="1.7" fill="#38BDF8" />
    <circle cx="27.5" cy="22.5" r="1.7" fill="#38BDF8" />
  </svg>
);

export const SkullSprite: React.FC<SpriteProps> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
    <path d="M18 5C11.5 5 7 9.8 7 16C7 19.8 8.8 22.8 11.5 24.5V29H24.5V24.5C27.2 22.8 29 19.8 29 16C29 9.8 24.5 5 18 5Z" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="1.5" />
    <circle cx="13.5" cy="16.5" r="2.8" fill="#EF4444" />
    <circle cx="22.5" cy="16.5" r="2.8" fill="#EF4444" />
    <path d="M15 24.5V29M18 24.5V29M21 24.5V29" stroke="#475569" strokeWidth="1.5" />
  </svg>
);

export const SwordsBadgeSprite: React.FC<SpriteProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 28 28" className={className} fill="none" aria-hidden="true">
    <path d="M6 22L21 7L23 5L21 9L8 24L6 22Z" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="1.1" />
    <path d="M22 22L7 7L5 5L7 9L20 24L22 22Z" fill="#CBD5E1" stroke="#94A3B8" strokeWidth="1.1" />
    <path d="M5 19L9 23M23 19L19 23" stroke="#F59E0B" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

export const StarMedalSprite: React.FC<SpriteProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
    <path d="M12 2L14.9 8.2L21.6 9.1L16.7 13.8L17.9 20.5L12 17.3L6.1 20.5L7.3 13.8L2.4 9.1L9.1 8.2L12 2Z" fill="#FACC15" stroke="#FEF08A" strokeWidth="1.2" strokeLinejoin="round" />
  </svg>
);

export const CatHeroSprite: React.FC<SpriteProps> = ({ className = 'w-16 h-16' }) => (
  <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
    <path d="M11 20L9 7L20 14H28L39 7L37 20C39.5 23.5 40 28 38.5 32.5C36 39 29.5 42 24 42C18.5 42 12 39 9.5 32.5C8 28 8.5 23.5 11 20Z" fill="#1E1B4B" stroke="#C084FC" strokeWidth="2" strokeLinejoin="round" />
    <ellipse cx="18" cy="25.5" rx="3.2" ry="2.5" fill="#A855F7" />
    <ellipse cx="30" cy="25.5" rx="3.2" ry="2.5" fill="#A855F7" />
    <circle cx="18" cy="25.5" r="1.2" fill="#F0ABFC" />
    <circle cx="30" cy="25.5" r="1.2" fill="#F0ABFC" />
    <path d="M22 31L24 33L26 31" stroke="#F472B6" strokeWidth="1.8" strokeLinecap="round" />
    <path d="M7 28H13M7 31H12M35 28H41M36 31H41" stroke="#A855F7" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

export const ApeBossSprite: React.FC<SpriteProps> = ({ className = 'w-16 h-16' }) => (
  <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
    <circle cx="9" cy="23" r="4.5" fill="#451A03" stroke="#92400E" strokeWidth="1.5" />
    <circle cx="39" cy="23" r="4.5" fill="#451A03" stroke="#92400E" strokeWidth="1.5" />
    <rect x="11" y="10" width="26" height="30" rx="11" fill="#291515" stroke="#EF4444" strokeWidth="2" />
    <path d="M16 14L20 10L24 13L28 10L32 14" stroke="#FACC15" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M15 22L21 24M33 22L27 24" stroke="#EF4444" strokeWidth="2.4" strokeLinecap="round" />
    <rect x="16" y="30" width="16" height="5" rx="2" fill="#7F1D1D" stroke="#FCA5A5" strokeWidth="1" />
  </svg>
);

export const SanctuarySprite: React.FC<SpriteProps> = ({ className = 'w-16 h-16' }) => (
  <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
    <path d="M8 23L24 9L40 23" stroke="#38BDF8" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M12 22V39H36V22L24 12L12 22Z" fill="#0F172A" stroke="#60A5FA" strokeWidth="1.8" />
    <rect x="20" y="27" width="8" height="12" rx="1.5" fill="#F59E0B" stroke="#FEF08A" strokeWidth="1.2" />
    <circle cx="24" cy="20" r="2.5" fill="#38BDF8" />
  </svg>
);

export const CinematicIconSprite: React.FC<SpriteProps & { kind: 'impact' | 'heart' | 'peace' | 'spark' }> = ({
  className = 'w-16 h-16',
  kind,
}) => {
  if (kind === 'impact') {
    return (
      <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
        <path d="M24 4L28 16L40 10L32 22L44 26L31 30L37 42L24 33L14 43L18 30L5 27L17 22L10 10L21 16L24 4Z" fill="#F97316" stroke="#FEF08A" strokeWidth="1.6" strokeLinejoin="round" />
        <circle cx="24" cy="24" r="6" fill="#FEF08A" />
      </svg>
    );
  }
  if (kind === 'heart') {
    return (
      <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
        <path d="M24 40C24 40 7 29.5 7 18C7 12.5 11.2 8.5 16.5 8.5C19.8 8.5 22.5 10.2 24 12.6C25.5 10.2 28.2 8.5 31.5 8.5C36.8 8.5 41 12.5 41 18C41 29.5 24 40 24 40Z" fill="#EC4899" stroke="#FBCFE8" strokeWidth="2" />
      </svg>
    );
  }
  if (kind === 'peace') {
    return (
      <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
        <path d="M10 30C14 20 22 14 36 12C33 20 35 28 28 34C22 38 14 36 10 30Z" fill="#E0F2FE" stroke="#38BDF8" strokeWidth="1.8" />
        <path d="M14 24L8 16C14 16 19 18 22 21" fill="#BAE6FD" stroke="#38BDF8" strokeWidth="1.5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
      <path d="M24 5L28 19L42 23L28 27L24 41L20 27L6 23L20 19L24 5Z" fill="#FACC15" stroke="#FEF9C3" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
};
