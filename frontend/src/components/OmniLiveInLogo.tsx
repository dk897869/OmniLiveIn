import { Link } from 'react-router-dom';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  showSubtitle?: boolean;
  linkTo?: string | null;
  className?: string;
}

export function OmniLiveInLogo({
  size = 'md',
  showSubtitle = false,
  linkTo = '/',
  className = '',
}: LogoProps) {
  const sizes = {
    sm: { img: 'w-9 h-8', text: 'text-lg', sub: 'text-[10px]' },
    md: { img: 'w-11 h-9', text: 'text-2xl', sub: 'text-[11px]' },
    lg: { img: 'w-16 h-14', text: 'text-4xl', sub: 'text-xs' },
  }[size];

  const content = (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <img
        src="/logo/omnilivein-mark.svg"
        alt="OmniLiveIn"
        className={`${sizes.img} object-contain drop-shadow-[0_0_12px_rgba(236,72,153,0.45)]`}
      />
      <div className="flex flex-col leading-none">
        <span className={`${sizes.text} font-extrabold tracking-tight`}>
          <span className="text-white">Omni</span>
          <span className="bg-gradient-to-r from-cyan via-blue-400 to-purple-400 bg-clip-text text-transparent">
            Live
          </span>
          <span className="bg-gradient-to-r from-accent to-orange bg-clip-text text-transparent">
            In
          </span>
        </span>
        {showSubtitle && (
          <span className={`${sizes.sub} uppercase tracking-[0.2em] text-muted mt-1`}>
            Random Video Chat
          </span>
        )}
      </div>
    </div>
  );

  if (linkTo) {
    return (
      <Link to={linkTo} className="focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan rounded-lg">
        {content}
      </Link>
    );
  }
  return content;
}
