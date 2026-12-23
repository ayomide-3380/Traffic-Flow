import { createContext, useContext } from 'react'
import type { ApiUser, MapStyle } from '../lib/api'

export type IncidentType = 'Accident' | 'Construction' | 'Congestion' | 'Breakdown'
export type Severity = 'SEVERE' | 'MODERATE' | 'LOW'
export type ReportStatus = 'Active' | 'Monitoring' | 'Resolved'
export type MapStyleOption = MapStyle

export interface AppStateContextType {
  user: ApiUser | null
  mapStyle: MapStyleOption
  setUser: (user: ApiUser | null) => void
  clearUser: () => void
  setMapStyle: (style: MapStyleOption) => void
}

export const AppStateContext = createContext<AppStateContextType>({
  user: null,
  mapStyle: 'Vector Terrain',
  setUser: () => {},
  clearUser: () => {},
  setMapStyle: () => {},
})

export const useAppState = () => useContext(AppStateContext)
