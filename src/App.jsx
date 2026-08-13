import React, { useState, useEffect, useRef } from 'react';
import { 
  Upload, 
  Search, 
  ShieldAlert, 
  Layers, 
  FileSearch, 
  RefreshCw, 
  X,
  AlertCircle,
  CheckCircle2,
  Info,
  Settings2,
  Terminal as TerminalIcon,
  Share2,
  Download,
  Zap,
  Cpu,
  Fingerprint,
  Eye,
  Maximize2,
  Sun,
  Activity,
  Database
} from 'lucide-react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, onAuthStateChanged, signInWithCustomToken } from 'firebase/auth';

// --- Configuration ---
const apiKey = ""; // Provided by environment
const MODEL_NAME = "gemini-2.5-flash-preview-09-2025";

const SYSTEM_PROMPT = `
You are a specialized Image Forensic and Semantic Analysis Expert. 
Analyze the image across two domains: Semantic (Context) and Forensic (Artifacts).

Respond ONLY in a structured JSON format with the following keys:
{
  "semantic": {
    "summary": "string",
    "objects": ["string"],
    "environment": "string",
    "lighting": "string"
  },
  "forensics": {
    "authenticity_score": number (0-100),
    "artifacts_found": ["string"],
    "ai_indicators": ["string"],
    "analysis_detail": "string"
  },
  "verdict": "A concise, professional conclusion (max 15 words). Format: 'STATUS: Primary Reason'."
}
`;

// --- Styled Components ---

const NeuralCard = ({ children, className = "", active = false }) => (
  <div className={`
    relative transition-all duration-500 rounded-2xl overflow-hidden
    bg-zinc-950/40 backdrop-blur-xl border 
    ${active ? 'border-sky-500/50 shadow-[0_0_30px_rgba(56,189,248,0.1)]' : 'border-zinc-800/50'}
    ${className}
  `}>
    <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent pointer-events-none" />
    <div className="relative z-10">{children}</div>
  </div>
);

const Badge = ({ children, variant = "default" }) => {
  const styles = {
    default: "bg-zinc-800 text-zinc-400 border border-zinc-700",
    success: "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20",
    danger: "bg-rose-500/10 text-rose-400 border border-rose-500/20 shadow-[0_0_10px_rgba(244,63,94,0.15)]",
    info: "bg-sky-500/10 text-sky-400 border border-sky-500/20",
  };
  return (
    <span className={`px-2 py-1 rounded-md text-[9px] font-black uppercase tracking-widest ${styles[variant]}`}>
      {children}
    </span>
  );
};

const Toggle = ({ label, active, onClick, icon: Icon }) => (
  <div 
    onClick={onClick}
    className="flex items-center justify-between cursor-pointer group py-2 px-1 hover:bg-white/5 rounded-lg transition-colors print:hidden"
  >
    <div className="flex items-center gap-2">
      {Icon && <Icon size={14} className={active ? "text-sky-400" : "text-zinc-600"} />}
      <span className={`text-xs font-semibold tracking-tight transition-colors ${active ? 'text-zinc-100' : 'text-zinc-500'}`}>{label}</span>
    </div>
    <div className={`w-8 h-4 rounded-full transition-all relative ${active ? 'bg-sky-500 shadow-[0_0_8px_rgba(56,189,248,0.4)]' : 'bg-zinc-700'}`}>
      <div className={`absolute top-0.5 w-3 h-3 bg-white rounded-full transition-all ${active ? 'left-[18px]' : 'left-0.5'}`} />
    </div>
  </div>
);

// --- Main Application ---

