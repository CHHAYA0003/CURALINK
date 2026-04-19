const axios = require('axios');
const xml2js = require('xml2js');


// Safe string conversion — PubMed sometimes returns objects not strings
function s(val, fallback) {
  if (val === null || val === undefined) return fallback || '';
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && val._) return String(val._);
  if (typeof val === 'object' && val['#text']) return String(val['#text']);
  if (Array.isArray(val)) return val.map(v => s(v)).join(' ');
  return String(val);
}

// ─── PubMed ──────────────────────────────────────────────────────────────────
async function fetchPubMed(query, maxResults = 150) {
  try {
    const searchUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&term=${encodeURIComponent(query)}&retmax=${maxResults}&sort=pub+date&retmode=json`;
    const searchResp = await axios.get(searchUrl, { timeout: 15000 });
    const ids = searchResp.data.esearchresult?.idlist || [];
    if (!ids.length) return [];

    const fetchUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&id=${ids.slice(0, 50).join(',')}&retmode=xml`;
    const fetchResp = await axios.get(fetchUrl, { timeout: 20000 });

    const parsed = await xml2js.parseStringPromise(fetchResp.data, { explicitArray: false });
    const articles = parsed?.PubmedArticleSet?.PubmedArticle;
    if (!articles) return [];

    const list = Array.isArray(articles) ? articles : [articles];
    return list.map(a => {
      const med = a.MedlineCitation;
      const art = med?.Article;
      const idList = a.PubmedData?.ArticleIdList?.ArticleId;
      let pmid = med?.PMID?._ || med?.PMID || '';
      let doi = '';
      if (Array.isArray(idList)) {
        const doiItem = idList.find(x => x?.$ ?.IdType === 'doi');
        doi = doiItem?._ || '';
      }

      const authors = (() => {
        const al = art?.AuthorList?.Author;
        if (!al) return 'N/A';
        const arr = Array.isArray(al) ? al : [al];
        return arr.slice(0, 3).map(a => `${a.LastName || ''} ${a.ForeName || ''}`.trim()).filter(Boolean).join(', ');
      })();

      const year = art?.Journal?.JournalIssue?.PubDate?.Year ||
        art?.Journal?.JournalIssue?.PubDate?.MedlineDate?.slice(0, 4) || 'N/A';

      return {
        title: s(art?.ArticleTitle, 'No title'),
        abstract: s(art?.Abstract?.AbstractText, 'No abstract available'),
        authors,
        year,
        source: 'PubMed',
        url: doi ? `https://doi.org/${doi}` : `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
        pmid: pmid?.toString() || ''
      };
    }).filter(p => s(p.title) && s(p.title) !== 'No title');
  } catch (err) {
    console.error('PubMed error:', err.message);
    return [];
  }
}

// ─── OpenAlex ────────────────────────────────────────────────────────────────
async function fetchOpenAlex(query, maxResults = 150) {
  try {
    const perPage = Math.min(maxResults, 200);
    const url = `https://api.openalex.org/works?search=${encodeURIComponent(query)}&per-page=${perPage}&page=1&sort=relevance_score:desc&filter=from_publication_date:2018-01-01`;
    const resp = await axios.get(url, { timeout: 15000, headers: { 'User-Agent': 'Curalink/1.0 (research@curalink.app)' } });
    const works = resp.data?.results || [];

    return works.map(w => ({
      title: w.title || 'No title',
      abstract: w.abstract || 'No abstract available',
      authors: (w.authorships || []).slice(0, 3).map(a => a.author?.display_name).filter(Boolean).join(', ') || 'N/A',
      year: w.publication_year || 'N/A',
      source: 'OpenAlex',
      url: w.doi ? `https://doi.org/${w.doi}` : (w.primary_location?.landing_page_url || w.id || '#'),
      citationCount: w.cited_by_count || 0
    })).filter(p => p.title && p.title !== 'No title');
  } catch (err) {
    console.error('OpenAlex error:', err.message);
    return [];
  }
}

// ─── ClinicalTrials ──────────────────────────────────────────────────────────
async function fetchClinicalTrials(disease, query, location = '', maxResults = 100) {
  try {
    const url = `https://clinicaltrials.gov/api/v2/studies?query.cond=${encodeURIComponent(disease || '')}&query.term=${encodeURIComponent(query || '')}&pageSize=${maxResults}&format=json`;
    const resp = await axios.get(url, { timeout: 15000 });
    const studies = resp.data?.studies || [];

    return studies.map(s => {
      const proto = s.protocolSection;
      const id = proto?.identificationModule;
      const status = proto?.statusModule;
      const eligibility = proto?.eligibilityModule;
      const contacts = proto?.contactsLocationsModule?.centralContacts?.[0];
      const locations = proto?.contactsLocationsModule?.locations || [];

      return {
        title: id?.briefTitle || 'No title',
        nctId: id?.nctId || '',
        status: status?.overallStatus || 'Unknown',
        phase: proto?.designModule?.phases?.join(', ') || 'N/A',
        eligibilityCriteria: eligibility?.eligibilityCriteria || 'Not specified',
        minAge: eligibility?.minimumAge || 'N/A',
        maxAge: eligibility?.maximumAge || 'N/A',
        sex: eligibility?.sex || 'ALL',
        location: locations.slice(0, 2).map(l => `${l.city || ''}, ${l.country || ''}`).join(' | ') || location || 'Various',
        contact: contacts ? `${contacts.name || ''} — ${contacts.email || contacts.phone || ''}` : 'See ClinicalTrials.gov',
        url: id?.nctId ? `https://clinicaltrials.gov/study/${id.nctId}` : '#'
      };
    }).filter(t => t.title && t.title !== 'No title');
  } catch (err) {
    console.error('ClinicalTrials error:', err.message);
    return [];
  }
}

// ─── Ranking ─────────────────────────────────────────────────────────────────
function rankPublications(pubs, query, disease) {
  const keywords = [...query.toLowerCase().split(' '), ...disease.toLowerCase().split(' ')].filter(Boolean);
  return pubs.map(p => {
    const text = `${s(p.title)} ${s(p.abstract)}`.toLowerCase();
    let score = 0;
    keywords.forEach(kw => { if (text.includes(kw)) score += 2; });
    const yearNum = parseInt(p.year) || 2000;
    score += Math.max(0, (yearNum - 2015)) * 0.5;
    if (p.citationCount) score += Math.min(p.citationCount / 100, 5);
    return { ...p, _score: score };
  }).sort((a, b) => b._score - a._score);
}

function rankTrials(trials, disease) {
  const statusPriority = { RECRUITING: 3, 'NOT_YET_RECRUITING': 2, 'ACTIVE_NOT_RECRUITING': 1 };
  return trials.sort((a, b) => {
    const sa = statusPriority[a.status] || 0;
    const sb = statusPriority[b.status] || 0;
    return sb - sa;
  });
}

// ─── Llama 3.3 70B via Groq ──────────────────────────────────────────────────
async function callLlama(systemPrompt, userPrompt) {
  try {
    // Try Groq (free tier, llama-3.3-70b-versatile)
    const groqKey = process.env.GROQ_API_KEY;
    if (groqKey) {
      const resp = await axios.post('https://api.groq.com/openai/v1/chat/completions', {
        model: 'llama-3.3-70b-versatile',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        max_tokens: 2000,
        temperature: 0.3
      }, {
        headers: { Authorization: `Bearer ${groqKey}`, 'Content-Type': 'application/json' },
        timeout: 60000
      });
      return resp.data.choices[0].message.content;
    }

    // Fallback: Ollama local
    const resp = await axios.post('http://localhost:11434/api/generate', {
      model: 'llama3.3:70b',
      prompt: `${systemPrompt}\n\n${userPrompt}`,
      stream: false,
      options: { temperature: 0.3, num_predict: 2000 }
    }, { timeout: 120000 });
    return resp.data.response;
  } catch (err) {
    console.error('LLM error:', err.message);
    throw new Error('AI reasoning service unavailable. Please ensure GROQ_API_KEY is set or Ollama is running.');
  }
}

// ─── Main Research Function ───────────────────────────────────────────────────
async function performResearch({ disease, query, location = '', conversationHistory = [] }) {
  // Expand query
  const expandedQuery = `${query} ${disease}`.trim();

  console.log(`[Research] Fetching for: "${expandedQuery}"`);

  // Parallel fetch
  const [pubmedRaw, openAlexRaw, trialsRaw] = await Promise.all([
    fetchPubMed(expandedQuery, 100),
    fetchOpenAlex(expandedQuery, 150),
    fetchClinicalTrials(disease, query, location, 50)
  ]);

  console.log(`[Research] PubMed: ${pubmedRaw.length}, OpenAlex: ${openAlexRaw.length}, Trials: ${trialsRaw.length}`);

  // Merge and deduplicate publications
  const allPubs = [...pubmedRaw, ...openAlexRaw];
  const seen = new Set();
  const dedupedPubs = allPubs.filter(p => {
    const key = s(p.title).toLowerCase().slice(0, 60);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  // Rank
  const rankedPubs = rankPublications(dedupedPubs, query, disease);
  const rankedTrials = rankTrials(trialsRaw, disease);

  // Build context for LLM (only use top 8 pubs and 6 trials for token limits)
  const pubContext = rankedPubs.slice(0, 8).map((p, i) =>
    `[PUB${i + 1}] "${s(p.title)}" (${p.year}, ${p.source})\nAbstract: ${s(p.abstract).slice(0, 400)}`
  ).join('\n\n');

  const trialContext = rankedTrials.slice(0, 6).map((t, i) =>
    `[TRIAL${i + 1}] "${t.title}"\nStatus: ${t.status} | Phase: ${t.phase} | Location: ${t.location}`
  ).join('\n\n');

  const historyContext = conversationHistory.slice(-4).map(m =>
    `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`
  ).join('\n');

  const systemPrompt = `You are Cura AI, an expert medical research assistant. You provide structured, research-backed, non-hallucinated answers based ONLY on the provided publications and clinical trials. Never invent facts. Always cite sources as [PUB1], [TRIAL2], etc.

Format your response with these exact sections:
## Condition Overview
[2-3 sentences about the disease/topic]

## Research Insights
[Key findings from publications, cite sources like [PUB1]]

## Clinical Trials
[Relevant trials summary, cite as [TRIAL1]. If none found, say "No relevant clinical trials were found."]

## Key Takeaways
- [Takeaway 1]
- [Takeaway 2]
- [Takeaway 3]

## Source Attribution
[List cited sources with title, authors, year, platform]

Always end with: "This information is for research purposes only. Consult a qualified medical professional for personal medical decisions."`;

  const userPrompt = `${historyContext ? `Previous conversation:\n${historyContext}\n\n` : ''}Patient context:
- Disease/Condition: ${disease}
- Query: ${query}
${location ? `- Location: ${location}` : ''}

Retrieved Publications (${rankedPubs.length} top results from ${dedupedPubs.length} candidates):
${pubContext}

Retrieved Clinical Trials (${rankedTrials.length} results):
${trialContext}

Based on this research data, provide a comprehensive, structured answer to the query: "${query}" in the context of ${disease}. Be specific, cite sources, and provide actionable insights.`;

  const aiResponse = await callLlama(systemPrompt, userPrompt);

  return {
    aiResponse,
    publications: rankedPubs,
    clinicalTrials: rankedTrials,
    stats: {
      totalFetched: allPubs.length,
      pubmedCount: pubmedRaw.length,
      openAlexCount: openAlexRaw.length,
      trialsCount: trialsRaw.length,
      finalPublications: rankedPubs.length,
      finalTrials: rankedTrials.length
    }
  };
}

// ─── Report Analysis ──────────────────────────────────────────────────────────
async function analyzeReport(reportText, disease = '') {
  const systemPrompt = `You are Cura AI, a medical report analysis expert. Analyze the provided medical report and return structured JSON with this exact format:
{
  "conditionOverview": "brief overview",
  "keyFindings": [{"name": "test name", "value": "value", "refRange": "normal range", "status": "Normal|Borderline|Mild abnormal|Abnormal", "interpretation": "brief note"}],
  "clinicalInterpretation": "overall interpretation",
  "suggestedActions": "recommended next steps",
  "finalVerdict": "overall summary"
}
Return ONLY valid JSON, no markdown.`;

  const userPrompt = `Analyze this medical report${disease ? ` for a patient with ${disease}` : ''}:\n\n${reportText.slice(0, 3000)}`;

  const response = await callLlama(systemPrompt, userPrompt);
  try {
    return JSON.parse(response.replace(/```json\n?|\n?```/g, '').trim());
  } catch {
    return { conditionOverview: response, keyFindings: [], clinicalInterpretation: '', suggestedActions: '', finalVerdict: '' };
  }
}
// ─── Simple Chat ─────────────────────────────────────────────────────────────
async function chatWithCura({ query, conversationHistory = [] }) {
  const historyContext = conversationHistory.map(m =>
    `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`
  ).join('\n');

  const systemPrompt = `You are Cura AI, an expert medical assistant. Answer the user's questions clearly, empathetically, and accurately. Focus on medical and health-related topics. Do not invent fake research or trials. If you are unsure, say so. Do not provide a heavily structured multi-section report unless requested; reply naturally like a helpful AI chat assistant (like ChatGPT). Always include a disclaimer that this is not medical advice.`;

  const userPrompt = `${historyContext ? `Conversation history:\n${historyContext}\n\n` : ''}User: ${query}`;

  const aiResponse = await callLlama(systemPrompt, userPrompt);

  return { aiResponse };
}

module.exports = { performResearch, analyzeReport, chatWithCura };