import { Car, Wrench, Waves, AlertOctagon } from 'lucide-react'
import type { ElementType } from 'react'
import type { IncidentType, Severity, ReportStatus } from '../context/appState'

export const TYPE_CONFIG: Record<IncidentType, { Icon: ElementType; color: string }> = {
  Accident:     { Icon: Car,          color: '#EF4444' },
  Construction: { Icon: Wrench,       color: '#F97316' },
  Congestion:   { Icon: AlertOctagon, color: '#EAB308' },
  Breakdown:    { Icon: Waves,        color: '#2563EB' },
}

export const SEVERITY_STYLES: Record<Severity, { label: string; color: string; bg: string }> = {
  SEVERE:   { label: 'SEVERE',   color: '#EF4444', bg: '#EF44441a' },
  MODERATE: { label: 'MODERATE', color: '#F97316', bg: '#F973161a' },
  LOW:      { label: 'LOW',      color: '#22C55E', bg: '#22C55E1a' },
}

export const STATUS_STYLES: Record<ReportStatus, { color: string; bg: string }> = {
  Active:     { color: '#EF4444', bg: '#EF44441a' },
  Monitoring: { color: '#EAB308', bg: '#EAB3081a' },
  Resolved:   { color: '#22C55E', bg: '#22C55E1a' },
}

export const IMPACT_BY_SEVERITY: Record<Severity, { label: 'High Impact' | 'Medium Impact' | 'Low Impact'; color: string; bg: string }> = {
  SEVERE:   { label: 'High Impact',   color: '#EF4444', bg: '#EF44441a' },
  MODERATE: { label: 'Medium Impact', color: '#F97316', bg: '#F973161a' },
  LOW:      { label: 'Low Impact',    color: '#22C55E', bg: '#22C55E1a' },
}
