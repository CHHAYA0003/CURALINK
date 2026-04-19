import React, { useState, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import ReactMarkdown from 'react-markdown';
import ReportAnalysis from '../components/ReportAnalysis';
import './HomePage.css';

const API = process.env.REACT_APP_API_URL || '';

function CuralinkLogo({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="32" height="32" rx="8" fill="#2563eb"/>
      <rect x="14" y="7" width="4" height="18" rx="2" fill="white"/>
      <rect x="7" y="14" width="18" height="4" rx="2" fill="white"/>
      <circle cx="16" cy="16" r="3" fill="#2563eb"/>
      <circle cx="16" cy="16" r="1.5" fill="white"/>
    </svg>
  );
}

const QUICK_SEARCHES = [
  { label: 'Latest cancer treatments', disease: 'Cancer', query: 'latest treatment breakthroughs' },
  { label: 'Recruiting trials', disease: 'Cancer', query: 'recruiting clinical trials 2024' },
  { label: "Alzheimer's research", disease: "Alzheimer's disease", query: 'latest research and treatment' },
  { label: 'Diabetes management', disease: 'Diabetes', query: 'management and therapy advances' },
];

const SAMPLE_QUESTIONS = [
  'Latest treatment for lung cancer?',
  'Clinical trials for diabetes?',
  'Recent Alzheimer\'s research breakthroughs?',
  'Heart disease prevention strategies?',
  'Can patients with cancer take Vitamin D?',
  'What are side effects of chemotherapy?',
];

export default function HomePage() {
  const { user, logout } = useAuth();
  const [darkMode, setDarkMode] = useState(false);
  const [activeTab, setActiveTab] = useState('research');
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  // Notifications state
  const [notifications, setNotifications] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);

  React.useEffect(() => {
    const fetchNotifications = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) return;
        const res = await axios.get(`${API}/api/notifications`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setNotifications(res.data);
      } catch (e) {
        console.error('Failed to fetch notifications');
      }
    };
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 5000); // Poll every 5s
    return () => clearInterval(interval);
  }, []);

  const unreadCount = notifications.filter(n => !n.read).length;

  const toggleNotifications = async () => {
    if (!showNotifications && unreadCount > 0) {
      try {
        const token = localStorage.getItem('token');
        await axios.post(`${API}/api/notifications/mark-read`, {}, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setNotifications(prev => prev.map(n => ({ ...n, read: true })));
      } catch (e) {}
    }
    setShowNotifications(!showNotifications);
  };

  // Navigation Drawer state
  const [navOpen, setNavOpen] = useState(false);
  const [recentSearches, setRecentSearches] = useState(() => {
    const saved = localStorage.getItem('curalinkRecentSearches');
    return saved ? JSON.parse(saved) : [];
  });

  const deleteHistoryItem = (id) => {
    setRecentSearches(prev => {
      const updated = prev.filter(s => s.id !== id);
      localStorage.setItem('curalinkRecentSearches', JSON.stringify(updated));
      return updated;
    });
  };

  // Research state
  const [disease, setDisease] = useState('');
  const [query, setQuery] = useState('');
  const [location, setLocation] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [conversationHistory, setConversationHistory] = useState([]);
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Right panel AI chat state
  const [panelOpen, setPanelOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState([
    { role: 'assistant', content: 'Hi! I\'m Cura AI. Ask me any medical research question — I\'ll search publications and clinical trials to give you a research-backed answer.' }
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const chatEndRef = useRef(null);
  const resultsRef = useRef(null);

  const handleSearch = async (overrideDisease, overrideQuery) => {
    const d = overrideDisease || disease;
    const q = overrideQuery || query;
    if (!d.trim() || !q.trim()) {
      setError('Please enter both a disease/condition and a search query.');
      return;
    }
    setError('');
    setLoading(true);
    setResult(null);

    try {
      // Save to history
      const newSearch = { id: Date.now(), disease: d, query: q, date: new Date().toISOString() };
      setRecentSearches(prev => {
        const updated = [newSearch, ...prev.filter(s => s.disease !== d || s.query !== q)].slice(0, 10);
        localStorage.setItem('curalinkRecentSearches', JSON.stringify(updated));
        return updated;
      });

      const token = localStorage.getItem('token');
      const res = await axios.post(`${API}/api/research/search`, {
        disease: d, query: q, location, conversationHistory
      }, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      setResult(res.data);
      setConversationHistory(prev => [
        ...prev,
        { role: 'user', content: `[${d}] ${q}` },
        { role: 'assistant', content: res.data.aiResponse }
      ]);
      setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Research failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickSearch = (item) => {
    setDisease(item.disease);
    setQuery(item.query);
    handleSearch(item.disease, item.query);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) handleSearch();
  };

  const clearSearch = () => {
    setResult(null);
    setConversationHistory([]);
    setDisease('');
    setQuery('');
    setError('');
  };

  // Panel AI chat
  const sendChatMessage = async (msgText) => {
    const text = msgText || chatInput.trim();
    if (!text || chatLoading) return;
    setChatInput('');
    const newMessages = [...chatMessages, { role: 'user', content: text }];
    setChatMessages(newMessages);
    setChatLoading(true);
    setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);

    try {
      const token = localStorage.getItem('token');
      const res = await axios.post(`${API}/api/research/chat`, {
        query: text,
        conversationHistory: newMessages.slice(-6).map(m => ({ role: m.role, content: m.content }))
      }, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      setChatMessages(prev => [...prev, { role: 'assistant', content: res.data.aiResponse }]);
    } catch (err) {
      setChatMessages(prev => [...prev, { role: 'assistant', content: 'Sorry, I could not process that right now. Please try again or use the main research panel.' }]);
    } finally {
      setChatLoading(false);
      setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    }
  };

  return (
    <div className={`home ${darkMode ? 'dark' : ''}`}>
      {/* Navbar */}
      <nav className="navbar">
        <div className="nav-brand">
          <CuralinkLogo size={28} />
          <span className="nav-name">Curalink</span>
        </div>
        <div className="nav-tabs">
          <button className={`nav-tab ${activeTab === 'research' ? 'active' : ''}`} onClick={() => setActiveTab('research')}>
            Research
          </button>
          <button className={`nav-tab ${activeTab === 'report' ? 'active' : ''}`} onClick={() => setActiveTab('report')}>
            Report Analysis
          </button>
        </div>
        <div className="nav-right">
          <button className="icon-btn" onClick={() => setDarkMode(!darkMode)} title="Toggle theme" style={{marginRight: '1rem'}}>
            {darkMode ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>
            )}
          </button>
          
          <div className="top-icon-group">
            <div style={{ position: 'relative' }}>
              <button className="top-icon-btn bell" title="Notifications" onClick={toggleNotifications}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>
                {unreadCount > 0 && <span className="notification-badge">{unreadCount}</span>}
              </button>
              {showNotifications && (
                <div className="notifications-dropdown">
                  <div className="notif-header">Admin Alerts</div>
                  <div className="notif-list">
                    {notifications.length === 0 ? (
                      <div className="notif-empty">No new activities</div>
                    ) : (
                      notifications.map((n, i) => (
                        <div key={i} className="notif-item">
                          <div className="notif-dot" style={{ background: n.read ? '#cbd5e1' : '#3b82f6' }}></div>
                          <div className="notif-content">
                            <strong>{n.userName}</strong> {n.action}
                            <p>{n.details}</p>
                            <span className="notif-time">{new Date(n.createdAt).toLocaleTimeString()}</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
            <button className="top-icon-btn robot" onClick={() => setPanelOpen(true)} title="Cura AI">
              🤖
            </button>
            <button className="top-icon-btn menu" onClick={() => setNavOpen(true)} title="Menu">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>
            </button>
          </div>
        </div>
      </nav>

      {activeTab === 'report' ? (
        <ReportAnalysis />
      ) : (
        <>
          {/* Hero */}
          <section className="hero">
            <div className="hero-badge">AI-powered medical research platform</div>
            <h1 className="hero-title">
              Search the frontiers of<br />
              <span className="hero-blue">medical science</span>
            </h1>
            <p className="hero-sub">
              Access 35M+ publications, active clinical trials, and AI-generated research insights — all in one place.
            </p>

            {/* Search Form */}
            <div className="search-box">
              <div className="search-row">
                <div className="search-field">
                  <label>Disease / Condition <span className="req">*</span></label>
                  <input
                    type="text"
                    placeholder="e.g. Parkinson's disease, Lung Cancer..."
                    value={disease}
                    onChange={e => setDisease(e.target.value)}
                    onKeyDown={handleKeyDown}
                  />
                </div>
                <div className="search-field flex-2">
                  <label>Research Query <span className="req">*</span></label>
                  <input
                    type="text"
                    placeholder="e.g. Deep Brain Stimulation, latest treatments, clinical trials..."
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    onKeyDown={handleKeyDown}
                  />
                </div>
              </div>

              <div className="search-advanced-toggle" onClick={() => setShowAdvanced(!showAdvanced)}>
                {showAdvanced ? '▲' : '▼'} Advanced options
              </div>

              {showAdvanced && (
                <div className="search-row">
                  <div className="search-field">
                    <label>Location (optional)</label>
                    <input
                      type="text"
                      placeholder="e.g. Toronto, Canada"
                      value={location}
                      onChange={e => setLocation(e.target.value)}
                    />
                  </div>
                </div>
              )}

              {error && <div className="search-error">⚠ {error}</div>}

              <div className="search-actions">
                <button className="search-btn" onClick={() => handleSearch()} disabled={loading}>
                  {loading ? <span className="btn-spin" /> : null}
                  {loading ? 'Searching...' : 'Search Research'}
                </button>
                {result && <button className="clear-btn" onClick={clearSearch}>New Search</button>}
              </div>
            </div>

            {/* Quick searches */}
            {!result && !loading && (
              <div className="quick-searches">
                {QUICK_SEARCHES.map((item, i) => (
                  <button key={i} className="quick-chip" onClick={() => handleQuickSearch(item)}>
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Stats Bar */}
          {!result && !loading && (
            <section className="stats-bar">
              <div className="stats-inner">
                <div className="stat-item"><span className="stat-val">35M+</span><span className="stat-lbl">Publications</span></div>
                <div className="stat-item"><span className="stat-val">450K+</span><span className="stat-lbl">Clinical Trials</span></div>
                <div className="stat-item"><span className="stat-val">3</span><span className="stat-lbl">Databases</span></div>
                <div className="stat-item"><span className="stat-val blue">Real-time</span><span className="stat-lbl">Retrieval</span></div>
              </div>
            </section>
          )}

          {/* Loading */}
          {loading && (
            <div className="loading-section">
              <div className="loading-card">
                <div className="loading-spinner" />
                <div className="loading-steps">
                  <div className="loading-step active">Expanding query with AI...</div>
                  <div className="loading-step">Fetching PubMed + OpenAlex publications...</div>
                  <div className="loading-step">Retrieving ClinicalTrials.gov data...</div>
                  <div className="loading-step">Llama 3.3 70B reasoning over results...</div>
                </div>
              </div>
            </div>
          )}

          {/* Results */}
          {result && !loading && (
            <div className="results-section" ref={resultsRef}>
              <div className="results-ribbon">
                <span>Retrieved <strong>{result.stats?.totalFetched}</strong> candidates</span>
                <span>PubMed: <strong>{result.stats?.pubmedCount}</strong></span>
                <span>OpenAlex: <strong>{result.stats?.openAlexCount}</strong></span>
                <span>Trials: <strong>{result.stats?.trialsCount}</strong></span>
                <span>Showing top <strong>{result.stats?.finalPublications}</strong> publications + <strong>{result.stats?.finalTrials}</strong> trials</span>
              </div>

              <div className="results-grid">
                <div className="result-main">
                  <div className="result-card ai-card">
                    <div className="card-header">
                      <span className="card-title">Cura AI Analysis</span>
                      <span className="model-badge">Llama 3.3 70B</span>
                    </div>
                    <div className="ai-content">
                      <ReactMarkdown>{result.aiResponse}</ReactMarkdown>
                    </div>
                  </div>
                  <FollowUpBox onFollowUp={(q) => { setQuery(q); handleSearch(disease, q); }} disease={disease} />
                </div>

                <div className="result-side">
                  <div className="result-card">
                    <div className="card-header">
                      <span className="card-title">Top Publications</span>
                      <span className="count-badge">{result.publications?.length}</span>
                    </div>
                    <div className="pub-list">
                      {result.publications?.map((pub, i) => (
                        <PubCard key={i} pub={pub} />
                      ))}
                    </div>
                  </div>

                  {result.clinicalTrials?.length > 0 && (
                    <div className="result-card">
                      <div className="card-header">
                        <span className="card-title">Clinical Trials</span>
                        <span className="count-badge">{result.clinicalTrials?.length}</span>
                      </div>
                      <div className="trial-list">
                        {result.clinicalTrials?.map((trial, i) => (
                          <TrialCard key={i} trial={trial} />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Capabilities */}
          {!result && !loading && (
            <section className="capabilities">
              <div className="cap-label">CAPABILITIES</div>
              <h2 className="cap-title">Everything you need for medical research</h2>
              <div className="cap-grid">
                <div className="cap-card">
                  <div className="cap-icon-box">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                  </div>
                  <h3>Research Explorer</h3>
                  <p>Search PubMed, OpenAlex & ClinicalTrials.gov with intelligent query expansion. Retrieves 50–300 results, then ranks top 8.</p>
                </div>
                <div className="cap-card">
                  <div className="cap-icon-box">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                  </div>
                  <h3>Report Analysis</h3>
                  <p>Upload medical reports for AI-powered structured interpretation with severity levels & next steps.</p>
                </div>
                <div className="cap-card">
                  <div className="cap-icon-box">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2"><path d="M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v18m0 0h10a2 2 0 0 0 2-2V9M9 21H5a2 2 0 0 1-2-2V9m0 0h18"/></svg>
                  </div>
                  <h3>Clinical Trials</h3>
                  <p>Live data from ClinicalTrials.gov — eligibility, status, location, and contact information for each study.</p>
                </div>
                <div className="cap-card">
                  <div className="cap-icon-box">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>
                  </div>
                  <h3>Llama 3.3 70B Reasoning</h3>
                  <p>Open-source LLM reasons over 50–300 retrieved results for accurate, non-hallucinated, structured insights.</p>
                </div>
              </div>
            </section>
          )}

          {/* Process — CENTERED */}
          {!result && !loading && (
            <section className="process-section">
              <div className="cap-label">PROCESS</div>
              <h2 className="cap-title">How Curalink works</h2>
              <div className="process-steps">
                {[
                  { n: '01', title: 'Understand', desc: 'Disease context + intent extraction + intelligent query expansion' },
                  { n: '02', title: 'Retrieve', desc: 'Broad fetch from PubMed, OpenAlex, ClinicalTrials.gov (50–300 results)' },
                  { n: '03', title: 'Reason', desc: 'Llama 3.3 70B ranks, filters, and synthesizes research findings' },
                  { n: '04', title: 'Deliver', desc: 'Structured, source-backed, personalized research insights' },
                ].map((s, i) => (
                  <div key={i} className="process-step">
                    <div className="step-num">{s.n}</div>
                    <h3>{s.title}</h3>
                    <p>{s.desc}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      <footer className="footer">
        <p>© 2025 Curalink. For research purposes only. Not a substitute for professional medical advice.</p>
      </footer>

      {/* Right Panel — Cura AI Chat */}
      {panelOpen && (
        <div className="cura-panel-overlay" onClick={() => setPanelOpen(false)} />
      )}
      <div className={`cura-panel ${panelOpen ? 'open' : ''}`}>
        <div className="cura-panel-header">
          <div className="cura-panel-title">
            <span style={{ fontSize: '24px' }}>🤖</span>
            <span>Cura AI</span>
          </div>
          <button className="cura-panel-close" onClick={() => setPanelOpen(false)}>✕</button>
        </div>
        <div className="cura-panel-user">
          <div className="user-avatar sm">{user?.name?.[0]?.toUpperCase()}</div>
          <div>
            <div className="cura-panel-username">{user?.name}</div>
            <div className="cura-panel-usersub">Medical Research Assistant</div>
          </div>
        </div>

        {/* Sample questions */}
        {chatMessages.length <= 1 && (
          <div className="cura-panel-samples">
            <div className="cura-samples-label">Try asking:</div>
            {SAMPLE_QUESTIONS.slice(0, 4).map((q, i) => (
              <button key={i} className="cura-sample-chip" onClick={() => sendChatMessage(q)}>
                {q}
              </button>
            ))}
          </div>
        )}

        <div className="cura-panel-messages">
          {chatMessages.map((m, i) => (
            <div key={i} className={`cura-msg ${m.role}`}>
              {m.role === 'assistant' && (
                <div className="cura-msg-avatar" style={{ background: 'transparent' }}>
                  <span style={{ fontSize: '20px' }}>🤖</span>
                </div>
              )}
              <div className="cura-msg-bubble">
                <ReactMarkdown>{m.content}</ReactMarkdown>
              </div>
            </div>
          ))}
          {chatLoading && (
            <div className="cura-msg assistant">
              <div className="cura-msg-avatar" style={{ background: 'transparent' }}><span style={{ fontSize: '20px' }}>🤖</span></div>
              <div className="cura-msg-bubble cura-typing">
                <span /><span /><span />
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        <div className="cura-panel-input">
          <input
            type="text"
            placeholder="Ask about any medical topic..."
            value={chatInput}
            onChange={e => setChatInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && chatInput.trim()) sendChatMessage(); }}
          />
          <button onClick={() => sendChatMessage()} disabled={!chatInput.trim() || chatLoading}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>
            </svg>
          </button>
        </div>
      </div>

      {/* Floating button to open panel */}
      {!panelOpen && (
        <button className="cura-fab" onClick={() => setPanelOpen(true)} title="Open Cura AI">
          <span style={{ fontSize: '26px' }}>🤖</span>
        </button>
      )}

      {/* Main Navigation Drawer */}
      {navOpen && (
        <div className="nav-drawer-overlay" onClick={() => setNavOpen(false)} />
      )}
      <div className={`nav-drawer ${navOpen ? 'open' : ''}`}>
        <div className="nav-drawer-header">
          <div className="nav-brand" style={{marginLeft: 0}}>
            <CuralinkLogo size={24} />
            <span className="nav-name" style={{fontSize: '1.2rem'}}>Curalink</span>
          </div>
          <div className="nav-drawer-actions">
            <button className="top-icon-btn bell small"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg></button>
            <button className="top-icon-btn robot small" onClick={() => { setNavOpen(false); setPanelOpen(true); }}>🤖</button>
            <button className="icon-btn close-nav" onClick={() => setNavOpen(false)}>✕</button>
          </div>
        </div>

        <div className="nav-drawer-user">
          <div className="user-avatar lg">{user?.name?.[0]?.toUpperCase()}</div>
          <div className="user-info">
            <div className="user-name">{user?.name}</div>
            <div className="user-email">{user?.email || 'patient@curalink.app'}</div>
            <div className="user-role">👤 Patient</div>
          </div>
        </div>

        <div className="nav-drawer-scroll">
          <div className="nav-section">
            <div className={`nav-item ${activeTab === 'research' ? 'active' : ''}`} onClick={() => { setNavOpen(false); setActiveTab('research'); }}>
              <div className="nav-item-icon bg-gray"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg></div>
              <div className="nav-item-text">
                <div className="nav-item-title">Home</div>
                <div className="nav-item-sub">Back to main search</div>
              </div>
              <span className="nav-item-arrow">›</span>
            </div>

            <div className="nav-item" onClick={() => { setNavOpen(false); setActiveTab('research'); if(result) setTimeout(() => resultsRef.current?.scrollIntoView({behavior:'smooth'}), 100); }}>
              <div className="nav-item-icon bg-gray"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"></path></svg></div>
              <div className="nav-item-text">
                <div className="nav-item-title">Publications</div>
                <div className="nav-item-sub">PubMed & OpenAlex database</div>
              </div>
              <span className="nav-item-arrow">›</span>
            </div>

            <div className="nav-item" onClick={() => { setNavOpen(false); setActiveTab('research'); if(result) setTimeout(() => resultsRef.current?.scrollIntoView({behavior:'smooth'}), 100); }}>
              <div className="nav-item-icon bg-gray"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"></path></svg></div>
              <div className="nav-item-text">
                <div className="nav-item-title">Clinical Trials</div>
                <div className="nav-item-sub">Search ongoing trials</div>
              </div>
              <span className="nav-item-arrow">›</span>
            </div>
            
            <div className={`nav-item ${activeTab === 'report' ? 'active' : ''}`} onClick={() => { setNavOpen(false); setActiveTab('report'); }}>
              <div className="nav-item-icon bg-gray"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg></div>
              <div className="nav-item-text">
                <div className="nav-item-title">Report Analysis</div>
                <div className="nav-item-sub">AI interpretation</div>
              </div>
              <span className="nav-item-arrow">›</span>
            </div>
          </div>

          <div className="nav-section">
            <div className="nav-section-title">RECENT ACTIVITY (HISTORY)</div>
            {recentSearches.length === 0 ? (
              <div className="empty-history">No recent searches</div>
            ) : (
              recentSearches.map(s => (
                <div key={s.id} className="history-item">
                  <div className="history-content" onClick={() => { setNavOpen(false); setActiveTab('research'); handleQuickSearch({ disease: s.disease, query: s.query }); }}>
                    <span className="history-icon" style={{display:'flex', alignItems:'center'}}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg></span>
                    <div className="history-text">
                      <div className="history-title">{s.disease}</div>
                      <div className="history-sub">{s.query}</div>
                    </div>
                  </div>
                  <button className="history-delete" onClick={() => deleteHistoryItem(s.id)}>✕</button>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="nav-drawer-footer">
          <button className="footer-action" onClick={() => { setNavOpen(false); setProfileModalOpen(true); }}><span className="footer-icon" style={{display:'flex', alignItems:'center'}}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg></span> My Profile</button>
          <button className="footer-action logout" onClick={logout}><span className="footer-icon" style={{display:'flex', alignItems:'center'}}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg></span> Logout</button>
        </div>
      </div>
      {/* Profile Modal */}
      {profileModalOpen && (
        <div className="modal-overlay" onClick={() => setProfileModalOpen(false)}>
          <div className="profile-modal" onClick={e => e.stopPropagation()}>
            <div className="profile-modal-header">
              <h3>My Profile</h3>
              <button className="icon-btn" onClick={() => setProfileModalOpen(false)}>✕</button>
            </div>
            <div className="profile-modal-body">
              <div className="profile-avatar-lg">{user?.name?.[0]?.toUpperCase()}</div>
              <h2 className="profile-name">{user?.name}</h2>
              <p className="profile-email">{user?.email || 'patient@curalink.app'}</p>
              <div className="profile-badge">Platform User</div>
              
              <div className="profile-stats">
                <div className="profile-stat-box">
                  <span className="profile-stat-num">{recentSearches.length}</span>
                  <span className="profile-stat-label">Searches</span>
                </div>
                <div className="profile-stat-box">
                  <span className="profile-stat-num">1</span>
                  <span className="profile-stat-label">Active Role</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

function PubCard({ pub }) {
  const [expanded, setExpanded] = useState(false);
  const safeTitle = typeof pub.title === 'object' ? (pub.title?._ || JSON.stringify(pub.title)) : (pub.title || '');
  const safeAbstract = typeof pub.abstract === 'object' ? (pub.abstract?._ || JSON.stringify(pub.abstract)) : (pub.abstract || '');
  const sourceBadge = pub.source === 'PubMed' ? 'pubmed' : 'openalex';
  return (
    <div className="pub-card">
      <div className="pub-top">
        <span className={`source-badge ${sourceBadge}`}>{pub.source}</span>
        <span className="pub-year">{pub.year}</span>
      </div>
      <a className="pub-title" href={pub.url} target="_blank" rel="noreferrer">{safeTitle}</a>
      <div className="pub-authors">{pub.authors}</div>
      {expanded && (
        <div className="pub-abstract">{String(safeAbstract).slice(0, 500)}{safeAbstract?.length > 500 ? '...' : ''}</div>
      )}
      <button className="pub-toggle" onClick={() => setExpanded(!expanded)}>
        {expanded ? 'Hide abstract ▲' : 'View abstract ▼'}
      </button>
    </div>
  );
}

function TrialCard({ trial }) {
  const statusColor = { RECRUITING: '#10b981', NOT_YET_RECRUITING: '#f59e0b', 'ACTIVE_NOT_RECRUITING': '#3b82f6', COMPLETED: '#6b7280' };
  const color = statusColor[trial.status] || '#6b7280';
  return (
    <div className="trial-card">
      <div className="trial-top">
        <span className="trial-status-dot" style={{ background: color }} />
        <span className="trial-status" style={{ color }}>{trial.status?.replace(/_/g, ' ')}</span>
        {trial.phase && trial.phase !== 'N/A' && <span className="trial-phase">{trial.phase}</span>}
      </div>
      <a className="trial-title" href={trial.url} target="_blank" rel="noreferrer">{trial.title}</a>
      <div className="trial-meta">
        <span>{trial.location}</span>
        {trial.minAge !== 'N/A' && <span>{trial.minAge} – {trial.maxAge}</span>}
      </div>
      {trial.nctId && <div className="trial-id">{trial.nctId}</div>}
    </div>
  );
}

function FollowUpBox({ onFollowUp, disease }) {
  const [q, setQ] = useState('');
  if (!disease) return null;
  return (
    <div className="followup-box">
      <div className="followup-label">Ask a follow-up question about <strong>{disease}</strong></div>
      <div className="followup-row">
        <input
          type="text"
          placeholder="e.g. Can I take Vitamin D? What are side effects?"
          value={q}
          onChange={e => setQ(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && q.trim()) { onFollowUp(q); setQ(''); } }}
        />
        <button onClick={() => { if (q.trim()) { onFollowUp(q); setQ(''); } }}>Ask</button>
      </div>
    </div>
  );
}