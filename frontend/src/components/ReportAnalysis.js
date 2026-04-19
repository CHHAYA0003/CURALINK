import React, { useState, useRef } from 'react';
import axios from 'axios';
import './ReportAnalysis.css';

const API = process.env.REACT_APP_API_URL || '';

const STATUS_COLORS = {
  'Normal': '#10b981',
  'Borderline': '#f59e0b',
  'Mild abnormal': '#f97316',
  'Abnormal': '#ef4444',
};

export default function ReportAnalysis() {
  const [file, setFile] = useState(null);
  const [disease, setDisease] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const fileRef = useRef();

  const handleFile = (f) => {
    if (f && f.type === 'application/pdf') {
      setFile(f);
      setError('');
    } else {
      setError('Please upload a PDF file.');
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    handleFile(e.dataTransfer.files[0]);
  };

  const handleAnalyze = async () => {
    if (!file) { setError('Please upload a medical report.'); return; }
    setLoading(true);
    setError('');
    setResult(null);

    const formData = new FormData();
    formData.append('report', file);
    if (disease) formData.append('disease', disease);

    try {
      const res = await axios.post(`${API}/api/report/analyze`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setResult(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Analysis failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="report-page">
      <div className="report-header">
        <span className="report-icon">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
        </span>
        <div>
          <h2>Report Analysis</h2>
          <p>Upload your medical report for AI-powered structured interpretation</p>
        </div>
      </div>

      {!result && (
        <div className="report-form">
          <div
            className={`drop-zone ${file ? 'has-file' : ''}`}
            onDrop={handleDrop}
            onDragOver={e => e.preventDefault()}
            onClick={() => fileRef.current?.click()}
          >
            <input ref={fileRef} type="file" accept=".pdf" style={{ display: 'none' }} onChange={e => handleFile(e.target.files[0])} />
            {file ? (
              <div className="file-info">
                <span className="file-icon">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                </span>
                <span className="file-name">{file.name}</span>
                <span className="file-size">{(file.size / 1024).toFixed(1)} KB</span>
              </div>
            ) : (
              <div className="drop-content">
                <span className="drop-icon">
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>
                </span>
                <p>Drop your PDF report here or click to browse</p>
                <span>PDF files only, max 10MB</span>
              </div>
            )}
          </div>

          <div className="report-disease-field">
            <label>Disease / Condition (optional)</label>
            <input
              type="text"
              placeholder="e.g. Diabetes, Hypertension..."
              value={disease}
              onChange={e => setDisease(e.target.value)}
            />
          </div>

          {error && <div className="report-error">⚠️ {error}</div>}

          <button className="analyze-btn" onClick={handleAnalyze} disabled={loading || !file}>
            {loading ? <><span className="btn-spin" /> Analyzing...</> : <><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{marginRight: '6px'}}><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg> Analyze Report</>}
          </button>
        </div>
      )}

      {loading && (
        <div className="report-loading">
          <div className="loading-spinner" />
          <p>AI is analyzing your medical report...</p>
        </div>
      )}

      {result && (
        <div className="report-results">
          <button className="back-btn" onClick={() => { setResult(null); setFile(null); }}>← Analyze Another Report</button>

          {/* Condition Overview */}
          {result.conditionOverview && (
            <div className="report-card overview-card">
              <div className="rcard-header">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"></path></svg> 
                Condition Overview
              </div>
              <p>{result.conditionOverview}</p>
            </div>
          )}

          {/* Key Findings */}
          {result.keyFindings?.length > 0 && (
            <div className="report-card">
              <div className="rcard-header">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
                Key Findings
              </div>
              <div className="findings-list">
                {result.keyFindings.map((f, i) => (
                  <div key={i} className="finding-row">
                    <div className="finding-info">
                      <span className="finding-name">{f.name}</span>
                      <span className="finding-range">Ref: {f.refRange}</span>
                    </div>
                    <div className="finding-mid">
                      <span className="finding-value">{f.value}</span>
                      <span className="finding-interp">{f.interpretation}</span>
                    </div>
                    <span
                      className="finding-status"
                      style={{ background: (STATUS_COLORS[f.status] || '#6b7280') + '20', color: STATUS_COLORS[f.status] || '#6b7280' }}
                    >
                      {f.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Clinical Interpretation */}
          {result.clinicalInterpretation && (
            <div className="report-card">
              <div className="rcard-header">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v20"></path><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>
                Clinical Interpretation
              </div>
              <p>{result.clinicalInterpretation}</p>
            </div>
          )}

          {/* Suggested Actions */}
          {result.suggestedActions && (
            <div className="report-card actions-card">
              <div className="rcard-header">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="2" x2="12" y2="22"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                Suggested Actions
              </div>
              <p>{result.suggestedActions}</p>
            </div>
          )}

          {/* Final Verdict */}
          {result.finalVerdict && (
            <div className="report-card verdict-card">
              <div className="rcard-header">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
                Final Verdict
              </div>
              <p>{result.finalVerdict}</p>
            </div>
          )}

          <div className="report-disclaimer">
            ⚠️ This analysis is for informational purposes only. Consult a qualified medical professional for diagnosis and treatment decisions.
          </div>
        </div>
      )}
    </div>
  );
}
