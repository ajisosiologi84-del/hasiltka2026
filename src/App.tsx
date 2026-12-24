import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { LogOut, RefreshCw, ShieldAlert } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginView } from './components/LoginView';
import { SchoolCrest } from './components/SchoolCrest';
import { StaffDashboard } from './components/StaffDashboard';
import { StudentPortal } from './components/StudentPortal';
import { auth, googleProvider } from './lib/firebase';
import { ensureUserProfile } from './lib/firestoreService';
import type { UserProfile, UserRole } from './types/tka';

interface PendingLoginIntent {
  role: UserRole;
  nisn?: string;
  nomorPeserta?: string;
}

function AppContent() {
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  // Shared Guru Bearer token kept strictly in JS/React memory (never localStorage/sessionStorage)
  const [sharedGuruToken, setSharedGuruToken] = useState<string | null>(null);
  const [sharedGuruProfile, setSharedGuruProfile] = useState<UserProfile | null>(null);

  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [studentPrefill, setStudentPrefill] = useState<{
    nisn: string;
    nomorPeserta: string;
  } | null>(null);
  const [roleNotice, setRoleNotice] = useState<string | null>(null);
  const [pendingIntent, setPendingIntent] = useState<PendingLoginIntent | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setProfile(null);
        setRoleNotice(null);
        setAuthReady(true);
        return;
      }

      try {
        const userProfile = await ensureUserProfile(user);
        setProfile(userProfile);

        // Read any intent saved before signInWithPopup
        const rawIntent = sessionStorage.getItem('tka_login_intent');
        if (rawIntent) {
          sessionStorage.removeItem('tka_login_intent');
          try {
            const parsed = JSON.parse(rawIntent) as PendingLoginIntent;
            if (parsed.role === 'admin' && userProfile.role !== 'admin') {
              setRoleNotice(
                `Akun ${userProfile.email} tidak memiliki hak akses Admin. Jika Anda adalah siswa atau guru, silakan masuk sesuai peran Anda.`
              );
            } else if (
              parsed.role === 'guru' &&
              userProfile.role !== 'guru' &&
              userProfile.role !== 'admin'
            ) {
              setRoleNotice(
                `Email ${userProfile.email} belum terdaftar sebagai Guru pada sistem SMA Negeri 2 Pasuruan. Anda dapat menggunakan akun Guru bersama tanpa email pada tab Guru.`
              );
            } else {
              setRoleNotice(null);
            }

            if (parsed.nisn || parsed.nomorPeserta) {
              setStudentPrefill({
                nisn: parsed.nisn || '',
                nomorPeserta: parsed.nomorPeserta || '',
              });
            }
          } catch {
            // ignore malformed session storage
          }
        }
      } catch (err) {
        setLoginError(
          err instanceof Error
            ? err.message
            : 'Gagal memuat profil pengguna dari database.'
        );
      } finally {
        setAuthReady(true);
        setLoginLoading(false);
        setPendingIntent(null);
      }
    });

    return unsubscribe;
  }, []);

  const handleGoogleLogin = async (
    selectedRole: UserRole,
    prefillNisn?: string,
    prefillNoPes?: string
  ) => {
    setLoginError(null);
    setRoleNotice(null);
    setLoginLoading(true);
    const intent: PendingLoginIntent = {
      role: selectedRole,
      nisn: prefillNisn,
      nomorPeserta: prefillNoPes,
    };
    setPendingIntent(intent);
    sessionStorage.setItem('tka_login_intent', JSON.stringify(intent));

    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      sessionStorage.removeItem('tka_login_intent');
      setPendingIntent(null);
      setLoginLoading(false);
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('popup-closed-by-user') || msg.includes('cancelled-popup-request')) {
        setLoginError('Jendela login Google ditutup sebelum selesai.');
      } else {
        setLoginError('Gagal melakukan login dengan Google. Silakan coba kembali.');
      }
    }
  };

  const handleSharedGuruLogin = (token: string, guruProf: UserProfile) => {
    setLoginError(null);
    setRoleNotice(null);
    setSharedGuruToken(token);
    setSharedGuruProfile(guruProf);
  };

  const handleLogout = async () => {
    setStudentPrefill(null);
    setRoleNotice(null);
    setLoginError(null);
    sessionStorage.removeItem('tka_login_intent');

    if (sharedGuruToken) {
      setSharedGuruToken(null);
      setSharedGuruProfile(null);
      try {
        await fetch('/api/guru/logout', { method: 'POST' });
      } catch {
        // ignore network errors during logout cleanup
      }
      return;
    }

    await signOut(auth);
  };

  // Shared Guru session (in-memory Bearer token, no Google email required)
  if (sharedGuruToken && sharedGuruProfile) {
    return (
      <StaffDashboard
        profile={sharedGuruProfile}
        sharedGuruToken={sharedGuruToken}
        onLogout={handleLogout}
      />
    );
  }

  if (!authReady || (pendingIntent && !profile && loginLoading)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F8FB] p-6">
        <div className="text-center space-y-3">
          <SchoolCrest className="w-12 h-12 mx-auto" />
          <div className="flex items-center justify-center gap-2 text-sm text-slate-600">
            <RefreshCw className="w-4 h-4 animate-spin text-[#0F2744]" />
            <span>Menyiapkan Portal DKHTKA 2026...</span>
          </div>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <LoginView
        onGoogleLogin={handleGoogleLogin}
        onSharedGuruLogin={handleSharedGuruLogin}
        isLoading={loginLoading}
        errorMessage={loginError}
      />
    );
  }

  // If user specifically attempted Admin or Guru tab without permission, show clear gate
  if (roleNotice && profile.role === 'siswa') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F8FB] p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-7 space-y-5">
          <div className="flex items-center gap-3 text-amber-800">
            <ShieldAlert className="w-6 h-6 shrink-0" />
            <h1 className="text-lg font-bold text-slate-900">Akses Tidak Diizinkan</h1>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">{roleNotice}</p>
          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setRoleNotice(null)}
              className="flex-1 py-2.5 px-4 bg-[#0F2744] hover:bg-[#1E3A5F] text-white text-xs font-semibold rounded-lg transition-colors"
            >
              Lanjut sebagai Siswa
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium rounded-lg transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Ganti Akun</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (profile.role === 'guru' || profile.role === 'admin') {
    return <StaffDashboard profile={profile} onLogout={handleLogout} />;
  }

  return (
    <StudentPortal
      profile={profile}
      initialPrefill={studentPrefill}
      onProfileUpdated={(updated) => setProfile(updated)}
      onLogout={handleLogout}
    />
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
