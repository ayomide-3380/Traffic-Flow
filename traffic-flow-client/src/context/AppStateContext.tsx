import { useState, useEffect, useCallback, type ReactNode } from 'react'
import {
  AppStateContext,
  INITIAL_REPORTS,
  INITIAL_COMMENTS,
  INITIAL_NOTIFICATIONS,
  INITIAL_PROFILE,
  type IncidentReport,
  type CommentItem,
  type AppNotification,
  type UserProfile,
  type IncidentType,
  type Severity,
  type ReportStatus,
} from './appState'

const PROFILE_KEY = 'trafficflow_profile_v1'

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [reports, setReports] = useState<IncidentReport[]>(INITIAL_REPORTS)
  const [comments, setComments] = useState<Record<number, CommentItem[]>>(INITIAL_COMMENTS)
  const [notifications, setNotifications] = useState<AppNotification[]>(INITIAL_NOTIFICATIONS)
  const [profile, setProfile] = useState<UserProfile>(() => {
    try {
      const saved = localStorage.getItem(PROFILE_KEY)
      if (saved) {
        return { ...INITIAL_PROFILE, ...JSON.parse(saved) }
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_PROFILE
  })

  useEffect(() => {
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile))
    } catch {
      // ignore storage errors
    }
  }, [profile])

  function addReport(input: {
    type: IncidentType
    location: string
    desc: string
    severity: Severity
  }) {
    const newId = Date.now()
    const delayBySeverity: Record<Severity, string> = {
      SEVERE: '+35 min',
      MODERATE: '+15 min',
      LOW: '+5 min',
    }
    const newReport: IncidentReport = {
      id: newId,
      type: input.type,
      verified: 1,
      time: 'Just now',
      duration: 'Ongoing',
      title: input.location.trim(),
      location: input.location.trim(),
      desc: input.desc.trim(),
      affectedRoutes: [input.location.trim().split(',')[0] || 'Local Corridor'],
      upvotes: 1,
      userVote: 1,
      severity: input.severity,
      status: 'Active',
      delay: delayBySeverity[input.severity],
      userSubmitted: true,
    }
    setReports(prev => [newReport, ...prev])
    setComments(prev => ({ ...prev, [newId]: [] }))
    setNotifications(prev => [
      {
        id: newId,
        title: `New ${input.type} Report`,
        detail: `${input.location.trim()} — ${input.desc.trim()}`,
        time: 'Just now',
        read: false,
        route: '/community',
      },
      ...prev,
    ])
  }

  function voteReport(id: number, direction: 1 | -1) {
    setReports(prev =>
      prev.map(r => {
        if (r.id !== id) return r
        const nextVote: 1 | -1 | 0 = r.userVote === direction ? 0 : direction
        const delta = nextVote - r.userVote
        return {
          ...r,
          userVote: nextVote,
          upvotes: Math.max(0, r.upvotes + delta),
        }
      })
    )
  }

  function updateReportStatus(id: number, status: ReportStatus) {
    setReports(prev =>
      prev.map(r =>
        r.id === id
          ? {
              ...r,
              status,
              delay: status === 'Resolved' ? 'Cleared' : r.delay === 'Cleared' ? '+10 min' : r.delay,
            }
          : r
      )
    )
  }

  function addComment(reportId: number, text: string) {
    const trimmed = text.trim()
    if (!trimmed) return
    const newComment: CommentItem = {
      id: Date.now(),
      author: profile.name || 'You',
      avatar: profile.avatar,
      text: trimmed,
      time: 'Just now',
    }
    setComments(prev => ({
      ...prev,
      [reportId]: [...(prev[reportId] ?? []), newComment],
    }))
  }

  function markAllNotificationsRead() {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })))
  }

  function markNotificationRead(id: number) {
    setNotifications(prev => prev.map(n => (n.id === id ? { ...n, read: true } : n)))
  }

  const updateProfile = useCallback((patch: Partial<UserProfile>) => {
    setProfile(prev => ({ ...prev, ...patch }))
  }, [])

  return (
    <AppStateContext.Provider
      value={{
        reports,
        comments,
        notifications,
        profile,
        addReport,
        voteReport,
        updateReportStatus,
        addComment,
        markAllNotificationsRead,
        markNotificationRead,
        updateProfile,
      }}
    >
      {children}
    </AppStateContext.Provider>
  )
}
