import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './web/App.jsx';
import { LanguageProvider } from './web/i18n/LanguageContext.jsx';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
        <LanguageProvider>
            <App />
        </LanguageProvider>
    </React.StrictMode>
);