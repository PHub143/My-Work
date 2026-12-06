import { HashRouter as Router, Routes, Route, useNavigate, useLocation, useParams, Navigate } from 'react-router-dom';
import React, { Suspense, lazy, useEffect } from 'react';
import AppNav from './components/AppNav';
import Spinner from './components/Spinner';
import ProtectedRoute from './components/ProtectedRoute';
import AdminRoute from './components/AdminRoute';
import LearningRoute from './components/LearningRoute';
import { AuthProvider } from './AuthContext';
import { ThemeProvider } from './ThemeContext';
import { DriveProvider } from './DriveContext';

const Home = lazy(() => import('./pages/Home'));
const Documents = lazy(() => import('./pages/Documents'));
const Gallery = lazy(() => import('./pages/Gallery'));
const LearningHome = lazy(() => import('./pages/LearningHome'));
const AI103 = lazy(() => import('./pages/AI103'));
const AI103Practice = lazy(() => import('./pages/AI103Practice'));
const AI102 = lazy(() => import('./pages/AI102'));
const AI102Practice = lazy(() => import('./pages/AI102Practice'));
const English = lazy(() => import('./pages/English'));
const YbmExam = lazy(() => import('./pages/YbmExam'));
const Hacker = lazy(() => import('./pages/Hacker'));
const HackerExam = lazy(() => import('./pages/HackerExam'));
const Videos = lazy(() => import('./pages/Videos'));
const VideoWatch = lazy(() => import('./pages/VideoWatch'));
const Users = lazy(() => import('./pages/Users'));
const Feedback = lazy(() => import('./pages/Feedback'));
const Inbox = lazy(() => import('./pages/Inbox'));
const Upload = lazy(() => import('./pages/Upload'));
const Settings = lazy(() => import('./pages/Settings'));
const Profile = lazy(() => import('./pages/Profile'));
const Login = lazy(() => import('./pages/Login'));
const OAuthCallback = lazy(() => import('./pages/OAuthCallback'));

/**
 * Helper component to detect OAuth code in the search string (non-hash part)
 * and redirect to the hash-based callback route.
 */
const OAuthDetector = () => {
  const navigate = useNavigate();

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const code = urlParams.get('code');
    const state = urlParams.get('state');
    if (code) {
      const newUrl = window.location.pathname + window.location.hash;
      window.history.replaceState({}, document.title, newUrl);

      let callbackUrl = `/oauth/callback?code=${code}`;
      if (state) callbackUrl += `&state=${encodeURIComponent(state)}`;
      navigate(callbackUrl, { replace: true });
    }
  }, [navigate]);

  return null;
};

/* The YouTube library used to live under Study; old links still land on the right page. */
const LegacyVideoRedirect = () => {
  const { videoId } = useParams();
  return <Navigate to={`/youtube/${encodeURIComponent(videoId)}`} replace />;
};

/* Routes that own the full viewport: no navbar, no content padding. */
const CHROMELESS = ['/login', '/bossin', '/oauth/callback'];

/* Exam runners are full-viewport screens with their own test bar: the app nav steps aside. */
const FOCUS_ROUTE = /^\/learning\/english\/toeic\/[^/]+\/[^/]+\/test\//;

const AppShell = () => {
  const { pathname } = useLocation();
  const chromeless = CHROMELESS.some((p) => pathname.startsWith(p)) || FOCUS_ROUTE.test(pathname);

  return (
    <div className={chromeless ? 'app-shell is-chromeless' : 'app-shell'}>
      <OAuthDetector />
      {!chromeless && <AppNav />}
      <main className={chromeless ? 'content-container is-chromeless' : 'content-container'}>
        <Suspense fallback={<Spinner />}>
          <Routes>
            <Route element={<ProtectedRoute />}>
              <Route path='/documents' element={<Documents />} />
              <Route path='/gallery' element={<Gallery />} />
              <Route path='/upload' element={<Upload />} />
            </Route>
            <Route element={<AdminRoute />}>
              <Route path='/users' element={<Users />} />
              <Route path='/feedback' element={<Feedback />} />
              <Route path='/inbox' element={<Inbox />} />
              <Route path='/settings' element={<Settings />} />
            </Route>
            <Route element={<LearningRoute />}>
              <Route path='/' element={<Home />} />
              <Route path='/account' element={<Profile />} />
              <Route path='/learning/home' element={<LearningHome />} />
              <Route path='/learning/ai-103' element={<AI103 />} />
              <Route path='/learning/ai-103/practice' element={<AI103Practice />} />
              <Route path='/learning/ai-102' element={<AI102 />} />
              <Route path='/learning/ai-102/practice' element={<AI102Practice />} />
              <Route path='/learning/english' element={<English />} />
              <Route path='/learning/english/toeic/ybm/:volumeId' element={<English />} />
              <Route
                path='/learning/english/toeic/ybm/:volumeId/test/:testNumber'
                element={<YbmExam />}
              />
              <Route path='/learning/english/toeic/hacker/:volumeId' element={<Hacker />} />
              <Route
                path='/learning/english/toeic/hacker/:volumeId/test/:testNumber'
                element={<HackerExam />}
              />
              <Route path='/youtube' element={<Videos />} />
              <Route path='/youtube/:videoId' element={<VideoWatch />} />
            </Route>
            <Route path='/learning/videos' element={<Navigate to='/youtube' replace />} />
            <Route path='/learning/videos/:videoId' element={<LegacyVideoRedirect />} />
            <Route path='/login' element={<Login />} />
            <Route path='/bossin' element={<Login />} />
            <Route path='/oauth/callback' element={<OAuthCallback />} />
          </Routes>
        </Suspense>
      </main>
    </div>
  );
};

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <DriveProvider>
          <Router>
            <AppShell />
          </Router>
        </DriveProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
