import { useState } from "react";
import axios from "axios";

const AI_API = "http://localhost:8000/api/ai";

export default function AIMovieAssistant() {

    const [message, setMessage] = useState("");
    const [messages, setMessages] = useState([]);
    const [loading, setLoading] = useState(false);

    const sendMessage = async () => {

        if (!message.trim() || loading) return;

        const userMessage = message.trim();

        const history = messages.map(msg => ({
            role: msg.role,
            content: msg.content
        }));

        setMessages(prev => [
            ...prev,
            {
                role: "user",
                content: userMessage
            }
        ]);

        setMessage("");
        setLoading(true);

        try {

            const response = await axios.post(
                `${AI_API}/chat`,
                {
                    message: userMessage,
                    history
                }
            );

            setMessages(prev => [
                ...prev,
                {
                    role: "assistant",
                    content: response.data.answer,
                    movies: response.data.movies
                }
            ]);

        } catch (error) {

            console.error(error);

            setMessages(prev => [
                ...prev,
                {
                    role: "assistant",
                    content: "Sorry, I couldn't process your request. Please try again."
                }
            ]);

        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="ai-chat-container">

            <header>
                <h2>🎬 CineVerse AI</h2>
                <p>Your personal movie assistant</p>
            </header>

            <div className="chat-window">

                {messages.map((msg, index) => (

                    <div key={index}>

                        <div className={`chat-message ${msg.role}`}>
                            {msg.content}
                        </div>

                        {msg.movies?.length > 0 && (

                            <div className="ai-movie-results">

                                {msg.movies.map(movie => (

                                    <div key={movie.id} className="ai-movie-card">

                                        {movie.poster && (
                                            <img
                                                src={movie.poster}
                                                alt={movie.title}
                                            />
                                        )}

                                        <h4>{movie.title}</h4>

                                        <p>
                                            ⭐ {movie.rating}
                                        </p>

                                        <p>
                                            {movie.release_date}
                                        </p>

                                        <p>{movie.overview}</p>

                                    </div>

                                ))}

                            </div>
                        )}

                    </div>

                ))}

                {loading && (
                    <p className="typing-indicator">
                        CineVerse AI is thinking...
                    </p>
                )}

            </div>

            <form
                onSubmit={e => {
                    e.preventDefault();
                    sendMessage();
                }}
            >

                <input
                    type="text"
                    value={message}
                    onChange={e => setMessage(e.target.value)}
                    placeholder="Ask me about movies..."
                />

                <button disabled={loading || !message.trim()}>
                    Send
                </button>

            </form>

        </div>
    );
}