let currentMode    = 'news';
let lastResult     = null;
let statsChartInst = null;
let historyChartInst = null;

document.addEventListener('DOMContentLoaded', function () {

  // Character counter + live analysis + text stats
  const textarea = document.getElementById('inputText');
  if (textarea) {
    textarea.addEventListener('input', function () {
      const text = this.value;
      document.getElementById('charCount').textContent = text.length;
      analyzeTextLive(text);
      updateTextStats(text);
    });
  }

  // Tab switching
  document.querySelectorAll('.tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      document.querySelectorAll('.tab').forEach(
        t => t.classList.remove('active'));
      this.classList.add('active');
      currentMode = this.dataset.mode;
      clearAll();
    });
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey && e.key === 'Enter') {
      e.preventDefault();
      analyze();
    }
    if (e.ctrlKey && e.shiftKey && e.key === 'C') {
      e.preventDefault();
      clearAll();
    }
    if (e.ctrlKey && e.shiftKey && e.key === 'S') {
      e.preventDefault();
      trySample();
    }
    if (e.key === 'Escape') {
      closeGDPR();
    }
  });

  loadUserInfo();
  loadStats();
  loadHistory();
  loadHistoryChart();
});


// ── TEXT STATISTICS ───────────────────────────────────────────
function updateTextStats(text) {
  const statsEl = document.getElementById('textStats');
  if (!statsEl) return;

  if (text.length < 10) {
    statsEl.style.display = 'none';
    return;
  }

  const words     = text.trim().split(/\s+/).filter(w => w).length;
  const sentences = text.split(/[.!?]+/).filter(s => s.trim()).length;
  const readTime  = Math.max(1, Math.ceil(words / 200));
  const avgWord   = words > 0
    ? (text.replace(/\s/g, '').length / words).toFixed(1)
    : 0;

  statsEl.innerHTML = `
    <span class="text-stat">📝 ${words} words</span>
    <span class="text-stat">📖 ${sentences} sentences</span>
    <span class="text-stat">⏱ ${readTime} min read</span>
    <span class="text-stat">📏 Avg word: ${avgWord} chars</span>
  `;
  statsEl.style.display = 'flex';
}


// ── LIVE TEXT ANALYSIS ────────────────────────────────────────
async function analyzeTextLive(text) {
  const indicators = document.getElementById('liveIndicators');
  if (!indicators) return;

  if (text.length < 10) {
    indicators.style.display = 'none';
    return;
  }

  const warnings = [];

  if (/shocking|explosive|bombshell|breaking|urgent|alert/i.test(text))
    warnings.push('⚠ Sensationalist language detected');
  if (/!!!|!!/.test(text))
    warnings.push('⚠ Excessive exclamation marks');
  if (/click here|share now|forward this|must read/i.test(text))
    warnings.push('⚠ Call-to-action spam phrase detected');
  if (/100%|guaranteed|winner|prize|free money/i.test(text))
    warnings.push('⚠ Spam keyword detected');
  if (/government.*hiding|secret.*exposed|they don.*want/i.test(text))
    warnings.push('⚠ Conspiracy language pattern detected');

  if (text.length > 30) {
    try {
      const res  = await fetch('/api/detect-language', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ text })
      });
      if (res.ok) {
        const lang = await res.json();
        if (lang.language && lang.language !== 'English') {
          warnings.push(
            `ℹ Language detected: ${lang.language} — ` +
            `Model trained on English, results may vary`
          );
        }
      }
    } catch (e) {}
  }

  if (warnings.length > 0) {
    indicators.innerHTML = warnings.map(
      w => `<div class="live-warning">${w}</div>`).join('');
    indicators.style.display = 'block';
  } else {
    indicators.style.display = 'none';
  }
}


// ── HIGHLIGHT SUSPICIOUS WORDS ────────────────────────────────
function highlightSuspiciousWords(text) {
  const container = document.getElementById('highlightBox');
  if (!container || !text) return;

  const suspicious = [
    'shocking', 'explosive', 'bombshell', 'secret', 'government',
    'conspiracy', 'hidden', 'exposed', 'winner', 'prize', 'free',
    'urgent', 'immediately', 'guaranteed', 'click', 'share',
    'forward', 'breaking', 'alert', 'unbelievable', 'incredible'
  ];

  let highlighted = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  suspicious.forEach(word => {
    const regex = new RegExp(`\\b${word}\\b`, 'gi');
    highlighted = highlighted.replace(
      regex, `<mark class="sus-word">${word}</mark>`);
  });

  container.innerHTML = highlighted;
  container.style.display = 'block';
}


