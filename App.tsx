
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import React, { useState, useRef, useEffect } from 'react';
import { UIPreview } from './components/UIPreview';
import { parsePartialJson } from './components/Terminal';
import { generateNextSection, analyzeVariants, extractPageStyle } from './services/geminiService';
import { ComponentData, CandidateState, VisualCritique } from './types';

declare const htmlToImage: any;
declare const window: any;

type ViewportMode = 'desktop' | 'mobile';

const ViewportContainer = ({ children, mode }: { children?: React.ReactNode, mode: ViewportMode }) => {
  if (mode === 'mobile') {
    return (
      <div className="relative mx-auto flex items-center justify-center h-full w-full py-6">
        <div className="w-[320px] h-[640px] bg-black rounded-[3rem] border-[12px] border-neutral-900 shadow-2xl overflow-hidden relative flex flex-col ring-1 ring-white/10 shrink-0">
          <div className="h-6 w-full bg-neutral-900 flex items-center justify-center shrink-0">
             <div className="w-16 h-4 bg-black rounded-b-xl border-x border-b border-white/5"></div>
          </div>
          <div className="flex-1 bg-white overflow-y-auto relative flex flex-col">
            {children}
          </div>
          <div className="h-4 w-full bg-neutral-900 flex items-center justify-center shrink-0">
            <div className="w-12 h-1 bg-white/20 rounded-full"></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col items-center justify-center p-4 md:p-8 lg:p-12 overflow-hidden">
      <div className="w-full h-full max-w-6xl bg-neutral-900 rounded-xl shadow-2xl border border-white/10 overflow-hidden flex flex-col min-h-[400px]">
        <div className="h-9 bg-neutral-950 flex items-center px-4 gap-2 shrink-0 border-b border-white/5">
          <div className="flex gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-red-500/50"></div>
            <div className="w-2.5 h-2.5 rounded-full bg-amber-500/50"></div>
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500/50"></div>
          </div>
          <div className="flex-1 text-center text-[10px] text-neutral-600 font-mono tracking-tighter truncate uppercase">
            https://preview.local/builder
          </div>
        </div>
        <div className="flex-1 bg-white overflow-y-auto relative flex flex-col">
          {children}
        </div>
      </div>
    </div>
  );
};

export default function App() {
  const [sections, setSections] = useState<ComponentData[]>([]);
  const [pageStyle, setPageStyle] = useState<string>("Modern Professional");
  const [candidates, setCandidates] = useState<{ a: CandidateState; b: CandidateState } | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [attemptCount, setAttemptCount] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [hasStarted, setHasStarted] = useState(false);
  const [userPrompt, setUserPrompt] = useState("");
  const [viewportMode, setViewportMode] = useState<ViewportMode>('desktop');
  const [fullscreenVariant, setFullscreenVariant] = useState<'a' | 'b' | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [visualCritique, setVisualCritique] = useState<VisualCritique | null>(null);

  const previewARef = useRef<HTMLDivElement>(null);
  const previewBRef = useRef<HTMLDivElement>(null);

  const fullAccumulatedHtml = sections.map(s => s.htmlCode).join('\n');

  useEffect(() => {
    if (sections.length > 0) {
      extractPageStyle(fullAccumulatedHtml).then(setPageStyle);
    }
  }, [sections.length]);

  const handleNextSection = async () => {
    if (isGenerating || !userPrompt.trim()) return;
    setError(null);
    setIsGenerating(true);
    setAttemptCount(1);
    setVisualCritique(null);
    setCandidates({ 
      a: { buffer: "", data: null }, 
      b: { buffer: "", data: null } 
    });

    try {
      const promiseA = generateNextSection(
        fullAccumulatedHtml, 
        (text) => updateStream('a', text), 
        userPrompt, 
        "Minimalist, bold, high-contrast aesthetics.",
        (a) => setAttemptCount(a)
      );
      const promiseB = generateNextSection(
        fullAccumulatedHtml, 
        (text) => updateStream('b', text), 
        userPrompt, 
        "Fluid, organic, experimental glassmorphism.",
        (a) => setAttemptCount(a)
      );

      const [resA, resB] = await Promise.all([promiseA, promiseB]);

      setCandidates({
        a: { buffer: "", data: resA },
        b: { buffer: "", data: resB }
      });

      setTimeout(async () => {
        setIsAnalyzing(true);
        try {
          const imgA = await capturePreview(previewARef);
          const imgB = await capturePreview(previewBRef);
          if (imgA && imgB) {
            const critique = await analyzeVariants(imgA, imgB);
            setVisualCritique(critique);
          }
        } finally {
          setIsAnalyzing(false);
        }
      }, 1500);

    } catch (err: any) {
      setError(err.message || "Failed to generate components.");
      setCandidates(null);
    } finally {
      setIsGenerating(false);
    }
  };

  const capturePreview = async (ref: React.RefObject<HTMLDivElement | null>) => {
    if (!ref.current) return null;
    try {
      return await htmlToImage.toPng(ref.current, { pixelRatio: 1, backgroundColor: '#ffffff' });
    } catch (e) { return null; }
  };

  const updateStream = (variant: 'a' | 'b', text: string) => {
    setCandidates(prev => {
      if (!prev) return null;
      return { ...prev, [variant]: { ...prev[variant], buffer: text } };
    });
  };

  const handleSelect = (variant: 'a' | 'b') => {
    if (!candidates?.[variant].data) return;
    setSections(prev => [...prev, candidates[variant].data!]);
    setCandidates(null);
    setFullscreenVariant(null);
  };

  const handleStart = () => {
    setHasStarted(true);
    handleNextSection();
  };

  return (
    <div className="h-screen bg-[#050505] text-white flex flex-col overflow-hidden font-sans">
      <header className="h-16 border-b border-white/5 flex items-center justify-between px-6 shrink-0 bg-black/50 backdrop-blur-xl z-50">
        <div className="flex items-center gap-6">
          <div className="flex flex-col cursor-pointer" onClick={() => window.location.reload()}>
            <span className="font-black italic tracking-tighter text-xl">BUILDER_V2</span>
            <span className="text-[8px] font-bold text-indigo-500 tracking-[0.4em] uppercase">Evolve Engine</span>
          </div>
          {hasStarted && (
            <div className="px-3 py-1 bg-white/5 rounded-full border border-white/5 flex items-center gap-2">
               <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse"></div>
               <span className="text-[9px] font-black uppercase text-neutral-400 truncate max-w-[200px]">{pageStyle}</span>
            </div>
          )}
        </div>

        {hasStarted && (
          <div className="flex items-center gap-4">
            <div className="flex bg-neutral-900 rounded-lg p-0.5 border border-white/5">
              <button 
                onClick={() => setViewportMode('desktop')}
                className={`px-4 py-1.5 rounded-md text-[10px] font-black uppercase transition-all ${viewportMode === 'desktop' ? 'bg-indigo-600' : 'text-neutral-500'}`}
              >Desktop</button>
              <button 
                onClick={() => setViewportMode('mobile')}
                className={`px-4 py-1.5 rounded-md text-[10px] font-black uppercase transition-all ${viewportMode === 'mobile' ? 'bg-indigo-600' : 'text-neutral-500'}`}
              >Mobile</button>
            </div>
            {isGenerating && (
              <div className="flex items-center gap-3 px-3 py-1 bg-indigo-500/10 border border-indigo-500/20 rounded-lg">
                <div className="w-2 h-2 rounded-full bg-indigo-500 animate-ping"></div>
                <span className="text-[10px] font-black uppercase tracking-widest text-indigo-400">Attempt {attemptCount}/3</span>
              </div>
            )}
          </div>
        )}
      </header>

      <main className="flex-1 relative overflow-hidden flex flex-col">
        {!hasStarted ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-indigo-900/10 via-transparent to-transparent">
            <div className="max-w-2xl w-full">
              <h1 className="text-8xl font-black tracking-tighter italic mb-12 leading-[0.8] text-center">CONSTRUCT<br/><span className="text-indigo-600">FASTER.</span></h1>
              <div className="bg-neutral-900/50 p-3 rounded-[2.5rem] border border-white/5 ring-1 ring-white/10 shadow-2xl backdrop-blur-2xl">
                <textarea 
                  autoFocus
                  className="w-full h-40 bg-transparent text-2xl font-bold p-8 resize-none focus:outline-none placeholder:text-neutral-800"
                  placeholder="Describe your vision..."
                  value={userPrompt}
                  onChange={(e) => setUserPrompt(e.target.value)}
                />
                <button 
                  onClick={handleStart}
                  disabled={!userPrompt.trim()}
                  className="w-full py-6 bg-indigo-600 hover:bg-indigo-500 text-white font-black rounded-[1.8rem] transition-all active:scale-[0.98] uppercase tracking-[0.2em] text-sm disabled:opacity-20 shadow-xl shadow-indigo-600/20"
                >
                  Initiate Build
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col overflow-hidden">
            {error ? (
              <div className="flex-1 flex items-center justify-center p-8">
                <div className="max-w-md w-full p-10 bg-neutral-900 rounded-3xl border border-red-500/20 text-center shadow-2xl">
                  <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="text-red-500"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                  </div>
                  <h3 className="text-xl font-black mb-4 uppercase">Generation Interrupted</h3>
                  <p className="text-neutral-500 text-sm mb-8 leading-relaxed">{error}</p>
                  <button onClick={handleNextSection} className="w-full py-4 bg-white text-black font-black uppercase rounded-xl hover:bg-neutral-200 transition-all">Retry Construction</button>
                </div>
              </div>
            ) : candidates ? (
              /* THE FIX: min-h-0 and overflow-y-auto ensures the container is scrollable when variants are stacked */
              <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-y-auto lg:overflow-y-hidden">
                {['a', 'b'].map((v) => {
                   const variant = v as 'a' | 'b';
                   if (fullscreenVariant && fullscreenVariant !== variant) return null;
                   
                   return (
                     /* min-h-[700px] ensures variant A and B are large enough when stacked vertically */
                     <div key={v} className={`flex-none lg:flex-1 min-h-[700px] lg:min-h-0 flex flex-col border-b lg:border-b-0 lg:border-r border-white/5 transition-all duration-700 bg-[#080808]`}>
                        <div className="h-14 bg-black/80 flex items-center justify-between px-6 shrink-0 border-b border-white/5 sticky top-0 z-20 backdrop-blur-md">
                           <div className="flex items-center gap-4">
                              <span className={`text-[10px] font-black uppercase tracking-[0.3em] ${variant === 'a' ? 'text-indigo-400' : 'text-purple-400'}`}>Variant {variant.toUpperCase()}</span>
                              {visualCritique && (
                                <div className="px-2 py-0.5 bg-white/5 rounded text-[10px] font-black font-mono">
                                  {variant === 'a' ? visualCritique.scoreA : visualCritique.scoreB}%
                                </div>
                              )}
                           </div>
                           <div className="flex gap-4">
                             <button onClick={() => setFullscreenVariant(fullscreenVariant ? null : variant)} className="text-[10px] font-black uppercase text-neutral-500 hover:text-white">{fullscreenVariant ? 'Minimize' : 'Focus'}</button>
                             <button onClick={() => handleSelect(variant)} className="px-4 py-1.5 bg-white text-black text-[10px] font-black uppercase rounded shadow-lg active:scale-95 transition-all">Select {variant.toUpperCase()}</button>
                           </div>
                        </div>
                        <div className="flex-1 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] overflow-hidden relative">
                          <ViewportContainer mode={viewportMode}>
                            <UIPreview 
                              ref={variant === 'a' ? previewARef : previewBRef}
                              html={fullAccumulatedHtml + '\n' + (candidates[variant].data?.htmlCode || parsePartialJson(candidates[variant].buffer).htmlCode)} 
                              styleContext={pageStyle}
                            />
                          </ViewportContainer>
                        </div>
                     </div>
                   );
                })}
              </div>
            ) : (
              <div className="flex-1 flex flex-col p-8 overflow-hidden relative">
                <div className="flex items-center justify-between mb-8 shrink-0">
                  <h2 className="text-4xl font-black italic tracking-tighter uppercase">Production Stack</h2>
                  <button 
                    onClick={handleNextSection} 
                    disabled={isGenerating}
                    className="px-8 py-4 bg-indigo-600 text-[11px] font-black uppercase rounded-2xl shadow-xl shadow-indigo-600/20 active:scale-95 transition-all disabled:opacity-50"
                  >
                    Evolve Structure
                  </button>
                </div>
                <div className="flex-1 overflow-hidden bg-neutral-900/20 rounded-[3rem] border border-white/5 flex items-center justify-center relative">
                   {isGenerating && (
                     <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-black/60 backdrop-blur-sm">
                        <div className="w-16 h-16 border-4 border-white/5 border-t-indigo-600 rounded-full animate-spin mb-6"></div>
                        <span className="text-[10px] font-black uppercase tracking-[0.5em] text-neutral-400 animate-pulse">Architecture Synthesis</span>
                     </div>
                   )}
                   <ViewportContainer mode={viewportMode}>
                      <UIPreview html={fullAccumulatedHtml} styleContext={pageStyle} />
                   </ViewportContainer>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
