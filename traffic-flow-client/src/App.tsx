import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { ThemeProvider } from './context/ThemeContext'
import { AppStateProvider } from './context/AppStateContext'

const Landing        = lazy(() => import('./pages/Landing'))
const Login          = lazy(() => import('./pages/Login'))
const Register       = lazy(() => import('./pages/Register'))
const Dashboard      = lazy(() => import('./pages/Dashboard'))
const RoutePlanning  = lazy(() => import('./pages/RoutePlanning'))
const Community      = lazy(() => import('./pages/Community'))
const Analytics      = lazy(() => import('./pages/Analytics'))
const Profile        = lazy(() => import('./pages/Profile'))
const TrafficReports = lazy(() => import('./pages/TrafficReport'))

function App() {
  return (
    <ThemeProvider>
      <AppStateProvider>
        <BrowserRouter>
          <Suspense fallback={<div className="flex h-screen items-center justify-center bg-[#F8FAFC] dark:bg-[#0F172A]"><div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#2563EB]"></div></div>}>
            <Routes>
              <Route path="/"              element={<Landing />}        />
              <Route path="/login"         element={<Login />}          />
              <Route path="/register"      element={<Register />}       />
              <Route path="/dashboard"     element={<Dashboard />}      />
              <Route path="/route-planner" element={<RoutePlanning />}  />
              <Route path="/community"     element={<Community />}      />
              <Route path="/analytics"     element={<Analytics />}      />
              <Route path="/profile"       element={<Profile />}        />
              <Route path="/reports"       element={<TrafficReports />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AppStateProvider>
    </ThemeProvider>
  )
}

export default App