// ── GAUGE METER ────────────────────────────────────────────────
function drawGauge(confidence, isFake) {
  const canvas = document.getElementById('gaugeCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 240, 130);

  const cx = 120, cy = 120, r = 90;

  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI, 0);
  ctx.lineWidth   = 18;
  ctx.strokeStyle = '#2a2a3e';
  ctx.stroke();

  const angle = Math.PI + (Math.PI * confidence / 100);
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI, angle);
  ctx.lineWidth   = 18;
  ctx.strokeStyle = isFake ? '#ff4757' : '#2ed573';
  ctx.lineCap     = 'round';
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font      = 'bold 28px Segoe UI';
  ctx.textAlign = 'center';
  ctx.fillText(confidence + '%', cx, cy - 15);

  ctx.fillStyle = '#888';
  ctx.font      = '12px Segoe UI';
  ctx.fillText('Confidence', cx, cy + 10);

  ctx.fillStyle = '#444';
  ctx.font      = '11px Segoe UI';
  ctx.fillText('0%',   22,  cy + 16);
  ctx.fillText('100%', 210, cy + 16);
}


// ── ANALYZE ───────────────────────────────────────────────────
async function analyze() {
  const text = document.getElementById('inputText').value.trim();
  if (!text || text.length < 10) {
    alert('Please enter at least 10 characters.');
    return;
  }

  const btn = document.getElementById('analyzeBtn');
  btn.innerHTML = '<span class="spinner"></span>Analyzing...';
  btn.disabled  = true;

  try {
    const endpoint = currentMode === 'spam'
      ? '/api/detect/spam'
      : '/api/analyze-full';

    const res = await fetch(endpoint, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ text })
    });

    if (!res.ok) throw new Error('Server error ' + res.status);

    const data = await res.json();
    lastResult  = data;
    displayResults(data);
    highlightSuspiciousWords(text);
    loadHistory();
    loadStats();
    loadHistoryChart();

  } catch (err) {
    alert('Error: ' + err.message);
    console.error(err);
  } finally {
    btn.innerHTML = 'Analyze Text';
    btn.disabled  = false;
  }
}


