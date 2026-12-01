import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext.jsx'
import { SavedMoviesProvider } from './context/SavedMoviesContext.jsx'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <SavedMoviesProvider>
          <App />
        </SavedMoviesProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
)
