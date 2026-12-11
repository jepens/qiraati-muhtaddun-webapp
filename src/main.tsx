import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { removeLegacySupabaseCache } from './lib/pwaCache'
import './index.css'
// Import only the subsets this Indonesian/Arabic app actually renders (drops the
// unused cyrillic/greek/vietnamese subsets that the full imports pulled in).
import '@fontsource/inter/latin.css';
import '@fontsource/inter/latin-ext.css';
import '@fontsource/amiri/arabic.css';
import '@fontsource/amiri/latin.css';

createRoot(document.getElementById("root")!).render(<App />);

// Earlier service workers cached personal Supabase responses; drop that cache on this device.
void removeLegacySupabaseCache();
