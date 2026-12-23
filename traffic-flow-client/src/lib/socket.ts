import { io, type Socket } from 'socket.io-client'
import type { ApiComment, ApiReport, ReportStatus } from './api'

export interface ReportUpdatedEvent {
  id: string
  upvotes: number
  status: ReportStatus
  delay: string
  verified: number
}

export interface ReportDeletedEvent {
  ids: string[]
}

export interface CommentCreatedEvent extends ApiComment {
  reportId: string
  commentCount: number
}

export interface PresenceCountEvent {
  count: number
}

export interface ServerToClientEvents {
  'report:created': (payload: ApiReport) => void
  'report:updated': (payload: ReportUpdatedEvent) => void
  'report:deleted': (payload: ReportDeletedEvent) => void
  'comment:created': (payload: CommentCreatedEvent) => void
  'presence:count': (payload: PresenceCountEvent) => void
}

export type AppSocket = Socket<ServerToClientEvents, Record<string, never>>

const SOCKET_URL = (
  import.meta.env.VITE_SOCKET_URL || 'http://localhost:3000'
).replace(/\/+$/, '')

let sharedSocket: AppSocket | null = null
let activeSubscribers = 0
let disconnectTimer: number | null = null
let cachedViewerCount: number | null = null

function createSharedSocket(): AppSocket {
  const socket: AppSocket = io(SOCKET_URL, {
    autoConnect: false,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    withCredentials: true,
  })

  socket.on('presence:count', payload => {
    cachedViewerCount = payload.count
  })

  return socket
}

export function getSharedSocket(): AppSocket {
  if (!sharedSocket) {
    sharedSocket = createSharedSocket()
  }
  return sharedSocket
}

export function getLastViewerCount(): number | null {
  return cachedViewerCount
}

export function acquireSocket(): AppSocket {
  const socket = getSharedSocket()
  activeSubscribers += 1

  if (disconnectTimer !== null) {
    window.clearTimeout(disconnectTimer)
    disconnectTimer = null
  }

  if (!socket.connected) {
    socket.connect()
  }

  return socket
}

export function releaseSocket(): void {
  activeSubscribers = Math.max(0, activeSubscribers - 1)

  if (activeSubscribers === 0 && sharedSocket && disconnectTimer === null) {
    // Grace delay prevents churn during React StrictMode double-mounts and page switches.
    disconnectTimer = window.setTimeout(() => {
      disconnectTimer = null
      if (activeSubscribers === 0 && sharedSocket?.connected) {
        sharedSocket.disconnect()
      }
    }, 250)
  }
}
