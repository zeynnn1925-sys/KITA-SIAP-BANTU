import type { ActiveTab, ServiceCategoryId, ServiceIconKey } from '../../types';
import logoKsbUrl from '../../assets/logo-kita-siap-bantu.png';

interface IconProps {
  className?: string;
  active?: boolean;
}

export const SERVICE_ICON_OPTIONS: { key: ServiceIconKey; label: string }[] = [
  { key: 'cuci_toren', label: 'Toren Air' },
  { key: 'home_cleaning', label: 'Sapu & Bersih' },
  { key: 'caregiver', label: 'Rawat & Peduli' },
  { key: 'home_care_fisio', label: 'Medis / Fisio' },
  { key: 'massage_bekam', label: 'Bekam & Pijat' },
  { key: 'jastip', label: 'Jastip & Struk' },
  { key: 'transportasi_supir', label: 'Mobil & Supir' },
  { key: 'ojek_panggilan', label: 'Motor / Ojek' },
  { key: 'guide_lokal', label: 'Peta & Guide' },
  { key: 'tukang_bangunan', label: 'Cetok & Bata' },
  { key: 'teknisi_rumahan', label: 'Kunci & Listrik' },
  { key: 'packing_pindahan', label: 'Kardus Packing' },
  { key: 'sparkles', label: 'Kilau Premium' },
  { key: 'wrench', label: 'Kunci Ratchet' },
  { key: 'shield', label: 'Garansi / Aman' },
  { key: 'truck', label: 'Pickup / Angkut' },
  { key: 'heart', label: 'Keluarga / Anak' },
  { key: 'briefcase', label: 'Kantor / Bisnis' },
  { key: 'megaphone', label: 'Promo / Event' },
  { key: 'jasa_custom', label: 'Blueprint Custom' },
];

export function KsbBrandMark({ className = 'h-10 w-auto' }: { className?: string }) {
  return (
    <img
      src={logoKsbUrl}
      alt="Logo KITA SIAP BANTU"
      className={`select-none object-contain mix-blend-multiply ${className}`}
    />
  );
}

