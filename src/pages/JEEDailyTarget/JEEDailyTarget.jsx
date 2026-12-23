import React, { useState, useEffect, useRef, useMemo } from "react";
import { Helmet } from "react-helmet-async";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { supabase } from "../../supabaseClient";
import {
  Trophy,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Award,
  Sparkles,
  Lock,
  Calendar,
  Zap,
  HelpCircle,
  ChevronRight,
  RefreshCw,
  UserCheck,
  Flame,
  Search,
  X
} from "lucide-react";
import "./JEEDailyTarget.css";

// The API is the source of truth for both displayed questions and scoring.
const API_BASE_URL = process.env.REACT_APP_COLLEGEMAP_API_URL || process.env.REACT_APP_API_URL || process.env.REACT_APP_URL || 'https://backend-college-map.vercel.app';

// Helper to get IST Date strings
const getISTDateStrings = () => {
  const now = new Date();
  const istFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric'
  });
  
  const parts = istFormatter.formatToParts(now);
  let month = '', day = '', year = '';
  for (const p of parts) {
    if (p.type === 'month') month = p.value;
    if (p.type === 'day') day = p.value;
    if (p.type === 'year') year = p.value;
  }

  const mPadded = month.padStart(2, '0');
  const dPadded = day.padStart(2, '0');

  const mdYYYY = `${month}/${day}/${year}`;
  const yyyyMMdd = `${year}-${mPadded}-${dPadded}`;

  const nowInIST = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const midnightIST = new Date(nowInIST);
  midnightIST.setHours(24, 0, 0, 0);
  const timeRemainingSeconds = Math.max(0, Math.floor((midnightIST.getTime() - nowInIST.getTime()) / 1000));

  return { mdYYYY, yyyyMMdd, timeRemainingSeconds };
};

