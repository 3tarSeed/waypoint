import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { NOW, seedReports } from '../data/sample';
import type { AgeBracket, Membership, Report } from '../domain/types';

const ME = 'me';

type NewReport = Omit<Report, 'userId' | 'at' | 'trusted'>;

type AppStateValue = {
  zip: string;
  setZip(zip: string): void;
  bracket: AgeBracket;
  setBracket(b: AgeBracket): void;
  held: Membership[];
  toggleMembership(m: Membership): void;
  reports: Report[];
  addReport(r: NewReport): string;
  undoReport(key: string): void;
  now: string;
};

const Ctx = createContext<AppStateValue | null>(null);

export function AppStateProvider({ children, now = NOW }: { children: React.ReactNode; now?: string }) {
  const [zip, setZip] = useState('20854');
  const [bracket, setBracket] = useState<AgeBracket>('65+');
  const [held, setHeld] = useState<Membership[]>([]);
  const [reports, setReports] = useState<Report[]>(seedReports);
  const undoStack = useRef(new Map<string, Report[]>());
  const seq = useRef(0);

  const addReport = useCallback(
    (r: NewReport) => {
      seq.current += 1;
      const key = `report-${seq.current}`;
      const at = new Date(now).toISOString();
      setReports((prev) => {
        undoStack.current.set(key, prev);
        // Keep full history: a changed report is a new event; latest-wins counting happens in the domain rules.
        return [...prev, { ...r, userId: ME, at: new Date(new Date(at).getTime() - 100000 + seq.current).toISOString(), trusted: false }];
      });
      return key;
    },
    [now],
  );

  const undoReport = useCallback((key: string) => {
    const prev = undoStack.current.get(key);
    if (!prev) return;
    undoStack.current.delete(key);
    setReports(prev);
  }, []);

  const toggleMembership = useCallback(
    (m: Membership) => setHeld((h) => (h.includes(m) ? h.filter((x) => x !== m) : [...h, m])),
    [],
  );

  const value = useMemo(
    () => ({ zip, setZip, bracket, setBracket, held, toggleMembership, reports, addReport, undoReport, now }),
    [zip, bracket, held, toggleMembership, reports, addReport, undoReport, now],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppState(): AppStateValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAppState must be used inside AppStateProvider');
  return v;
}
