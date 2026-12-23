import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { supabase } from "../supabaseClient";
import { clearCachedProfile } from "../services/supabaseService";

const AuthContext = createContext();

const mapSessionToUser = (session) => {
    if (!session?.access_token || !session.user) return null;
    const meta = session.user.user_metadata || {};
    return {
        token: session.access_token,
        email: session.user.email,
        id: session.user.id,
        name: meta.display_name || meta.name || meta.full_name || "",
        phone: meta.phone_number || meta.phone || "",
    };
};

const persistUser = (userData) => {
    localStorage.setItem("userSession", JSON.stringify(userData));
    localStorage.setItem("authToken", userData.token);
    if (userData.email) {
        sessionStorage.setItem("userEmail", userData.email);
    }
};

const clearPersistedUser = () => {
    localStorage.removeItem("userSession");
    localStorage.removeItem("authToken");
    sessionStorage.removeItem("userEmail");
    clearCachedProfile();
};

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [isPaid, setIsPaid] = useState(null);


    const checkPaymentStatus = useCallback(async () => {
        // Backend verification removed as requested
        setIsPaid(true);
    }, []);

    const login = useCallback((userData) => {
        persistUser(userData);
        setUser(userData);
        checkPaymentStatus();
    }, [checkPaymentStatus]);

    const logout = useCallback(() => {
        clearPersistedUser();
        setUser(null);
        setIsPaid(null);
        if (supabase) {
            supabase.auth.signOut().catch(() => {});
        }
    }, []);

    useEffect(() => {
        const savedSession = localStorage.getItem("userSession");
        if (savedSession) {
            try {
                setUser(JSON.parse(savedSession));
                checkPaymentStatus();
            } catch {
                clearPersistedUser();
            }
        }

        if (!supabase) return undefined;

        const cleanOAuthHashFromUrl = () => {
            if (typeof window === "undefined") return;
            const hash = window.location.hash || "";
            if (!hash || hash.includes("type=recovery")) return;
            if (hash.includes("access_token=") || hash.includes("refresh_token=") || hash.includes("provider_token=")) {
                window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
            }
        };

        const applySession = (session) => {
            const mapped = mapSessionToUser(session);
            if (!mapped) return;
            persistUser(mapped);
            setUser((prev) => (
                prev?.id === mapped.id && prev?.token === mapped.token ? prev : mapped
            ));
            checkPaymentStatus();
            cleanOAuthHashFromUrl();
        };

        supabase.auth.getSession().then(({ data }) => {
            if (data?.session) applySession(data.session);
        });

        const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
            if (session) {
                applySession(session);
                return;
            }
            if (event === "SIGNED_OUT") {
                clearPersistedUser();
                setUser(null);
                setIsPaid(null);
            }
        });

        return () => listener?.subscription?.unsubscribe();
    }, [checkPaymentStatus]);

    const isLoggedIn = !!user;

    return (
        <AuthContext.Provider value={{ user, isLoggedIn, isPaid, login, logout, checkPaymentStatus }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);