// ── DISPLAY RESULTS ───────────────────────────────────────────
function displayResults(data) {
  const container = document.getElementById('resultContainer');
  container.classList.remove('hidden');

  const result = data.data || data;

  // SPAM MODE
  if (currentMode === 'spam') {
    const spamLabel = result.label      || 'HAM';
    const spamConf  = result.confidence || 0;
    const isSpam    = spamLabel === 'SPAM';
    const spamColor = isSpam ? '#ff4757' : '#2ed573';

    document.getElementById('verdict-badge').innerHTML =
      `<div class="badge ${isSpam ? 'badge-fake' : 'badge-real'}">
         ${isSpam ? '⚠ SPAM DETECTED' : '✔ NOT SPAM (HAM)'}
       </div>`;

    document.getElementById('confidence-bar').innerHTML =
      `<div class="conf-bar">
         <div class="conf-fill"
              style="width:${spamConf}%;background:${spamColor}">
         </div>
       </div>
       <p style="font-size:13px;color:#aaa;margin-top:6px">
         Confidence:
         <strong style="color:${spamColor}">${spamConf}%</strong>
       </p>`;

    drawGauge(spamConf, isSpam);

    document.getElementById('result-content').innerHTML = `
      <div class="result-section">
        <h3>Spam Analysis</h3>
        <p>Classification:
           <strong>${spamLabel}</strong></p>
        <p>Confidence:
           <strong>${spamConf}%</strong></p>
        <p>Spam probability:
           <strong>${result.spam_prob || spamConf}%</strong></p>
      </div>
      <div class="result-section">
        <h3>Recommendation</h3>
        <p>${isSpam
          ? '🔴 SPAM — Do not click any links. Block the sender immediately.'
          : '🟢 Looks legitimate. Stay cautious with unknown senders.'}</p>
      </div>`;

    showResultTab('overview');
    container.scrollIntoView({ behavior: 'smooth' });
    return;
  }

  // FAKE NEWS MODE
  const fakeLabel  = result.final_label       || result.label || 'UNKNOWN';
  const fakeConf   = result.final_confidence  || result.confidence || 0;
  const isFakeNews = fakeLabel === 'FAKE';
  const fakeColor  = isFakeNews ? '#ff4757' : '#2ed573';

  document.getElementById('verdict-badge').innerHTML =
    `<div class="badge ${isFakeNews ? 'badge-fake' : 'badge-real'}">
       ${isFakeNews ? '⚠ LIKELY FAKE' : '✔ LIKELY REAL'}
     </div>`;

  document.getElementById('confidence-bar').innerHTML =
    `<div class="conf-bar">
       <div class="conf-fill"
            style="width:${fakeConf}%;background:${fakeColor}">
       </div>
     </div>
     <p style="font-size:13px;color:#aaa;margin-top:6px">
       Confidence:
       <strong style="color:${fakeColor}">${fakeConf}%</strong>
     </p>`;

  drawGauge(fakeConf, isFakeNews);

  const ml   = result.ml_result      || result;
  const wiki = result.wiki_result     || {};
  const ai   = result.ai_explanation  || 'AI report not available.';

  const mlScore   = ml.confidence || 0;
  const wikiScore = wiki.verified ? 85 : 20;
  const aiScore   = ai.length > 100 ? 75 : 50;
  const overall   = Math.round((mlScore + wikiScore + aiScore) / 3);

  // Overview tab
  document.getElementById('result-content').innerHTML = `
    <div class="result-section">
      <h3>Credibility Score Breakdown</h3>
      <div class="score-grid">
        <div class="score-item">
          <span class="score-label">ML Model</span>
          <div class="score-bar-wrap">
            <div class="score-bar-fill"
                 style="width:${mlScore}%;
                        background:${mlScore > 70 ? '#2ed573' : '#ff4757'}">
            </div>
          </div>
          <span class="score-val">${mlScore}%</span>
        </div>
        <div class="score-item">
          <span class="score-label">Wikipedia</span>
          <div class="score-bar-wrap">
            <div class="score-bar-fill"
                 style="width:${wikiScore}%;
                        background:${wikiScore > 50 ? '#2ed573' : '#ff4757'}">
            </div>
          </div>
          <span class="score-val">${wikiScore}%</span>
        </div>
        <div class="score-item">
          <span class="score-label">AI Analysis</span>
          <div class="score-bar-wrap">
            <div class="score-bar-fill"
                 style="width:${aiScore}%;background:#6c63ff">
            </div>
          </div>
          <span class="score-val">${aiScore}%</span>
        </div>
        <div class="score-item">
          <span class="score-label">Overall</span>
          <div class="score-bar-wrap">
            <div class="score-bar-fill"
                 style="width:${overall}%;
                        background:${isFakeNews ? '#ff4757' : '#2ed573'}">
            </div>
          </div>
          <span class="score-val">${overall}%</span>
        </div>
      </div>
    </div>
    <div class="result-section">
      <h3>Final Verdict</h3>
      <p>Decision: <strong>${fakeLabel}</strong></p>
      <p>Combined confidence: <strong>${fakeConf}%</strong></p>
      <p>Risk level:
         <strong>${isFakeNews ? '🔴 HIGH' : '🟢 LOW'}</strong></p>
    </div>
    <div class="result-section">
      <h3>Recommendation</h3>
      <p>${isFakeNews
        ? '🔴 HIGH RISK — Do not share. Verify with Reuters, AP, or BBC.'
        : '🟢 LOW RISK — Appears credible. Always check the original source.'
      }</p>
    </div>`;

  // ML tab
  document.getElementById('ml-content').innerHTML = `
    <div class="result-section">
      <h3>ML Analysis</h3>
      <p>Classification:
         <strong>${ml.label || fakeLabel}</strong></p>
      <p>Confidence:
         <strong>${ml.confidence || fakeConf}%</strong></p>
      <p>Fake probability:
         <strong>${ml.fake_prob || 'N/A'}%</strong></p>
      <p>Real probability:
         <strong>${ml.real_prob || 'N/A'}%</strong></p>
      <p style="margin-top:10px;font-size:13px;color:#666">
        Algorithm: Logistic Regression + TF-IDF<br>
        Features: 10,000 words and bigrams<br>
        Training data: 44,898 labeled news articles<br>
        Inference time: under 5ms on CPU
      </p>
    </div>`;

  // Wikipedia tab
  document.getElementById('wiki-content').innerHTML = `
    <div class="result-section">
      <h3>Wikipedia Verification</h3>
      <p>Status:
         <strong>${wiki.verified
           ? '✅ Verified — factual alignment found'
           : '❌ Not Verified — no factual alignment'}</strong></p>
      <p>Similarity score:
         <strong>${wiki.score || 0}</strong>
         (threshold: 0.15)</p>
      <p>Keyword searched:
         <strong>${wiki.keyword || 'N/A'}</strong></p>
      ${wiki.wiki_excerpt
        ? `<p class="wiki-excerpt">${wiki.wiki_excerpt}</p>`
        : ''}
      <p style="margin-top:10px;font-size:13px;color:#666">
        Method: TF-IDF cosine similarity<br>
        Above 0.15 = Verified | Below 0.15 = Not Verified
      </p>
    </div>`;

  // AI tab
  document.getElementById('ai-content').innerHTML = `
    <div class="result-section">
      <h3>AI Explanation (Groq LLaMA 3.3-70B)</h3>
      <p>${ai}</p>
      <p style="margin-top:12px;font-size:12px;color:#555">
        Generated by Groq Cloud API —
        llama-3.3-70b-versatile model
      </p>
    </div>`;

  showResultTab('overview');
  container.scrollIntoView({ behavior: 'smooth' });
}


