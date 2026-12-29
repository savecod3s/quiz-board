import '@fontsource-variable/nunito'
import '@fontsource/lilita-one'
import { MotionConfig } from 'motion/react'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ConfirmProvider } from './components/ui'
import { I18nProvider } from './i18n'
import { Editor } from './pages/Editor'
import { Home } from './pages/Home'
import { Play } from './pages/Play'
import './styles/base.css'
import './styles/editor.css'
import './styles/play.css'

// Asks the browser not to clear saved games when disk space runs low.
void navigator.storage?.persist?.().catch(() => false)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <I18nProvider>
        <ConfirmProvider>
          <HashRouter>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/edit/:id" element={<Editor />} />
              <Route path="/play/:id" element={<Play />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </HashRouter>
        </ConfirmProvider>
      </I18nProvider>
    </MotionConfig>
  </StrictMode>,
)
