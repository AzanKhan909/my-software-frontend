// src/main.jsx
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'

// Remove StrictMode to prevent double useEffect/useCallback invocations in development
// This will stop the double invoice creation issue
ReactDOM.createRoot(document.getElementById('root')).render(
  <App />
)