const JEEDailyTarget = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const auth = useAuth?.() || {};
  const authUser = auth.user;

  // User state
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);

  // Target & Quiz state
  const [loading, setLoading] = useState(true);
  const [targetDate, setTargetDate] = useState("");
  const [dateDisplay, setDateDisplay] = useState("");
  const [timeRemainingSeconds, setTimeRemainingSeconds] = useState(86400);
  const [questions, setQuestions] = useState([]);
  const [questionSetId, setQuestionSetId] = useState("");
  const [questionLoadError, setQuestionLoadError] = useState("");
  const [questionLoadAttempt, setQuestionLoadAttempt] = useState(0);
  const [userAnswers, setUserAnswers] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionResult, setSubmissionResult] = useState(null);
  const [attemptedToday, setAttemptedToday] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // Candidate streak state
  const [userStreak, setUserStreak] = useState({
    currentStreak: 0,
    bestStreak: 0,
    totalDaysAttempted: 0,
    totalQuestionsAttempted: 0
  });

  // Leaderboard state
  const [leaderboardTab, setLeaderboardTab] = useState("daily");
  const [leaderboard, setLeaderboard] = useState([]);
  const [allTimeLeaderboard, setAllTimeLeaderboard] = useState([]);
  const [currentUserRank, setCurrentUserRank] = useState(null);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardSearch, setLeaderboardSearch] = useState("");

  const isSearching = Boolean(leaderboardSearch.trim());

  // Search filters across the complete ALL-TIME candidate database
  // so any student who attempted a question (even months ago) shows up!
  const filteredLeaderboard = useMemo(() => {
    if (!isSearching) return leaderboard;
    const query = leaderboardSearch.toLowerCase().trim();
    const pool = (allTimeLeaderboard && allTimeLeaderboard.length > 0)
      ? allTimeLeaderboard
      : leaderboard;

    return pool.filter((row) => {
      const name = (row.user_name || row.name || "").toLowerCase();
      const email = (row.user_email || row.email || "").toLowerCase();
      const rankStr = String(row.rank || "");
      return name.includes(query) || email.includes(query) || rankStr === query;
    });
  }, [isSearching, leaderboardSearch, leaderboard, allTimeLeaderboard]);

  const timerRef = useRef(null);
  const elapsedTimerRef = useRef(null);
  const targetRefreshTriggeredRef = useRef(false);

  // 1. A daily-target attempt needs a real Supabase Auth session. Browser
  // storage is not authentication and must not unlock the quiz.
  useEffect(() => {
    let isMounted = true;

    const resolveAuthUser = async () => {
      const isValidEmail = (em) => {
        const s = (em || '').trim().toLowerCase();
        return s.length > 3 && s.includes('@') && s !== 'user@collegemap.in';
      };

      // Verify the session with Supabase instead of trusting AuthContext or
      // any value in local/session storage.
      if (supabase) {
        try {
          const { data: { user: sbUser } } = await supabase.auth.getUser();
          if (sbUser && isValidEmail(sbUser.email)) {
            const meta = sbUser.user_metadata || {};
            const resolvedName = meta.display_name || meta.name || meta.full_name || sbUser.email.split('@')[0];
            if (isMounted) {
              setUser({
                email: sbUser.email.trim().toLowerCase(),
                name: resolvedName.trim()
              });
              setAuthChecked(true);
            }
            return;
          }
        } catch (e) {
          // ignore error
        }
      }

      // No authenticated user found — never fallback to dummy user@collegemap.in
      if (isMounted) {
        setUser(null);
        setAuthChecked(true);
      }
    };

    resolveAuthUser();

    return () => {
      isMounted = false;
    };
  }, [authUser]);

  // 2. Fetch the canonical question set used by the scoring API.
  useEffect(() => {
    if (!authChecked) return;

    const fetchDailyTarget = async () => {
      setLoading(true);
      setQuestionLoadError("");
      setQuestions([]);
      setQuestionSetId("");
      setUserAnswers({});
      setSubmissionResult(null);
      setAttemptedToday(false);
      const userEmail = user?.email || "";
      const dateInfo = getISTDateStrings();
      setTargetDate(dateInfo.yyyyMMdd);
      setDateDisplay(dateInfo.mdYYYY);
      setTimeRemainingSeconds(dateInfo.timeRemainingSeconds);

      let loadedSuccessfully = false;

      try {
        // The email is already part of the query string. Keeping this a simple
        // GET for guests avoids a preflight; signed-in users send their token
        // so the API can safely return only their own submission state.
        const { data: { session } } = userEmail && supabase
          ? await supabase.auth.getSession()
          : { data: { session: null } };
        const headers = session?.access_token
          ? { Authorization: `Bearer ${session.access_token}` }
          : undefined;
        const res = await fetch(`${API_BASE_URL}/api/daily-target?userEmail=${encodeURIComponent(userEmail)}`, { headers });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || `Could not load today's target (HTTP ${res.status}).`);
        }
        if (data.success && Array.isArray(data.questions) && data.questions.length > 0 && !data.questionSetId) {
          throw new Error(
            "The Daily Target backend is outdated. Deploy the latest Backend changes, then retry."
          );
        }
        const validQuestions = Array.isArray(data.questions) &&
          data.questions.length > 0 &&
          data.questions.every(q =>
            q &&
            typeof q.id === "string" &&
            typeof q.question === "string" &&
            q.question.trim() &&
            Array.isArray(q.options) &&
            q.options.length >= 4 &&
            q.options.slice(0, 4).every(option => typeof option === "string" && option.trim())
          );
        if (data.success && data.questionSetId && validQuestions) {
          setTargetDate(data.targetDate || dateInfo.yyyyMMdd);
          setDateDisplay(data.dateDisplay || dateInfo.mdYYYY);
          setTimeRemainingSeconds(data.timeRemainingSeconds ?? dateInfo.timeRemainingSeconds);
          setQuestions(data.questions);
          setQuestionSetId(data.questionSetId);
          targetRefreshTriggeredRef.current = false;

          if (data.userStreak) {
            setUserStreak(data.userStreak);
          }

          if (data.userSubmission) {
            setAttemptedToday(true);
            const sub = data.userSubmission;
            setSubmissionResult({
              score: sub.score ?? sub.total_marks ?? 0,
              correctAnswers: sub.correctAnswers ?? sub.correct_answers ?? 0,
              incorrectAnswers: sub.incorrectAnswers ?? sub.incorrect_answers ?? 0,
              unattempted: sub.unattempted ?? 0,
              accuracy: sub.accuracy ?? sub.percentage ?? 0,
              timeTakenSeconds: sub.timeTakenSeconds ?? sub.time_taken_seconds ?? 0,
              answers: sub.answers || sub.question_details || {}
            });
            if (sub.answers) {
              const ansObj = {};
              Object.keys(sub.answers).forEach(qId => {
                ansObj[qId] = sub.answers[qId]?.selectedOption !== undefined ? sub.answers[qId].selectedOption : sub.answers[qId];
              });
              setUserAnswers(ansObj);
            }
          }
          loadedSuccessfully = true;
        } else {
          throw new Error("The daily target service returned an invalid question set.");
        }
      } catch (err) {
        console.error("[JEEDailyTarget] Failed to load today's questions:", err);
        setQuestionLoadError(err.message || "Unable to load today's questions. Please retry.");
      }

      if (!loadedSuccessfully) {
        setQuestionLoadError(currentError =>
          currentError || "Today's questions could not be loaded from the scoring service. Please retry."
        );
      }

      setLoading(false);
    };

    fetchDailyTarget();
  }, [authChecked, user, questionLoadAttempt]);

  // 3. Countdown timer until midnight IST
  useEffect(() => {
    timerRef.current = setInterval(() => {
      setTimeRemainingSeconds(prev => {
        if (prev <= 1) {
          if (!targetRefreshTriggeredRef.current) {
            targetRefreshTriggeredRef.current = true;
            setQuestionLoadAttempt(attempt => attempt + 1);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timerRef.current);
  }, []);

  // 4. Time elapsed stopwatch for quiz attempt
  useEffect(() => {
    if (!attemptedToday && user && !loading) {
      elapsedTimerRef.current = setInterval(() => {
        setElapsedSeconds(prev => prev + 1);
      }, 1000);
    } else {
      clearInterval(elapsedTimerRef.current);
    }

    return () => clearInterval(elapsedTimerRef.current);
  }, [attemptedToday, user, loading]);

  // Client-side rolling leaderboard calculator (resilient fallback for 7D/30D rolling periods and All-Time)
const computeLeaderboardFromSubmissions = (records, type, todayStr) => {
  const sevenDaysAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const thirtyDaysAgoMs = Date.now() - 30 * 24 * 60 * 60 * 1000;

  const normalizeDateStrLocal = (val) => {
    if (!val) return null;
    const s = String(val).trim();
    if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(s)) {
      const [y, m, d] = s.split('-').map(Number);
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
    if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(s)) {
      let [part1, part2, y] = s.split('/').map(Number);
      let m = part1, d = part2;
      if (part1 > 12 && part2 <= 12) { d = part1; m = part2; }
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
    try {
      const parsed = new Date(s);
      if (!isNaN(parsed.getTime())) {
        return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(parsed);
      }
    } catch (e) {}
    if (s.includes('T')) return s.split('T')[0];
    return s;
  };

  const calculateMaxConsecutiveStreak = (datesArray) => {
    if (!datesArray || datesArray.length === 0) return 0;
    const dates = [...new Set(datesArray.map(normalizeDateStrLocal).filter(Boolean))].sort();
    if (dates.length === 0) return 0;
    let maxS = 1;
    let currentRun = 1;
    const parseD = (str) => {
      const parts = str.split('-').map(Number);
      return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
    };
    for (let i = 1; i < dates.length; i++) {
      const prev = parseD(dates[i - 1]);
      const curr = parseD(dates[i]);
      const diff = Math.round((curr.getTime() - prev.getTime()) / 86400000);
      if (diff === 1) {
        currentRun++;
        if (currentRun > maxS) maxS = currentRun;
      } else if (diff > 1) {
        currentRun = 1;
      }
    }
    return maxS;
  };

  const filtered = records.filter(r => {
    const normDate = normalizeDateStrLocal(r.target_date);
    if (type === 'daily') {
      return normDate === todayStr;
    }
    const targetTime = normDate ? new Date(normDate + 'T00:00:00Z').getTime() : NaN;
    const subTime = r.submitted_at ? new Date(r.submitted_at).getTime() : (r.created_at ? new Date(r.created_at).getTime() : NaN);
    const effectiveTime = !isNaN(subTime) ? subTime : targetTime;

    if (type === 'weekly') {
      return !isNaN(effectiveTime) && effectiveTime >= sevenDaysAgoMs;
    }
    if (type === 'monthly') {
      return !isNaN(effectiveTime) && effectiveTime >= thirtyDaysAgoMs;
    }
    // 'all' or any other period includes all historical submissions
    return true;
  });

  // Pre-calculate user submission dates to accurately determine active streak vs gone
  const userDatesMap = {};
  records.forEach(r => {
    const email = (r.user_email || r.email || '').toLowerCase();
    if (!email) return;
    const d = normalizeDateStrLocal(r.target_date) || normalizeDateStrLocal(r.submitted_at) || normalizeDateStrLocal(r.created_at);
    if (!d) return;
    if (!userDatesMap[email]) userDatesMap[email] = new Set();
    userDatesMap[email].add(d);
  });

  const getUserStreakInfo = (email) => {
    const datesSet = userDatesMap[email];
    if (!datesSet || datesSet.size === 0) {
      return { streak: 0, isStreakActive: false };
    }
    const dates = Array.from(datesSet).sort().reverse();
    const parseD = (s) => {
      const parts = s.split('-').map(Number);
      return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
    };

    const tObj = parseD(todayStr);
    const yObj = new Date(tObj.getTime() - 86400000);
    const yesterdayStr = `${yObj.getUTCFullYear()}-${String(yObj.getUTCMonth() + 1).padStart(2, '0')}-${String(yObj.getUTCDate()).padStart(2, '0')}`;

    let currentStreak = 0;
    let startCheck = null;

    if (dates.includes(todayStr)) {
      startCheck = parseD(todayStr);
    } else if (dates.includes(yesterdayStr)) {
      startCheck = parseD(yesterdayStr);
    }

    if (startCheck) {
      let curr = startCheck;
      while (true) {
        const cy = curr.getUTCFullYear();
        const cm = String(curr.getUTCMonth() + 1).padStart(2, '0');
        const cd = String(curr.getUTCDate()).padStart(2, '0');
        const formatted = `${cy}-${cm}-${cd}`;
        if (dates.includes(formatted)) {
          currentStreak++;
          curr = new Date(curr.getTime() - 86400000);
        } else {
          break;
        }
      }
    }

    return {
      streak: currentStreak,
      isStreakActive: currentStreak > 0
    };
  };

  if (type === 'daily') {
    const list = filtered.map(r => {
      const email = (r.user_email || r.email || '').toLowerCase();
      const score = Number(r.score ?? r.total_marks ?? 0);
      const accuracy = Number(r.accuracy ?? r.percentage ?? 0);
      const timeTaken = Number(r.time_taken_seconds || 0);
      const sInfo = getUserStreakInfo(email);
      const activeStreak = Math.max(1, sInfo.streak || Number(r.streak || 1));
      return {
        user_email: email,
        email,
        user_name: r.user_name || r.name || email.split('@')[0] || 'Student',
        name: r.user_name || r.name || email.split('@')[0] || 'Student',
        score,
        accuracy,
        time_taken_seconds: timeTaken,
        streak: activeStreak,
        currentStreak: activeStreak,
        isStreakActive: true
      };
    }).sort((a, b) => b.score !== a.score ? b.score - a.score : a.time_taken_seconds - b.time_taken_seconds);

    return list.map((item, idx) => ({ rank: idx + 1, ...item }));
  }

  // Weekly, Monthly, or All-Time rolling aggregation
  const userMap = {};
  filtered.forEach(r => {
    const email = (r.user_email || r.email || '').toLowerCase();
    if (!email) return;
    if (!userMap[email]) {
      userMap[email] = {
        user_email: email,
        email,
        user_name: r.user_name || r.name || email.split('@')[0] || 'Student',
        name: r.user_name || r.name || email.split('@')[0] || 'Student',
        score: 0,
        totalAccuracySum: 0,
        totalTimeSeconds: 0,
        attemptsCount: 0,
        datesSeen: new Set()
      };
    }
    const dateKey = normalizeDateStrLocal(r.target_date) || normalizeDateStrLocal(r.submitted_at) || normalizeDateStrLocal(r.created_at);
    if (dateKey && userMap[email].datesSeen.has(dateKey)) {
      return;
    }
    if (dateKey) userMap[email].datesSeen.add(dateKey);

    userMap[email].score += Number(r.score ?? r.total_marks ?? 0);
    userMap[email].totalAccuracySum += Number(r.accuracy ?? r.percentage ?? 0);
    userMap[email].totalTimeSeconds += Number(r.time_taken_seconds || 0);
    userMap[email].attemptsCount += 1;
    if (r.user_name && r.user_name.trim() && !r.user_name.includes('@')) {
      userMap[email].user_name = r.user_name.trim();
      userMap[email].name = r.user_name.trim();
    }
  });

  const list = Object.values(userMap).map(u => {
    const sInfo = getUserStreakInfo(u.user_email);
    const maxStreakInWindow = calculateMaxConsecutiveStreak(Array.from(u.datesSeen));
    const streakToShow = (type === 'weekly' || type === 'monthly')
      ? maxStreakInWindow
      : (type === 'all' ? Math.max(maxStreakInWindow, sInfo.streak || 0) : sInfo.streak);
    const hasCurrentStreak = Boolean(sInfo.isStreakActive && sInfo.streak > 0);
    return {
      user_email: u.user_email,
      email: u.email,
      user_name: u.user_name,
      name: u.name,
      score: u.score,
      accuracy: u.attemptsCount > 0 ? parseFloat((u.totalAccuracySum / u.attemptsCount).toFixed(1)) : 0,
      time_taken_seconds: Math.round(u.totalTimeSeconds / u.attemptsCount),
      streak: streakToShow,
      currentStreak: sInfo.streak,
      isStreakActive: hasCurrentStreak,
      attemptsCount: u.attemptsCount
    };
  }).sort((a, b) => b.score !== a.score ? b.score - a.score : a.time_taken_seconds - b.time_taken_seconds);

  return list.map((item, idx) => ({ rank: idx + 1, ...item }));
};

  // 5. Fetch Leaderboard (Direct Supabase Primary -> Express API Fallback)
  const fetchLeaderboard = async (type = leaderboardTab) => {
    setLeaderboardLoading(true);
    try {
      const userEmail = user?.email || "";
      let fetched = false;

      // 1. Direct Supabase Query (Primary: instant, accurate 7D/30D rolling & All-Time calculation)
      if (supabase) {
        try {
          const { data: sbData, error: sbErr } = await supabase
            .from('jee_daily_submissions')
            .select('*')
            .limit(5000);

          if (!sbErr && Array.isArray(sbData) && sbData.length > 0) {
            const todayStr = getISTDateStrings().yyyyMMdd;
            const calculatedList = computeLeaderboardFromSubmissions(sbData, type, todayStr);
            setLeaderboard(calculatedList);

            // Compute and cache all-time list simultaneously for global search
            const allTimeList = computeLeaderboardFromSubmissions(sbData, 'all', todayStr);
            setAllTimeLeaderboard(allTimeList);

            if (userEmail) {
              const myRank = calculatedList.find(u => u.user_email.toLowerCase() === userEmail.toLowerCase());
              setCurrentUserRank(myRank || null);
            }
            fetched = true;
          }
        } catch (sbEx) {
          console.warn("[Leaderboard] Direct Supabase fetch note:", sbEx);
        }
      }

      // 2. Express API Fallback: if Supabase query failed or was empty
      if (!fetched) {
        try {
          const res = await fetch(`${API_BASE_URL}/api/leaderboard?type=${type}&userEmail=${encodeURIComponent(userEmail)}`);
          if (res.ok) {
            const data = await res.json();
            if (data.success && Array.isArray(data.leaderboard) && data.leaderboard.length > 0) {
              setLeaderboard(data.leaderboard);
              if (type === 'all') {
                setAllTimeLeaderboard(data.leaderboard);
              }
              setCurrentUserRank(data.currentUserRank || null);
              if (data.currentUserRank) {
                setUserStreak(prev => ({
                  currentStreak: data.currentUserRank.currentStreak ?? (type === 'daily' ? data.currentUserRank.streak : undefined) ?? prev.currentStreak ?? 0,
                  bestStreak: data.currentUserRank.bestStreak ?? prev.bestStreak ?? data.currentUserRank.streak ?? 0,
                  totalDaysAttempted: data.currentUserRank.totalDaysAttempted || prev.totalDaysAttempted || 1,
                  totalQuestionsAttempted: data.currentUserRank.totalQuestionsAttempted || prev.totalQuestionsAttempted || 3
                }));
              }
              fetched = true;
            }
          }
        } catch (err) {
          console.warn("[Leaderboard] Express API fallback note:", err);
        }
      }

      if (!fetched) {
        setLeaderboard([]);
        setCurrentUserRank(null);
      }
    } catch (err) {
      console.error("Failed to fetch leaderboard:", err);
    } finally {
      setLeaderboardLoading(false);
    }
  };

  // Pre-fetch All-Time leaderboard for global name search
  const fetchAllTimeLeaderboard = async () => {
    try {
      if (supabase) {
        const { data: sbData, error: sbErr } = await supabase
          .from('jee_daily_submissions')
          .select('*')
          .limit(5000);

        if (!sbErr && Array.isArray(sbData) && sbData.length > 0) {
          const todayStr = getISTDateStrings().yyyyMMdd;
          const allTimeList = computeLeaderboardFromSubmissions(sbData, 'all', todayStr);
          setAllTimeLeaderboard(allTimeList);
          return;
        }
      }

      const res = await fetch(`${API_BASE_URL}/api/leaderboard?type=all`);
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.leaderboard) && data.leaderboard.length > 0) {
          setAllTimeLeaderboard(data.leaderboard);
        }
      }
    } catch (e) {
      console.warn("[Leaderboard] fetchAllTimeLeaderboard note:", e);
    }
  };

  useEffect(() => {
    fetchLeaderboard(leaderboardTab);
    fetchAllTimeLeaderboard();
  }, [leaderboardTab, user]);


  // Format seconds into HH:MM:SS
  const formatTime = (seconds) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hrs.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  // Format elapsed time MM:SS (guards against NaN/undefined)
  const formatElapsed = (seconds) => {
    const s = Math.max(0, parseInt(seconds, 10) || 0);
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  // Handle Option selection
  const handleOptionSelect = (qId, optionIdx) => {
    if (attemptedToday) return;
    setUserAnswers(prev => ({
      ...prev,
      [qId]: optionIdx === prev[qId] ? null : optionIdx
    }));
  };

  // Submit Target handler
  const handleSubmit = async () => {
    if (!user || !user.email || attemptedToday) return;

    if (user.email.toLowerCase() === 'user@collegemap.in') {
      alert("Please sign in with your student account before submitting.");
      navigate("/login?redirect=/jee-daily-target");
      return;
    }

    const answeredCount = Object.values(userAnswers).filter(val => val !== null && val !== undefined).length;
    if (answeredCount < questions.length) {
      const confirm = window.confirm(
        `You have answered ${answeredCount} of ${questions.length} questions. Are you sure you want to submit?`
      );
      if (!confirm) return;
    }

    setIsSubmitting(true);
    try {
      if (!supabase) {
        throw new Error("Daily target sign-in is temporarily unavailable. Please try again later.");
      }
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token || !session.user?.email || session.user.email.trim().toLowerCase() !== user.email.trim().toLowerCase()) {
        alert("Your login session has expired. Please sign in again to submit your target.");
        setUser(null);
        navigate("/login?redirect=/jee-daily-target");
        return;
      }

      const cleanEmail = user.email.trim().toLowerCase();
      const cleanName = (user.name || cleanEmail.split("@")[0] || 'Student').trim();

      const payload = {
        userEmail: cleanEmail,
        userName: cleanName,
        answers: userAnswers,
        timeTakenSeconds: elapsedSeconds,
        questionSetId
      };

      let submittedOk = false;

      // 1. Try Express API submit (if backend endpoint is available)
      try {
        const res = await fetch(`${API_BASE_URL}/api/daily-target/submit`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${session.access_token}`
          },
          body: JSON.stringify(payload)
        });
        if (res.ok) {
          const data = await res.json();
          if (data.success) {
            setAttemptedToday(true);
            setSubmissionResult({
              score: data.score,
              correctAnswers: data.correctAnswers,
              incorrectAnswers: data.incorrectAnswers,
              unattempted: data.unattempted,
              accuracy: data.accuracy,
              timeTakenSeconds: data.timeTakenSeconds,
              answers: data.feedback
            });
            submittedOk = true;

          }
        } else if (res.status === 409) {
          const data = await res.json().catch(() => ({}));
          if (data.code === "QUESTION_SET_MISMATCH") {
            setQuestionLoadError(data.error || "Today's questions changed. Reload the current target before submitting.");
            setQuestions([]);
            setQuestionSetId("");
            setUserAnswers({});
            return;
          }
          alert(data.error || "You have already submitted today's target.");
          setAttemptedToday(true);
          // A repeated click or a delayed response must show the score already
          // stored by the server instead of leaving the result card at zeros.
          if (data.submission) {
            setSubmissionResult({
              score: data.submission.score ?? data.submission.total_marks ?? 0,
              correctAnswers: data.submission.correctAnswers ?? data.submission.correct_answers ?? 0,
              incorrectAnswers: data.submission.incorrectAnswers ?? data.submission.incorrect_answers ?? 0,
              unattempted: data.submission.unattempted ?? 0,
              accuracy: data.submission.accuracy ?? data.submission.percentage ?? 0,
              timeTakenSeconds: data.submission.timeTakenSeconds ?? data.submission.time_taken_seconds ?? 0,
              answers: data.submission.answers || data.submission.question_details || {}
            });
          }
          submittedOk = true;
        } else {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || "The daily target service could not save your submission.");
        }
      } catch (apiErr) {
        console.warn("[Submit] Daily target API request failed:", apiErr);
        throw apiErr;
      }

      // Scores are calculated and persisted only by the authenticated API.
      // A direct browser write is both insecure and rejected by Supabase RLS.
      if (!submittedOk) {
        throw new Error("Unable to save your submission to the shared leaderboard. Please try again.");
      }

      await fetchLeaderboard(leaderboardTab);
    } catch (err) {
      console.error("Error submitting daily target:", err);
      alert(err.message || "Submission encountered an error. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const getSubjectColor = (subject) => {
    switch (subject?.toLowerCase()) {
      case "physics":
        return { badgeClass: "subj-physics", icon: "⚛️" };
      case "chemistry":
        return { badgeClass: "subj-chem", icon: "🧪" };
      case "mathematics":
      case "maths":
      case "math":
        return { badgeClass: "subj-math", icon: "📐" };
      default:
        return { badgeClass: "subj-default", icon: "📝" };
    }
  };

  return (
    <main className="jee-daily-target-page">
      <Helmet>
        <title>JEE Daily Target & Leaderboard | CollegeMap</title>
        <meta
          name="description"
          content="Attempt today's 3 fresh JEE target questions (Physics, Chemistry, Math), get instant marking (+4/-1), and climb the Daily, Weekly, and Monthly Leaderboards."
        />
        <link rel="canonical" href="https://collegemap.in/jee-daily-target" />
      </Helmet>

      {/* Hero Header */}
      <section className="jdt-hero">
        <div className="jdt-hero-overlay"></div>
        <div className="jdt-container jdt-hero-content">
          <div className="jdt-badge-wrapper">
            <span className="jdt-live-pill">
              <span className="jdt-pulse-dot"></span> LIVE FOR TODAY {dateDisplay ? `(${dateDisplay})` : ''}
            </span>
            <span className="jdt-subject-tag">Physics • Chemistry • Mathematics</span>
          </div>

          <h1 className="jdt-title">
            JEE <span className="jdt-gradient-text">Daily Target</span> & Leaderboard
          </h1>
          <p className="jdt-subtitle">
            3 High-Yield Questions • JEE Standard Marking (+4 / -1) • Instant Analytics & Global Standings
          </p>

          {/* Countdown Card */}
          <div className="jdt-timer-card">
            <div className="jdt-timer-label">
              <Clock className="jdt-clock-icon" />
              <span>Target Resets In (IST):</span>
            </div>
            <div className="jdt-countdown">
              {formatTime(timeRemainingSeconds)}
            </div>
          </div>
        </div>
      </section>

      <div className="jdt-container jdt-main-body">
        {/* Authentication Gate if user is NOT logged in */}
        {!user && authChecked && (
          <section className="jdt-auth-gate">
            <div className="jdt-auth-card">
              <div className="jdt-lock-circle">
                <Lock className="jdt-lock-icon" />
              </div>
              <h2>Signed-in Access Only</h2>
              <p>
                To attempt today's target, record your accuracy, and secure your place on the JEE Daily Leaderboard, please sign in to your CollegeMap account.
              </p>
              <div className="jdt-auth-actions">
                <button
                  className="jdt-btn-primary"
                  onClick={() => navigate(`/login?redirect=${encodeURIComponent(location.pathname)}`)}
                >
                  <UserCheck className="jdt-btn-icon" /> Sign In to Attempt Target
                </button>
              </div>
              <div className="jdt-auth-perks">
                <div className="jdt-perk">✨ 3 Daily Questions</div>
                <div className="jdt-perk">⚡ Instant Score (+4 / -1)</div>
                <div className="jdt-perk">🏆 Daily, Weekly & Monthly Leaderboards</div>
                <div className="jdt-perk">🔥 Candidate Streak Badges</div>
              </div>
            </div>
          </section>
        )}

        <div className="jdt-layout-grid">
          {/* LEFT COLUMN: Practice Target Quiz & Results */}
          <div className="jdt-left-column">
            {user && (
              <section className="jdt-quiz-section">
                <div className="jdt-section-header">
                  <div>
                    <h2 className="jdt-section-title">
                      <Zap className="jdt-zap-icon" /> Today's Practice Target
                    </h2>
                    <p className="jdt-section-desc">
                      Select your options below. Click "Submit Target" when ready.
                    </p>
                  </div>

                  {!attemptedToday && (
                    <div className="jdt-stopwatch">
                      <Clock size={16} />
                      <span>Time Elapsed: <strong>{formatElapsed(elapsedSeconds)}</strong></span>
                    </div>
                  )}

                  {attemptedToday && (
                    <div className="jdt-completed-tag">
                      <CheckCircle2 size={18} />
                      <span>Target Completed Today</span>
                    </div>
                  )}
                </div>

                {loading ? (
                  <div className="jdt-loading-state">
                    <RefreshCw className="jdt-spin-icon" size={32} />
                    <p>Loading today's questions from Question Bank...</p>
                  </div>
                ) : questions.length === 0 ? (
                  <div className="jdt-empty-state">
                    <AlertCircle size={36} />
                    <p role="alert">
                      {questionLoadError || "Today's questions are not available."}
                    </p>
                    <button
                      type="button"
                      className="jdt-btn-primary"
                      onClick={() => setQuestionLoadAttempt(attempt => attempt + 1)}
                    >
                      <RefreshCw size={16} /> Retry
                    </button>
                  </div>
                ) : (
                  <div className="jdt-questions-list">
                    {questions.map((q, idx) => {
                      const subjMeta = getSubjectColor(q.subject);
                      const selectedOpt = userAnswers[q.id];
                      const feedbackItem = submissionResult?.answers ? submissionResult.answers[q.id] : null;

                      return (
                        <div key={q.id} className="jdt-question-card">
                          <div className="jdt-q-header">
                            <span className={`jdt-q-subject ${subjMeta.badgeClass}`}>
                              {subjMeta.icon} {q.subject}
                            </span>
                            <span className="jdt-q-number">Question {idx + 1} of {questions.length}</span>
                          </div>

                          <div className="jdt-q-text">{q.question}</div>

                          <div className="jdt-options-grid">
                            {q.options.map((opt, optIdx) => {
                              let optClass = "jdt-option-card";
                              if (selectedOpt === optIdx) {
                                optClass += " selected";
                              }

                              if (attemptedToday && feedbackItem) {
                                if (feedbackItem.correctOption === optIdx) {
                                  optClass += " is-correct";
                                } else if (selectedOpt === optIdx && feedbackItem.status === "incorrect") {
                                  optClass += " is-incorrect";
                                } else {
                                  optClass += " is-dimmed";
                                }
                              }

                              return (
                                <button
                                  key={optIdx}
                                  className={optClass}
                                  onClick={() => handleOptionSelect(q.id, optIdx)}
                                  disabled={attemptedToday}
                                >
                                  <span className="jdt-opt-letter">
                                    {String.fromCharCode(65 + optIdx)}
                                  </span>
                                  <span className="jdt-opt-text">{opt}</span>

                                  {attemptedToday && feedbackItem?.correctOption === optIdx && (
                                    <CheckCircle2 className="jdt-opt-result-icon correct" size={18} />
                                  )}
                                  {attemptedToday && selectedOpt === optIdx && feedbackItem?.status === "incorrect" && (
                                    <XCircle className="jdt-opt-result-icon incorrect" size={18} />
                                  )}
                                </button>
                              );
                            })}
                          </div>

                          {attemptedToday && feedbackItem && (
                            <div className={`jdt-feedback-box ${feedbackItem.status}`}>
                              {feedbackItem.status === "correct" && (
                                <div className="jdt-fb-msg success">
                                  <CheckCircle2 size={16} /> <strong>Correct!</strong> +4 Marks
                                </div>
                              )}
                              {feedbackItem.status === "incorrect" && (
                                <div className="jdt-fb-msg danger">
                                  <XCircle size={16} /> <strong>Incorrect.</strong> -1 Mark (Correct Answer: Option {String.fromCharCode(65 + feedbackItem.correctOption)})
                                </div>
                              )}
                              {feedbackItem.status === "unattempted" && (
                                <div className="jdt-fb-msg warning">
                                  <AlertCircle size={16} /> <strong>Unattempted.</strong> 0 Marks (Correct Answer: Option {String.fromCharCode(65 + feedbackItem.correctOption)})
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {!attemptedToday && (
                      <div className="jdt-submit-bar">
                        <div className="jdt-submit-info">
                          <span>Answered: <strong>{Object.values(userAnswers).filter(v => v !== null && v !== undefined).length} / {questions.length}</strong></span>
                          <span className="jdt-marking-pill">Scheme: +4 Correct | -1 Wrong | 0 Skip</span>
                        </div>

                        <button
                          className="jdt-submit-btn"
                          onClick={handleSubmit}
                          disabled={isSubmitting}
                        >
                          {isSubmitting ? (
                            <>
                              <RefreshCw className="jdt-spin-icon" size={18} /> Submitting...
                            </>
                          ) : (
                            <>
                              Submit Target <ChevronRight size={18} />
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {attemptedToday && submissionResult && (
                  <div className="jdt-result-summary-card">
                    <div className="jdt-result-header">
                      <Award className="jdt-trophy-icon" size={28} />
                      <div>
                        <h3>Target Result for Today</h3>
                        <p>Great effort! Your score has been logged to the leaderboard.</p>
                      </div>
                    </div>

                    <div className="jdt-metrics-grid">
                      <div className="jdt-metric-card score">
                        <div className="jdt-metric-val">{submissionResult.score ?? submissionResult.total_marks ?? 0} / 12</div>
                        <div className="jdt-metric-lbl">Total Score</div>
                      </div>

                      <div className="jdt-metric-card accuracy">
                        <div className="jdt-metric-val">{submissionResult.accuracy ?? submissionResult.percentage ?? 0}%</div>
                        <div className="jdt-metric-lbl">Accuracy</div>
                      </div>

                      <div className="jdt-metric-card time">
                        <div className="jdt-metric-val">{formatElapsed(submissionResult.timeTakenSeconds ?? submissionResult.time_taken_seconds ?? 0)}</div>
                        <div className="jdt-metric-lbl">Time Taken</div>
                      </div>

                      <div className="jdt-metric-card breakdown">
                        <div className="jdt-breakdown-row">
                          <span className="dot correct"></span> Correct: <strong>{submissionResult.correctAnswers ?? submissionResult.correct_answers ?? 0}</strong>
                        </div>
                        <div className="jdt-breakdown-row">
                          <span className="dot incorrect"></span> Incorrect: <strong>{submissionResult.incorrectAnswers ?? submissionResult.incorrect_answers ?? 0}</strong>
                        </div>
                        <div className="jdt-breakdown-row">
                          <span className="dot unattempted"></span> Skipped: <strong>{submissionResult.unattempted ?? 0}</strong>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </section>
            )}
          </div>

          {/* RIGHT COLUMN SIDEBAR: Candidate Streak & Live Leaderboard */}
          <aside className="jdt-right-column">
            {/* Candidate Streak Banner Card */}
            {user && (() => {
              const rankCurrentStreak = currentUserRank?.currentStreak !== undefined
                ? Number(currentUserRank.currentStreak)
                : (currentUserRank?.isStreakActive ? Number(currentUserRank?.streak || 0) : 0);
              const activeUserStreak = Math.max(rankCurrentStreak, userStreak.currentStreak || 0, attemptedToday ? 1 : 0);
              const hasActiveStreak = activeUserStreak > 0;
              const bestUserStreak = Math.max(
                currentUserRank?.bestStreak || 0,
                userStreak.bestStreak || 0,
                currentUserRank?.streak || 0,
                activeUserStreak
              );
              return (
              <div className="jdt-streak-card">
                <div className="jdt-streak-header">
                  <div className={`jdt-flame-icon-box ${hasActiveStreak ? '' : 'gone'}`}>
                    <Flame className={`jdt-flame-icon ${hasActiveStreak ? '' : 'gray'}`} size={26} />
                  </div>
                  <div>
                    <h3 className="jdt-streak-title">Your Target Streak & Activity</h3>
                    <p className="jdt-streak-subtitle">Consistency is key to cracking JEE Mains & Advanced</p>
                  </div>
                </div>

                <div className="jdt-streak-metrics-grid">
                  <div className={`jdt-streak-stat-box highlight ${hasActiveStreak ? '' : 'gone'}`}>
                    <span className="jdt-streak-num">
                      <span className={`jdt-flame ${hasActiveStreak ? '' : 'gray'}`}>🔥</span>{' '}
                      {activeUserStreak} Days
                    </span>
                    <span className="jdt-streak-lbl">
                      {hasActiveStreak ? 'Active Streak' : 'Streak Inactive'}
                    </span>
                  </div>
                  <div className="jdt-streak-stat-box">
                    <span className="jdt-streak-num">🏆 {bestUserStreak} Days</span>
                    <span className="jdt-streak-lbl">Best Streak</span>
                  </div>
                  <div className="jdt-streak-stat-box">
                    <span className="jdt-streak-num">📅 {Math.max(currentUserRank?.totalDaysAttempted || 0, userStreak.totalDaysAttempted || 0, attemptedToday ? 1 : 0)}</span>
                    <span className="jdt-streak-lbl">Days Attempted</span>
                  </div>
                  <div className="jdt-streak-stat-box">
                    <span className="jdt-streak-num">📝 {Math.max(currentUserRank?.totalQuestionsAttempted || 0, userStreak.totalQuestionsAttempted || 0, attemptedToday ? (questions.length || 3) : 0)}</span>
                    <span className="jdt-streak-lbl">Questions Solved</span>
                  </div>
                </div>
              </div>
              );
            })()}

            {/* Sidebar Leaderboard Section */}
            <section className="jdt-leaderboard-section">
              <div className="jdt-lb-header">
                <div>
                  <h2 className="jdt-section-title">
                    <Trophy className="jdt-trophy-gold" size={20} /> Live Leaderboard
                  </h2>
                  <p className="jdt-section-desc">
                    Rankings & Candidate Streaks
                  </p>
                </div>

                <div className="jdt-lb-tabs">
                  <button
                    className={`jdt-tab-btn ${leaderboardTab === "daily" ? "active" : ""}`}
                    onClick={() => setLeaderboardTab("daily")}
                    title="Today's Target Submissions"
                  >
                    <Calendar size={13} /> Daily
                  </button>
                  <button
                    className={`jdt-tab-btn ${leaderboardTab === "weekly" ? "active" : ""}`}
                    onClick={() => setLeaderboardTab("weekly")}
                    title="Past 7 Days Rolling Leaderboard"
                  >
                    <Sparkles size={13} /> Weekly (7D)
                  </button>
                  <button
                    className={`jdt-tab-btn ${leaderboardTab === "monthly" ? "active" : ""}`}
                    onClick={() => setLeaderboardTab("monthly")}
                    title="Last 30 Days Rolling Leaderboard"
                  >
                    <Trophy size={13} /> Monthly (30D)
                  </button>
                  <button
                    className={`jdt-tab-btn ${leaderboardTab === "all" ? "active" : ""}`}
                    onClick={() => setLeaderboardTab("all")}
                    title="All-Time Historical Leaderboard"
                  >
                    <Award size={13} /> All Time
                  </button>
                </div>
              </div>

              {/* Search Bar for Leaderboard (Searches All-Time Candidates) */}
              <div className="jdt-lb-search-wrapper">
                <div className="jdt-lb-search-box">
                  <Search className="jdt-lb-search-icon" size={15} />
                  <input
                    type="text"
                    className="jdt-lb-search-input"
                    placeholder="Search candidate name, email, or rank (All-Time)..."
                    value={leaderboardSearch}
                    onChange={(e) => setLeaderboardSearch(e.target.value)}
                  />
                  {leaderboardSearch && (
                    <button
                      type="button"
                      className="jdt-lb-search-clear"
                      onClick={() => setLeaderboardSearch("")}
                      title="Clear search"
                      aria-label="Clear search"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
                <div className="jdt-lb-search-meta">
                  {isSearching ? (
                    <>
                      <span>
                        Showing {filteredLeaderboard.length} student{filteredLeaderboard.length !== 1 ? 's' : ''} in <strong>All-Time</strong> records
                      </span>
                      <button type="button" className="jdt-search-clear-link" onClick={() => setLeaderboardSearch("")}>Clear filter</button>
                    </>
                  ) : leaderboard.length > 0 ? (
                    <span>{leaderboard.length} student{leaderboard.length !== 1 ? 's' : ''} ranked</span>
                  ) : (
                    <span>No active participants yet</span>
                  )}
                </div>
              </div>

              {user && currentUserRank && (
                <div className="jdt-user-rank-banner">
                  <div className="jdt-user-rank-info">
                    <span className="jdt-user-rank-badge">Your Rank: #{currentUserRank.rank}</span>
                    <span className="jdt-user-name-text"><strong>{currentUserRank.user_name || currentUserRank.name || user.name || "You"}</strong></span>
                  </div>
                  <div className="jdt-user-rank-stats">
                    <span>Score: <strong>{currentUserRank.score ?? currentUserRank.total_marks ?? 0} pts</strong></span>
                    {(() => {
                      const uStreak = currentUserRank.streak ?? userStreak.currentStreak ?? (attemptedToday ? 1 : 0);
                      const hasCurrentStreak = Boolean(
                        currentUserRank.isStreakActive &&
                        (currentUserRank.currentStreak !== undefined
                          ? Number(currentUserRank.currentStreak) > 0
                          : (userStreak.currentStreak > 0 || attemptedToday))
                      );
                      return (
                        <span>
                          Streak: <strong className={hasCurrentStreak ? '' : 'jdt-streak-gone'}>
                            <span className={`jdt-flame ${hasCurrentStreak ? '' : 'gray'}`}>🔥</span> {uStreak}d
                          </strong>
                        </span>
                      );
                    })()}
                  </div>
                </div>
              )}

              <div className="jdt-table-wrapper">
                {leaderboardLoading ? (
                  <div className="jdt-table-loading">
                    <RefreshCw className="jdt-spin-icon" size={24} />
                    <p>Updating rankings...</p>
                  </div>
                ) : (!isSearching && leaderboard.length === 0) ? (
                  <div className="jdt-table-empty">
                    <HelpCircle size={28} />
                    <p>No submissions yet for this period. Be the first to submit!</p>
                  </div>
                ) : filteredLeaderboard.length === 0 ? (
                  <div className="jdt-table-empty">
                    <Search size={28} />
                    <p>No candidates found matching "{leaderboardSearch}" across all-time records.</p>
                    <button type="button" className="jdt-search-clear-btn" onClick={() => setLeaderboardSearch("")}>
                      Clear Search
                    </button>
                  </div>
                ) : (
                  <table className="jdt-lb-table">
                    <thead>
                      <tr>
                        <th className="jdt-col-rank">Rank</th>
                        <th className="jdt-col-name">Student</th>
                        <th className="jdt-col-streak">Streak</th>
                        <th className="jdt-col-score">Score</th>
                        <th className="jdt-col-accuracy">Acc</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredLeaderboard.map((row) => {
                        const rowEmail = (row.user_email || row.email || "").toLowerCase();
                        const isCurrentUser = user && rowEmail === user.email?.toLowerCase();
                        const studentName = row.user_name || row.name || (rowEmail ? rowEmail.split('@')[0] : "Student");
                        const accuracyVal = row.accuracy ?? row.percentage ?? 0;
                        let rankBadge = null;
                        let rankRowClass = isCurrentUser ? "jdt-row-current" : "";

                        if (row.rank === 1) {
                          rankBadge = <span className="jdt-medal gold">🥇 1st</span>;
                          rankRowClass += " jdt-row-gold";
                        } else if (row.rank === 2) {
                          rankBadge = <span className="jdt-medal silver">🥈 2nd</span>;
                          rankRowClass += " jdt-row-silver";
                        } else if (row.rank === 3) {
                          rankBadge = <span className="jdt-medal bronze">🥉 3rd</span>;
                          rankRowClass += " jdt-row-bronze";
                        } else {
                          rankBadge = <span className="jdt-rank-num">#{row.rank}</span>;
                        }

                        return (
                          <tr key={row.rank || row.id || rowEmail} className={rankRowClass}>
                            <td className="jdt-col-rank">{rankBadge}</td>
                            <td className="jdt-col-name">
                              <div className="jdt-name-cell">
                                <span className="jdt-student-name" title={studentName}>{studentName}</span>
                                {isCurrentUser && <span className="jdt-you-pill">YOU</span>}
                                {isSearching && (
                                  leaderboard.some(u => (u.user_email || u.email || '').toLowerCase() === rowEmail) ? (
                                    <span className="jdt-active-pill" title="Attempted in current period">Active</span>
                                  ) : (
                                    <span className="jdt-history-pill" title="Historical candidate">All-Time</span>
                                  )
                                )}
                              </div>
                            </td>
                            <td className="jdt-col-streak">
                              {(() => {
                                const sCount = Number(row.streak || 0);
                                const hasCurrentStreak = Boolean(
                                  row.isStreakActive &&
                                  (row.currentStreak !== undefined ? Number(row.currentStreak) > 0 : sCount > 0)
                                );
                                return (
                                  <span
                                    className={`jdt-streak-pill ${hasCurrentStreak ? 'active' : 'gone'}`}
                                    title={hasCurrentStreak ? `Active streak: ${sCount}d` : `Current streak inactive / Max in period: ${sCount}d`}
                                  >
                                    <span className={`jdt-flame ${hasCurrentStreak ? '' : 'gray'}`}>🔥</span> {sCount}d
                                  </span>
                                );
                              })()}
                            </td>
                            <td className="jdt-col-score">
                              <strong className="jdt-score-text">{row.score ?? row.total_marks ?? 0} pts</strong>
                            </td>
                            <td className="jdt-col-accuracy">{accuracyVal}%</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </section>
          </aside>
        </div>
      </div>
    </main>
  );
};

export default JEEDailyTarget;
