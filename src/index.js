// fall-sdk-generator SDK · sovereign single-file library · MIT · AI-Native Solutions
// Extracted from fall-sdk-generator/index.html · 14389 bytes of source logic
// Public-safe: no primes/glyphs/dyad references

import { SDKGenerator } from './generator.js';
const gen = new SDKGenerator();
window.__gen = gen; // for debug
const state = {
  engineReady: false,
  exemplars: null,
  sdkFiles: null,
  mcpFiles: null,
  currentName: null,
  queueResults: [] // [{name, sdkFiles, mcpFiles, sdkZip, mcpZip, err}]
};
function markStep(n, cls){
  for (let i=1;i<=8;i++){
    const el = $('s'+i);
    if (!el) continue;
    el.classList.remove('on','done');
  }
  for (let i=1;i<n;i++) $('s'+i)?.classList.add('done');
  $('s'+n)?.classList.add('on');
  if (cls==='done') $('s'+n)?.classList.add('done');
}
function setStatus(id, txt, cls){
  const el = $(id); if (!el) return;
  el.textContent = txt;
  el.className = 'status ' + (cls||'');
}
function setProgress(id, pct){ $(id).style.width = Math.min(100,Math.max(0,pct)) + '%'; }
function log(id, line, cls){
  const el = $(id);
  el.classList.remove('hidden');
  const div = document.createElement('div');
  div.className = 'log-line ' + (cls||'');
  div.textContent = line;
  el.appendChild(div);
  el.scrollTop = el.scrollHeight;
}
function renderFiles(hostId, files){
  const host = $(hostId);
  host.classList.remove('hidden');
  host.innerHTML = '';
  for (const [path, content] of Object.entries(files)){
    const d = document.createElement('details');
    const s = document.createElement('summary');
    s.textContent = `${path} · ${content.length} chars`;
    const p = document.createElement('pre');
    p.textContent = content.slice(0, 4000) + (content.length > 4000 ? '\n... [truncated in preview]' : '');
    d.appendChild(s); d.appendChild(p);
    host.appendChild(d);
  }
}
// ---- Step 1 · cascade configuration via fall-kit
FallKit.init({ seedName: 'fall-sdk-generator' });
function refreshTierStatus(){
  const tier = FallKit.aiTier();
  const st = FallKit.state.ai;
  let msg;
  if (tier === 'T0') msg = 'tier: T0 · off · will use mechanical template-rename fallback';
  else if (tier === 'T2') msg = st.ready ? 'tier: T2 · WebLLM ready · ' + (st.model || '') : (st.loading ? 'tier: T2 · loading ' + Math.round(st.progress||0) + '%' : 'tier: T2 · model not loaded · click preload T2 model');
  else if (tier === 'T3') msg = FallKit.state.config.api_key ? 'tier: T3 · BYOK · ' + (FallKit.state.config.api_provider || 'anthropic') + ' · key set' : 'tier: T3 · BYOK · no key set · open cascade settings';
  const cls = (tier === 'T0') ? 'warn' : ((tier === 'T2' && st.ready) || (tier === 'T3' && FallKit.state.config.api_key)) ? 'ok' : 'warn';
  setStatus('st1', msg, cls);
  state.engineReady = (tier === 'T0') || (tier === 'T2' && st.ready) || (tier === 'T3' && !!FallKit.state.config.api_key);
  if (state.engineReady) markStep(2);
}
refreshTierStatus();
$('open-cascade').addEventListener('click', () => {
  FallKit.openSettings();
  // fall-kit closes modal after save · poll briefly to refresh our status line
  const interval = setInterval(() => {
  }, 300);
});
$('load-engine').addEventListener('click', async () => {
  markStep(1);
  const modelKey = $('model').value;
  const tier = FallKit.aiTier();
  if (tier !== 'T2') {
    // Auto-flip to T2 so preload actually means something
    FallKit.state.config.ai_tier = 'T2';
    try { localStorage.setItem('fall-kit.config', JSON.stringify(FallKit.state.config)); } catch {}
    FallKit.renderAiChip();
  }
  $('load-engine').disabled = true;
  setStatus('st1', 'loading T2 WebLLM · ' + modelKey + ' · this may take minutes on first run');
  try {
    await gen.loadEngine(modelKey, (r) => {
      setProgress('p1', (r.progress || 0) * 100);
      setStatus('st1', r.text || 'loading');
    });
    setProgress('p1', 100);
    refreshTierStatus();
  } catch(e){
    setStatus('st1', 'engine failed: ' + e.message, 'err');
    $('load-engine').disabled = false;
  }
});
// ---- Step 2
$('load-ex').addEventListener('click', async () => {
  $('load-ex').disabled = true;
  try {
    const ex = await gen.loadExemplars();
    state.exemplars = ex;
    setStatus('st2', `loaded · sdk:${Object.keys(ex.sdkTemplate).length} files · mcp:${Object.keys(ex.mcpTemplate).length} files`, 'ok');
    const host = $('ex-preview');
    host.classList.remove('hidden');
    host.innerHTML = '';
    const both = { ...Object.fromEntries(Object.entries(ex.sdkTemplate).map(([k,v])=>['sdk/'+k, v])),
                   ...Object.fromEntries(Object.entries(ex.mcpTemplate).map(([k,v])=>['mcp/'+k, v])) };
    renderFiles('ex-preview', both);
    markStep(3);
    $('gen-sdk').disabled = false;
  } catch(e){
    setStatus('st2', 'fetch failed: ' + e.message, 'err');
    $('load-ex').disabled = false;
  }
});
// ---- Step 3 mode switch
$('mode').addEventListener('change', () => {
  const m = $('mode').value;
  ['repo','paste','queue'].forEach(k => $('mode-'+k).classList.toggle('hidden', k !== m));
});
// helpers for generation
async function fetchTarget(){
  const mode = $('mode').value;
  const token = $('gh-token').value.trim() || null;
  if (mode === 'repo'){
    const nm = $('repo-name').value.trim();
    if (!nm) throw new Error('give a repo name');
    return await gen.fetchTool(nm, token);
  }
  if (mode === 'paste'){
    const nm = $('paste-name').value.trim();
    if (!nm) throw new Error('give a tool name');
    return { name: nm, source: $('paste-src').value, readme: $('paste-readme').value };
  }
  throw new Error('queue mode uses runQueue()');
}
async function checkExists(name){
  const token = $('gh-token').value.trim();
  const h = token ? { Authorization: 'token '+token } : {};
  try {
    const r = await fetch(`https://api.github.com/repos/sjgant80-hub/${name}-sdk`, { headers: h });
    if (r.status === 200) return true;
  } catch {}
  return false;
}
// ---- Step 5 SDK
$('gen-sdk').addEventListener('click', async () => {
  if (!state.exemplars){ setStatus('st5','load exemplars first','err'); return; }
  // T0 works without engine · T2 requires WebLLM loaded · T3 requires key
  const tier = FallKit.aiTier();
  if (tier === 'T2' && !FallKit.state.ai.ready){ setStatus('st5','T2 selected · click preload T2 model in step 1 first','err'); return; }
  if (tier === 'T3' && !FallKit.state.config.api_key){ setStatus('st5','T3 selected · set API key via open cascade settings in step 1','err'); return; }
  const mode = $('mode').value;
  if (mode === 'queue'){ await runQueue(); return; }
  $('gen-sdk').disabled = true;
  markStep(5);
  setStatus('st5','fetching target');
  $('log5').innerHTML = ''; $('log5').classList.remove('hidden');
  try {
    const target = await fetchTarget();
    state.currentName = target.name;
    if ($('skip-exists').checked && await checkExists(target.name)){
      setStatus('st5', `skipped · ${target.name}-sdk already exists`, 'warn');
      $('gen-sdk').disabled = false;
      return;
    }
    log('log5', `target: ${target.name} · ${target.source.length} chars source`, 'ok');
    setStatus('st5','streaming llama · generating sdk files');
    setProgress('p5', 10);
    const files = await gen.generateSDK(target, state.exemplars.sdkTemplate, (info) => {
      if (info.type === 'chunk') setProgress('p5', 10 + info.pct * 0.85);
      if (info.type === 'file') log('log5', `wrote ${info.path} · ${info.size} chars`, 'ok');
      if (info.type === 'retry') log('log5', `retry ${info.n} · ${info.reason}`, 'warn');
      if (info.type === 'info') log('log5', info.msg);
    });
    state.sdkFiles = files;
    setProgress('p5', 100);
    setStatus('st5', `sdk generated · ${Object.keys(files).length} files`, 'ok');
    renderFiles('sdk-preview', files);
    $('gen-mcp').disabled = false;
    markStep(6);
  } catch(e){
    setStatus('st5','sdk failed: '+e.message, 'err');
    log('log5', 'ERROR: '+e.message, 'err');
    $('gen-sdk').disabled = false;
  }
});
// ---- Step 6 MCP
$('gen-mcp').addEventListener('click', async () => {
  if (!state.sdkFiles && $('mode').value !== 'queue'){
    // allow standalone mcp if user has target
  }
  $('gen-mcp').disabled = true;
  markStep(6);
  setStatus('st6','streaming llama · generating mcp files');
  $('log6').innerHTML = ''; $('log6').classList.remove('hidden');
  setProgress('p6', 10);
  try {
    const target = state.currentName
      ? { name: state.currentName, source: '', readme: '' }
      : await fetchTarget();
    if (!target.source && state.sdkFiles) target.source = state.sdkFiles['src/index.js'] || '';
    const files = await gen.generateMCP(target, state.exemplars.mcpTemplate, (info) => {
      if (info.type === 'chunk') setProgress('p6', 10 + info.pct * 0.85);
      if (info.type === 'file') log('log6', `wrote ${info.path} · ${info.size} chars`, 'ok');
      if (info.type === 'retry') log('log6', `retry ${info.n} · ${info.reason}`, 'warn');
      if (info.type === 'info') log('log6', info.msg);
    });
    state.mcpFiles = files;
    setProgress('p6', 100);
    setStatus('st6', `mcp generated · ${Object.keys(files).length} files`, 'ok');
    renderFiles('mcp-preview', files);
    $('build-zip').disabled = false;
    markStep(7);
  } catch(e){
    setStatus('st6','mcp failed: '+e.message, 'err');
    log('log6','ERROR: '+e.message, 'err');
    $('gen-mcp').disabled = false;
  }
});
// ---- Queue mode
async function runQueue(){
  const list = $('queue-list').value.split('\n').map(s=>s.trim()).filter(Boolean);
  if (!list.length){ setStatus('st5','queue empty','err'); return; }
  const qs = $('q5-status'); qs.classList.remove('hidden'); qs.innerHTML = '';
  state.queueResults = [];
  for (const nm of list){
    const row = document.createElement('div');
    row.className = 'queue-item';
    row.innerHTML = `<span>${nm}</span><span class="st run">running</span>`;
    qs.appendChild(row);
    try {
      if ($('skip-exists').checked && await checkExists(nm)){
        row.querySelector('.st').textContent = 'skipped · exists';
        row.querySelector('.st').className = 'st warn';
        continue;
      }
      const token = $('gh-token').value.trim() || null;
      const target = await gen.fetchTool(nm, token);
      const sdkFiles = await gen.generateSDK(target, state.exemplars.sdkTemplate, () => {});
      const mcpFiles = await gen.generateMCP(target, state.exemplars.mcpTemplate, () => {});
      const sdkZip = gen.packageAsZip(sdkFiles, nm+'-sdk');
      const mcpZip = gen.packageAsZip(mcpFiles, nm+'-mcp');
      state.queueResults.push({ name: nm, sdkFiles, mcpFiles, sdkZip, mcpZip });
      row.querySelector('.st').textContent = 'ok';
      row.querySelector('.st').className = 'st ok';
    } catch(e){
      state.queueResults.push({ name: nm, err: e.message });
      row.querySelector('.st').textContent = 'err: '+e.message.slice(0,40);
      row.querySelector('.st').className = 'st err';
    }
  }
  setStatus('st5', `queue done · ${state.queueResults.filter(r=>!r.err).length}/${list.length} succeeded`, 'ok');
  // build download grid
  const grid = $('dl-grid'); grid.classList.remove('hidden'); grid.innerHTML = '';
  for (const r of state.queueResults){
    if (r.err) continue;
    for (const kind of ['sdk','mcp']){
      const blob = r[kind+'Zip'];
      const card = document.createElement('div');
      card.className = 'dl-card';
      card.innerHTML = `<h3>${r.name}-${kind}.zip</h3><div class="size">${(blob.size/1024).toFixed(1)} KB</div>`;
      const btn = document.createElement('button');
      btn.className = 'big-btn';
      btn.textContent = 'download';
      btn.onclick = () => downloadBlob(blob, `${r.name}-${kind}.zip`);
      card.appendChild(btn);
      grid.appendChild(card);
    }
  }
  showPushBlock(state.queueResults.filter(r=>!r.err).map(r=>r.name));
  markStep(8);
}
// ---- Step 7 zip
$('build-zip').addEventListener('click', () => {
  try {
    const nm = state.currentName;
    if (!nm) throw new Error('no target name');
    const sdkZip = gen.packageAsZip(state.sdkFiles, nm+'-sdk');
    const mcpZip = gen.packageAsZip(state.mcpFiles, nm+'-mcp');
    const grid = $('dl-grid'); grid.classList.remove('hidden'); grid.innerHTML = '';
    for (const [label, blob] of [[nm+'-sdk.zip', sdkZip], [nm+'-mcp.zip', mcpZip]]){
      const card = document.createElement('div');
      card.className = 'dl-card';
      card.innerHTML = `<h3>${label}</h3><div class="size">${(blob.size/1024).toFixed(1)} KB</div>`;
      const btn = document.createElement('button');
      btn.className = 'big-btn';
      btn.textContent = 'download';
      btn.onclick = () => downloadBlob(blob, label);
      card.appendChild(btn);
      grid.appendChild(card);
    }
    setStatus('st7', 'zips ready', 'ok');
    showPushBlock([nm]);
    markStep(8);
  } catch(e){
    setStatus('st7','zip failed: '+e.message, 'err');
  }
});
function downloadBlob(blob, name){
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
function showPushBlock(names){
  const lines = [];
  lines.push('# review generated output before pushing');
  lines.push('cd ~/Downloads');
  for (const nm of names){
    for (const kind of ['sdk','mcp']){
      lines.push('');
      lines.push(`# ${nm}-${kind}`);
      lines.push(`unzip -o ${nm}-${kind}.zip -d ${nm}-${kind}`);
      lines.push(`cd ${nm}-${kind}`);
      lines.push('git init -q -b main');
      lines.push('git add -A');
      lines.push(`git -c user.email="sjgant80@gmail.com" -c user.name="AI-Native Solutions" commit -q -m "${nm}-${kind} v1.0.0 · generated by fall-sdk-generator (WebLLM · Llama 3.1 8B)"`);
      lines.push(`gh repo create sjgant80-hub/${nm}-${kind} --public --source=. --remote=origin --push --description "${kind==='sdk'?'SDK':'MCP server'} for ${nm} · generated by fall-sdk-generator"`);
      if (kind === 'sdk'){
        lines.push(`gh api -X POST repos/sjgant80-hub/${nm}-${kind}/pages -f source[branch]=main -f source[path]=/ -f build_type=legacy 2>&1 || true`);
      }
      lines.push('git tag v1.0.0 && git push --tags');
      lines.push('cd ..');
    }
  }
  const pb = $('push-block');
  pb.classList.remove('hidden');
  pb.textContent = lines.join('\n');
}
// SW register
if ('serviceWorker' in navigator){
  navigator.serviceWorker.register('sw.js').catch(()=>{});
}

// Named exports for the primary API surface
export { markStep };
export { setStatus };
export { setProgress };
export { log };
export { renderFiles };
export { refreshTierStatus };
export { fetchTarget };
export { checkExists };
export { runQueue };
export { downloadBlob };


