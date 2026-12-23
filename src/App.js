import React, { useState, useEffect, lazy, Suspense } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from "react-router-dom";
// import SplashScreen from "./components/SplashScreen/SplashScreen";
import Layout from "./components/Layout/Layout";
import LandingPage from "./pages/LandingPage/LandingPage";
import Questionaire from "./pages/Questionaire/Questionaire";
import ResultsPage from "./pages/ResultsPage/ResultsPage";
import MobileLogin from "./pages/MobileLogin/MobileLogin";
import EnhancedQuestions from "./pages/EnhancedQuestions/EnhancedQuestions";
import AboutUs from "./pages/AboutUs/AboutUs";
import AboutIITs from "./pages/AboutIITs/AboutIITs";
import BranchComparison from "./pages/BranchComparison/BranchComparison";
import CollegePredictor from "./pages/CollegePredictor/CollegePredictor";
import CollegePredictorResults from "./pages/CollegePredictor/CollegePredictorResults";
import ContactUs from "./pages/ContactUs/ContactUs";
import HowItWorks from "./pages/HowItWorks/HowItWorks";
import PrivacyPolicy from "./pages/PrivacyPolicy/PrivacyPolicy";
import Team from "./components/Team/Team";
import CancellationRefundPolicy from "./pages/CancellationRefundPolicy/CancellationRefundPolicy";
import TermsAndConditions from "./pages/TermsAndConditions/TermsAndConditions";
import ScrollToTop from "./components/ScrollToTop/ScrollToTop";
import ProtectedRoute from "./Routes/ProtectedRoute";
import ComingSoon from "./pages/ComingSoon/ComingSoon";
import SeminarPage from "./pages/SeminarPage/SeminarPage";
import ResourcesPage from "./pages/ResourcesPage/ResourcesPage";
import NewsPage from "./pages/NewsPage/NewsPage";
import CBTPortal from "./pages/CBTPortal/CBTPortal";
import TestInterface from "./pages/CBTPortal/TestInterface";
import CustomTestBuilder from "./pages/CBTPortal/CustomTestBuilder";
import CBTDashboard from "./pages/CBTPortal/CBTDashboard";
import HomePage from "./pages/Home/HomePage";
import PYQPage from "./pages/PYQPage/PYQPage";
import PYQAdvancedPage from "./pages/PYQAdvancedPage/PYQAdvancedPage";
import Mentorship from "./pages/Mentorship/Mentorship";
import TalkToIITian from "./pages/TalkToIITian/TalkToIITian";
import Home2 from "./pages/Home_2/Home2";
import Login2 from "./pages/Login_2/login2";
import UserTypeModal from "./components/UserTypeModal/UserTypeModal";
import StudyWithIITian from "./pages/StudyWithIITians/StudyWithIITians";
import JEEDailyTarget from "./pages/JEEDailyTarget/JEEDailyTarget";
import CollegePredictortool from './pages/CollegePredictor/CollegePredictortool';
import BranchComparisonIntro from './pages/BranchComparison/BranchComparisonIntro';
import JoinAsMentor from './pages/JoinAsMentor/JoinAsMentor';
// Lazy-loaded: pulls in josaaCutoffs.json (1.3 MB) only when user visits /colleges/...
const CollegeCutoffPage = lazy(() => import('./pages/CollegeCutoffPage/CollegeCutoffPage'));
const InstituteHubPage = lazy(() => import('./pages/InstituteHubPage/InstituteHubPage'));
const NotFound = lazy(() => import('./pages/NotFound/NotFound'));

// Blog pages — lazy-loaded so the markdown renderer isn't in the main bundle
const BlogList = lazy(() => import('./pages/Blog/BlogList'));
const BlogPost = lazy(() => import('./pages/Blog/BlogPost'));

// Smart home that switches between JEE home (HomePage) and College home (Home2)
// based on the cached userType preference — same URL for both.
function SmartHome() {
  const [userType, setUserType] = useState(
    () => localStorage.getItem('userType') || 'jee'
  );

  useEffect(() => {
    const handler = () => {
      setUserType(localStorage.getItem('userType') || 'jee');
    };
    window.addEventListener('userTypeChanged', handler);
    window.addEventListener('storage', handler);
    return () => {
      window.removeEventListener('userTypeChanged', handler);
      window.removeEventListener('storage', handler);
    };
  }, []);

  return (
    <>
      <UserTypeModal />
      {userType === 'college' ? <Home2 /> : <HomePage />}
    </>
  );
}


