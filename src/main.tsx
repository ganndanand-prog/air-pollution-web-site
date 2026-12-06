import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { testConnection } from './firebase.ts';
import './index.css';

void testConnection();

createRoot(document.getElementById('root')!).render(<App />);

