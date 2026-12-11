import { useEffect, useState } from 'react';

interface SchoolCrestProps {
  logoUrl?: string;
  schoolName?: string;
  size?: 'sm' | 'md' | 'lg';
  onImageError?: () => void;
}

export function SchoolCrest({
  logoUrl,
  schoolName = 'SMP Negeri 2 Darmaraja',
  size = 'md',
  onImageError,
}: SchoolCrestProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [logoUrl]);

  const sizeClass =
    size === 'sm' ? 'h-9 w-9' : size === 'lg' ? 'h-16 w-16' : 'h-11 w-11';

  if (logoUrl && !imgFailed) {
    return (
      <img
        src={logoUrl}
        alt={`Logo ${schoolName}`}
        referrerPolicy="no-referrer"
        onError={() => {
          setImgFailed(true);
          onImageError?.();
        }}
        className={`${sizeClass} rounded-lg border border-slate-200 bg-white object-contain p-1`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} flex shrink-0 items-center justify-center rounded-lg border border-[#C9972B]/40 bg-[#0B1F3A] p-1.5 text-white`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 48 48" fill="none" className="h-full w-full">
        <path
          d="M24 4L40 10V23C40 33.2 33.1 41.3 24 44C14.9 41.3 8 33.2 8 23V10L24 4Z"
          stroke="#E5B94C"
          strokeWidth="2.2"
          fill="#122B4E"
        />
        <path
          d="M15 20.5C18.5 18.8 21.5 19.2 24 21.4C26.5 19.2 29.5 18.8 33 20.5V31.5C29.5 30 26.5 30.3 24 32.2C21.5 30.3 18.5 30 15 31.5V20.5Z"
          fill="#FFFFFF"
          fillOpacity="0.95"
        />
        <path d="M24 21.4V32.2" stroke="#1D4ED8" strokeWidth="1.6" />
        <path
          d="M24 10.5L26 14.5L24 17.5L22 14.5L24 10.5Z"
          fill="#E5B94C"
        />
      </svg>
    </div>
  );
}
