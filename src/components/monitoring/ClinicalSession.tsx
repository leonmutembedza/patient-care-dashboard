import { createContext, useContext, useState, type ReactNode, type Dispatch, type SetStateAction } from 'react';
import { cloneInitialPatients, type Patient } from '@/lib/clinical';
const ClinicalContext = createContext<{ patients: Patient[]; setPatients: Dispatch<SetStateAction<Patient[]>> } | null>(null);
export function ClinicalSession({ children }: { children: ReactNode }) {
  const [patients, setPatients] = useState(cloneInitialPatients);
  return <ClinicalContext.Provider value={{ patients, setPatients }}>{children}</ClinicalContext.Provider>;
}
export function useClinicalSession() { const session = useContext(ClinicalContext); if (!session) throw new Error('Clinical session unavailable'); return session; }