// ── RESULT TAB SWITCHING ──────────────────────────────────────
function showResultTab(tabName) {
  ['overview', 'ml', 'wiki', 'ai'].forEach(function (t) {
    document.getElementById('panel-' + t).classList.add('hidden');
    const btn = document.getElementById('tab-' + t);
    if (btn) btn.classList.remove('active');
  });
  document.getElementById('panel-' + tabName).classList.remove('hidden');
  const activeBtn = document.getElementById('tab-' + tabName);
  if (activeBtn) activeBtn.classList.add('active');
}


// ── SAMPLE TEXT ───────────────────────────────────────────────
function trySample() {
  const samples = {
    news: 'NASA confirms moon landing was faked in 1969 inside a '
        + 'Hollywood studio. Stanley Kubrick directed the footage. '
        + 'Government has been hiding this for 50 years.',
    spam: 'WINNER! You have been selected to receive $1000 cash prize. '
        + 'Call our toll free number immediately to claim your reward now!'
  };
  const textarea = document.getElementById('inputText');
  textarea.value = samples[currentMode] || samples.news;
  const text = textarea.value;
  document.getElementById('charCount').textContent = text.length;
  analyzeTextLive(text);
  updateTextStats(text);
}


// ── CLEAR ─────────────────────────────────────────────────────
function clearAll() {
  const textarea = document.getElementById('inputText');
  if (textarea) textarea.value = '';

  const charCount = document.getElementById('charCount');
  if (charCount) charCount.textContent = '0';

  const container = document.getElementById('resultContainer');
  if (container) container.classList.add('hidden');

  const liveInd = document.getElementById('liveIndicators');
  if (liveInd) liveInd.style.display = 'none';

  const hBox = document.getElementById('highlightBox');
  if (hBox) hBox.style.display = 'none';

  const statsEl = document.getElementById('textStats');
  if (statsEl) statsEl.style.display = 'none';

  lastResult = null;
}


// ── ANALYZE ANOTHER ───────────────────────────────────────────
function analyzeAnother() {
  clearAll();
  const textarea = document.getElementById('inputText');
  if (textarea) textarea.focus();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}


