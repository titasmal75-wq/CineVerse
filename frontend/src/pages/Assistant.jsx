import { useEffect, useRef, useState } from "react";
import {
  FiArrowUp,
  FiFilm,
  FiMessageCircle,
  FiRotateCcw,
  FiUser,
  FiZap,
} from "react-icons/fi";
import { mlApi } from "../rest api layer/mlApi";
import "./Assistant.css";

const WELCOME_MESSAGE = {
  role: "assistant",
  content: "Hi! I’m CineMate. Ask me about a movie, or tell me what you’re in the mood to watch.",
};

const SUGGESTIONS = [
  "Recommend a clever sci-fi movie",
  "What should I watch if I liked Interstellar?",
  "Suggest a funny movie for tonight",
];
const MAX_MESSAGE_LENGTH = 4000;

export default function Assistant() {
  const [messages, setMessages] = useState([WELCOME_MESSAGE]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const conversationRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    conversationRef.current?.scrollTo({
      top: conversationRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, loading]);

  async function sendMessage(content) {
    const text = content.trim();
    if (!text || loading) return;

    const history = [
      ...messages.filter((message) => message !== WELCOME_MESSAGE),
      { role: "user", content: text },
    ];
    setMessages((current) => [...current, { role: "user", content: text }]);
    setInput("");
    setError("");
    setLoading(true);

    try {
      const response = await mlApi.assistantChat(history);
      setMessages((current) => [...current, { role: "assistant", content: response.reply }]);
    } catch (requestError) {
      setError(requestError.message || "The assistant could not respond. Please try again.");
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  }

  function resetConversation() {
    setMessages([WELCOME_MESSAGE]);
    setError("");
    setInput("");
  }

  return (
    <main className="assistant-page">
      <header className="assistant-heading">
        <span className="assistant-eyebrow"><FiZap aria-hidden="true" /> YOUR MOVIE COMPANION</span>
        <h1>Meet CineMate</h1>
        <p>Get thoughtful movie recommendations or chat about your favorites.</p>
      </header>

      <section className="assistant-panel" aria-label="CineMate chat">
        <div className="assistant-panel__top">
          <div className="assistant-identity">
            <span className="assistant-identity__icon"><FiMessageCircle aria-hidden="true" /></span>
            <div>
              <strong>CineMate</strong>
              <span><i className="assistant-status" /> Ready to talk movies</span>
            </div>
          </div>
          <button
            className="assistant-reset"
            type="button"
            onClick={resetConversation}
            disabled={loading}
            aria-label="Start a new conversation"
            title="New conversation"
          >
            <FiRotateCcw aria-hidden="true" />
          </button>
        </div>

        <div className="assistant-messages" ref={conversationRef} aria-live="polite">
          {messages.map((message, index) => (
            <article
              className={`assistant-turn assistant-turn--${message.role}`}
              key={`${message.role}-${index}`}
            >
              <span className="assistant-turn__avatar" aria-hidden="true">
                {message.role === "assistant" ? <FiFilm /> : <FiUser />}
              </span>
              <div className="assistant-turn__body">
                <span className="assistant-turn__name">
                  {message.role === "assistant" ? "CineMate" : "You"}
                </span>
                <div className={`assistant-message assistant-message--${message.role}`}>
                  {message.content}
                </div>
              </div>
            </article>
          ))}
          {loading && (
            <article className="assistant-turn assistant-turn--assistant" role="status">
              <span className="assistant-turn__avatar" aria-hidden="true"><FiFilm /></span>
              <div className="assistant-turn__body">
                <span className="assistant-turn__name">CineMate</span>
                <div className="assistant-message assistant-message--assistant assistant-message--typing">
                  <span className="assistant-typing-dots" aria-label="CineMate is thinking">
                    <i /><i /><i />
                  </span>
                </div>
              </div>
            </article>
          )}
          {messages.length === 1 && !loading && (
            <section className="assistant-starters" aria-label="Try asking">
              <span>Not sure where to start?</span>
              <div className="assistant-suggestions">
                {SUGGESTIONS.map((suggestion) => (
                  <button key={suggestion} type="button" onClick={() => sendMessage(suggestion)}>
                    {suggestion}
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>

        {error && <p className="assistant-error" role="alert">{error}</p>}

        <form
          className="assistant-composer"
          onSubmit={(event) => {
            event.preventDefault();
            sendMessage(input);
          }}
        >
          <textarea
            ref={inputRef}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                sendMessage(input);
              }
            }}
            placeholder="Ask for a recommendation or talk movies…"
            aria-label="Message CineMate"
            maxLength={MAX_MESSAGE_LENGTH}
            rows={2}
            disabled={loading}
          />
          <button
            type="submit"
            aria-label="Send message"
            disabled={loading || !input.trim()}
          >
            <FiArrowUp aria-hidden="true" />
          </button>
        </form>
        <div className="assistant-composer-hint">
          <span>Enter to send <b>·</b> Shift + Enter for a new line</span>
          <span>{input.length}/{MAX_MESSAGE_LENGTH}</span>
        </div>
        <p className="assistant-disclaimer">CineMate can make mistakes. Check movie details before you decide.</p>
      </section>
    </main>
  );
}
