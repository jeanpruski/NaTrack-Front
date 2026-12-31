import './utils/initDarkMode';
import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import './responsive.css';
import App from './App';
import './team.css';
import './atlas/atlas.css';
import "./atlas/detail.css";
import "./sections/scoreboard.css";
import "./sections/account.css";
import "./components/profile-photo.css";
import "./atlas/explore.css";
import "./motion.css";
import reportWebVitals from './reportWebVitals';

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals();