// ── COPY RESULT ───────────────────────────────────────────────
function copyResult() {
  if (!lastResult) { alert('Analyze some text first.'); return; }

  const result  = lastResult.data || lastResult;
  const verdict = result.final_label       || result.label || 'N/A';
  const conf    = result.final_confidence  || result.confidence || 0;
  const wiki    = result.wiki_result       || {};
  const ai      = result.ai_explanation    || 'N/A';

  const text =
    `TruthLens Analysis Result\n` +
    `Verdict: ${verdict}\n` +
    `Confidence: ${conf}%\n` +
    `Wikipedia: ${wiki.verified ? 'Verified' : 'Not Verified'}\n` +
    `AI Explanation: ${ai}\n` +
    `Powered by TruthLens — CMR University 2025-26`;

  navigator.clipboard.writeText(text).then(() => {
    const btn = document.getElementById('copyBtn');
    btn.textContent = '✅ Copied!';
    setTimeout(() => btn.textContent = '📋 Copy Result', 2000);
  }).catch(() => alert('Copy failed. Please copy manually.'));
}


// ── WHATSAPP SHARE ────────────────────────────────────────────
function shareWhatsApp() {
  if (!lastResult) { alert('Analyze some text first.'); return; }

  const result  = lastResult.data || lastResult;
  const verdict = result.final_label      || result.label || 'N/A';
  const conf    = result.final_confidence || result.confidence || 0;

  const msg = encodeURIComponent(
    `TruthLens AI Analysis Result\n` +
    `Verdict: ${verdict}\n` +
    `Confidence: ${conf}%\n` +
    `Verified by ML + Wikipedia + Groq LLaMA AI\n` +
    `TruthLens — CMR University 2025-26`
  );
  window.open('https://wa.me/?text=' + msg, '_blank');
}


// ── EMAIL REPORT ──────────────────────────────────────────────
async function sendEmailReport() {
  if (!lastResult) { alert('Please analyze some text first.'); return; }

  const btn = document.getElementById('emailBtn');
  btn.textContent = '📧 Sending...';
  btn.disabled    = true;

  try {
    const res = await fetch('/api/send-email-report', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ result: lastResult })
    });
    const data = await res.json();
    if (res.ok) {
      alert('✅ Report sent to your email successfully!');
    } else {
      alert('❌ ' + (data.error || 'Email failed'));
    }
  } catch (err) {
    alert('Error: ' + err.message);
  } finally {
    btn.textContent = '📧 Email Report';
    btn.disabled    = false;
  }
}


// ── DOWNLOAD REPORT ───────────────────────────────────────────
async function downloadReport() {
  if (!lastResult) { alert('Please analyze some text first.'); return; }

  const btn = document.getElementById('pdfBtn');
  btn.textContent = 'Generating...';
  btn.disabled    = true;

  try {
    const res = await fetch('/api/download-report', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ result: lastResult })
    });
    if (!res.ok) throw new Error('Report failed: ' + res.status);

    const blob = await res.blob();
    const url  = window.URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = 'truthlens_report.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);

  } catch (err) {
    alert('Error: ' + err.message);
  } finally {
    btn.textContent = 'Download Report';
    btn.disabled    = false;
  }
}


