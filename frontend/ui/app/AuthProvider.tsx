'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import AuthDialog from './AuthDialog';
import { useAuthState } from './useAuth';

type AuthContextValue = ReturnType<typeof useAuthState> & {
  openAuthDialog: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const auth = useAuthState();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  return (
    <AuthContext.Provider value={{ ...auth, openAuthDialog: () => setIsDialogOpen(true) }}>
      {children}
      {isDialogOpen && (
        <AuthDialog onClose={() => setIsDialogOpen(false)} onLogin={auth.login} onRegister={auth.register} />
      )}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
