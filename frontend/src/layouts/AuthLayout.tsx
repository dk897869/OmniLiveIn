import type { ReactNode } from 'react';
import { Globe, ShieldCheck, Video, Zap } from 'lucide-react';
import { OmniLiveInLogo } from '../components/OmniLiveInLogo';

interface AuthLayoutProps {
  children: ReactNode;
  headline?: string;
  subline?: string;
}

export function AuthLayout({
  children,
  headline = 'Meet New People',
  subline = 'Around the World',
}: AuthLayoutProps) {
  return (
    <div className="min-h-[100dvh] nebula-bg relative overflow-hidden flex flex-col pb-safe">
      {/* Decorative glowing orbs matching reference screens */}
      <div className="pointer-events-none fixed -top-24 -left-24 w-96 h-96 rounded-full bg-accent/20 blur-[120px]" />
      <div className="pointer-events-none fixed -bottom-24 -right-24 w-96 h-96 rounded-full bg-primary/25 blur-[120px]" />

      {/* Top right language selector */}
      <header className="w-full max-w-7xl mx-auto px-4 sm:px-6 pt-safe pt-4 flex items-center justify-between relative z-10">
        <div className="lg:hidden">
          <OmniLiveInLogo size="sm" />
        </div>
        <div className="hidden lg:block" />
        <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-surface/60 px-3.5 py-1.5 text-xs text-muted backdrop-blur">
          <Globe className="w-3.5 h-3.5 text-cyan" />
          <span>English</span>
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-8 flex items-center justify-center relative z-10">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left branding panel (matches reference #3 & #7) */}
          <div className="hidden lg:flex lg:col-span-4 flex-col gap-6">
            <OmniLiveInLogo size="lg" showSubtitle />

            <div className="mt-1">
              <h2 className="text-3xl font-extrabold leading-tight text-white">
                {headline}
                <br />
                <span className="bg-gradient-to-r from-cyan via-purple-400 to-accent bg-clip-text text-transparent">
                  {subline}
                </span>
              </h2>
              <p className="text-sm text-muted mt-2 max-w-xs">
                Instant 1-on-1 random text and WebRTC video chats for verified adults (18+).
              </p>
            </div>

            <div className="space-y-4 mt-2">
              {[
                {
                  icon: <Video className="w-5 h-5 text-purple-300" />,
                  title: 'Random Video Chat',
                  desc: 'Meet new adults instantly worldwide',
                },
                {
                  icon: <ShieldCheck className="w-5 h-5 text-cyan" />,
                  title: 'Safe & Private',
                  desc: 'Report, block & disconnect anytime',
                },
                {
                  icon: <Zap className="w-5 h-5 text-orange" />,
                  title: 'Fast & Free',
                  desc: 'Unlimited random chat, always free',
                },
              ].map((item) => (
                <div key={item.title} className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-primary/15 border border-primary/35 flex items-center justify-center shrink-0">
                    {item.icon}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">{item.title}</p>
                    <p className="text-xs text-muted">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Center auth glass card */}
          <div className="lg:col-span-5 flex justify-center">
            <div className="w-full max-w-md glass-card-purple rounded-3xl p-6 sm:p-8 border border-purple-500/40">
              {children}
            </div>
          </div>

          {/* Right decorative abstract video tile preview */}
          <div className="hidden lg:flex lg:col-span-3 flex-col gap-5 items-center justify-center">
            <div className="w-48 h-44 rounded-3xl glass-card-blue p-3.5 rotate-3 animate-float-slow flex flex-col justify-between border border-cyan/35">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/40 text-[11px] font-medium text-emerald-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  WebRTC P2P
                </span>
              </div>
              <div className="w-16 h-16 rounded-full bg-gradient-to-br from-cyan/40 to-primary/40 border border-white/20 mx-auto flex items-center justify-center">
                <Video className="w-7 h-7 text-white" />
              </div>
              <p className="text-[11px] text-center text-muted">Direct browser-to-browser video</p>
            </div>

            <div className="w-48 h-40 rounded-3xl glass-card-purple p-3.5 -rotate-3 flex flex-col justify-between border border-accent/35">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/40 text-[11px] font-medium text-pink-300">
                  <ShieldCheck className="w-3 h-3" />
                  18+ Adults
                </span>
              </div>
              <p className="text-sm font-semibold text-center text-white">
                Ephemeral Text Chat
              </p>
              <p className="text-[11px] text-center text-muted">
                Private rooms • Instant Next & Block
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
