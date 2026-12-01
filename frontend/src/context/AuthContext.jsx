import { useEffect, useMemo, useState } from "react";
import api, {
    authApi,
    setAccessToken
} from "../rest api layer/authApi.js";
import AuthContext from "./authContextValue.js";

let sessionRestorePromise = null;

function restoreSession() {
    if (!sessionRestorePromise) {
        sessionRestorePromise = authApi
            .post("/auth/refresh")
            .then(({ data }) => {
                setAccessToken(data.accessToken);
                return api.get("/auth/me");
            })
            .then(({ data }) => data.user)
            .finally(() => {
                sessionRestorePromise = null;
            });
    }

    return sessionRestorePromise;
}

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [sessionError, setSessionError] = useState("");

    useEffect(() => {
        let isMounted = true;

        const handleSessionExpired = () => {
            setUser(null);
        };

        window.addEventListener("cineverse:session-expired", handleSessionExpired);

        restoreSession()
            .then((currentUser) => {
                if (isMounted) setUser(currentUser);
            })
            .catch((error) => {
                setAccessToken(null);
                if (isMounted) {
                    setUser(null);
                    if (![401, 403].includes(error.response?.status)) {
                        setSessionError("Could not verify your saved session. You can still sign in.");
                    }
                }
            })
            .finally(() => {
                if (isMounted) setIsLoading(false);
            });

        return () => {
            isMounted = false;
            window.removeEventListener(
                "cineverse:session-expired",
                handleSessionExpired
            );
        };
    }, []);

    const signIn = async (credentials) => {
        const { data } = await authApi.post("/auth/login", credentials);
        setAccessToken(data.accessToken);
        setUser(data.user);
        setSessionError("");
        return data.user;
    };

    const signUp = async (details) => {
        const { data } = await authApi.post("/auth/register", details);
        return data.user;
    };

    const signOut = async () => {
        try {
            await authApi.post("/auth/logout");
        } finally {
            setAccessToken(null);
            setUser(null);
        }
    };

    const value = useMemo(
        () => ({ user, isLoading, sessionError, signIn, signUp, signOut }),
        [user, isLoading, sessionError]
    );

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