function RouteAnalyticsTracker() {
  const location = useLocation();

  useEffect(() => {
    if (location.pathname.startsWith("/blog")) {
      return;
    }

    if (typeof window.gtag !== "function") {
      return;
    }

    const pagePath = `${location.pathname}${location.search}${location.hash}`;

    window.gtag("event", "page_view", {
      page_path: pagePath,
      page_location: window.location.href,
      page_title: document.title,
    });
  }, [location.pathname, location.search, location.hash]);

  return null;
}

function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setShowSplash(false), 2000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const token = localStorage.getItem("authToken");
    setIsLoggedIn(!!token);
  }, []);

  useEffect(() => {
    const handleStorageChange = () => {
      const token = localStorage.getItem("authToken");
      setIsLoggedIn(!!token);
    };

    window.addEventListener("storage", handleStorageChange);

    return () => {
      window.removeEventListener("storage", handleStorageChange);
    };
  }, []);

  // if (showSplash) {
  //   return <SplashScreen />;
  // }

  return (
    <Router>
      <ScrollToTop />
      <RouteAnalyticsTracker />
      <Layout isLoggedIn={isLoggedIn}>
        <Routes>
          {/* /home now redirects to / — SmartHome picks the right page from cache */}
          <Route path="/home" element={<Navigate to="/" replace />} />
          <Route path="/lp" element={<LandingPage />} />
          <Route path="/" element={<SmartHome />} />
          <Route path="/questionnaire" element={<Questionaire />} />
          <Route path="/Questionaire" element={<Navigate to="/questionnaire" replace />} />
          <Route path="/results" element={<ResultsPage />} />
          <Route path="/ResultsPage" element={<Navigate to="/results" replace />} />
          <Route path="/login" element={<Login2 />} />
          <Route path="/MobileLogin" element={<Navigate to="/login" replace />} />
          <Route path="/enhanced-questions" element={<ProtectedRoute requirePayment={false}><EnhancedQuestions /></ProtectedRoute>} />
          <Route path="/EnhancedQuestions" element={<Navigate to="/enhanced-questions" replace />} />

          {/* Core Canonical Lowercase Routes */}
          <Route path="/about-us" element={<AboutUs />} />
          <Route path="/AboutUs" element={<Navigate to="/about-us" replace />} />

          <Route path="/colleges" element={<AboutIITs />} />
          <Route path="/College" element={<Navigate to="/colleges" replace />} />

          <Route path="/contact" element={<ContactUs />} />
          <Route path="/Contact-Us" element={<Navigate to="/contact" replace />} />

          <Route path="/how-it-works" element={<HowItWorks />} />
          <Route path="/HowItWorks" element={<Navigate to="/how-it-works" replace />} />
          <Route path="/HowItWorks2" element={<Navigate to="/how-it-works" replace />} />

          <Route path="/privacy-policy" element={<PrivacyPolicy />} />
          <Route path="/Privacy-Policy" element={<Navigate to="/privacy-policy" replace />} />

          <Route path="/team" element={<Team showSeo />} />
          <Route path="/Our-Team" element={<Navigate to="/team" replace />} />

          <Route path="/refund" element={<CancellationRefundPolicy />} />
          <Route path="/Cancellation-and-Refund" element={<Navigate to="/refund" replace />} />

          <Route path="/terms-and-conditions" element={<TermsAndConditions />} />
          <Route path="/Terms-and-Conditions" element={<Navigate to="/terms-and-conditions" replace />} />

          <Route path="/coming-soon" element={<ComingSoon />} />
          <Route path="/ComingSoon" element={<Navigate to="/coming-soon" replace />} />

          <Route path="/seminar" element={<SeminarPage />} />
          <Route path="/SeminarPage" element={<Navigate to="/seminar" replace />} />

          <Route path="/resources" element={<ResourcesPage />} />
          <Route path="/resource" element={<Navigate to="/resources" replace />} />
          <Route path="/Resources" element={<Navigate to="/resources" replace />} />
          <Route path="/resources/:resourceType" element={<ResourcesPage />} />
          <Route path="/Resources/:resourceType" element={<ResourcesPage />} />

          <Route path="/pyq" element={<PYQPage />} />
          <Route path="/pyq-advanced" element={<Navigate to="/pyq" replace />} />
          <Route path="/news" element={<NewsPage />} />

          <Route path="/college-predictor" element={<CollegePredictor />} />
          <Route path="/CollegePredictor" element={<Navigate to="/college-predictor" replace />} />
          <Route path="/college-predictor/tool" element={<CollegePredictortool />} />
          <Route path="/CollegePredictor/tool" element={<Navigate to="/college-predictor/tool" replace />} />
          <Route path="/college-predictor/results" element={<CollegePredictorResults />} />
          <Route path="/CollegePredictor/results" element={<Navigate to="/college-predictor/results" replace />} />

          <Route path="/branch-comparison" element={<BranchComparisonIntro />} />
          <Route path="/BranchComparision" element={<Navigate to="/branch-comparison" replace />} />
          <Route path="/BranchComparison" element={<Navigate to="/branch-comparison" replace />} />
          <Route path="/branch-comparison/tool" element={<BranchComparison />} />
          <Route path="/BranchComparision/tool" element={<Navigate to="/branch-comparison/tool" replace />} />
          <Route path="/BranchComparison/tool" element={<Navigate to="/branch-comparison/tool" replace />} />

          <Route path="/mentorship" element={<Mentorship />} />
          <Route path="/Mentorship" element={<Navigate to="/mentorship" replace />} />
          <Route path="/energy-batch" element={<Navigate to="/mentorship" replace />} />
          <Route path="/EnergyBatch" element={<Navigate to="/mentorship" replace />} />

          <Route path="/study-with-iitians" element={<StudyWithIITian />} />
          <Route path="/StudyWithIITians" element={<Navigate to="/study-with-iitians" replace />} />
          <Route path="/jee-community" element={<Navigate to="/study-with-iitians" replace />} />
          <Route path="/community" element={<Navigate to="/study-with-iitians" replace />} />

          <Route path="/jee-daily-target" element={<JEEDailyTarget />} />

          <Route path="/talk-to-iitians" element={<TalkToIITian />} />
          <Route path="/TalkToIITians" element={<Navigate to="/talk-to-iitians" replace />} />

          <Route path="/join-as-mentor" element={<JoinAsMentor />} />

          {/* Mock Tests: Consolidated under /jee-mock-tests */}
          <Route path="/jee-mock-tests" element={<CBTPortal />} />
          <Route path="/practice-mock-tests" element={<Navigate to="/jee-mock-tests" replace />} />
          <Route path="/cbt-portal" element={<Navigate to="/jee-mock-tests" replace />} />
          <Route path="/exams" element={<Navigate to="/jee-mock-tests" replace />} />
          <Route path="/jee-mock-tests/custom" element={<CustomTestBuilder />} />
          <Route path="/exams/custom" element={<CustomTestBuilder />} />
          <Route path="/exams/test/:testId" element={<TestInterface />} />
          <Route path="/exams/dashboard" element={<CBTDashboard />} />
          {/* Programmatic SEO: Institute Hub Pages (124 institutes) */}
          <Route
            path="/colleges/:institute"
            element={
              <Suspense fallback={null}>
                <InstituteHubPage />
              </Suspense>
            }
          />
          {/* Programmatic SEO: one template → 571 indexed branch cutoff pages. Lazy-loaded so
              the 1.3MB josaaCutoffs.json is NEVER in the main bundle. */}
          <Route
            path="/colleges/:institute/:branch/cutoff"
            element={
              <Suspense fallback={null}>
                <CollegeCutoffPage />
              </Suspense>
            }
          />
          {/* Blog */}
          <Route path="/blog" element={<Suspense fallback={null}><BlogList /></Suspense>} />
          <Route path="/blog/:slug" element={<Suspense fallback={null}><BlogPost /></Suspense>} />
          {/* Catch-all 404 fallback */}
          <Route path="*" element={<Suspense fallback={null}><NotFound /></Suspense>} />
        </Routes>
      </Layout>

    </Router>
  );
}

export default App;