// ── URL ANALYZER ──────────────────────────────────────────────
async function analyzeURL() {
  const url = document.getElementById('urlInput').value.trim();
  if (!url) { alert('Please paste a URL first.'); return; }
  if (!url.startsWith('http')) {
    alert('URL must start with http or https');
    return;
  }

  const btn = document.getElementById('urlBtn');
  btn.textContent = 'Fetching...';
  btn.disabled    = true;

  try {
    const res = await fetch('/api/analyze-url', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ url })
    });
    const data = await res.json();

    if (!res.ok || data.error) {
      alert('Error: ' + (data.error || 'Could not fetch URL'));
      return;
    }

    const article = data.article;

    // Check source credibility
    try {
      const srcRes  = await fetch('/api/check-source', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ url })
      });
      const srcData = await srcRes.json();
      const srcColors = {
        green: '#2ed573', red: '#ff4757',
        orange: '#ffa502', gray: '#888'
      };
      const srcColor = srcColors[srcData.color] || '#888';
      document.getElementById('urlMeta').innerHTML =
        `Authors: ${article.authors.join(', ') || 'Unknown'} | ` +
        `Published: ${article.publish_date} | ` +
        `Words: ${article.word_count}<br>` +
        `<span style="color:${srcColor};font-weight:600">` +
        `Source: ${srcData.status} — ${srcData.message}</span>`;
    } catch (e) {
      document.getElementById('urlMeta').textContent =
        `Authors: ${article.authors.join(', ') || 'Unknown'} | ` +
        `Published: ${article.publish_date} | ` +
        `Words: ${article.word_count}`;
    }

    document.getElementById('urlTitle').textContent = article.title;
    document.getElementById('urlArticleInfo').style.display = 'block';

    // Fill textarea
    document.getElementById('inputText').value = article.full_text;
    document.getElementById('charCount').textContent =
      article.full_text.length;
    updateTextStats(article.full_text);

    lastResult = data;
    displayResults(data);
    highlightSuspiciousWords(article.full_text);
    loadHistory();
    loadStats();
    loadHistoryChart();

  } catch (err) {
    alert('Error: ' + err.message);
  } finally {
    btn.textContent = 'Fetch & Analyze URL';
    btn.disabled    = false;
  }
}


// ── BATCH ANALYZER ────────────────────────────────────────────
async function analyzeBatch() {
  const raw = document.getElementById('batchInput').value.trim();
  if (!raw) { alert('Please enter some headlines.'); return; }

  const texts = raw.split('\n')
    .map(t => t.trim())
    .filter(t => t.length > 5)
    .slice(0, 10);

  if (texts.length === 0) {
    alert('Please enter at least one headline.');
    return;
  }

  const btn = document.getElementById('batchBtn');
  btn.innerHTML = '<span class="spinner"></span>Analyzing...';
  btn.disabled  = true;

  try {
    const res = await fetch('/api/analyze-batch', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ texts })
    });
    const data = await res.json();

    const container = document.getElementById('batchResults');
    if (!data.results) {
      container.innerHTML =
        '<p style="color:#ff4757">Error: ' +
        (data.error || 'Unknown error') + '</p>';
      return;
    }

    container.innerHTML = data.results.map((r, i) => {
      const isFake = r.label === 'FAKE';
      return `<div class="batch-result-item">
        <div class="batch-num">${i + 1}</div>
        <div class="batch-text">${r.text}</div>
        <div class="batch-badge ${isFake
          ? 'batch-fake' : 'batch-real'}">
          ${r.label} ${r.confidence}%
        </div>
      </div>`;
    }).join('');

  } catch (err) {
    alert('Error: ' + err.message);
  } finally {
    btn.innerHTML = 'Analyze All Headlines';
    btn.disabled  = false;
  }
}


// ── HISTORY ───────────────────────────────────────────────────
async function loadHistory() {
  try {
    const res  = await fetch('/api/history');
    const data = await res.json();
    const list = document.getElementById('history-list');
    if (!list) return;

    if (!data.length) {
      list.innerHTML =
        '<p class="empty-state">No searches yet. Analyze some text above.</p>';
      return;
    }

    list.innerHTML = data.map(function (item) {
      const isFake = item.verdict === 'FAKE' || item.verdict === 'SPAM';
      const time   = item.timestamp
        ? new Date(item.timestamp).toLocaleString('en-IN')
        : '';
      return `<div class="history-item">
        <div style="flex:1;overflow:hidden">
          <div class="history-text">${item.text}</div>
          <div style="font-size:11px;color:#444;margin-top:4px">
            ${time}
          </div>
        </div>
        <span class="history-verdict
          ${isFake ? 'verdict-fake' : 'verdict-real'}">
          ${item.verdict} ${item.confidence}%
        </span>
      </div>`;
    }).join('');

  } catch (err) {
    console.error('History load failed:', err);
  }
}