export function NavModuleIcon({
  tab,
  active = false,
  className = 'h-5 w-5',
}: {
  tab: ActiveTab | 'more';
  active?: boolean;
  className?: string;
}) {
  const fillYellow = active ? 'var(--memphis-yellow)' : 'var(--memphis-cream)';
  const fillMint = active ? 'var(--memphis-mint)' : 'var(--memphis-cream)';
  const fillPink = active ? 'var(--memphis-pink)' : 'var(--memphis-yellow)';
  const ink = 'var(--memphis-plum)';

  const baseProps = {
    viewBox: '0 0 24 24',
    fill: 'none',
    xmlns: 'http://www.w3.org/2000/svg',
    className,
    'aria-hidden': true as const,
  };

  switch (tab) {
    case 'dashboard':
      return (
        <svg {...baseProps}>
          <rect x="4.5" y="5" width="16" height="15" rx="3" fill={fillMint} />
          <rect x="3" y="4" width="16.5" height="15" rx="3" fill="var(--memphis-cream)" stroke={ink} strokeWidth="1.85" />
          <path d="M3.2 8.2H19.3" stroke={ink} strokeWidth="1.4" />
          <rect x="6" y="13.5" width="2.4" height="3.5" rx="0.6" fill="var(--memphis-yellow)" stroke={ink} strokeWidth="1.35" />
          <rect x="10" y="11.4" width="2.4" height="5.6" rx="0.6" fill="var(--memphis-mint)" stroke={ink} strokeWidth="1.35" />
          <rect x="14" y="9.8" width="2.4" height="7.2" rx="0.6" fill={fillPink} stroke={ink} strokeWidth="1.35" />
          <circle cx="19.5" cy="4.8" r="2.6" fill="var(--memphis-pink)" stroke={ink} strokeWidth="1.35" />
        </svg>
      );

    case 'orders':
      return (
        <svg {...baseProps}>
          <rect x="5.5" y="4.5" width="13.5" height="16.5" rx="2.5" fill={fillYellow} />
          <rect x="4.5" y="4" width="13.5" height="16.5" rx="2.5" fill="var(--memphis-cream)" stroke={ink} strokeWidth="1.85" />
          <rect x="8.2" y="2.2" width="6.2" height="3.2" rx="1" fill="var(--memphis-yellow)" stroke={ink} strokeWidth="1.6" />
          <path d="M7.5 9.2H14.5M7.5 12.6H14.5M7.5 16H11" stroke={ink} strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="17.2" cy="17.2" r="4" fill="var(--memphis-mint)" stroke={ink} strokeWidth="1.65" />
          <path d="M15.4 17.2L16.7 18.5L19.1 15.9" stroke={ink} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'schedule':
      return (
        <svg {...baseProps}>
          <rect x="3" y="4.5" width="16" height="15" rx="2.6" fill="var(--memphis-cream)" stroke={ink} strokeWidth="1.85" />
          <path d="M3 9H19V6.8C19 5.5 17.9 4.5 16.6 4.5H5.4C4.1 4.5 3 5.5 3 6.8V9Z" fill={fillMint} />
          <path d="M7.2 2.5V6M14.8 2.5V6M3 9H19" stroke={ink} strokeWidth="1.7" strokeLinecap="round" />
          <rect x="5.5" y="11.5" width="6.5" height="2.4" rx="0.8" fill="var(--memphis-pink)" />
          <path d="M5.5 16.2H9.5" stroke={ink} strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="17.2" cy="16.8" r="4.2" fill="var(--memphis-yellow)" stroke={ink} strokeWidth="1.65" />
          <path d="M17.2 14.8V17L18.8 17.8" stroke={ink} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'customers':
      return (
        <svg {...baseProps}>
          <rect x="6.5" y="3.5" width="14" height="14" rx="2.8" fill={fillYellow} stroke={ink} strokeWidth="1.6" />
          <rect x="3" y="6.5" width="14.5" height="14" rx="2.8" fill="var(--memphis-cream)" stroke={ink} strokeWidth="1.85" />
          <circle cx="10.2" cy="11.4" r="2.4" fill="var(--memphis-yellow)" stroke={ink} strokeWidth="1.6" />
          <path d="M6.2 17.8C6.6 15.6 8.2 14.5 10.2 14.5C12.2 14.5 13.8 15.6 14.2 17.8" fill="var(--memphis-mint)" stroke={ink} strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="18.2" cy="6.2" r="2.8" fill="var(--memphis-pink)" stroke={ink} strokeWidth="1.5" />
          <path d="M18.2 4.9V7.5M16.9 6.2H19.5" stroke="var(--memphis-cream)" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );

    case 'tariffs':
      return (
        <svg {...baseProps}>
          <path
            d="M4.2 5.2C4.2 4.1 5.1 3.2 6.2 3.2H12.4L20.5 11.3C21.2 12 21.2 13.1 20.5 13.8L13.8 20.5C13.1 21.2 12 21.2 11.3 20.5L4.2 13.4V5.2Z"
            fill={fillYellow}
            stroke={ink}
            strokeWidth="1.85"
            strokeLinejoin="round"
          />
          <circle cx="8.4" cy="7.4" r="1.7" fill="var(--memphis-cream)" stroke={ink} strokeWidth="1.55" />
          <circle cx="13.5" cy="13.8" r="3.4" fill="var(--memphis-mint)" stroke={ink} strokeWidth="1.5" />
          <path d="M12.3 13.8H14.7M13.5 12.6V15" stroke={ink} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );

    case 'channels':
      return (
        <svg {...baseProps}>
          <path d="M8.5 10.6L15 6.8M8.5 13.4L15 17.2M9 12H16" stroke={ink} strokeWidth="1.75" strokeLinecap="round" />
          <rect x="2.8" y="8.8" width="6.4" height="6.4" rx="2" fill="var(--memphis-yellow)" stroke={ink} strokeWidth="1.8" />
          <circle cx="17.5" cy="5.8" r="3" fill="var(--memphis-pink)" stroke={ink} strokeWidth="1.7" />
          <circle cx="18.2" cy="12" r="2.6" fill="var(--memphis-cream)" stroke={ink} strokeWidth="1.7" />
          <circle cx="17.5" cy="18.2" r="3" fill="var(--memphis-mint)" stroke={ink} strokeWidth="1.7" />
        </svg>
      );

    case 'sheets':
      return (
        <svg {...baseProps}>
          <rect x="3.5" y="3.5" width="15.5" height="17" rx="2.5" fill="var(--memphis-cream)" stroke={ink} strokeWidth="1.85" />
          <path d="M3.5 8.5H19V6.1C19 4.7 17.9 3.5 16.4 3.5H6.1C4.7 3.5 3.5 4.7 3.5 6.1V8.5Z" fill="var(--memphis-mint)" />
          <path d="M3.5 8.5H19M3.5 13.5H14M9.5 8.5V20.5" stroke={ink} strokeWidth="1.55" />
          <circle cx="17.5" cy="17.5" r="3.8" fill="var(--memphis-yellow)" stroke={ink} strokeWidth="1.65" />
          <path d="M15.8 16.9L17.5 15.4L19.2 16.9M19.2 18.2L17.5 19.7L15.8 18.2" stroke={ink} strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'audit':
      return (
        <svg {...baseProps}>
          <path
            d="M12 2.8L19.4 5.8V11.2C19.4 15.8 16.3 19.5 12 21.2C7.7 19.5 4.6 15.8 4.6 11.2V5.8L12 2.8Z"
            fill={fillMint}
            stroke={ink}
            strokeWidth="1.85"
            strokeLinejoin="round"
          />
          <path d="M12 2.8V21.2C16.3 19.5 19.4 15.8 19.4 11.2V5.8L12 2.8Z" fill="var(--memphis-yellow)" opacity="0.7" />
          <path d="M8.6 12L11 14.4L15.8 9.2" stroke={ink} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'sentinel':
      return (
        <svg {...baseProps}>
          <path
            d="M12 2.8L19.5 6V11.8C19.5 16.4 16.3 19.9 12 21.4C7.7 19.9 4.5 16.4 4.5 11.8V6L12 2.8Z"
            fill={fillYellow}
            stroke={ink}
            strokeWidth="1.85"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="11.5" r="3.4" fill={fillPink} stroke={ink} strokeWidth="1.6" />
          <path d="M12 7.5V8.3M12 14.7V15.5M8 11.5H8.8M15.2 11.5H16" stroke={ink} strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );

    case 'settings':
      return (
        <svg {...baseProps}>
          <rect x="3" y="3.5" width="18" height="17" rx="3" fill="var(--memphis-cream)" stroke={ink} strokeWidth="1.85" />
          <path d="M6.5 8.5H17.5M6.5 12.5H17.5M6.5 16.5H13.5" stroke={ink} strokeWidth="1.75" strokeLinecap="round" />
          <circle cx="10" cy="8.5" r="2.2" fill={fillYellow} stroke={ink} strokeWidth="1.65" />
          <circle cx="14.5" cy="12.5" r="2.2" fill={fillMint} stroke={ink} strokeWidth="1.65" />
          <circle cx="17" cy="16.5" r="2.6" fill="var(--memphis-pink)" stroke={ink} strokeWidth="1.65" />
        </svg>
      );

    case 'more':
    default:
      return (
        <svg {...baseProps}>
          <rect x="3" y="3" width="7.6" height="7.6" rx="2" fill={fillMint} stroke={ink} strokeWidth="1.75" />
          <circle cx="6.8" cy="6.8" r="1.3" fill={ink} />
          <circle cx="16.8" cy="6.8" r="3.8" fill={fillYellow} stroke={ink} strokeWidth="1.75" />
          <path d="M16.8 5.2V8.4M15.2 6.8H18.4" stroke={ink} strokeWidth="1.5" strokeLinecap="round" />
          <rect x="3" y="13.4" width="7.6" height="7.6" rx="3.8" fill="var(--memphis-cream)" stroke={ink} strokeWidth="1.75" />
          <path d="M5.4 17.2H8.2" stroke={ink} strokeWidth="1.7" strokeLinecap="round" />
          <rect x="13" y="13.4" width="7.6" height="7.6" rx="2" fill="var(--memphis-pink)" stroke={ink} strokeWidth="1.75" />
          <circle cx="16.8" cy="17.2" r="1.4" fill="var(--memphis-cream)" />
        </svg>
      );
  }
}

export function ServiceCategoryIcon({
  categoryId,
  iconKey,
  className = 'h-4 w-4',
}: {
  categoryId: ServiceCategoryId;
  iconKey?: ServiceIconKey;
} & IconProps) {
  const resolved = iconKey || categoryId;

  const baseProps = {
    viewBox: '0 0 24 24',
    fill: 'none',
    xmlns: 'http://www.w3.org/2000/svg',
    className,
    'aria-hidden': true as const,
  };

  switch (resolved) {
    case 'cuci_toren':
      return (
        <svg {...baseProps}>
          <rect x="6.5" y="11.5" width="12.5" height="7" rx="2" fill="var(--memphis-mint)" />
          <path
            d="M9.5 3.5H14.5V5.5H16.5C17.9 5.5 19 6.6 19 8V17C19 18.4 17.9 19.5 16.5 19.5H7.5C6.1 19.5 5 18.4 5 17V8C5 6.6 6.1 5.5 7.5 5.5H9.5V3.5Z"
            stroke="currentColor"
            strokeWidth="1.85"
            strokeLinejoin="round"
          />
          <path d="M5.2 9H18.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <path
            d="M5.5 13.5C7.1 12.4 8.7 14.6 10.4 13.5C12.1 12.4 13.6 14.6 15.3 13.5C16.7 12.6 17.6 13.5 18.5 13.5"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
          />
          <path d="M8 19.5V21.5M16 19.5V21.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="15.5" cy="7.2" r="1.2" fill="var(--memphis-pink)" />
        </svg>
      );

    case 'home_cleaning':
      return (
        <svg {...baseProps}>
          <path d="M4.5 19C6.8 16.2 10.2 15.2 13.5 15.8L15.8 19.5H4.5V19Z" fill="var(--memphis-mint)" />
          <path d="M16.5 3.5L10.5 12" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
          <path
            d="M7.5 11.2L13.5 13.8L11.5 19.8L4.5 17.2L7.5 11.2Z"
            fill="var(--memphis-yellow)"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path d="M7.2 15.6L6.2 17.8M9.5 16.5L8.6 18.7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M18.5 10.2L19.4 12.2L21.4 13.1L19.4 14L18.5 16L17.6 14L15.6 13.1L17.6 12.2L18.5 10.2Z" fill="var(--memphis-pink)" />
        </svg>
      );

    case 'caregiver':
      return (
        <svg {...baseProps}>
          <path
            d="M12.5 14C12.5 14 7.5 11.1 7.5 7.7C7.5 6 8.8 4.8 10.4 4.8C11.4 4.8 12.2 5.3 12.5 6C12.8 5.3 13.6 4.8 14.6 4.8C16.2 4.8 17.5 6 17.5 7.7C17.5 11.1 12.5 14 12.5 14Z"
            fill="var(--memphis-pink)"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path
            d="M3.5 14.2C3.5 14.2 5.2 13.4 6.8 14.8L10 17.5H15.5C16.8 17.5 18.2 16.3 19.6 14.8C20.3 14.1 21.3 14.6 20.9 15.7C20.1 18 17.8 20.5 14.5 20.5H8.5C6.2 20.5 4.4 19 3.5 17.2V14.2Z"
            fill="var(--memphis-yellow)"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'home_care_fisio':
      return (
        <svg {...baseProps}>
          <rect x="4.5" y="7.5" width="16" height="12.5" rx="2.5" fill="var(--memphis-mint)" />
          <rect x="3.5" y="6.5" width="17" height="13.5" rx="2.6" stroke="currentColor" strokeWidth="1.8" />
          <path d="M9 6.5V4.8C9 3.8 9.8 3 10.8 3H13.2C14.2 3 15 3.8 15 4.8V6.5" stroke="currentColor" strokeWidth="1.75" />
          <path d="M6.5 13.4H9L10.7 10L13.1 16.8L14.8 13.4H17.5" stroke="var(--memphis-pink)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'massage_bekam':
      return (
        <svg {...baseProps}>
          <path d="M6.5 18.5C6.5 12.8 8.8 9.2 12 9.2C15.2 9.2 17.5 12.8 17.5 18.5H6.5Z" fill="var(--memphis-yellow)" />
          <path d="M6.5 18.5C6.5 12.5 8.9 9 12 9C15.1 9 17.5 12.5 17.5 18.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M10.2 9V6.8C10.2 6.2 10.7 5.8 11.3 5.8H12.7C13.3 5.8 13.8 6.2 13.8 6.8V9" stroke="currentColor" strokeWidth="1.65" />
          <path d="M5 18.5H19" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M7 5.5C6 6.8 6 8.2 7 9.5M17 5.5C18 6.8 18 8.2 17 9.5" stroke="var(--memphis-pink)" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M10 14.2C11.2 13.3 12.8 13.3 14 14.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );

    case 'jastip':
      return (
        <svg {...baseProps}>
          <path d="M12.5 4H18V10.5H12.5V4Z" fill="var(--memphis-yellow)" stroke="currentColor" strokeWidth="1.55" strokeLinejoin="round" />
          <path d="M14 6.5H16.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          <path
            d="M5 8.5H19L20 19.2C20.1 20 19.5 20.6 18.7 20.6H5.3C4.5 20.6 3.9 20 4 19.2L5 8.5Z"
            fill="var(--memphis-mint)"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M8.2 8.5V6.6C8.2 4.7 9.7 3.2 11.6 3.2C13.1 3.2 14.3 4.1 14.8 5.4" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
          <path d="M9.2 14.5H14.8M12.6 12.3L14.8 14.5L12.6 16.7" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'transportasi_supir':
      return (
        <svg {...baseProps}>
          <path d="M5.8 11.8L7.2 6.8C7.5 5.9 8.3 5.3 9.2 5.3H14.8C15.7 5.3 16.5 5.9 16.8 6.8L18.2 11.8H5.8Z" fill="var(--memphis-mint)" />
          <path
            d="M4.2 13L5.9 7.1C6.2 6 7.2 5.2 8.4 5.2H15.6C16.8 5.2 17.8 6 18.1 7.1L19.8 13V17.4C19.8 18 19.3 18.5 18.7 18.5H17.3C16.7 18.5 16.2 18 16.2 17.4V16.5H7.8V17.4C7.8 18 7.3 18.5 6.7 18.5H5.3C4.7 18.5 4.2 18 4.2 17.4V13Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M4.5 12H19.5" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="7.4" cy="14.4" r="1.2" fill="var(--memphis-pink)" />
          <circle cx="16.6" cy="14.4" r="1.2" fill="var(--memphis-pink)" />
          <path d="M10.5 14.5H13.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );

    case 'ojek_panggilan':
      return (
        <svg {...baseProps}>
          <circle cx="6.2" cy="16.8" r="3" fill="var(--memphis-yellow)" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="17.8" cy="16.8" r="3" fill="var(--memphis-yellow)" stroke="currentColor" strokeWidth="1.8" />
          <path d="M6.2 16.8L9 11.5H13.8L17.8 16.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M13 6.2H16.2L17.2 11.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="4.5" y="8" width="4.8" height="3.5" rx="1" fill="var(--memphis-pink)" stroke="currentColor" strokeWidth="1.5" />
          <path d="M2.5 13H4.8" stroke="var(--memphis-pink)" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      );

    case 'guide_lokal':
      return (
        <svg {...baseProps}>
          <path
            d="M3.5 8.5L8.8 6.5L15.2 8.5L20.5 6.5V18.5L15.2 20.5L8.8 18.5L3.5 20.5V8.5Z"
            fill="var(--memphis-mint)"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path d="M8.8 6.5V18.5M15.2 8.5V20.5" stroke="currentColor" strokeWidth="1.4" />
          <path
            d="M12 13C12 13 15.5 9.8 15.5 7.2C15.5 5.2 13.9 3.6 12 3.6C10.1 3.6 8.5 5.2 8.5 7.2C8.5 9.8 12 13 12 13Z"
            fill="var(--memphis-pink)"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="7.1" r="1.2" fill="var(--memphis-cream)" />
        </svg>
      );

    case 'tukang_bangunan':
      return (
        <svg {...baseProps}>
          <rect x="11.5" y="13.5" width="9" height="3.5" rx="0.8" fill="var(--memphis-pink)" stroke="currentColor" strokeWidth="1.55" />
          <rect x="8.5" y="17" width="9" height="3.5" rx="0.8" fill="var(--memphis-yellow)" stroke="currentColor" strokeWidth="1.55" />
          <path d="M4.2 11.8L11.8 4.2L14.5 9.8L6.8 14.4L4.2 11.8Z" fill="var(--memphis-cream)" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M4.5 14.5L3 16" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case 'teknisi_rumahan':
      return (
        <svg {...baseProps}>
          <circle cx="12.5" cy="11.5" r="8.5" fill="var(--memphis-yellow)" />
          <path
            d="M14.7 4.2C12.7 4.2 11.1 5.8 11.1 7.8C11.1 8.4 11.3 9 11.5 9.5L4.8 16.2C4.1 16.9 4.1 18 4.8 18.7C5.5 19.4 6.6 19.4 7.3 18.7L14 12C14.5 12.2 15.1 12.4 15.7 12.4C17.7 12.4 19.3 10.8 19.3 8.8C19.3 8.1 19.1 7.4 18.7 6.9L16.4 9.2L14.2 7L16.5 4.7C15.9 4.4 15.3 4.2 14.7 4.2Z"
            fill="var(--memphis-cream)"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path d="M18.5 13L15.8 16.5H18.2L16.8 20.2" stroke="var(--memphis-pink)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'packing_pindahan':
      return (
        <svg {...baseProps}>
          <path d="M12 11.5L20 7.5V16.5L12 20.5V11.5Z" fill="var(--memphis-yellow)" />
          <path d="M4 7.5L12 3.5L20 7.5L12 11.5L4 7.5Z" fill="var(--memphis-mint)" />
          <path d="M4 7.5L12 3.5L20 7.5V16.5L12 20.5L4 16.5V7.5Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M4 7.5L12 11.5L20 7.5M12 11.5V20.5" stroke="currentColor" strokeWidth="1.55" />
          <path d="M8 5.5L16 9.5" stroke="var(--memphis-pink)" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M7.5 16.2V13.5M6.3 14.6L7.5 13.4L8.7 14.6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'sparkles':
      return (
        <svg {...baseProps}>
          <circle cx="12" cy="11.5" r="7.5" fill="var(--memphis-yellow)" />
          <path d="M12 3L14.1 8.5L19.6 10.6L14.1 12.7L12 18.2L9.9 12.7L4.4 10.6L9.9 8.5L12 3Z" fill="var(--memphis-cream)" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M18.2 15.8L18.9 17.8L20.9 18.5L18.9 19.2L18.2 21.2L17.5 19.2L15.5 18.5L17.5 17.8L18.2 15.8Z" fill="var(--memphis-pink)" />
        </svg>
      );

    case 'wrench':
      return (
        <svg {...baseProps}>
          <rect x="4" y="4" width="16" height="16" rx="4" fill="var(--memphis-mint)" />
          <path
            d="M15.2 4.2C13 4.2 11.2 6 11.2 8.2C11.2 8.9 11.4 9.5 11.7 10.1L4.7 17.1C4 17.8 4 18.9 4.7 19.6C5.4 20.3 6.5 20.3 7.2 19.6L14.2 12.6C14.8 12.9 15.4 13.1 16.1 13.1C18.3 13.1 20.1 11.3 20.1 9.1C20.1 8.3 19.8 7.6 19.4 7L17 9.4L14.6 7L17 4.6C16.4 4.3 15.8 4.2 15.2 4.2Z"
            fill="var(--memphis-cream)"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'shield':
      return (
        <svg {...baseProps}>
          <path d="M12 3L19 6V11.5C19 15.9 16 19.3 12 20.8C8 19.3 5 15.9 5 11.5V6L12 3Z" fill="var(--memphis-mint)" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M12 3V20.8C16 19.3 19 15.9 19 11.5V6L12 3Z" fill="var(--memphis-yellow)" opacity="0.7" />
          <path d="M9.2 12L11 13.8L15 9.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'truck':
      return (
        <svg {...baseProps}>
          <path d="M3 6.5H14V16H3V6.5Z" fill="var(--memphis-yellow)" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M14 9.5H18.2L21 12.5V16H14V9.5Z" fill="var(--memphis-mint)" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M5.5 10.5H11.5" stroke="var(--memphis-pink)" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="7" cy="17.6" r="2.1" fill="var(--memphis-cream)" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="17.5" cy="17.6" r="2.1" fill="var(--memphis-cream)" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      );

    case 'heart':
      return (
        <svg {...baseProps}>
          <path
            d="M12 20.2C12 20.2 4 15.1 4 9.3C4 6.5 6.2 4.5 8.8 4.5C10.3 4.5 11.5 5.2 12 6.3C12.5 5.2 13.7 4.5 15.2 4.5C17.8 4.5 20 6.5 20 9.3C20 15.1 12 20.2 12 20.2Z"
            fill="var(--memphis-pink)"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M8.5 9.8L10.3 9.8L11.5 8L12.7 11.4L13.8 9.8H15.5" stroke="var(--memphis-cream)" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'briefcase':
      return (
        <svg {...baseProps}>
          <rect x="3.5" y="7" width="17" height="13" rx="2.2" fill="var(--memphis-yellow)" stroke="currentColor" strokeWidth="1.8" />
          <path d="M3.5 11.8H20.5V9.2C20.5 8 19.5 7 18.3 7H5.7C4.5 7 3.5 8 3.5 9.2V11.8Z" fill="var(--memphis-cream)" stroke="currentColor" strokeWidth="1.65" />
          <path d="M8.5 7V5C8.5 4.2 9.2 3.5 10 3.5H14C14.8 3.5 15.5 4.2 15.5 5V7" stroke="currentColor" strokeWidth="1.75" />
          <rect x="10.8" y="10.8" width="2.4" height="2.4" rx="0.6" fill="var(--memphis-pink)" />
        </svg>
      );

    case 'megaphone':
      return (
        <svg {...baseProps}>
          <path d="M4 13.5V10.5L18.5 5V19L4 13.5Z" fill="var(--memphis-yellow)" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M7.5 15L9 20H11.5L10.3 15.8" fill="var(--memphis-cream)" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M21 9.5C21.8 10.7 21.8 13.3 21 14.5" stroke="var(--memphis-pink)" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'jasa_custom':
    default:
      return (
        <svg {...baseProps}>
          <rect x="3.5" y="4" width="17" height="16" rx="2.5" fill="var(--memphis-mint)" />
          <path d="M4.5 7.5H9.5M13.5 7.5H19.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
          <circle cx="11.5" cy="7.5" r="2" fill="var(--memphis-yellow)" stroke="currentColor" strokeWidth="1.7" />
          <path d="M4.5 12H13.5M17.5 12H19.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
          <circle cx="15.5" cy="12" r="2" fill="var(--memphis-pink)" stroke="currentColor" strokeWidth="1.7" />
          <path d="M4.5 16.5H7.5M11.5 16.5H19.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
          <circle cx="9.5" cy="16.5" r="2" fill="var(--memphis-cream)" stroke="currentColor" strokeWidth="1.7" />
        </svg>
      );
  }
}

export function EmptyStateScene({
  variant,
  className = 'h-16 w-20',
}: {
  variant: 'orders' | 'schedule' | 'customers';
  className?: string;
}) {
  if (variant === 'schedule') {
    return (
      <svg viewBox="0 0 88 68" fill="none" className={className} aria-hidden="true">
        <rect x="16" y="14" width="56" height="44" rx="8" fill="var(--memphis-mint)" />
        <rect x="12" y="10" width="56" height="44" rx="8" fill="var(--memphis-cream)" stroke="var(--memphis-plum)" strokeWidth="2.2" />
        <path d="M12 22H68" stroke="var(--memphis-plum)" strokeWidth="2" />
        <path d="M25 6V13M55 6V13" stroke="var(--memphis-plum)" strokeWidth="2.4" strokeLinecap="round" />
        <rect x="19" y="28" width="24" height="6" rx="2" fill="var(--memphis-yellow)" stroke="var(--memphis-plum)" strokeWidth="1.5" />
        <rect x="19" y="38" width="38" height="6" rx="2" fill="var(--memphis-mint)" />
        <circle cx="66" cy="48" r="12" fill="var(--memphis-pink)" stroke="var(--memphis-plum)" strokeWidth="2.2" />
        <path d="M62 48.5L65 51.5L70.5 45.5" stroke="var(--memphis-cream)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (variant === 'customers') {
    return (
      <svg viewBox="0 0 88 68" fill="none" className={className} aria-hidden="true">
        <rect x="18" y="16" width="52" height="38" rx="7" fill="var(--memphis-yellow)" />
        <rect x="14" y="11" width="52" height="38" rx="7" fill="var(--memphis-cream)" stroke="var(--memphis-plum)" strokeWidth="2.2" />
        <circle cx="27" cy="26" r="5.5" fill="var(--memphis-mint)" stroke="var(--memphis-plum)" strokeWidth="1.8" />
        <path d="M20 40C20 35.8 23.1 33.5 27 33.5C30.9 33.5 34 35.8 34 40" stroke="var(--memphis-plum)" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M40 24H58M40 30H54M40 36H49" stroke="var(--memphis-plum)" strokeWidth="2" strokeLinecap="round" />
        <circle cx="67" cy="45" r="11" fill="var(--memphis-mint)" stroke="var(--memphis-plum)" strokeWidth="2.2" />
        <path d="M63.5 44C64 41.8 66 40.5 68.2 41C69.6 41.3 70.6 42.3 71 43.5" stroke="var(--memphis-plum)" strokeWidth="2" strokeLinecap="round" />
        <path d="M70.5 46.5C70 48.7 68 50 65.8 49.5C64.4 49.2 63.4 48.2 63 47" stroke="var(--memphis-plum)" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 88 68" fill="none" className={className} aria-hidden="true">
      <rect x="22" y="14" width="48" height="44" rx="7" fill="var(--memphis-yellow)" />
      <rect x="18" y="10" width="48" height="44" rx="7" fill="var(--memphis-cream)" stroke="var(--memphis-plum)" strokeWidth="2.2" />
      <rect x="33" y="6" width="18" height="7" rx="2.5" fill="var(--memphis-mint)" stroke="var(--memphis-plum)" strokeWidth="2" />
      <path d="M26 22H52M26 29H58M26 36H44" stroke="var(--memphis-plum)" strokeWidth="2" strokeLinecap="round" />
      <g transform="rotate(-10 56 44)">
        <rect x="44" y="38" width="24" height="12" rx="3" fill="var(--memphis-pink)" stroke="var(--memphis-plum)" strokeWidth="2" />
        <path d="M49 44H63" stroke="var(--memphis-cream)" strokeWidth="2.2" strokeLinecap="round" />
      </g>
    </svg>
  );
}
