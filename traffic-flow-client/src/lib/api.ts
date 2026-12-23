export type IncidentType = 'Accident' | 'Construction' | 'Congestion' | 'Breakdown'
export type Severity = 'SEVERE' | 'MODERATE' | 'LOW'
export type ReportStatus = 'Active' | 'Monitoring' | 'Resolved'
export type VoteDirection = 1 | -1
export type MapStyle = 'Vector Terrain' | 'Satellite' | 'Standard'

export interface UpdateMePayload {
  name?: string
  mapStyle?: MapStyle
  pushNotifs?: boolean
  delayThresh?: number
}

export interface ApiUser {
  id: string
  name: string
  email: string
  role: string
  plan: string
  avatar: string
  mapStyle: string
  pushNotifs: boolean
  delayThresh: number
  createdAt: string
}

export interface AuthResponse {
  accessToken: string
  user: ApiUser
}

export interface RegisterPayload {
  name: string
  email: string
  password: string
}

export interface LoginPayload {
  email: string
  password: string
}

export interface ReportAuthor {
  id: string
  name: string
  avatar: string
}

export interface ApiReport {
  id: string
  type: IncidentType
  title: string
  location: string
  desc: string
  latitude: number | null
  longitude: number | null
  affectedRoutes: string[]
  severity: Severity
  status: ReportStatus
  duration: string
  delay: string
  verified: number
  upvotes: number
  isDemo: boolean
  userVote: 1 | -1 | 0
  userSubmitted: boolean
  commentCount: number
  author: ReportAuthor | null
  createdAt: string
  updatedAt: string
}

export interface GetReportsParams {
  type?: IncidentType
  status?: ReportStatus
  severity?: Severity
  search?: string
}

export interface CreateReportPayload {
  type: IncidentType
  title?: string
  location: string
  desc: string
  severity: Severity
  latitude?: number
  longitude?: number
  affectedRoutes?: string[]
  duration?: string
  delay?: string
}

export interface ApiComment {
  id: string
  reportId: string
  userId: string
  author: string
  avatar: string
  text: string
  createdAt: string
}

export interface AnalyticsSummary {
  totalReports: number
  activeIncidents: number
  monitoringIncidents: number
  resolvedIncidents: number
  severeCount: number
  totalUsers: number
  totalComments: number
  resolutionRate: number
}

export interface TypeBreakdownItem {
  type: IncidentType
  count: number
  percentage: number
}

export interface SeverityBreakdownItem {
  severity: Severity
  count: number
  percentage: number
}

export interface StatusBreakdownItem {
  status: ReportStatus
  count: number
  percentage: number
}

export interface DailyReportPoint {
  date: string
  day: string
  count: number
}

export interface HourlyReportPoint {
  hour: string
  hour24: number
  count: number
}

export interface TopLocationItem {
  location: string
  count: number
}

export interface LiveIncidentFocusItem {
  id: string
  type: IncidentType
  severity: Severity
  status: ReportStatus
  title: string
  location: string
  delay: string
  latitude: number | null
  longitude: number | null
  createdAt: string
}

export interface AnalyticsResponse {
  summary: AnalyticsSummary
  byType: TypeBreakdownItem[]
  bySeverity: SeverityBreakdownItem[]
  byStatus: StatusBreakdownItem[]
  reportsPerDay: DailyReportPoint[]
  peakHours: HourlyReportPoint[]
  topDay: string | null
  topLocations: TopLocationItem[]
  recentActiveIncidents: LiveIncidentFocusItem[]
}

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:3000/api'
).replace(/\/+$/, '')

const TOKEN_STORAGE_KEY = 'token'
const USER_STORAGE_KEY = 'user'

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY)
  } catch {
    return null
  }
}

export function getStoredUser(): ApiUser | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw) as ApiUser
  } catch {
    return null
  }
}

export function clearAuth(): void {
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY)
    localStorage.removeItem(USER_STORAGE_KEY)
  } catch {
    // ignore storage errors
  }
}

