import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Camera, Globe, RefreshCw, Shuffle, Users, Video, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { useSocket } from '../../context/SocketContext';
import { useAppDispatch, useAppSelector } from '../../redux/store';
import { setMatchConfig, setMatchTimeout, setUpgradeModalOpen } from '../../redux/chatSlice';
import { useCheckEligibilityMutation } from '../../redux/api';
import type { ChatMode, MatchPreference } from '../../types';

export default function SearchingPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { joinMatch, cancelMatch } = useSocket();
  const [checkEligibility] = useCheckEligibilityMutation();

  const status = useAppSelector((s) => s.chat.status);
  const onlineUsers = useAppSelector((s) => s.chat.onlineUsers);
  const entitlements = useAppSelector((s) => s.auth.entitlements);
  const errorMessage = useAppSelector((s) => s.chat.errorMessage);
  const user = useAppSelector((s) => s.auth.user);

  const mode = (params.get('mode') === 'text' ? 'text' : 'video') as ChatMode;
  const preference = (
    ['random', 'only_girls', 'only_boys'].includes(params.get('preference') || '')
      ? params.get('preference')
      : 'random'
  ) as MatchPreference;
  const countryParam = params.get('country') || '';
  const interestsParam = (params.get('interests') || '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 5);

  const [cameraReady, setCameraReady] = useState(mode === 'text');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [started, setStarted] = useState(false);

  const previewRef = useRef<HTMLVideoElement | null>(null);
  const previewStreamRef = useRef<MediaStream | null>(null);

  const stopPreview = () => {
    if (previewStreamRef.current) {
      previewStreamRef.current.getTracks().forEach((t) => t.stop());
      previewStreamRef.current = null;
    }
  };

  // Obtain camera/mic preview for video mode before joining queue
  useEffect(() => {
    if (mode !== 'video') return;
    let active = true;
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 } }, audio: true })
      .then((stream) => {
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        previewStreamRef.current = stream;
        if (previewRef.current) previewRef.current.srcObject = stream;
        setCameraReady(true);
        setCameraError(null);
      })
      .catch((err) => {
        const e = err as DOMException;
        if (e.name === 'NotAllowedError') {
          setCameraError('Camera/microphone permission denied. Allow access or switch to Text Chat.');
        } else {
          setCameraError('No camera/microphone detected. You can switch to Text Chat instead.');
        }
        setCameraReady(false);
      });
    return () => {
      active = false;
      stopPreview();
    };
  }, [mode]);

  const startSearch = async (targetPref: MatchPreference = preference, targetMode: ChatMode = mode) => {
    dispatch(setMatchConfig({ mode: targetMode, preference: targetPref }));
    try {
      const check = await checkEligibility({ mode: targetMode, preference: targetPref }).unwrap();
      if (!check.data.allowed) {
        dispatch(setUpgradeModalOpen(true));
        navigate('/dashboard');
        return;
      }
      setElapsed(0);
      setStarted(true);
      joinMatch({
        mode: targetMode,
        preference: targetPref,
        language: user?.language,
        country: countryParam || user?.country,
      });
    } catch {
      toast.error('Could not check matchmaking eligibility.');
    }
  };

  useEffect(() => {
    if (cameraReady && !started) {
      void startSearch();
    }
  }, [cameraReady]); // eslint-disable-line react-hooks/exhaustive-deps

  // Track elapsed searching time & timeout state
  useEffect(() => {
    if (status !== 'searching') return;
    const timer = setInterval(() => {
      setElapsed((prev) => {
        if (prev + 1 >= 45) {
          cancelMatch();
          dispatch(setMatchTimeout());
          return 45;
        }
        return prev + 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [status, cancelMatch, dispatch]);

  const handleCancel = () => {
    cancelMatch();
    stopPreview();
    navigate('/dashboard');
  };

  const prefLabel =
    preference === 'only_girls'
      ? 'Only Girls ♀'
      : preference === 'only_boys'
        ? 'Only Boys ♂'
        : 'Random Chat';

  return (
    <div className="min-h-[calc(100dvh-3.5rem)] sm:min-h-[calc(100dvh-4rem)] flex items-center justify-center p-4 pb-safe">
      <div className="glass-card-purple rounded-3xl w-full max-w-lg p-6 sm:p-8 text-center">
        {/* Badges */}
        <div className="flex flex-wrap items-center justify-center gap-2 mb-6">
          <span className="px-3 py-1 rounded-full bg-primary/20 border border-primary/40 text-xs font-semibold text-purple-200">
            {prefLabel}
          </span>
          <span className="px-3 py-1 rounded-full bg-cyan/15 border border-cyan/40 text-xs font-semibold text-cyan capitalize">
            {mode} mode
          </span>
          {countryParam && (
            <span className="px-3 py-1 rounded-full bg-white/10 border border-white/20 text-xs font-semibold text-white">
              {countryParam}
            </span>
          )}
          <span className="px-3 py-1 rounded-full bg-success/10 border border-success/30 text-xs font-semibold text-success inline-flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" /> {onlineUsers} online
          </span>
        </div>
        {interestsParam.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-1.5 -mt-3 mb-5">
            {interestsParam.map((tag) => (
              <span
                key={tag}
                className="px-2.5 py-0.5 rounded-full bg-accent/15 border border-accent/40 text-[11px] font-semibold text-pink-200"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        {/* Camera preview for video mode */}
        {mode === 'video' && (
          <div className="mb-6">
            {cameraError ? (
              <div className="rounded-2xl bg-danger/10 border border-danger/40 p-4 text-xs text-red-200 space-y-3">
                <p>{cameraError}</p>
                <button
                  onClick={() => navigate(`/searching?mode=text&preference=${preference}`)}
                  className="btn-blue-gradient py-2 text-xs"
                >
                  Switch to Text Chat
                </button>
              </div>
            ) : (
              <div className="relative mx-auto w-56 h-36 rounded-2xl overflow-hidden border border-cyan/40 bg-black">
                <video
                  ref={previewRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover scale-x-[-1]"
                />
                <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-black/60 text-[10px] text-white inline-flex items-center gap-1">
                  <Camera className="w-3 h-3 text-cyan" /> Preview
                </span>
              </div>
            )}
          </div>
        )}

        {/* Animated Radar */}
        {status === 'timeout' ? (
          <div className="space-y-3 py-4">
            <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/15 flex items-center justify-center mx-auto text-muted">
              <Globe className="w-8 h-8" />
            </div>
            <h1 className="text-xl font-extrabold text-white">No Eligible Partner Available</h1>
            <p className="text-sm text-muted">
              We never use fake users or bots. No trial credit was deducted while searching.
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5 pt-3">
              <button onClick={() => startSearch()} className="btn-blue-gradient flex-1">
                <RefreshCw className="w-4 h-4" /> Retry
              </button>
              {preference !== 'random' && (
                <button
                  onClick={() => navigate(`/searching?mode=${mode}&preference=random`)}
                  className="btn-primary-gradient flex-1"
                >
                  <Shuffle className="w-4 h-4" /> Switch to Random
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="relative w-32 h-32 mx-auto my-4 flex items-center justify-center">
              <span className="absolute inset-0 rounded-full border-2 border-cyan/40 animate-radar-ping" />
              <span
                className="absolute inset-3 rounded-full border border-accent/40 animate-radar-ping"
                style={{ animationDelay: '0.8s' }}
              />
              <div className="w-20 h-20 rounded-full bg-gradient-to-br from-primary via-accent to-cyan p-[2px] shadow-neon-blue">
                <div className="w-full h-full rounded-full bg-[#090d24] flex items-center justify-center">
                  {mode === 'video' ? (
                    <Video className="w-8 h-8 text-cyan" />
                  ) : (
                    <Globe className="w-8 h-8 text-cyan animate-spin" style={{ animationDuration: '8s' }} />
                  )}
                </div>
              </div>
            </div>

            <h1 className="text-2xl font-extrabold text-white mt-4">
              Finding a compatible partner...
            </h1>
            <p className="text-xs text-muted mt-1.5">
              Searching for {elapsed}s •{' '}
              {preference === 'random'
                ? 'Random chat is 100% free'
                : entitlements?.isPremium
                  ? 'Premium unlimited filter active'
                  : `${entitlements?.trial.message ?? '2 of 2 free matches remaining'} (deducted only on match)`}
            </p>
            {errorMessage && (
              <p className="text-xs text-danger mt-2">{errorMessage}</p>
            )}
          </>
        )}

        <div className="mt-7 flex gap-3 justify-center">
          <button onClick={handleCancel} className="btn-glass px-6">
            <X className="w-4 h-4" /> Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
