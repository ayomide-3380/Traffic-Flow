import { useEffect, useRef, useState } from 'react'
import {
  acquireSocket,
  getLastViewerCount,
  getSharedSocket,
  releaseSocket,
  type ServerToClientEvents,
} from '../lib/socket'

export type RealtimeStatus = 'connected' | 'reconnecting'

export type RealtimeEventHandlers = Partial<ServerToClientEvents>

export interface UseRealtimeResult {
  status: RealtimeStatus
  viewerCount: number | null
}

export function useRealtime(
  handlers: RealtimeEventHandlers = {},
): UseRealtimeResult {
  const handlersRef = useRef<RealtimeEventHandlers>(handlers)
  const [status, setStatus] = useState<RealtimeStatus>(() =>
    getSharedSocket().connected ? 'connected' : 'reconnecting',
  )
  const [viewerCount, setViewerCount] = useState<number | null>(() =>
    getLastViewerCount(),
  )

  useEffect(() => {
    handlersRef.current = handlers
  })

  useEffect(() => {
    const socket = acquireSocket()

    const handleConnect = () => {
      setStatus('connected')
    }

    const handleDisconnect = () => {
      setStatus('reconnecting')
    }

    const handleConnectError = () => {
      setStatus('reconnecting')
    }

    const onReportCreated: ServerToClientEvents['report:created'] = payload => {
      handlersRef.current['report:created']?.(payload)
    }

    const onReportUpdated: ServerToClientEvents['report:updated'] = payload => {
      handlersRef.current['report:updated']?.(payload)
    }

    const onCommentCreated: ServerToClientEvents['comment:created'] = payload => {
      handlersRef.current['comment:created']?.(payload)
    }

    const onPresenceCount: ServerToClientEvents['presence:count'] = payload => {
      setViewerCount(payload.count)
      handlersRef.current['presence:count']?.(payload)
    }

    socket.on('connect', handleConnect)
    socket.on('disconnect', handleDisconnect)
    socket.on('connect_error', handleConnectError)
    socket.on('report:created', onReportCreated)
    socket.on('report:updated', onReportUpdated)
    socket.on('comment:created', onCommentCreated)
    socket.on('presence:count', onPresenceCount)

    return () => {
      socket.off('connect', handleConnect)
      socket.off('disconnect', handleDisconnect)
      socket.off('connect_error', handleConnectError)
      socket.off('report:created', onReportCreated)
      socket.off('report:updated', onReportUpdated)
      socket.off('comment:created', onCommentCreated)
      socket.off('presence:count', onPresenceCount)
      releaseSocket()
    }
  }, [])

  return { status, viewerCount }
}
