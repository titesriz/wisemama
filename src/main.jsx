import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { AvatarProvider } from './context/AvatarContext.jsx';
import { LessonsProvider } from './context/LessonsContext.jsx';
import { ModeProvider } from './context/ModeContext.jsx';
import { ScriptModeProvider } from './context/ScriptModeContext.jsx';
import { loadCharacterStructure } from './lib/characterStructure.js';
import { primeSound } from './lib/ttsFallback.js';
import './styles/variables-css.css';
import './styles/micro-interactions.css';
import './styles.css';

const root = createRoot(document.getElementById('root'));
root.render(
  <ModeProvider>
    <AvatarProvider>
      <LessonsProvider>
        <ScriptModeProvider>
          <App />
        </ScriptModeProvider>
      </LessonsProvider>
    </AvatarProvider>
  </ModeProvider>,
);

// iOS lets speech play from code only once it has been started inside a tap:
// the first tap anywhere does it, so a sound played on arrival (dictée) works.
document.addEventListener('click', () => primeSound(), { once: true, capture: true });

// The character structure data is not needed to start; fetch it once the
// first screen is up, so it is usually there before a writing screen opens.
const preloadStructure = () => loadCharacterStructure().catch(() => {});
if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(preloadStructure, { timeout: 3000 });
else window.setTimeout(preloadStructure, 1500);
