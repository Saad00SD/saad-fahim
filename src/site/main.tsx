import { createRoot } from 'react-dom/client';
import '@/shared/base.css';
import './site.css';
import App from './App';

createRoot(document.getElementById('root')!).render(<App />);
