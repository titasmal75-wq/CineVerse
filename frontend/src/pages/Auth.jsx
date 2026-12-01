import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { useAuth } from "../context/useAuth.js";
import "./Auth.css";

function getErrorMessage(error) {
    return error.response?.data?.message || "Something went wrong. Please try again.";
}

function Auth() {
    const { user, isLoading, sessionError, signIn, signUp } = useAuth();
    const [mode, setMode] = useState("login");
    const [form, setForm] = useState({ name: "", email: "", password: "" });
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

    if (isLoading) {
        return <main className="auth-page"><p className="auth-status">Loading your account...</p></main>;
    }

    if (user) {
        return <Navigate to="/profile" replace />;
    }

    const isRegistering = mode === "register";

    const updateForm = (event) => {
        setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
    };

    const changeMode = (nextMode) => {
        setMode(nextMode);
        setError("");
        setMessage("");
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError("");
        setMessage("");
        setIsSubmitting(true);

        try {
            if (isRegistering) {
                await signUp({
                    name: form.name.trim(),
                    email: form.email.trim(),
                    password: form.password
                });
                setMessage("Your account is ready. Sign in to continue.");
                setMode("login");
                setForm((current) => ({ ...current, password: "" }));
            } else {
                await signIn({
                    email: form.email.trim(),
                    password: form.password
                });
            }
        } catch (submitError) {
            setError(getErrorMessage(submitError));
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <main className="auth-page">
            <section className="auth-card" aria-labelledby="auth-title">
                <p className="auth-eyebrow">WELCOME TO CINEVERSE</p>
                <h1 id="auth-title">{isRegistering ? "Create your account" : "Welcome back"}</h1>
                <p className="auth-intro">
                    {isRegistering
                        ? "Save your place and make every movie night yours."
                        : "Sign in to pick up where your movie journey left off."}
                </p>

                {sessionError && (
                    <p className="auth-message auth-message--error" role="status">
                        {sessionError}
                    </p>
                )}

                <div className="auth-tabs" role="tablist" aria-label="Account options">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={!isRegistering}
                        className={!isRegistering ? "is-selected" : ""}
                        onClick={() => changeMode("login")}
                    >
                        Sign in
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={isRegistering}
                        className={isRegistering ? "is-selected" : ""}
                        onClick={() => changeMode("register")}
                    >
                        Create account
                    </button>
                </div>

                <form className="auth-form" onSubmit={handleSubmit}>
                    {isRegistering && (
                        <label>
                            Name
                            <input
                                autoComplete="name"
                                name="name"
                                onChange={updateForm}
                                required
                                value={form.name}
                            />
                        </label>
                    )}
                    <label>
                        Email
                        <input
                            autoComplete="email"
                            name="email"
                            onChange={updateForm}
                            required
                            type="email"
                            value={form.email}
                        />
                    </label>
                    <label>
                        Password
                        <input
                            autoComplete={isRegistering ? "new-password" : "current-password"}
                            name="password"
                            onChange={updateForm}
                            required
                            type="password"
                            value={form.password}
                        />
                    </label>

                    {error && <p className="auth-message auth-message--error" role="alert">{error}</p>}
                    {message && <p className="auth-message auth-message--success" role="status">{message}</p>}

                    <button className="auth-submit" disabled={isSubmitting} type="submit">
                        {isSubmitting
                            ? "Please wait..."
                            : isRegistering
                                ? "Create account"
                                : "Sign in"}
                    </button>
                </form>

                <p className="auth-footer">
                    <Link to="/">Back to discovering movies</Link>
                </p>
            </section>
        </main>
    );
}

export default Auth;