// ── STATISTICS ────────────────────────────────────────────────
async function loadStats() {
  try {
    const res  = await fetch('/api/statistics');
    const data = await res.json();

    const t = document.getElementById('totalChecks');
    const f = document.getElementById('fakeDetected');
    const s = document.getElementById('spamDetected');
    const r = document.getElementById('realDetected');
    const n = document.getElementById('navTotalChecks');

    if (t) t.textContent = data.total_checks || 0;
    if (f) f.textContent = data.fake_detected || 0;
    if (s) s.textContent = data.spam_detected || 0;
    if (r) r.textContent = data.real_detected || 0;
    if (n) n.textContent = data.total_checks  || 0;

    const canvas = document.getElementById('statsChart');
    if (!canvas) return;
    if (statsChartInst) statsChartInst.destroy();

    if ((data.total_checks || 0) === 0) return;

    statsChartInst = new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels: ['Real News', 'Fake News', 'Spam'],
        datasets: [{
          data: [
            data.real_detected || 0,
            data.fake_detected  || 0,
            data.spam_detected  || 0
          ],
          backgroundColor: ['#2ed573', '#ff4757', '#ffa502'],
          borderWidth: 0
        }]
      },
      options: {
        responsive: true,
        plugins: {
          legend: {
            labels: { color: '#aaa', font: { size: 13 } }
          }
        }
      }
    });

  } catch (err) {
    console.error('Stats load failed:', err);
  }
}


// ── HISTORY CHART ─────────────────────────────────────────────
async function loadHistoryChart() {
  try {
    const res  = await fetch('/api/history/chart');
    const data = await res.json();
    if (!data.length) return;

    const labels = data.map((d, i) => `#${i + 1}`);
    const confs  = data.map(d => d.confidence || 0);
    const colors = data.map(d =>
      d.verdict === 'FAKE' || d.verdict === 'SPAM'
        ? '#ff4757' : '#2ed573');

    const canvas = document.getElementById('historyChart');
    if (!canvas) return;
    if (historyChartInst) historyChartInst.destroy();

    historyChartInst = new Chart(canvas, {
      type: 'line',
      data: {
        labels,
        datasets: [{
          label:                'Confidence %',
          data:                 confs,
          borderColor:          '#6c63ff',
          backgroundColor:      '#6c63ff20',
          pointBackgroundColor: colors,
          pointRadius:          6,
          tension:              0.4,
          fill:                 true
        }]
      },
      options: {
        responsive: true,
        scales: {
          y: {
            min:   0,
            max:   100,
            ticks: { color: '#666' },
            grid:  { color: '#2a2a3e' }
          },
          x: {
            ticks: { color: '#666' },
            grid:  { color: '#2a2a3e' }
          }
        },
        plugins: {
          legend: { labels: { color: '#aaa' } }
        }
      }
    });

  } catch (err) {
    console.error('History chart failed:', err);
  }
}


// ── GDPR ──────────────────────────────────────────────────────
function showGDPR() {
  document.getElementById('gdprModal').classList.remove('hidden');
}

function closeGDPR() {
  document.getElementById('gdprModal').classList.add('hidden');
}

async function confirmDelete() {
  try {
    const res = await fetch('/api/privacy/delete-data',
      { method: 'DELETE' });
    if (res.ok) {
      closeGDPR();
      alert('All your data has been deleted successfully.');
      loadHistory();
      loadStats();
      loadHistoryChart();
    }
  } catch (err) {
    alert('Delete failed: ' + err.message);
  }
}

function deleteAllData() { showGDPR(); }


// ── THEME TOGGLE ──────────────────────────────────────────────
function toggleTheme() {
  const body = document.body;
  const btn  = document.getElementById('themeBtn');
  body.classList.toggle('light-mode');
  const isLight = body.classList.contains('light-mode');
  if (btn) btn.textContent = isLight ? '☀️' : '🌙';
  localStorage.setItem('theme', isLight ? 'light' : 'dark');
}


// ── USER INFO ─────────────────────────────────────────────────
async function loadUserInfo() {
  try {
    const res = await fetch('/api/auth/me');
    if (res.ok) {
      const data = await res.json();
      const el   = document.getElementById('userEmail');
      if (el && data.email) el.textContent = data.email;
    }
  } catch (err) {}
}


// ── LOGOUT ────────────────────────────────────────────────────
async function doLogout() {
  await fetch('/api/auth/logout', { method: 'POST' });
  window.location.href = '/login';
}