import { bindTooltips } from './components/common/tooltips';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { load } from './utils/storage.ts';
import '@fontsource-variable/inter';
import '@fontsource/dm-serif-display/latin-400.css';
import './css/output.css';
import './css/editor.css';
import './css/studio.css';
import './css/library.css';
import './css/events.css';
import './export/lists.css';
import './export/choices.css';
import './export/calendar.css';
import './css/overlays.css';
bindTooltips();
const root = createRoot(document.getElementById('root')!);
load()
  .then((workspace) => root.render(<App initial={workspace} />))
  .catch(() => {
    root.render(
      <p>
        Не удалось открыть IndexedDB. Разрешите локальное хранилище и обновите страницу. / Enable browser
        storage and reload.
      </p>,
    );
  });
