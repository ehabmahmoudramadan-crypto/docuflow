import { useEffect, useState } from 'react';

export type ToastKind = 'info' | 'success' | 'error';
export interface ToastMsg { id: number; title: string; body?: string; kind: ToastKind }

type Listener = (t: ToastMsg) => void;
const listeners = new Set<Listener>();
let seq = 1;

export function toast(title: string, body?: string, kind: ToastKind = 'info') {
  const t: ToastMsg = { id: seq++, title, body, kind };
  listeners.forEach((l) => l(t));
}

toast.success = (title: string, body?: string) => toast(title, body, 'success');
toast.error = (title: string, body?: string) => toast(title, body, 'error');

export function useToasts() {
  const [items, setItems] = useState<ToastMsg[]>([]);
  useEffect(() => {
    const l: Listener = (t) => {
      setItems((prev) => [...prev, t]);
      setTimeout(() => setItems((prev) => prev.filter((x) => x.id !== t.id)), 4200);
    };
    listeners.add(l);
    return () => { listeners.delete(l); };
  }, []);
  const dismiss = (id: number) => setItems((prev) => prev.filter((x) => x.id !== id));
  return { items, dismiss };
}
