import { useEffect, useRef, useState } from "react";
import { FiArrowUp, FiFilm, FiMessageCircle, FiRotateCcw } from "react-icons/fi";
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
        <span className="assistant-eyebrow"><FiFilm aria-hidden="true" /> YOUR MOVIE COMPANION</span>
        <h1>Meet CineMate</h1>
        <p>Get thoughtful movie recommendations or chat about your favorites.</p>
      </header>

      <section className="assistant-panel" aria-label="CineMate chat">
        <div className="assistant-panel__top">
          <div className="assistant-identity">
            <span className="assistant-identity__icon"><FiMessageCircle aria-hidden="true" /></span>
            <div>
              <strong>CineMate</strong>
              <span>Powered by NVIDIA AI</span>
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
            <div
              className={`assistant-message assistant-message--${message.role}`}
              key={`${message.role}-${index}`}
            >
              {message.content}
            </div>
          ))}
          {loading && (
            <div className="assistant-message assistant-message--assistant assistant-message--typing">
              CineMate is thinking…
            </div>
          )}
          {messages.length === 1 && !loading && (
            <div className="assistant-suggestions" aria-label="Try asking">
              {SUGGESTIONS.map((suggestion) => (
                <button key={suggestion} type="button" onClick={() => sendMessage(suggestion)}>
                  {suggestion}
                </button>
              ))}
            </div>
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
            maxLength={4000}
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
        <p className="assistant-disclaimer">CineMate can make mistakes. Check movie details before you decide.</p>
      </section>
    </main>
  );
}
