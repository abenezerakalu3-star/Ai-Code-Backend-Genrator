import React, { useState, useEffect } from 'react';
import { GeneratedFile } from '../types';

interface GeneratedCodeViewerProps {
  files: GeneratedFile[];
}

const GeneratedCodeViewer: React.FC<GeneratedCodeViewerProps> = ({ files }) => {
  const [activeFileIndex, setActiveFileIndex] = useState(0);
  const [copied, setCopied] = useState(false);

  // Default to README if available, else first file
  useEffect(() => {
    const readmeIndex = files.findIndex(f => f.path.toLowerCase().includes('readme'));
    if (readmeIndex >= 0) {
      setActiveFileIndex(readmeIndex);
    }
  }, [files]);

  const activeFile = files[activeFileIndex];

  const handleCopy = () => {
    if (activeFile) {
      navigator.clipboard.writeText(activeFile.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (!files || files.length === 0) {
    return null;
  }

  // Simple Markdown Renderer
  const renderMarkdown = (text: string) => {
    return text.split('\n').map((line, i) => {
      if (line.startsWith('# ')) return <h1 key={i} className="text-2xl font-bold text-white mb-4 mt-2">{line.substring(2)}</h1>;
      if (line.startsWith('## ')) return <h2 key={i} className="text-xl font-bold text-indigo-400 mb-3 mt-4">{line.substring(3)}</h2>;
      if (line.startsWith('### ')) return <h3 key={i} className="text-lg font-semibold text-slate-200 mb-2 mt-3">{line.substring(4)}</h3>;
      if (line.startsWith('- ')) return <li key={i} className="ml-4 list-disc text-slate-300 mb-1">{line.substring(2)}</li>;
      if (line.startsWith('```')) return null; // Skip code block markers for simple view
      if (line.trim().length === 0) return <br key={i} />;
      return <p key={i} className="text-slate-300 mb-2 leading-relaxed">{line}</p>;
    });
  };

  const isMarkdown = activeFile?.path.endsWith('.md');

  return (
    <div className="flex h-[600px] border border-slate-700 rounded-xl overflow-hidden bg-slate-900 shadow-2xl mt-8">
      {/* Sidebar: File Explorer */}
      <div className="w-1/4 min-w-[200px] bg-slate-950 border-r border-slate-800 flex flex-col">
        <div className="p-4 border-b border-slate-800">
          <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">Generated Files</h3>
        </div>
        <div className="flex-1 overflow-y-auto py-2">
          {files.map((file, idx) => (
            <button
              key={file.path}
              onClick={() => setActiveFileIndex(idx)}
              className={`w-full text-left px-4 py-2 text-sm truncate transition-colors duration-150 flex items-center gap-2
                ${idx === activeFileIndex 
                  ? 'bg-indigo-600/10 text-indigo-400 border-r-2 border-indigo-500' 
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                }
              `}
            >
              <span className="opacity-70">
                {file.path.endsWith('.json') ? '{}' : file.path.endsWith('.md') ? 'MD' : '</>'}
              </span>
              {file.path}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content: Code Editor View */}
      <div className="flex-1 flex flex-col bg-[#0d1117] relative">
        {/* Header */}
        <div className="h-12 border-b border-slate-800 flex items-center justify-between px-6 bg-slate-900/50">
          <span className="text-sm text-slate-300 font-mono">
            {activeFile?.path}
          </span>
          <div className="flex items-center gap-2">
             <button
              onClick={handleCopy}
              className="text-xs flex items-center gap-2 px-3 py-1.5 rounded-md bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
            >
              {copied ? (
                 <>
                   <svg className="w-3.5 h-3.5 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                   </svg>
                   Copied
                 </>
              ) : (
                <>
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
                  </svg>
                  Copy
                </>
              )}
            </button>
          </div>
        </div>

        {/* Code Content */}
        <div className="flex-1 overflow-auto p-6">
          {isMarkdown ? (
            <div className="prose prose-invert max-w-none">
              {renderMarkdown(activeFile?.code || '')}
            </div>
          ) : (
            <pre className="text-sm font-mono leading-relaxed text-slate-300">
              <code>{activeFile?.code}</code>
            </pre>
          )}
        </div>
      </div>
    </div>
  );
};

export default GeneratedCodeViewer;