export default function App() {
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [logs, setLogs] = useState([]);
  const [scanMode, setScanMode] = useState('Deep Forensic');
  const [showNoiseFilter, setShowNoiseFilter] = useState(false);
  const [magnify, setMagnify] = useState(false);
  const [options, setOptions] = useState({ 
    aiDetection: true, 
    structuralCheck: true,
    lightingConsistency: true,
    chromaticAnalysis: false,
    metadataRecovery: true
  });
  
  const fileInputRef = useRef(null);
  const logEndRef = useRef(null);
  const magnifierRef = useRef(null);

  // Auth initialization
  useEffect(() => {
    const initializeFirebase = async () => {
      try {
        if (typeof __firebase_config !== 'undefined' && __firebase_config) {
          const firebaseConfig = JSON.parse(__firebase_config);
          const app = initializeApp(firebaseConfig);
          const auth = getAuth(app);
          
          if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
            await signInWithCustomToken(auth, __initial_auth_token);
          } else {
            await signInAnonymously(auth);
          }
        }
      } catch (e) {
        console.error("Firebase auth error:", e);
      }
    };
    initializeFirebase();
  }, []);

  // Auto-scroll terminal
  useEffect(() => { 
    if (logEndRef.current) {
      logEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs]);

  const addLog = (msg) => {
    const time = new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setLogs(prev => [...prev, { time, msg }]);
  };

  const handleUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result);
        addLog(`Subject Linked: ${file.name}`);
      };
      reader.readAsDataURL(file);
    }
  };

  const analyzeImage = async () => {
    if (!imagePreview) return;
    setIsAnalyzing(true);
    setResult(null);
    setLogs([]);
    addLog(`INIT_PROTOCOL: ${scanMode.toUpperCase()}`);
    
    const base64Data = imagePreview.split(',')[1];
    const mimeType = imageFile?.type || "image/png";

    const payload = {
      contents: [{
        parts: [
          { text: `Deep scan this image. Profile: ${scanMode}. Modules active: ${Object.entries(options).filter(([_,v]) => v).map(([k]) => k).join(', ')}.` },
          { inlineData: { mimeType, data: base64Data } }
        ]
      }],
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      generationConfig: { responseMimeType: "application/json" }
    };

    const makeApiCallWithRetry = async (retryCount = 0) => {
      const delays = [1000, 2000, 4000, 8000, 16000];
      
      try {
        if (retryCount > 0) addLog(`RETRYING_UPLINK... (Attempt ${retryCount + 1}/5)`);
        else addLog("Transmitting payload to core...");

        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL_NAME}:generateContent?key=${apiKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        // Specific retry logic for rate limiting
        if (response.status === 429 && retryCount < 5) {
          await new Promise(resolve => setTimeout(resolve, delays[retryCount]));
          return makeApiCallWithRetry(retryCount + 1);
        }

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(errorData.error?.message || `API Error: ${response.status}`);
        }

        const data = await response.json();
        const outputText = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!outputText) throw new Error("No output generated from model.");
        
        // Robust JSON extraction
        const cleanedText = outputText.replace(/```json\n?|```/g, '').trim();
        setResult(JSON.parse(cleanedText));
        addLog("SUCCESS: Forensic report compiled.");
      } catch (err) {
        if (retryCount < 5) {
           await new Promise(resolve => setTimeout(resolve, delays[retryCount]));
           return makeApiCallWithRetry(retryCount + 1);
        }
        throw err;
      }
    };

    try {
      addLog("Allocating neural buffers...");
      await new Promise(r => setTimeout(r, 800));
      await makeApiCallWithRetry();
    } catch (err) {
      addLog(`FATAL_ERROR: ${err.message}`);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleShare = () => {
    if (!result) return;
    const reportData = `NEURAL ARTIFACT SCAN REPORT\nVerdict: ${result.verdict}\nScore: ${result.forensics.authenticity_score}%\nSummary: ${result.semantic.summary}`;
    
    try {
      const textArea = document.createElement("textarea");
      textArea.value = reportData;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      addLog("Share Result: Summary copied to clipboard.");
    } catch (err) {
      addLog("Share Result: Clipboard access denied.");
    }
  };

  const handleExportPDF = () => {
    if (!result) return;
    addLog("Preparing Forensic PDF Export...");
    window.print();
  };

  return (
    <div className="min-h-screen bg-[#020205] text-zinc-100 p-4 md:p-8 font-sans selection:bg-sky-500/30">
      {/* Background Neural Effects */}
      <div className="fixed inset-0 pointer-events-none opacity-20 print:hidden">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-600 rounded-full blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-sky-600 rounded-full blur-[120px]" />
      </div>

      <header className="max-w-7xl mx-auto mb-10 flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-zinc-900 pb-8 relative z-10 print:border-zinc-200 print:text-black">
        <div className="flex items-center gap-5">
          <div className="w-14 h-14 bg-sky-500/10 border border-sky-500/20 rounded-2xl flex items-center justify-center shadow-[0_0_20px_rgba(56,189,248,0.15)] print:border-black print:bg-white">
            <Fingerprint className="text-sky-400 print:text-black" size={32} />
          </div>
          <div>
            <h1 className="text-3xl font-black tracking-tighter print:text-black">NEURAL ARTIFACT SCANNER</h1>
            <div className="flex items-center gap-4 mt-1">
              <span className="text-[10px] uppercase font-black tracking-[0.3em] text-zinc-500 print:text-zinc-600">Forensic Intelligence Protocol</span>
              <div className="h-1 w-1 bg-zinc-800 rounded-full print:bg-zinc-400" />
              <span className="text-[10px] font-mono text-sky-500 uppercase print:text-black font-bold tracking-tight">OS_V3.2.0_STABLE</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-4 print:hidden">
          <div className="px-4 py-1.5 bg-zinc-900/50 border border-zinc-800 rounded-full flex items-center gap-2">
            <Cpu size={12} className="text-emerald-500 animate-pulse" />
            <span className="text-[10px] font-mono text-zinc-400 uppercase tracking-widest">Core_Status: Nominal</span>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 relative z-10 print:block">
        
        {/* Left Column: Subject & Control */}
        <div className={`lg:col-span-5 flex flex-col gap-6 ${result ? 'print:mb-8' : 'print:hidden'}`}>
          <NeuralCard active={!!imagePreview} className="p-1 print:border-black print:bg-white">
            <div 
              className={`relative aspect-square bg-[#08080a] rounded-xl flex items-center justify-center overflow-hidden border border-white/5 print:border-zinc-200 ${magnify ? 'cursor-none' : ''}`}
              onMouseMove={(e) => {
                if (!magnify || !magnifierRef.current) return;
                const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
                const x = ((e.pageX - left) / width) * 100;
                const y = ((e.pageY - window.scrollY - top) / height) * 100;
                magnifierRef.current.style.left = `${e.pageX - left}px`;
                magnifierRef.current.style.top = `${e.pageY - window.scrollY - top}px`;
                magnifierRef.current.style.backgroundPosition = `${x}% ${y}%`;
              }}
            >
              {imagePreview ? (
                <>
                  <img src={imagePreview} className={`w-full h-full object-contain transition-all duration-700 ${showNoiseFilter ? 'contrast-[2.5] brightness-[1.5] saturate-0' : 'opacity-80 group-hover:opacity-100'} print:opacity-100`} alt="Subject Preview" />
                  
                  {isAnalyzing && <div className="absolute inset-0 z-20 print:hidden"><div className="w-full h-1 bg-sky-500 shadow-[0_0_15px_rgba(56,189,248,0.8)] absolute top-0 animate-scanning" /></div>}
                  
                  {magnify && (
                    <div ref={magnifierRef} className="absolute w-32 h-32 border-2 border-sky-400 rounded-full pointer-events-none shadow-2xl z-30 print:hidden"
                      style={{ backgroundImage: `url(${imagePreview})`, backgroundRepeat: 'no-repeat', backgroundSize: '600%', transform: 'translate(-50%, -50%)' }}
                    />
                  )}

                  <div className="absolute top-4 right-4 flex gap-2 z-30 print:hidden">
                    <button onClick={() => setShowNoiseFilter(!showNoiseFilter)} className={`p-2 rounded-lg backdrop-blur-md border ${showNoiseFilter ? 'bg-sky-500 border-sky-400' : 'bg-black/60 border-white/10 text-zinc-400 hover:text-white'}`}>
                      <Eye size={16} />
                    </button>
                    <button onClick={() => setMagnify(!magnify)} className={`p-2 rounded-lg backdrop-blur-md border ${magnify ? 'bg-sky-500 border-sky-400' : 'bg-black/60 border-white/10 text-zinc-400 hover:text-white'}`}>
                      <Maximize2 size={16} />
                    </button>
                    <button onClick={() => {setImagePreview(null); setResult(null);}} className="p-2 bg-rose-500/20 text-rose-400 border border-rose-500/30 rounded-lg hover:bg-rose-500 hover:text-white transition-all"><X size={16} /></button>
                  </div>
                </>
              ) : (
                <div onClick={() => fileInputRef.current?.click()} className="flex flex-col items-center cursor-pointer w-full h-full justify-center p-12 text-center group">
                  <div className="w-16 h-16 bg-zinc-900 border border-zinc-800 rounded-3xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform shadow-inner">
                    <Upload className="text-zinc-600 group-hover:text-sky-400" size={32} />
                  </div>
                  <h3 className="text-sm font-black text-zinc-400 tracking-widest uppercase">Mount Subject</h3>
                </div>
              )}
            </div>
            <input type="file" ref={fileInputRef} className="hidden" onChange={handleUpload} accept="image/*" />
          </NeuralCard>

          <NeuralCard className="p-6 print:hidden">
            <div className="flex items-center gap-2 mb-6 text-sky-400">
              <Settings2 size={16} />
              <h3 className="text-[11px] font-black uppercase tracking-[0.3em]">Engine Config</h3>
            </div>
            
            <div className="space-y-6">
              <div>
                <label className="text-[9px] text-zinc-500 font-black uppercase tracking-widest mb-3 block">Scan Profile</label>
                <div className="flex flex-col gap-2">
                  {[
                    { id: 'Fast Overview', desc: 'Baseline contextual mapping' },
                    { id: 'Deep Forensic', desc: 'Pixel-level integrity sequence' },
                    { id: 'Web Optimized', desc: 'Compressed social media heuristics' }
                  ].map(m => (
                    <button key={m.id} onClick={() => setScanMode(m.id)} className={`p-3 text-left rounded-xl border transition-all ${scanMode === m.id ? 'bg-sky-500/10 border-sky-500/50' : 'bg-black border-zinc-800 hover:border-zinc-700'}`}>
                      <div className={`text-[11px] font-black uppercase tracking-tight ${scanMode === m.id ? 'text-sky-400' : 'text-zinc-400'}`}>{m.id}</div>
                      <div className="text-[9px] text-zinc-600 font-semibold italic">{m.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <p className="text-[9px] text-zinc-600 uppercase font-black mb-2 tracking-widest">Active Modules</p>
                <Toggle label="Neural AI Signature Trace" active={options.aiDetection} icon={ShieldAlert} onClick={() => setOptions({...options, aiDetection: !options.aiDetection})} />
                <Toggle label="Structural Integrity Check" active={options.structuralCheck} icon={Layers} onClick={() => setOptions({...options, structuralCheck: !options.structuralCheck})} />
                <Toggle label="Lighting Consistency Scan" active={options.lightingConsistency} icon={Sun} onClick={() => setOptions({...options, lightingConsistency: !options.lightingConsistency})} />
                <Toggle label="Forensic Metadata Recovery" active={options.metadataRecovery} icon={Database} onClick={() => setOptions({...options, metadataRecovery: !options.metadataRecovery})} />
              </div>

              <button onClick={analyzeImage} disabled={!imagePreview || isAnalyzing} className={`w-full py-4 rounded-xl font-black text-xs uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-3 ${!imagePreview || isAnalyzing ? 'bg-zinc-800 text-zinc-600 opacity-50' : 'bg-white text-black hover:bg-sky-400 shadow-[0_0_20px_rgba(56,189,248,0.2)]'}`}>
                {isAnalyzing ? <RefreshCw className="animate-spin" size={18} /> : <Zap size={18} />}
                {isAnalyzing ? "Processing..." : "Initiate Full Scan"}
              </button>
            </div>
          </NeuralCard>

          <NeuralCard className="p-4 bg-black/80 h-40 font-mono text-[10px] overflow-y-auto no-scrollbar print:hidden">
            <div className="flex items-center gap-2 text-zinc-500 border-b border-zinc-900 pb-2 mb-2 sticky top-0 bg-black/80">
              <TerminalIcon size={12} className="text-sky-500" />
              <span>Diagnostic_Log</span>
            </div>
            {logs.length === 0 && <span className="text-zinc-800 animate-pulse">Awaiting signal injection...</span>}
            {logs.map((log, i) => (
              <div key={i} className="flex gap-3 leading-tight"><span className="text-zinc-700 shrink-0">[{log.time}]</span><span className="text-emerald-500/80 italic text-xs">{`> ${log.msg}`}</span></div>
            ))}
            <div ref={logEndRef} />
          </NeuralCard>
        </div>

        {/* Right Column: HUD Results */}
        <div className="lg:col-span-7 flex flex-col gap-6 print:block">
          {!result && !isAnalyzing && (
            <div className="h-full flex flex-col items-center justify-center p-20 text-zinc-800 border-2 border-dashed border-zinc-900 rounded-[3rem] bg-white/[0.01] print:hidden">
              <FileSearch size={80} strokeWidth={0.5} className="mb-6 opacity-20" />
              <h2 className="text-lg font-black uppercase tracking-[0.4em] opacity-20 text-center leading-loose">Awaiting Subject Injection</h2>
            </div>
          )}

          {isAnalyzing && (
            <div className="h-full flex flex-col items-center justify-center space-y-12 print:hidden">
              <div className="relative">
                <div className="w-32 h-32 border-2 border-sky-500/10 border-t-sky-500 rounded-full animate-spin" />
                <div className="absolute inset-0 flex items-center justify-center text-sky-500">
                  <Fingerprint size={48} className="animate-pulse" />
                </div>
              </div>
              <div className="text-center">
                <h3 className="text-2xl font-black tracking-tighter text-white animate-pulse uppercase">Neural Mapping In Progress</h3>
                <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-[0.5em] mt-3">Please do not disconnect the buffer</p>
              </div>
            </div>
          )}

          {result && (
            <div className="animate-in fade-in slide-in-from-right-8 duration-700 space-y-6 print:block">
              <div className={`p-10 rounded-[2.5rem] border-2 flex items-center justify-between shadow-2xl relative overflow-hidden group print:bg-white print:text-black print:border-zinc-200 ${result.verdict.toLowerCase().includes('organic') ? 'bg-emerald-500/5 border-emerald-500/20 text-emerald-400' : 'bg-rose-500/5 border-rose-500/20 text-rose-400'}`}>
                <div className="flex items-center gap-8 relative z-10">
                  <div className="p-6 rounded-3xl bg-black/60 border border-current/20 shadow-inner group-hover:scale-105 transition-transform print:bg-zinc-100 print:border-zinc-300">
                    {result.verdict.toLowerCase().includes('organic') ? <CheckCircle2 size={40} className="print:text-emerald-600" /> : <ShieldAlert size={40} className="print:text-rose-600" />}
                  </div>
                  <div className="max-w-md">
                    <h3 className="text-[10px] uppercase tracking-[0.4em] font-black opacity-40 mb-3 print:text-zinc-600">Final Operational Verdict</h3>
                    <p className="text-3xl font-black italic tracking-tighter uppercase leading-tight">{result.verdict}</p>
                  </div>
                </div>
                <div className="text-right border-l-2 border-white/5 pl-10 relative z-10 flex flex-col items-end print:border-zinc-200">
                  <div className="flex items-baseline gap-1">
                    <span className="text-6xl font-mono font-black">{result.forensics.authenticity_score}</span>
                    <span className="text-xl font-bold opacity-30 mt-2">%</span>
                  </div>
                  <p className="text-[11px] uppercase font-black tracking-[0.2em] opacity-40 mt-2 print:text-zinc-500">Integrity Score</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 print:grid-cols-2">
                <NeuralCard className="p-8 print:bg-white print:text-black print:border-zinc-200">
                  <div className="flex items-center justify-between mb-8 border-b border-zinc-800 pb-4 print:border-zinc-200">
                    <div className="flex items-center gap-3 text-sky-400 print:text-sky-700">
                      <Layers size={20} />
                      <h4 className="text-[11px] font-black uppercase tracking-widest">Semantic Layer</h4>
                    </div>
                    <span className="text-[9px] font-mono text-zinc-600 tracking-widest">LVL_01</span>
                  </div>
                  <div className="space-y-6">
                    <div>
                      <p className="text-[10px] text-zinc-500 uppercase font-black mb-3">Subject Narrative</p>
                      <p className="text-sm text-zinc-300 leading-relaxed font-medium bg-black/40 p-5 rounded-2xl border border-white/5 italic print:bg-zinc-50 print:text-zinc-800 print:border-zinc-200">"{result.semantic.summary}"</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {result.semantic.objects.map(obj => <span key={obj} className="px-3 py-1.5 bg-sky-500/10 text-sky-400 rounded-lg border border-sky-500/20 text-[9px] font-black uppercase tracking-tighter print:bg-zinc-100 print:text-zinc-700 print:border-zinc-300">{obj}</span>)}
                    </div>
                  </div>
                </NeuralCard>

                <NeuralCard className="p-8 print:bg-white print:text-black print:border-zinc-200">
                  <div className="flex items-center justify-between mb-8 border-b border-zinc-800 pb-4 print:border-zinc-200">
                    <div className="flex items-center gap-3 text-rose-400 print:text-rose-700">
                      <Search size={20} />
                      <h4 className="text-[11px] font-black uppercase tracking-widest">Artifact Scan</h4>
                    </div>
                    <span className="text-[9px] font-mono text-zinc-600 tracking-widest">LVL_02</span>
                  </div>
                  <div className="space-y-6">
                    <div>
                      <p className="text-[10px] text-zinc-500 uppercase font-black mb-4">Anomalies Detected</p>
                      <ul className="space-y-3">
                        {result.forensics.artifacts_found.map(art => (
                          <li key={art} className="text-[11px] text-zinc-400 flex items-start gap-4 print:text-zinc-700">
                            <span className="w-1.5 h-1.5 bg-rose-500 rounded-full mt-1.5 shrink-0 shadow-[0_0_10px_rgba(244,63,94,0.8)] print:shadow-none" /> {art}
                          </li>
                        ))}
                      </ul>
                    </div>
                    
                    {/* Neural Signatures Section */}
                    {result.forensics.ai_indicators && result.forensics.ai_indicators.length > 0 && (
                      <div className="pt-6 border-t border-zinc-800/50 print:border-zinc-200">
                        <p className="text-[10px] text-rose-400 uppercase font-black mb-3 print:text-rose-700">Neural Signatures</p>
                        <div className="flex flex-wrap gap-2">
                          {result.forensics.ai_indicators.map((sig, i) => (
                            <Badge key={i} variant="danger">{sig}</Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </NeuralCard>
              </div>

              <div className="flex flex-col md:flex-row gap-6 print:block">
                <NeuralCard className="flex-1 p-8 border-l-[10px] border-l-sky-500 bg-gradient-to-r from-sky-500/5 to-transparent print:bg-white print:border-l-zinc-300 print:text-black print:mb-8">
                  <div className="flex items-center gap-3 mb-4 text-sky-500 print:text-sky-700">
                    <Info size={20} />
                    <h4 className="text-[11px] font-black uppercase tracking-[0.4em]">Report Detail</h4>
                  </div>
                  <p className="text-xs text-zinc-400 italic font-medium leading-relaxed opacity-80 pl-6 border-l border-zinc-800 print:text-zinc-700 print:border-zinc-200">"{result.forensics.analysis_detail}"</p>
                </NeuralCard>
                
                <div className="flex flex-row md:flex-col gap-3 shrink-0 print:hidden">
                  <button onClick={handleShare} className="flex-1 px-8 py-5 bg-zinc-900 border border-white/5 rounded-2xl hover:bg-zinc-800 transition-all flex items-center justify-center gap-3 group">
                    <Share2 size={20} className="text-zinc-500 group-hover:text-sky-400" />
                    <span className="text-[11px] font-black uppercase tracking-widest">Share Result</span>
                  </button>
                  <button onClick={handleExportPDF} className="flex-1 px-8 py-5 bg-zinc-900 border border-white/5 rounded-2xl hover:bg-zinc-800 transition-all flex items-center justify-center gap-3 group">
                    <Download size={20} className="text-zinc-500 group-hover:text-sky-400" />
                    <span className="text-[11px] font-black uppercase tracking-widest">Secure PDF</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      <footer className="max-w-7xl mx-auto mt-24 pb-16 text-center border-t border-zinc-900 pt-12 print:border-zinc-200">
        <p className="text-[9px] text-zinc-700 font-mono uppercase tracking-[0.5em] print:text-zinc-400">ISO-IMAGE-FORENSIC-V3.2 • END_OF_PROTOCOL</p>
      </footer>

      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes scanning { 0% { top: 0%; opacity: 0; } 10% { opacity: 1; } 90% { opacity: 1; } 100% { top: 100%; opacity: 0; } }
        .animate-scanning { animation: scanning 3s linear infinite; }
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        
        @media print {
          @page { size: A4; margin: 1cm; }
          body { background: white !important; color: black !important; }
          .print\\:hidden { display: none !important; }
          .max-w-7xl { max-width: 100% !important; margin: 0 !important; padding: 0 !important; }
          header { margin-bottom: 2rem !important; }
          .NeuralCard { border-color: #e5e7eb !important; background: white !important; }
        }
      `}} />
    </div>
  );
}