import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { LayoutDashboard, LogOut } from 'lucide-react'
import { useAuth } from './auth.jsx'
import CourseCatalog from './pages/student/CourseCatalog.jsx'
const CourseDetail = lazy(() => import('./pages/student/CourseDetail.jsx'))
const LessonPage = lazy(() => import('./pages/student/LessonPage.jsx'))
const ReviewPage = lazy(() => import('./pages/student/ReviewPage.jsx'))

function Wordmark() {
  return <Link className="wordmark" to="/" aria-label="강의실 홈"><span className="brand-mark" aria-hidden="true" />강의실</Link>
}

function Header() {
  const { user, loading, logout } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleLogout() {
    setError('')
    setBusy(true)
    try {
      await logout()
      navigate('/', { replace: true })
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <header className="site-header">
      <div className="header-content">
        <Wordmark />
        <nav aria-label="주 메뉴" className="main-nav">
          <NavLink to="/" end>강좌 목록</NavLink>
        </nav>
        <div className="account-nav">
          {user?.role === 'admin' && <NavLink className="manage-link" to="/admin"><LayoutDashboard size={16} />강좌 관리</NavLink>}
          {!loading && (user ? (
            <button type="button" className="account-link" onClick={handleLogout} disabled={busy}>
              <LogOut size={16} aria-hidden="true" />{busy ? '로그아웃 중' : '로그아웃'}
            </button>
          ) : <Link className="account-link" to="/login">로그인</Link>)}
        </div>
      </div>
      {error && <p className="header-error" role="alert">{error}</p>}
    </header>
  )
}

function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const { search } = useLocation()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const next = new URLSearchParams(search).get('returnTo')
    setBusy(true)
    setError('')
    try {
      await login(fields.get('loginId'), fields.get('password'))
      const path = next && /^\/(?![\/\\])/.test(next) && !next.includes('\\') ? next : '/'
      navigate(path, { replace: true })
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login-layout">
      <section className="login-panel" aria-labelledby="login-title">
        <span className="brand-mark" aria-hidden="true" />
        <h1 id="login-title">로그인</h1>
        <p>계정으로 로그인하고 학습을 시작하세요.</p>
        <form onSubmit={submit}>
          <label>아이디<input name="loginId" autoComplete="username" required /></label>
          <label>비밀번호<input type="password" name="password" autoComplete="current-password" required /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="primary-button" disabled={busy}>{busy ? '로그인 중…' : '로그인'}</button>
        </form>
      </section>
    </div>
  )
}

function AdminRoute() {
  const { user, loading } = useAuth()
  if (loading) return <p className="route-status" role="status">로그인 정보를 확인하고 있어요.</p>
  if (!user) return <Navigate to="/login?returnTo=%2Fadmin" replace />
  if (user.role !== 'admin') {
    return <div className="route-status"><h1>관리자 권한이 필요해요</h1><Link to="/">강좌 목록으로</Link></div>
  }
  return <p className="route-status">팀 관리자 화면을 연결하는 경로입니다.</p>
}

function MissingPage() {
  return <div className="route-status"><h1>페이지를 찾을 수 없어요</h1><Link to="/">강좌 목록으로</Link></div>
}

export default function App() {
  const { pathname } = useLocation()
  const previousPath = useRef(pathname)
  const main = useRef(null)

  useEffect(() => {
    if (pathname === previousPath.current) return
    previousPath.current = pathname
    window.scrollTo(0, 0)
    main.current?.focus({ preventScroll: true })
  }, [pathname])

  return (
    <>
      <a className="skip-link" href="#main-content">본문으로 건너뛰기</a>
      <Header />
      <main id="main-content" ref={main} tabIndex={-1}>
        <Suspense fallback={<p className="route-status" role="status">화면을 불러오고 있어요.</p>}>
          <Routes>
          <Route path="/" element={<CourseCatalog />} />
          <Route path="/login" element={<Login />} />
          <Route path="/courses/:courseId" element={<CourseDetail />} />
          <Route path="/courses/:courseId/review" element={<ReviewPage />} />
          <Route path="/lessons/:lessonId" element={<LessonPage />} />
          <Route path="/admin/*" element={<AdminRoute />} />
          <Route path="*" element={<MissingPage />} />
          </Routes>
        </Suspense>
      </main>
    </>
  )
}