export function setStoredUser(user: ApiUser): void {
  try {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user))
  } catch {
    // ignore storage errors
  }
}

function setAuth(auth: AuthResponse): void {
  try {
    localStorage.setItem(TOKEN_STORAGE_KEY, auth.accessToken)
    setStoredUser(auth.user)
  } catch {
    // ignore storage errors
  }
}

function extractErrorMessage(payload: unknown, status: number): string {
  if (payload && typeof payload === 'object' && 'message' in payload) {
    const msg = (payload as { message?: unknown }).message
    if (Array.isArray(msg)) {
      const parts = msg.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      if (parts.length > 0) return parts.join('. ')
    }
    if (typeof msg === 'string' && msg.trim().length > 0) {
      return msg
    }
  }
  return `Request failed with status ${status}.`
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken()
  const headers = new Headers(options.headers)

  if (options.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
    })
  } catch {
    throw new ApiError(
      'Unable to reach the server. Please check that the backend is running and try again.',
      0,
    )
  }

  const text = await response.text()
  let parsed: unknown = null
  if (text) {
    try {
      parsed = JSON.parse(text) as unknown
    } catch {
      parsed = null
    }
  }

  if (!response.ok) {
    if (response.status === 401 && token) {
      clearAuth()
    }
    throw new ApiError(extractErrorMessage(parsed, response.status), response.status)
  }

  return parsed as T
}

export async function register(payload: RegisterPayload): Promise<AuthResponse> {
  const auth = await request<AuthResponse>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  setAuth(auth)
  return auth
}

export async function login(payload: LoginPayload): Promise<AuthResponse> {
  const auth = await request<AuthResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  setAuth(auth)
  return auth
}

export function getReports(params: GetReportsParams = {}): Promise<ApiReport[]> {
  const searchParams = new URLSearchParams()
  if (params.type) searchParams.set('type', params.type)
  if (params.status) searchParams.set('status', params.status)
  if (params.severity) searchParams.set('severity', params.severity)
  if (params.search?.trim()) searchParams.set('search', params.search.trim())

  const qs = searchParams.toString()
  return request<ApiReport[]>(`/reports${qs ? `?${qs}` : ''}`)
}

export function createReport(payload: CreateReportPayload): Promise<ApiReport> {
  return request<ApiReport>('/reports', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function updateReportStatus(
  reportId: string,
  status: ReportStatus,
): Promise<ApiReport> {
  return request<ApiReport>(`/reports/${encodeURIComponent(reportId)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  })
}

export function voteReport(
  reportId: string,
  direction: VoteDirection,
): Promise<ApiReport> {
  return request<ApiReport>(`/reports/${encodeURIComponent(reportId)}/vote`, {
    method: 'POST',
    body: JSON.stringify({ direction }),
  })
}

export function getComments(reportId: string): Promise<ApiComment[]> {
  return request<ApiComment[]>(`/reports/${encodeURIComponent(reportId)}/comments`)
}

export function addComment(
  reportId: string,
  text: string,
): Promise<ApiComment> {
  return request<ApiComment>(`/reports/${encodeURIComponent(reportId)}/comments`, {
    method: 'POST',
    body: JSON.stringify({ text }),
  })
}

export function getMe(): Promise<ApiUser> {
  return request<ApiUser>('/auth/me')
}

export async function updateMe(data: UpdateMePayload): Promise<ApiUser> {
  const updated = await request<ApiUser>('/users/me', {
    method: 'PATCH',
    body: JSON.stringify(data),
  })
  setStoredUser(updated)
  return updated
}

export function getAnalytics(): Promise<AnalyticsResponse> {
  return request<AnalyticsResponse>('/analytics')
}

export const api = {
  register,
  login,
  getMe,
  updateMe,
  getAnalytics,
  getReports,
  createReport,
  updateReportStatus,
  voteReport,
  getComments,
  addComment,
}
