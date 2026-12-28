import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { GOOGLE_CLIENT_ID } from '../constants';
import { useGetAuthConfigQuery, useGoogleLoginMutation } from '../redux/api';
import { useAppDispatch } from '../redux/store';
import { setCredentials } from '../redux/authSlice';
import { getErrorMessage } from '../utils/format';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
            auto_select?: boolean;
            cancel_on_tap_outside?: boolean;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              type?: 'standard' | 'icon';
              theme?: 'outline' | 'filled_blue' | 'filled_black';
              size?: 'large' | 'medium' | 'small';
              text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
              shape?: 'rectangular' | 'pill' | 'circle' | 'square';
              width?: number;
              logo_alignment?: 'left' | 'center';
            }
          ) => void;
          cancel?: () => void;
        };
      };
    };
  }
}

const GIS_SRC = 'https://accounts.google.com/gsi/client';

function loadGoogleScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.google?.accounts?.id) {
      resolve(true);
      return;
    }
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${GIS_SRC}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.google?.accounts?.id)), {
        once: true,
      });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = GIS_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(Boolean(window.google?.accounts?.id));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
}

interface GoogleSignInButtonProps {
  mode?: 'signin' | 'signup';
  redirectTo?: string;
}

export function GoogleSignInButton({
  mode = 'signin',
  redirectTo,
}: GoogleSignInButtonProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [scriptFailed, setScriptFailed] = useState(false);
  const { data: authConfig } = useGetAuthConfigQuery();
  const [googleLogin, { isLoading }] = useGoogleLoginMutation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const clientId = GOOGLE_CLIENT_ID || authConfig?.data.googleClientId || '';

  useEffect(() => {
    if (!clientId || !containerRef.current) return;
    let active = true;

    void loadGoogleScript().then((loaded) => {
      if (!active || !containerRef.current) return;
      if (!loaded || !window.google?.accounts?.id) {
        setScriptFailed(true);
        return;
      }

      setScriptFailed(false);
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async (response) => {
          if (!response.credential) {
            toast.error('Google sign-in did not return a credential.');
            return;
          }
          try {
            const res = await googleLogin({
              idToken: response.credential,
              rememberMe: true,
            }).unwrap();
            dispatch(setCredentials(res.data));
            toast.success(
              `Welcome, ${res.data.user.fullName.split(' ')[0]}!`
            );
            if (!res.data.user.isProfileComplete) {
              navigate('/profile-setup', { replace: true });
            } else {
              navigate(redirectTo || '/dashboard', { replace: true });
            }
          } catch (err) {
            toast.error(getErrorMessage(err, 'Google sign-in failed'));
          }
        },
        cancel_on_tap_outside: true,
      });

      containerRef.current.innerHTML = '';
      const width = Math.min(Math.max(containerRef.current.offsetWidth || 320, 220), 400);
      window.google.accounts.id.renderButton(containerRef.current, {
        type: 'standard',
        theme: 'filled_black',
        size: 'large',
        text: mode === 'signup' ? 'signup_with' : 'continue_with',
        shape: 'pill',
        width,
        logo_alignment: 'left',
      });
    });

    return () => {
      active = false;
    };
  }, [clientId, mode, redirectTo, googleLogin, dispatch, navigate]);

  if (!clientId) {
    return (
      <button
        type="button"
        onClick={() =>
          toast('Set GOOGLE_CLIENT_ID in backend/.env & VITE_GOOGLE_CLIENT_ID in frontend/.env.')
        }
        className="btn-glass w-full py-2.5 text-sm"
      >
        <span className="font-bold text-cyan">G</span>
        Continue with Google
      </button>
    );
  }

  return (
    <div className="w-full space-y-2">
      <div
        ref={containerRef}
        className={`w-full flex justify-center min-h-[44px] ${
          isLoading ? 'opacity-60 pointer-events-none' : ''
        }`}
      />
      {isLoading && (
        <p className="text-center text-xs text-cyan">Signing in with Google...</p>
      )}
      {scriptFailed && (
        <p className="text-center text-xs text-amber-300">
          Google Sign-In script was blocked by your browser or network. Disable blockers and refresh.
        </p>
      )}
    </div>
  );
}
