import { createContext, useContext } from 'react'

export type IncidentType = 'Accident' | 'Construction' | 'Congestion' | 'Breakdown'
export type Severity = 'SEVERE' | 'MODERATE' | 'LOW'
export type ReportStatus = 'Active' | 'Monitoring' | 'Resolved'
export type MapStyleOption = 'Vector Terrain' | 'Satellite' | 'Standard'

export interface CommentItem {
  id: number
  author: string
  avatar: string
  text: string
  time: string
}

export interface IncidentReport {
  id: number
  type: IncidentType
  verified: number
  time: string
  duration: string
  title: string
  location: string
  desc: string
  affectedRoutes: string[]
  upvotes: number
  userVote: 1 | -1 | 0
  severity: Severity
  status: ReportStatus
  delay: string
  userSubmitted?: boolean
}

export interface AppNotification {
  id: number
  title: string
  detail: string
  time: string
  read: boolean
  route?: string
}

export interface UserProfile {
  name: string
  email: string
  role: string
  avatar: string
  plan: 'Pro Member' | 'Premium Fleet'
  milesLogged: string
  routesSaved: number
  mapStyle: MapStyleOption
  pushNotifs: boolean
  delayThresh: number
}

export const INITIAL_REPORTS: IncidentReport[] = [
  {
    id: 1,
    type: 'Accident',
    verified: 12,
    time: '2m ago',
    duration: 'Ongoing',
    title: 'Multi-vehicle collision on I-95 North',
    location: 'I-95 Northbound, Exit 42',
    desc: 'Two lanes blocked. Heavy congestion building up from Exit 4.',
    affectedRoutes: ['Route 11', 'Coastal Hwy'],
    upvotes: 45,
    userVote: 0,
    severity: 'SEVERE',
    status: 'Active',
    delay: '+45 min',
  },
  {
    id: 2,
    type: 'Construction',
    verified: 5,
    time: '15m ago',
    duration: '3 days',
    title: 'Right lane closed for repaving',
    location: 'Main St Overpass, Downtown',
    desc: 'Expect minor delays. Crews active near Main St overpass.',
    affectedRoutes: ['Route 7', 'Bypass Rd'],
    upvotes: 12,
    userVote: 0,
    severity: 'MODERATE',
    status: 'Monitoring',
    delay: '+12 min',
  },
  {
    id: 3,
    type: 'Congestion',
    verified: 8,
    time: '22m ago',
    duration: '~1hr 20m',
    title: 'Heavy congestion on Lekki-Epe Expressway',
    location: 'Lekki-Epe Expressway, km 14',
    desc: 'Slow-moving traffic from Admiralty roundabout to Chevron. Expect 30+ minute delays.',
    affectedRoutes: ['Admiralty Rd', 'Chevron'],
    upvotes: 31,
    userVote: 0,
    severity: 'SEVERE',
    status: 'Active',
    delay: '+30 min',
  },
  {
    id: 4,
    type: 'Breakdown',
    verified: 3,
    time: '38m ago',
    duration: '~20m',
    title: 'Stalled vehicle on Third Mainland Bridge',
    location: 'Third Mainland Bridge, southbound',
    desc: 'Vehicle on the shoulder. No lane blockage but rubbernecking slowing traffic.',
    affectedRoutes: ['Third Mainland'],
    upvotes: 7,
    userVote: 0,
    severity: 'LOW',
    status: 'Monitoring',
    delay: '+8 min',
  },
  {
    id: 5,
    type: 'Accident',
    verified: 14,
    time: '2h ago',
    duration: '45m',
    title: 'Minor fender bender — cleared',
    location: 'Victoria Island Ring Road',
    desc: 'All lanes reopened following quick response cleanup.',
    affectedRoutes: ['VI Ring Rd'],
    upvotes: 19,
    userVote: 0,
    severity: 'LOW',
    status: 'Resolved',
    delay: 'Cleared',
  },
]

export const INITIAL_COMMENTS: Record<number, CommentItem[]> = {
  1: [
    { id: 101, author: 'Sarah K.', avatar: 'https://i.pravatar.cc/40?img=47', text: "Just passed through — it's really bad. All 3 lanes blocked near Exit 42.", time: '1m ago' },
    { id: 102, author: 'James O.', avatar: 'https://i.pravatar.cc/40?img=15', text: 'Police are on scene. Expect at least 45 mins of delay. Take Coastal Highway instead.', time: '3m ago' },
  ],
  2: [
    { id: 201, author: 'Tolu A.', avatar: 'https://i.pravatar.cc/40?img=28', text: 'Only the right lane is blocked. Left lane is moving fine.', time: '10m ago' },
  ],
  3: [
    { id: 301, author: 'Marcus V.', avatar: 'https://i.pravatar.cc/40?img=8', text: 'Still ongoing as of 8AM. Plan for extra 30 mins if heading that way.', time: '20m ago' },
    { id: 302, author: 'Amaka T.', avatar: 'https://i.pravatar.cc/40?img=33', text: 'Third Mainland is a better alternative right now.', time: '25m ago' },
  ],
  4: [],
  5: [],
}

export const INITIAL_NOTIFICATIONS: AppNotification[] = [
  {
    id: 1,
    title: 'Severe Collision on I-95 Northbound',
    detail: 'All lanes blocked near Exit 42. +45 min delay predicted.',
    time: '2m ago',
    read: false,
    route: '/reports',
  },
  {
    id: 2,
    title: 'Flash Flood Advisory',
    detail: 'Minor localized flooding near Lower Wacker Drive.',
    time: '12m ago',
    read: false,
    route: '/dashboard',
  },
  {
    id: 3,
    title: 'Route Optimization Ready',
    detail: 'Saved 4 min on Downtown Core → North Terminal.',
    time: '28m ago',
    read: true,
    route: '/route-planner',
  },
]

export const INITIAL_PROFILE: UserProfile = {
  name: 'Alex Mercer',
  email: 'alex.mercer@trafficflow.io',
  role: 'Urban Intelligence Operator',
  avatar: 'https://i.pravatar.cc/120?img=8',
  plan: 'Pro Member',
  milesLogged: '12.4k',
  routesSaved: 342,
  mapStyle: 'Vector Terrain',
  pushNotifs: true,
  delayThresh: 15,
}

export interface AppStateContextType {
  reports: IncidentReport[]
  comments: Record<number, CommentItem[]>
  notifications: AppNotification[]
  profile: UserProfile
  addReport: (input: {
    type: IncidentType
    location: string
    desc: string
    severity: Severity
  }) => void
  voteReport: (id: number, direction: 1 | -1) => void
  updateReportStatus: (id: number, status: ReportStatus) => void
  addComment: (reportId: number, text: string) => void
  markAllNotificationsRead: () => void
  markNotificationRead: (id: number) => void
  updateProfile: (patch: Partial<UserProfile>) => void
}

export const AppStateContext = createContext<AppStateContextType>({
  reports: INITIAL_REPORTS,
  comments: INITIAL_COMMENTS,
  notifications: INITIAL_NOTIFICATIONS,
  profile: INITIAL_PROFILE,
  addReport: () => {},
  voteReport: () => {},
  updateReportStatus: () => {},
  addComment: () => {},
  markAllNotificationsRead: () => {},
  markNotificationRead: () => {},
  updateProfile: () => {},
})

export const useAppState = () => useContext(AppStateContext)
