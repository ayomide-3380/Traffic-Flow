import { useCallback, useEffect, useState, type ReactNode } from 'react'
import {
  clearAuth,
  getMe,
  getStoredUser,
  getToken,
  setStoredUser,
  type ApiUser,
  type MapStyle,
} from '../lib/api'
import { AppStateContext, type MapStyleOption } from './appState'

const MAP_STYLE_KEY = 'trafficflow_map_style_v1'

function normalizeMapStyle(value: string | null | undefined): MapStyleOption {
  if (value === 'Satellite' || value === 'Standard' || value === 'Vector Terrain') {
    return value
  }
  return 'Vector Terrain'
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<ApiUser | null>(() => {
    if (!getToken()) return null
    return getStoredUser()
  })

  const [mapStyle, setMapStyleState] = useState<MapStyleOption>(() => {
    if (getToken()) {
      const stored = getStoredUser()
      if (stored?.mapStyle) return normalizeMapStyle(stored.mapStyle)
    }
    try {
      return normalizeMapStyle(localStorage.getItem(MAP_STYLE_KEY))
    } catch {
      return 'Vector Terrain'
    }
  })

  useEffect(() => {
    if (!getToken()) return
    let cancelled = false

    getMe()
      .then(freshUser => {
        if (cancelled) return
        setStoredUser(freshUser)
        setUserState(freshUser)
        setMapStyleState(normalizeMapStyle(freshUser.mapStyle))
      })
      .catch(() => {
        if (cancelled) return
        if (!getToken()) {
          setUserState(null)
        }
      })

    return () => {
      cancelled = true
    }
  }, [])

  const setUser = useCallback((nextUser: ApiUser | null) => {
    setUserState(nextUser)
    if (nextUser) {
      setStoredUser(nextUser)
      setMapStyleState(normalizeMapStyle(nextUser.mapStyle))
    }
  }, [])

  const clearUser = useCallback(() => {
    clearAuth()
    setUserState(null)
  }, [])

  const setMapStyle = useCallback((nextStyle: MapStyle) => {
    setMapStyleState(nextStyle)
    try {
      localStorage.setItem(MAP_STYLE_KEY, nextStyle)
    } catch {
      // ignore storage errors
    }
  }, [])

  return (
    <AppStateContext.Provider
      value={{
        user,
        mapStyle,
        setUser,
        clearUser,
        setMapStyle,
      }}
    >
      {children}
    </AppStateContext.Provider>
  )
}
