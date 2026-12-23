import { createContext, useContext, useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { getMe } from './api'
import Admin from './pages/Admin'
import EditPost from './pages/EditPost'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'
import People from './pages/People'
import Home from './pages/Home'
import Login from './pages/Login'
import NewPost from './pages/NewPost'
import Post from './pages/Post'
import Profile from './pages/Profile'
import Settings from './pages/Settings'
import Signup from './pages/Signup'
import Tags from './pages/Tags'
import TagsIndex from './pages/TagsIndex'
import Notifications from './pages/Notifications'
import WeddingForm from './pages/WeddingForm'
import WeddingDisplay from './pages/WeddingDisplay'
import MemorialForm from './pages/MemorialForm'
import MemorialDisplay from './pages/MemorialDisplay'
import MemorialHome from './pages/MemorialHome'
import MemorialPrintQR from './pages/MemorialPrintQR'
import XmasGiftEntry from './pages/XmasGiftEntry'
import XmasAdmin from './pages/XmasAdmin'
import XmasHost from './pages/XmasHost'
import XmasJoin from './pages/XmasJoin'
import XmasDadMode from './pages/XmasDadMode'
import XmasHome from './pages/XmasHome'
import XmasUnwrapped from './pages/XmasUnwrapped'

const AuthContext = createContext(null)

export function useAuth() {
  return useContext(AuthContext)
}

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()
  if (loading) return null
  return user ? children : <Navigate to="/login" replace />
}

function RootRoute() {
  const { user, loading } = useAuth()
  if (loading) return null
  return user ? <Navigate to="/home" replace /> : <Navigate to="/login" replace />
}

function AdminRoute({ children }) {
  const { user, loading } = useAuth()
  if (loading) return null
  if (!user) return <Navigate to="/login" replace />
  return user.is_admin ? children : <Navigate to="/home" replace />
}

function isPartyDomain() {
  try {
    return window.location.hostname === 'proggy.wicky.tv'
  } catch {
    return false
  }
}

function isXmasDomain() {
  try {
    const host = window.location.hostname
    return host === 'xmas.wicky.tv' || host === 'proggy.wicky.tv'
  } catch {
    return false
  }
}

function XmasRootRoute() {
  const { loading } = useAuth()
  if (loading) return null
  return <XmasHome />
}

export default function App() {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getMe()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (isXmasDomain()) {
      document.documentElement.classList.add('xmas-theme')
    } else {
      document.documentElement.classList.remove('xmas-theme')
    }
  }, [])

  useEffect(() => {
    let link = document.querySelector("link[rel~='icon']")
    if (!link) {
      link = document.createElement('link')
      link.rel = 'icon'
      document.head.appendChild(link)
    }
    if (isXmasDomain()) {
      link.href = 'https://cdn.wicky.tv/file/wicky-tv/xmas/Tree.ico'
    } else {
      link.href = '/favicon.svg'
    }
  }, [])

  return (
    <AuthContext.Provider value={{ user, setUser, loading }}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/home" element={<ProtectedRoute><Home /></ProtectedRoute>} />
          <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
          <Route path="/new" element={<ProtectedRoute><NewPost /></ProtectedRoute>} />
          <Route path="/people" element={<ProtectedRoute><People /></ProtectedRoute>} />
          <Route path="/post/:id" element={<Post />} />
          <Route path="/post/:id/edit" element={<ProtectedRoute><EditPost /></ProtectedRoute>} />
          <Route path="/admin" element={<AdminRoute><Admin /></AdminRoute>} />
          <Route path="/tags" element={<TagsIndex />} />
          <Route path="/notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />
          <Route path="/tags/:tag" element={<Tags />} />
          <Route path="/wedding" element={<WeddingForm />} />
          <Route path="/wedding/display" element={<WeddingDisplay />} />
          <Route path="/xmas/events/:id/gifts" element={<XmasGiftEntry />} />
          <Route path="/xmas/admin" element={<AdminRoute><XmasAdmin /></AdminRoute>} />
          <Route path="/xmas/join" element={<XmasJoin />} />
          <Route path="/xmas/home" element={<XmasHome />} />
          <Route path="/xmas/display/:id" element={<XmasHost />} />
          <Route path="/xmas/events/:id/unwrapped" element={<XmasUnwrapped />} />
          <Route path="/xmas/dadmode" element={<XmasDadMode />} />
          {isPartyDomain() && (
            <>
              <Route path="/display" element={<XmasHost />} />
              <Route path="/" element={<XmasJoin />} />
            </>
          )}
          {isXmasDomain() && (
            <Route path="/" element={<XmasRootRoute />} />
          )}
          <Route path="/memorial" element={<MemorialForm />} />
          <Route path="/memorial/display" element={<MemorialDisplay />} />
          <Route path="/memorial/home" element={<MemorialHome />} />
          <Route path="/memorial/qr" element={<MemorialPrintQR />} />
          <Route path="/:username" element={<Profile />} />
          <Route path="/" element={<RootRoute />} />
        </Routes>
      </BrowserRouter>
    </AuthContext.Provider>
  )
}
