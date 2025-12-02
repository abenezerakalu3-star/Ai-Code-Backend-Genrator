import React, { useState } from 'react';
import FileUploader from './components/FileUploader';
import GeneratedCodeViewer from './components/GeneratedCodeViewer';
import DeployModal from './components/DeployModal';
import { generateBackendCode } from './services/gemini';
import { pushToGitHub } from './services/github';
import { openInStackBlitz } from './services/stackblitz';
import { downloadProject } from './services/download';
import { AppState, BackendConfig, GeneratedFile, UploadedFile, GitHubConfig } from './types';

const App: React.FC = () => {
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [generatedFiles, setGeneratedFiles] = useState<GeneratedFile[]>([]);
  const [appState, setAppState] = useState<AppState>(AppState.IDLE);
  const [config, setConfig] = useState<BackendConfig>({
    framework: 'express',
    database: 'postgresql',
  });
  const [error, setError] = useState<string | null>(null);
  
  // Deployment State
  const [isDeployModalOpen, setIsDeployModalOpen] = useState(false);
  const [deployUrl, setDeployUrl] = useState<string | null>(null);

  const handleFilesLoaded = (uploadedFiles: UploadedFile[]) => {
    setFiles(uploadedFiles);
    setAppState(AppState.ANALYZING);
  };

  const handleGenerate = async () => {
    if (files.length === 0) return;

    setAppState(AppState.GENERATING);
    setError(null);
    setGeneratedFiles([]);

    try {
      const result = await generateBackendCode(files, config);
      setGeneratedFiles(result);
      setAppState(AppState.COMPLETE);
    } catch (err: any) {
      setError(err.message || "Something went wrong during generation.");
      setAppState(AppState.ERROR);
    }
  };

  const handleDeploy = async (ghConfig: GitHubConfig) => {
    setError(null);
    try {
      // We pass both original frontend files and generated backend files
      const url = await pushToGitHub(files, generatedFiles, ghConfig);
      setDeployUrl(url);
      setIsDeployModalOpen(false);
    } catch (err: any) {
      setError("GitHub Deploy Failed: " + err.message);
    }
  };
  
  const handleRunLive = () => {
    openInStackBlitz(files, generatedFiles);
  };

  const handleDownload = () => {
    downloadProject(files, generatedFiles);
  };

  const handleReset = () => {
    setFiles([]);
    setGeneratedFiles([]);
    setAppState(AppState.IDLE);
    setError(null);
    setDeployUrl(null);
  };

  return (
    <div className="min-h-screen bg-[#0f172a] text-slate-200 font-sans selection:bg-indigo-500/30">
      
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-900/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 to-cyan-400">
              BackendGenie
            </h1>
          </div>
          <div className="flex items-center gap-4">
             {appState !== AppState.IDLE && (
               <button onClick={handleReset} className="text-sm text-slate-400 hover:text-white transition-colors">
                 New Project
               </button>
             )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        
        {/* Intro / Hero */}
        {appState === AppState.IDLE && (
          <div className="text-center mb-12">
            <h2 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl mb-4">
              Instant Backend for your <span className="text-indigo-400">React</span> App
            </h2>
            <p className="text-lg text-slate-400 max-w-2xl mx-auto">
              Upload your React frontend source code. Our AI analyzes your API calls, components, and data structures to generate a production-ready backend instantly.
            </p>
          </div>
        )}

        {/* Configuration Section (Visible when Analyzing or Idle) */}
        {(appState === AppState.IDLE || appState === AppState.ANALYZING) && (
           <div className="max-w-2xl mx-auto mb-10 flex flex-col sm:flex-row gap-6 p-6 bg-slate-800/30 rounded-xl border border-slate-700">
              <div className="flex-1">
                <label className="block text-sm font-medium text-slate-300 mb-2">Target Framework</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['express', 'flask', 'fastapi'] as const).map((fw) => (
                    <button
                      key={fw}
                      onClick={() => setConfig({ ...config, framework: fw })}
                      className={`py-2 px-3 text-sm rounded-lg capitalize transition-all
                        ${config.framework === fw 
                          ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/25' 
                          : 'bg-slate-700 text-slate-400 hover:bg-slate-600'}
                      `}
                    >
                      {fw}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex-1">
                <label className="block text-sm font-medium text-slate-300 mb-2">Database Preference</label>
                <div className="grid grid-cols-4 gap-2">
                  {(['postgresql', 'mongodb', 'mysql', 'none'] as const).map((db) => (
                     <button
                     key={db}
                     onClick={() => setConfig({ ...config, database: db })}
                     className={`py-2 px-3 text-sm rounded-lg capitalize transition-all truncate
                       ${config.database === db 
                         ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/25' 
                         : 'bg-slate-700 text-slate-400 hover:bg-slate-600'}
                     `}
                   >
                     {db === 'none' ? 'Mock' : db === 'postgresql' ? 'PG' : db}
                   </button>
                  ))}
                </div>
              </div>
           </div>
        )}

        {/* Uploader Section */}
        {appState === AppState.IDLE && (
          <FileUploader 
            onFilesLoaded={handleFilesLoaded} 
            isLoading={false} 
          />
        )}

        {/* Analysis Review State */}
        {appState === AppState.ANALYZING && (
          <div className="max-w-2xl mx-auto text-center animate-fade-in-up">
            <div className="bg-slate-800/50 rounded-xl p-8 border border-slate-700">
              <div className="w-16 h-16 bg-green-500/20 text-green-400 rounded-full flex items-center justify-center mx-auto mb-4">
                 <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                   <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                 </svg>
              </div>
              <h3 className="text-2xl font-bold text-white mb-2">Source Code Analyzed</h3>
              <p className="text-slate-400 mb-8">
                We found <span className="font-mono text-white">{files.length}</span> files. 
                Ready to generate the <span className="text-indigo-400 font-semibold">{config.framework}</span> backend with <span className="text-indigo-400 font-semibold">{config.database}</span>?
              </p>
              
              <div className="flex justify-center gap-4">
                <button
                  onClick={handleReset}
                  className="px-6 py-3 rounded-lg text-slate-300 hover:text-white hover:bg-slate-700 transition-colors font-medium"
                >
                  Cancel
                </button>
                <button
                  onClick={handleGenerate}
                  className="px-8 py-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold shadow-lg shadow-indigo-500/25 transition-all hover:scale-105"
                >
                  Generate Backend
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Loading / Generating State */}
        {appState === AppState.GENERATING && (
          <div className="max-w-2xl mx-auto text-center py-20">
            <div className="relative w-24 h-24 mx-auto mb-8">
               <div className="absolute inset-0 border-4 border-slate-700 rounded-full"></div>
               <div className="absolute inset-0 border-4 border-t-indigo-500 border-r-indigo-500 border-b-transparent border-l-transparent rounded-full animate-spin"></div>
            </div>
            <h3 className="text-2xl font-bold text-white mb-2">Constructing API Architecture...</h3>
            <p className="text-slate-400 animate-pulse">
              Analyzing component trees, inferring data models, and writing endpoints.
            </p>
          </div>
        )}

        {/* Error State */}
        {appState === AppState.ERROR && (
           <div className="max-w-2xl mx-auto text-center py-12">
             <div className="p-6 bg-red-500/10 border border-red-500/30 rounded-xl">
                <h3 className="text-xl font-bold text-red-400 mb-2">Generation Failed</h3>
                <p className="text-slate-300 mb-6">{error}</p>
                <button 
                  onClick={handleReset}
                  className="px-6 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-white transition-colors"
                >
                  Try Again
                </button>
             </div>
           </div>
        )}

        {/* Results */}
        {appState === AppState.COMPLETE && (
          <div className="animate-fade-in">
             <div className="flex flex-col md:flex-row md:items-center justify-between mb-4 gap-4">
                <div className="flex flex-col">
                  <h2 className="text-2xl font-bold text-white">Generated Backend Code</h2>
                  <div className="text-sm text-slate-400">
                    Target: <span className="text-indigo-400 font-mono">{config.framework}</span> • DB: <span className="text-indigo-400 font-mono">{config.database}</span>
                  </div>
                </div>
                
                <div className="flex flex-wrap gap-3">
                   {/* StackBlitz Run Button */}
                   <button
                     onClick={handleRunLive}
                     className="px-4 py-2 bg-yellow-600 hover:bg-yellow-500 text-white rounded-lg flex items-center gap-2 font-medium transition-colors"
                   >
                     <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                       <path d="M12.9 2l-6.6 11.2h4.5l-2.4 8.8 8.7-12.8h-4.2z"/>
                     </svg>
                     Run Live
                   </button>
                   
                   {/* Download Button */}
                   <button
                     onClick={handleDownload}
                     className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg flex items-center gap-2 font-medium transition-colors"
                   >
                     <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                       <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                     </svg>
                     Download ZIP
                   </button>

                   {/* Deploy Button */}
                   {deployUrl ? (
                      <a 
                        href={deployUrl} 
                        target="_blank" 
                        rel="noreferrer"
                        className="px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg flex items-center gap-2 font-medium transition-colors"
                      >
                         <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                           <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
                         </svg>
                         View on GitHub
                      </a>
                   ) : (
                      <button
                        onClick={() => setIsDeployModalOpen(true)}
                        className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg flex items-center gap-2 font-medium transition-colors border border-slate-600"
                      >
                         <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                           <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
                         </svg>
                         Deploy to GitHub
                      </button>
                   )}
                </div>
             </div>

             <GeneratedCodeViewer files={generatedFiles} />
             
             <div className="mt-8 text-center">
               <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700 inline-block text-left max-w-2xl">
                 <h4 className="text-white font-semibold mb-2 flex items-center gap-2">
                   <svg className="w-5 h-5 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                   </svg>
                   Next Steps
                 </h4>
                 <ul className="list-disc list-inside text-slate-400 text-sm space-y-1">
                   <li>Click <strong>Run Live</strong> to launch the fullstack app in StackBlitz instantly.</li>
                   <li>Click <strong>Download ZIP</strong> to run locally.</li>
                   <li>Click <strong>Deploy to GitHub</strong> to save your project.</li>
                   <li>To run locally, extract the ZIP and run <code className="bg-slate-950 px-1 py-0.5 rounded text-indigo-300">sh setup.sh</code>.</li>
                 </ul>
               </div>
               
               <div className="mt-6">
                 <button 
                   onClick={handleReset}
                   className="text-indigo-400 hover:text-indigo-300 text-sm font-medium hover:underline"
                 >
                   Start New Project
                 </button>
               </div>
             </div>
          </div>
        )}

      </main>

      <DeployModal 
        isOpen={isDeployModalOpen}
        onClose={() => setIsDeployModalOpen(false)}
        onDeploy={handleDeploy}
        isDeploying={false} // Loading state is handled inside helper, or we can add specific state here if needed
      />
    </div>
  );
};

export default App;