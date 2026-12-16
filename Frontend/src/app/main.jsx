import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router';
import "./Globalstyles/global.module.css";
import "./Globalstyles/reset.css"
import App from "./App"
import { locale } from '../i18n'

// Keep screen readers in sync with the active interface language.
document.documentElement.lang = locale

createRoot(document.getElementById('root')).render(

  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,

)
