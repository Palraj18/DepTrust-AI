import { useContext } from 'react';
import { ToastContext } from '@/context/contextStore';

export function useToast() {
  return useContext(ToastContext);
}
