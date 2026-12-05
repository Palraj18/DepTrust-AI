import { createContext } from 'react';

export const ThemeContext = createContext(null);
export const ScanSessionContext = createContext(null);
export const AuthContext = createContext(null);
export const ToastContext = createContext({ notify: () => {} });
