import React, { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { supabase } from "../../supabaseClient";
import { useAuth } from "../../context/AuthContext";
import { useUserProfile } from "../../context/UserProfileContext";
import { saveUserProfile, getUserProfile } from "../../services/supabaseService";
import Seo from "../../components/Seo/Seo";
import "./login2.css";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_DIGITS_MIN = 10;
const PHONE_DIGITS_MAX = 15;

const normalizePhone = (value) => value.replace(/\D/g, "");

const POST_AUTH_REDIRECT_KEY = "postAuthRedirectTo";

const sanitizeRedirectPath = (path) => {
	if (!path || typeof path !== "string") return "/";
	const trimmed = path.trim();
	if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return "/";
	return trimmed;
};

const getAuthRedirectUrl = () => {
	if (typeof window !== "undefined" && window.location?.origin) {
		return `${window.location.origin.replace(/\/+$/, "")}/login`;
	}
	const explicitUrl = (process.env.REACT_APP_AUTH_REDIRECT_URL || "").trim();
	if (explicitUrl) return explicitUrl;
	return "/login";
};

const getOAuthDestinationUrl = (targetPath) => {
	const cleanPath = sanitizeRedirectPath(targetPath);
	if (typeof window !== "undefined" && window.location?.origin) {
		return `${window.location.origin.replace(/\/+$/, "")}${cleanPath}`;
	}
	return cleanPath;
};

const generateGoogleNonce = async () => {
	const randomBytes = new Uint8Array(16);
	window.crypto.getRandomValues(randomBytes);
	const rawNonce = Array.from(randomBytes)
		.map((b) => b.toString(16).padStart(2, "0"))
		.join("");
	if (!window.crypto?.subtle) {
		return { rawNonce, hashedNonce: rawNonce };
	}
	const encoder = new TextEncoder();
	const hashBuffer = await window.crypto.subtle.digest("SHA-256", encoder.encode(rawNonce));
	const hashedNonce = Array.from(new Uint8Array(hashBuffer))
		.map((b) => b.toString(16).padStart(2, "0"))
		.join("");
	return { rawNonce, hashedNonce };
};

const parseAuthParams = () => {
	const search = new URLSearchParams(window.location.search || "");
	const hash = window.location.hash || "";
	const hashParams = new URLSearchParams(hash.startsWith("#") ? hash.slice(1) : hash);
	const get = (key) => search.get(key) || hashParams.get(key) || "";
	return {
		search,
		hashParams,
		type: get("type"),
		tokenHash: get("token_hash"),
		accessToken: get("access_token"),
		code: get("code"),
		error: get("error"),
		errorCode: get("error_code"),
		errorDescription: (get("error_description") || "").replace(/\+/g, " "),
	};
};

const clearAuthParamsFromUrl = () => {
	if (!window.location.search && !window.location.hash) return;
	window.history.replaceState(null, "", `${window.location.pathname}`);
};

const isExistingUnconfirmedSignup = (user) => {
	if (!user) return false;
	return !Array.isArray(user.identities) || user.identities.length === 0;
};

const getFriendlyError = (message) => {
	if (!message) return "Unable to sign in. Please try again.";
	const normalized = message.toLowerCase();

	if (normalized.includes("invalid login credentials")) {
		return "Invalid email or password.";
	}

	if (normalized.includes("email not confirmed")) {
		return "Please confirm your email before logging in.";
	}

	if (normalized.includes("otp_expired") || normalized.includes("email link is invalid") || normalized.includes("token has expired")) {
		return "This confirmation link is invalid or has expired. Enter your email and resend the verification mail.";
	}

	if (normalized.includes("over_email_send_rate_limit") || normalized.includes("rate limit")) {
		return "Too many emails were sent. Please wait a minute, then resend verification.";
	}

	if (normalized.includes("network")) {
		return "Network issue detected. Please check your connection.";
	}

	if (normalized.includes("user already registered")) {
		return "This email is already registered. Please sign in instead.";
	}

	return message;
};

const isEmailNotConfirmedError = (message) => {
	return (message || "").toLowerCase().includes("email not confirmed");
};

const Login2 = () => {
	const navigate = useNavigate();
	const location = useLocation();
	const { user, isLoggedIn, login } = useAuth();
	const { setProfile } = useUserProfile();

	const [email, setEmail] = useState("");
	const [fullName, setFullName] = useState("");
	const [phone, setPhone] = useState("");
	const [password, setPassword] = useState("");
	const [confirmPassword, setConfirmPassword] = useState("");
	const [loading, setLoading] = useState(false);
	const [googleLoading, setGoogleLoading] = useState(false);
	const [error, setError] = useState("");
	const [notice, setNotice] = useState("");
	const [showPassword, setShowPassword] = useState(false);
	const [authMode, setAuthMode] = useState("signin");
	const [canResendVerification, setCanResendVerification] = useState(false);
	const [resendingVerification, setResendingVerification] = useState(false);
	const [forgotMode, setForgotMode] = useState(false);
	const [recoveryMode, setRecoveryMode] = useState(false);
	const [newPassword, setNewPassword] = useState("");
	const [confirmNewPassword, setConfirmNewPassword] = useState("");

	const redirectTo = useMemo(() => {
		const queryRedirect = new URLSearchParams(location.search || "").get("redirect");
		const storedRedirect = sessionStorage.getItem(POST_AUTH_REDIRECT_KEY);
		return sanitizeRedirectPath(location.state?.redirectTo || queryRedirect || storedRedirect || "/");
	}, [location.search, location.state]);

	const googleClientId = (process.env.REACT_APP_GOOGLE_CLIENT_ID || "").trim();
	const authRedirectUrl = useMemo(() => getAuthRedirectUrl(), []);
	const authCallbackHandled = useRef(false);
	const redirectingRef = useRef(false);
	const googleBtnRef = useRef(null);
	const googleNonceRef = useRef("");
	const [gisReady, setGisReady] = useState(false);
	const isBusy = loading || googleLoading || resendingVerification;

	useEffect(() => {
		if (!isLoggedIn || !user?.email || recoveryMode || forgotMode) return;
		const params = parseAuthParams();
		if (params.type === "recovery" || params.error || params.errorCode || params.tokenHash) return;

		let cancelled = false;
		const finishLoginRedirect = async () => {
			if (redirectingRef.current) return;
			redirectingRef.current = true;
			try {
				sessionStorage.setItem("userEmail", user.email);
				const profile = await getUserProfile(user.email);
				if (cancelled) {
					redirectingRef.current = false;
					return;
				}
				if (profile) {
					setProfile(profile);
				} else if (user.name) {
					setProfile({
						email: user.email,
						name: user.name,
						phone: user.phone || "",
					});
				}
				const target = sanitizeRedirectPath(
					sessionStorage.getItem(POST_AUTH_REDIRECT_KEY) || redirectTo
				);
				sessionStorage.removeItem(POST_AUTH_REDIRECT_KEY);
				clearAuthParamsFromUrl();
				navigate(target, { replace: true });
			} catch {
				redirectingRef.current = false;
			}
		};

		finishLoginRedirect();
		return () => {
			cancelled = true;
		};
	}, [forgotMode, isLoggedIn, navigate, redirectTo, recoveryMode, setProfile, user]);

	useEffect(() => {
		if (authCallbackHandled.current) return;
		const params = parseAuthParams();
		const hasCallback = Boolean(
			params.error ||
			params.errorCode ||
			params.errorDescription ||
			params.type ||
			params.tokenHash ||
			params.accessToken ||
			params.code
		);
		if (!hasCallback) return;
		authCallbackHandled.current = true;

		if (params.error || params.errorCode || params.errorDescription) {
			setAuthMode("signin");
			const errText = params.errorDescription || params.errorCode || params.error;
			if (!errText.toLowerCase().includes("access_denied")) {
				setCanResendVerification(true);
			}
			setError(getFriendlyError(errText));
			clearAuthParamsFromUrl();
			sessionStorage.removeItem(POST_AUTH_REDIRECT_KEY);
			return;
		}

		if (params.type === "recovery" && !params.tokenHash) {
			setRecoveryMode(true);
			setForgotMode(false);
			setAuthMode("signin");
			setError("");
			setNotice("Enter a new password to complete your reset.");
			return;
		}

		const sessionUserData = (sessionUser, accessToken) => ({
			token: accessToken,
			email: sessionUser.email,
			id: sessionUser.id,
			name:
				sessionUser.user_metadata?.display_name ||
				sessionUser.user_metadata?.name ||
				sessionUser.user_metadata?.full_name ||
				"",
			phone: sessionUser.user_metadata?.phone_number || sessionUser.user_metadata?.phone || "",
		});

		const hydrateAndRedirect = async (session) => {
			if (!session?.access_token || !session?.user || redirectingRef.current) return;
			redirectingRef.current = true;
			const userData = sessionUserData(session.user, session.access_token);
			login(userData);
			if (session.user.email) {
				sessionStorage.setItem("userEmail", session.user.email);
				const profile = await getUserProfile(session.user.email);
				if (profile) {
					setProfile(profile);
				} else if (userData.name) {
					setProfile({
						email: session.user.email,
						name: userData.name,
						phone: userData.phone || "",
					});
				}
			}
			const target = sanitizeRedirectPath(
				sessionStorage.getItem(POST_AUTH_REDIRECT_KEY) || redirectTo
			);
			sessionStorage.removeItem(POST_AUTH_REDIRECT_KEY);
			clearAuthParamsFromUrl();
			navigate(target, { replace: true });
		};

		const completeVerifiedSession = async () => {
			if (!supabase) return;

			if (params.tokenHash && params.type) {
				const { data, error: verifyError } = await supabase.auth.verifyOtp({
					token_hash: params.tokenHash,
					type: params.type,
				});
				if (verifyError) {
					setAuthMode("signin");
					setCanResendVerification(params.type === "signup");
					setError(getFriendlyError(verifyError.message));
					clearAuthParamsFromUrl();
					return;
				}
				clearAuthParamsFromUrl();
				if (params.type === "recovery") {
					setRecoveryMode(true);
					setForgotMode(false);
					setAuthMode("signin");
					setNotice("Enter a new password to complete your reset.");
					return;
				}
				if (data?.session) {
					await hydrateAndRedirect(data.session);
				}
				return;
			}

			if (params.code) {
				const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(params.code);
				if (exchangeError) {
					setError(getFriendlyError(exchangeError.message));
					clearAuthParamsFromUrl();
					sessionStorage.removeItem(POST_AUTH_REDIRECT_KEY);
					return;
				}
				if (data?.session) {
					await hydrateAndRedirect(data.session);
					return;
				}
			}

			const { data: { session } } = await supabase.auth.getSession();
			if (session?.access_token && session.user && (params.type === "signup" || params.accessToken || params.code)) {
				await hydrateAndRedirect(session);
				return;
			}

			if (params.accessToken) {
				const { data: listenerData } = supabase.auth.onAuthStateChange(async (event, authSession) => {
					if ((event === "SIGNED_IN" || event === "INITIAL_SESSION") && authSession) {
						listenerData?.subscription?.unsubscribe();
						await hydrateAndRedirect(authSession);
					}
				});
			}
		};

		completeVerifiedSession();
	}, [location.hash, location.search, login, navigate, redirectTo, setProfile]);

	const validateForm = () => {
		if (!email.trim() || !password.trim()) {
			setError("Please enter both email and password.");
			return false;
		}

		if (authMode === "signup" && fullName.trim().length < 2) {
			setError("Please enter your full name.");
			return false;
		}

		if (authMode === "signup") {
			const normalizedPhone = normalizePhone(phone);
			if (normalizedPhone.length < PHONE_DIGITS_MIN || normalizedPhone.length > PHONE_DIGITS_MAX) {
				setError("Please enter a valid phone number.");
				return false;
			}
		}

		if (!emailPattern.test(email.trim())) {
			setError("Please enter a valid email address.");
			return false;
		}

		if (password.length < 6) {
			setError("Password must be at least 6 characters.");
			return false;
		}

		if (authMode === "signup" && password !== confirmPassword) {
			setError("Password and confirm password do not match.");
			return false;
		}

		return true;
	};

	const handleSubmit = async (event) => {
		event.preventDefault();
		setError("");
		setNotice("");
		setCanResendVerification(false);

		if (!supabase) {
			setError("Supabase is not configured. Add REACT_APP_SUPABASE_URL and REACT_APP_SUPABASE_ANON_KEY.");
			return;
		}

		if (!validateForm()) {
			return;
		}

		setLoading(true);

		try {
			if (authMode === "signin") {
				const { data, error: signInError } = await supabase.auth.signInWithPassword({
					email: email.trim().toLowerCase(),
					password,
				});

				if (signInError) {
					if (isEmailNotConfirmedError(signInError.message)) {
						setCanResendVerification(true);
					}
					setError(getFriendlyError(signInError.message));
					return;
				}

				const accessToken = data?.session?.access_token;
				const currentUser = data?.user;

				if (!accessToken || !currentUser) {
					setError("Login succeeded but session data is missing. Please sign in again.");
					return;
				}

				const userData = {
					token: accessToken,
					email: currentUser.email,
					id: currentUser.id,
				};

				redirectingRef.current = true;
				login(userData);

				if (currentUser.email) {
					sessionStorage.setItem("userEmail", currentUser.email);
				}

				// Fetch user profile from users table and populate context (cached)
				const profile = await getUserProfile(currentUser.email);
				if (profile) {
					setProfile(profile);
				} else {
					// Fallback: build profile from Supabase Auth metadata
					const meta = currentUser.user_metadata || {};
					const fallbackProfile = {
						email: currentUser.email,
						name: meta.display_name || meta.name || meta.full_name || '',
						phone: meta.phone_number || meta.phone || '',
					};
					if (fallbackProfile.name) {
						setProfile(fallbackProfile);
					}
				}

				sessionStorage.removeItem(POST_AUTH_REDIRECT_KEY);
				navigate(redirectTo, { replace: true });
				return;
			}

			const normalizedSignupPhone = normalizePhone(phone);

			const { data, error: signUpError } = await supabase.auth.signUp({
				email: email.trim().toLowerCase(),
				password,
				options: {
					emailRedirectTo: authRedirectUrl,
					data: {
						display_name: fullName.trim(),
						name: fullName.trim(),
						full_name: fullName.trim(),
						phone_number: normalizedSignupPhone,
						phone: normalizedSignupPhone,
					},
				},
			});

			if (signUpError) {
				setError(getFriendlyError(signUpError.message));
				return;
			}

			if (isExistingUnconfirmedSignup(data?.user)) {
				setAuthMode("signin");
				setCanResendVerification(true);
				const { error: resendError } = await supabase.auth.resend({
					type: "signup",
					email: email.trim().toLowerCase(),
					options: { emailRedirectTo: authRedirectUrl },
				});
				if (resendError) {
					setError(
						getFriendlyError(resendError.message).toLowerCase().includes("already")
							? "This email is already registered. Please sign in instead."
							: getFriendlyError(resendError.message)
					);
					return;
				}
				setNotice("This email is already registered but not confirmed. We sent a new verification email. Check inbox and spam.");
				return;
			}

			// Save user details to the users table
			const savedProfile = await saveUserProfile({
				name: fullName.trim(),
				email: email.trim().toLowerCase(),
				phone: normalizedSignupPhone,
			});
			if (savedProfile) {
				setProfile(savedProfile);
			}

			if (data?.session?.access_token && data?.user) {
				const userData = {
					token: data.session.access_token,
					email: data.user.email,
					id: data.user.id,
					name: fullName.trim(),
					phone: normalizedSignupPhone,
				};
				redirectingRef.current = true;
				login(userData);
				if (data.user.email) {
					sessionStorage.setItem("userEmail", data.user.email);
				}
				sessionStorage.removeItem(POST_AUTH_REDIRECT_KEY);
				navigate(redirectTo, { replace: true });
				return;
			}

			setNotice("Account created. Check your inbox and spam folder for a message from CollegeMap (noreply@collegemap.in), then confirm your email.");
			setAuthMode("signin");
			setCanResendVerification(true);
			setFullName("");
			setPhone("");
			setPassword("");
			setConfirmPassword("");
		} catch (err) {
			setError(getFriendlyError(err?.message));
		} finally {
			setLoading(false);
		}
	};

	const handleResendVerification = async () => {
		setError("");
		setNotice("");

		if (!supabase) {
			setError("Supabase is not configured. Add REACT_APP_SUPABASE_URL and REACT_APP_SUPABASE_ANON_KEY.");
			return;
		}

		if (!emailPattern.test(email.trim())) {
			setError("Enter a valid email to resend verification.");
			return;
		}

		setResendingVerification(true);

		try {
			const { error: resendError } = await supabase.auth.resend({
				type: "signup",
				email: email.trim().toLowerCase(),
				options: {
					emailRedirectTo: authRedirectUrl,
				},
			});

			if (resendError) {
				setError(getFriendlyError(resendError.message));
				return;
			}

			setNotice("Verification email sent again. Please check inbox and spam folders.");
		} catch (err) {
			setError(getFriendlyError(err?.message));
		} finally {
			setResendingVerification(false);
		}
	};

	const openForgotPassword = () => {
		setForgotMode(true);
		setRecoveryMode(false);
		setError("");
		setNotice("");
		setCanResendVerification(false);
	};

	const closeForgotPassword = () => {
		setForgotMode(false);
		setError("");
		setNotice("");
	};

	const handleForgotPassword = async (event) => {
		event.preventDefault();
		setError("");
		setNotice("");

		if (!supabase) {
			setError("Supabase is not configured. Add REACT_APP_SUPABASE_URL and REACT_APP_SUPABASE_ANON_KEY.");
			return;
		}

		if (!emailPattern.test(email.trim())) {
			setError("Enter a valid email to receive the reset link.");
			return;
		}

		setLoading(true);
		try {
			const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
				redirectTo: authRedirectUrl,
			});

			if (resetError) {
				setError(getFriendlyError(resetError.message));
				return;
			}

			setNotice("Password reset link sent. Check inbox and spam folders.");
		} catch (err) {
			setError(getFriendlyError(err?.message));
		} finally {
			setLoading(false);
		}
	};

	const handleRecoveryPasswordUpdate = async (event) => {
		event.preventDefault();
		setError("");
		setNotice("");

		if (!supabase) {
			setError("Supabase is not configured. Add REACT_APP_SUPABASE_URL and REACT_APP_SUPABASE_ANON_KEY.");
			return;
		}

		if (newPassword.length < 6) {
			setError("New password must be at least 6 characters.");
			return;
		}

		if (newPassword !== confirmNewPassword) {
			setError("New password and confirm password do not match.");
			return;
		}

		setLoading(true);
		try {
			const { error: updateError } = await supabase.auth.updateUser({
				password: newPassword,
			});

			if (updateError) {
				setError(getFriendlyError(updateError.message));
				return;
			}

			await supabase.auth.signOut();
			setRecoveryMode(false);
			setNewPassword("");
			setConfirmNewPassword("");
			setShowPassword(false);
			setNotice("Password updated successfully. Please sign in with your new password.");

			if (window.location.hash) {
				window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
			}
		} catch (err) {
			setError(getFriendlyError(err?.message));
		} finally {
			setLoading(false);
		}
	};

	useEffect(() => {
		if (!googleClientId || !supabase || forgotMode || recoveryMode) {
			setGisReady(false);
			return undefined;
		}

		let cancelled = false;

		const initGoogleButton = async () => {
			if (cancelled || !window.google?.accounts?.id || !googleBtnRef.current) return;
			try {
				const { rawNonce, hashedNonce } = await generateGoogleNonce();
				if (cancelled || !googleBtnRef.current) return;
				googleNonceRef.current = rawNonce;

				window.google.accounts.id.initialize({
					client_id: googleClientId,
					nonce: hashedNonce,
					callback: async (response) => {
						if (!response?.credential) {
							setError("Google sign-in did not return a credential. Please try again.");
							return;
						}
						setError("");
						setNotice("");
						setGoogleLoading(true);
						try {
							const { data, error: idTokenError } = await supabase.auth.signInWithIdToken({
								provider: "google",
								token: response.credential,
								nonce: googleNonceRef.current,
							});
							if (idTokenError) {
								setError(getFriendlyError(idTokenError.message));
								setGoogleLoading(false);
								// Regenerate nonce so user can retry cleanly
								const nextNonce = await generateGoogleNonce();
								googleNonceRef.current = nextNonce.rawNonce;
								return;
							}
							const sessionUser = data?.user;
							const accessToken = data?.session?.access_token;
							if (!sessionUser || !accessToken) {
								setError("Google sign-in succeeded but session is missing. Please try again.");
								setGoogleLoading(false);
								return;
							}
							const meta = sessionUser.user_metadata || {};
							const userData = {
								token: accessToken,
								email: sessionUser.email,
								id: sessionUser.id,
								name: meta.display_name || meta.name || meta.full_name || "",
								phone: meta.phone_number || meta.phone || "",
							};
							redirectingRef.current = true;
							login(userData);
							if (sessionUser.email) {
								sessionStorage.setItem("userEmail", sessionUser.email);
								const profile = await getUserProfile(sessionUser.email);
								if (profile) {
									setProfile(profile);
								} else if (userData.name) {
									setProfile({
										email: sessionUser.email,
										name: userData.name,
										phone: userData.phone || "",
									});
								}
							}
							const target = sanitizeRedirectPath(
								sessionStorage.getItem(POST_AUTH_REDIRECT_KEY) || redirectTo
							);
							sessionStorage.removeItem(POST_AUTH_REDIRECT_KEY);
							navigate(target, { replace: true });
						} catch (err) {
							setError(getFriendlyError(err?.message));
							setGoogleLoading(false);
						}
					},
				});

				googleBtnRef.current.innerHTML = "";
				const containerWidth = Math.max(240, Math.min(440, googleBtnRef.current.offsetWidth || 380));
				window.google.accounts.id.renderButton(googleBtnRef.current, {
					type: "standard",
					theme: "outline",
					size: "large",
					text: "continue_with",
					shape: "rectangular",
					logo_alignment: "left",
					width: containerWidth,
				});
				setGisReady(true);
			} catch {
				setGisReady(false);
			}
		};

		if (window.google?.accounts?.id) {
			initGoogleButton();
			return () => {
				cancelled = true;
			};
		}

		const existingScript = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
		if (existingScript) {
			existingScript.addEventListener("load", initGoogleButton);
			return () => {
				cancelled = true;
				existingScript.removeEventListener("load", initGoogleButton);
			};
		}

		const script = document.createElement("script");
		script.src = "https://accounts.google.com/gsi/client";
		script.async = true;
		script.defer = true;
		script.onload = initGoogleButton;
		script.onerror = () => {
			if (!cancelled) setGisReady(false);
		};
		document.head.appendChild(script);

		return () => {
			cancelled = true;
		};
	}, [forgotMode, googleClientId, login, navigate, recoveryMode, redirectTo, setProfile]);

	const handleGoogleSignIn = async () => {
		setError("");
		setNotice("");
		setCanResendVerification(false);

		if (!supabase) {
			setError("Supabase is not configured. Add REACT_APP_SUPABASE_URL and REACT_APP_SUPABASE_ANON_KEY.");
			return;
		}

		setGoogleLoading(true);
		try {
			sessionStorage.removeItem(POST_AUTH_REDIRECT_KEY);
			const destinationUrl = getOAuthDestinationUrl(redirectTo);

			const { error: oauthError } = await supabase.auth.signInWithOAuth({
				provider: "google",
				options: {
					redirectTo: destinationUrl,
					queryParams: {
						prompt: "select_account",
					},
				},
			});

			if (oauthError) {
				setError(getFriendlyError(oauthError.message));
				setGoogleLoading(false);
			}
		} catch (err) {
			setError(getFriendlyError(err?.message));
			setGoogleLoading(false);
		}
	};

	const switchMode = (mode) => {
		setAuthMode(mode);
		setError("");
		setNotice("");
		setForgotMode(false);
		setRecoveryMode(false);
		setCanResendVerification(false);
		setFullName("");
		setPhone("");
		setPassword("");
		setConfirmPassword("");
		setNewPassword("");
		setConfirmNewPassword("");
	};

	return (
		<section className="login2-page">
			<Seo
				title="Sign In | CollegeMap"
				description="Sign in or create your CollegeMap account to access mock tests, daily targets, and counseling tools."
				path="/login"
				noindex
			/>
			<div className="login2-shell">
				<div className="login2-brand">
					<p className="login2-eyebrow">CollegeMap Access</p>
					<h1>{authMode === "signin" ? "Welcome back" : "Create your account"}</h1>
					<p>
						{authMode === "signin"
							? "Sign in to your CollegeMap account to continue your preparation."
							: "Register with your email and password to start using CollegeMap."}
					</p>
					<ul className="login2-points">
						<li>Track your progress and saved activities</li>
						<li>Access premium tools and dashboards</li>
						<li>Continue from where you left off</li>
					</ul>
				</div>

				<div className="login2-card">
					<div className="login2-switch" role="tablist" aria-label="Authentication Mode">
						<button
							type="button"
							className={`login2-switch-btn ${authMode === "signin" ? "active" : ""}`}
							onClick={() => switchMode("signin")}
						>
							Sign in
						</button>
						<button
							type="button"
							className={`login2-switch-btn ${authMode === "signup" ? "active" : ""}`}
							onClick={() => switchMode("signup")}
						>
							Create account
						</button>
					</div>

					<h2>
						{recoveryMode
							? "Reset password"
							: forgotMode
								? "Forgot password"
								: authMode === "signin"
									? "Sign in"
									: "Register"}
					</h2>
					<p className="login2-subtitle">
						{recoveryMode
							? "Set your new password below."
							: forgotMode
								? "Enter your email to receive a reset link."
								: authMode === "signin"
									? "Use your registered email and password."
									: "Create your account with email and password."}
					</p>

					{error ? <p className="login2-error">{error}</p> : null}
					{canResendVerification && authMode === "signin" ? (
						<div className="login2-resend-wrap">
							<button
								type="button"
								className="login2-resend-btn"
								onClick={handleResendVerification}
								disabled={loading || resendingVerification}
							>
								{resendingVerification ? "Sending verification email..." : "Resend verification email"}
							</button>
						</div>
					) : null}
					{notice ? <p className="login2-notice">{notice}</p> : null}

					{recoveryMode ? (
						<form onSubmit={handleRecoveryPasswordUpdate} className="login2-form" noValidate>
							<label htmlFor="login2-new-password">New password</label>
							<div className="login2-password-wrap">
								<input
									id="login2-new-password"
									type={showPassword ? "text" : "password"}
									value={newPassword}
									onChange={(event) => setNewPassword(event.target.value)}
									placeholder="Enter new password"
									autoComplete="new-password"
									disabled={loading}
								/>
								<button
									className="login2-toggle"
									type="button"
									onClick={() => setShowPassword((prev) => !prev)}
									disabled={loading}
								>
									{showPassword ? "Hide" : "Show"}
								</button>
							</div>

							<label htmlFor="login2-confirm-new-password">Confirm new password</label>
							<input
								id="login2-confirm-new-password"
								type={showPassword ? "text" : "password"}
								value={confirmNewPassword}
								onChange={(event) => setConfirmNewPassword(event.target.value)}
								placeholder="Re-enter new password"
								autoComplete="new-password"
								disabled={loading}
							/>

							<button className="login2-submit" type="submit" disabled={loading}>
								{loading ? "Updating password..." : "Update password"}
							</button>
						</form>
					) : forgotMode ? (
						<form onSubmit={handleForgotPassword} className="login2-form" noValidate>
							<label htmlFor="login2-email">Email</label>
							<input
								id="login2-email"
								type="email"
								value={email}
								onChange={(event) => setEmail(event.target.value)}
								placeholder="name@example.com"
								autoComplete="email"
								disabled={loading}
							/>

							<button className="login2-submit" type="submit" disabled={loading}>
								{loading ? "Sending reset link..." : "Send reset link"}
							</button>

							<button className="login2-inline-link" type="button" onClick={closeForgotPassword}>
								Back to sign in
							</button>
						</form>
					) : (
						<>
							{googleClientId ? (
								<div className="login2-google-gis-wrap">
									<div
										ref={googleBtnRef}
										className={`login2-google-gis-slot ${gisReady ? "ready" : ""}`}
									/>
								</div>
							) : null}

							{!gisReady ? (
								<button
									type="button"
									className="login2-google-btn"
									onClick={handleGoogleSignIn}
									disabled={isBusy}
								>
									<svg
										className="login2-google-icon"
										viewBox="0 0 24 24"
										aria-hidden="true"
									>
										<path
											fill="#4285F4"
											d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97z"
										/>
										<path
											fill="#34A853"
											d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
										/>
										<path
											fill="#FBBC05"
											d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
										/>
										<path
											fill="#EA4335"
											d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
										/>
									</svg>
									<span>
										{googleLoading ? "Connecting to Google..." : "Continue with Google"}
									</span>
								</button>
							) : null}

							{gisReady && googleLoading ? (
								<p className="login2-subtitle" style={{ marginTop: "8px", marginBottom: "0", textAlign: "center" }}>
									Signing you in with Google...
								</p>
							) : null}

							<div className="login2-divider" role="separator" aria-label="or">
								<span>or continue with email</span>
							</div>

							<form onSubmit={handleSubmit} className="login2-form" noValidate>
								<label htmlFor="login2-email">Email</label>
								<input
									id="login2-email"
									type="email"
									value={email}
									onChange={(event) => setEmail(event.target.value)}
									placeholder="name@example.com"
									autoComplete="email"
									disabled={isBusy}
								/>

								{authMode === "signup" ? (
									<>
										<label htmlFor="login2-full-name">Full name</label>
										<input
											id="login2-full-name"
											type="text"
											value={fullName}
											onChange={(event) => setFullName(event.target.value)}
											placeholder="Enter your full name"
											autoComplete="name"
											disabled={isBusy}
										/>

										<label htmlFor="login2-phone">Phone</label>
										<input
											id="login2-phone"
											type="tel"
											value={phone}
											onChange={(event) => setPhone(event.target.value.replace(/[^\d+\-\s()]/g, ""))}
											placeholder="Enter your phone number"
											autoComplete="tel"
											disabled={isBusy}
										/>
									</>
								) : null}

								<div className="login2-field-head">
									<label htmlFor="login2-password">Password</label>
									{authMode === "signin" ? (
										<button className="login2-inline-link" type="button" onClick={openForgotPassword} disabled={isBusy}>
											Forgot password?
										</button>
									) : null}
								</div>
								<div className="login2-password-wrap">
									<input
										id="login2-password"
										type={showPassword ? "text" : "password"}
										value={password}
										onChange={(event) => setPassword(event.target.value)}
										placeholder="Enter your password"
										autoComplete="current-password"
										disabled={isBusy}
									/>
									<button
										className="login2-toggle"
										type="button"
										onClick={() => setShowPassword((prev) => !prev)}
										disabled={isBusy}
									>
										{showPassword ? "Hide" : "Show"}
									</button>
								</div>

								{authMode === "signup" ? (
									<>
										<label htmlFor="login2-confirm-password">Confirm password</label>
										<input
											id="login2-confirm-password"
											type={showPassword ? "text" : "password"}
											value={confirmPassword}
											onChange={(event) => setConfirmPassword(event.target.value)}
											placeholder="Re-enter your password"
											autoComplete="new-password"
											disabled={isBusy}
										/>
									</>
								) : null}

								<button className="login2-submit" type="submit" disabled={isBusy}>
									{loading
										? authMode === "signin"
											? "Signing in..."
											: "Creating account..."
										: authMode === "signin"
											? "Sign in"
											: "Create account"}
								</button>
							</form>
						</>
					)}
				</div>
			</div>
		</section>
	);
};

export default Login2;
