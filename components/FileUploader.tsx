import React, { useCallback, useState } from 'react';
import { UploadedFile } from '../types';

interface FileUploaderProps {
  onFilesLoaded: (files: UploadedFile[]) => void;
  isLoading: boolean;
}

const FileUploader: React.FC<FileUploaderProps> = ({ onFilesLoaded, isLoading }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const processZipFile = async (file: File) => {
    setError(null);
    if (!window.JSZip) {
      setError("Zip library not loaded. Please refresh the page.");
      return;
    }

    try {
      const zip = new window.JSZip();
      const contents = await zip.loadAsync(file);
      const extractedFiles: UploadedFile[] = [];

      // Iterate over files
      const promises: Promise<void>[] = [];
      
      contents.forEach((relativePath: string, zipEntry: any) => {
        // STRICT FILTERING: Ignore node_modules, .git, dist, build, and macos artifacts
        if (
          zipEntry.dir || 
          relativePath.includes('node_modules/') || 
          relativePath.includes('.git/') || 
          relativePath.includes('dist/') || 
          relativePath.includes('build/') ||
          relativePath.includes('__MACOSX/') ||
          relativePath.startsWith('.')
        ) {
          return;
        }

        const promise = async () => {
          // Check if it looks like a text file
          const isText = /\.(js|jsx|ts|tsx|json|css|html|md|txt|env|gitignore|xml|svg|yml|yaml|sql|sh|lock)$/i.test(relativePath);
          
          let content: string | null = null;
          let base64: string | undefined = undefined;

          if (isText) {
            content = await zipEntry.async("string");
          } else {
            // Store images/binaries as base64 to preserve them for download
            base64 = await zipEntry.async("base64");
          }
          
          extractedFiles.push({
            path: relativePath,
            content,
            base64
          });
        };
        promises.push(promise());
      });

      await Promise.all(promises);
      
      if (extractedFiles.length === 0) {
        setError("No valid files found. (Note: node_modules are ignored)");
        return;
      }

      console.log(`Loaded ${extractedFiles.length} files.`);
      onFilesLoaded(extractedFiles);

    } catch (err) {
      console.error(err);
      setError("Failed to process ZIP file. Ensure it is a valid archive.");
    }
  };

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    if (isLoading) return;

    const file = e.dataTransfer.files[0];
    if (file && (file.type === "application/zip" || file.name.endsWith('.zip'))) {
      processZipFile(file);
    } else {
      setError("Please upload a .zip file.");
    }
  }, [isLoading]);

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    if (!isLoading) setIsDragging(true);
  }, [isLoading]);

  const onDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processZipFile(e.target.files[0]);
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div
        onDrop={onDrop}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        className={`
          relative border-2 border-dashed rounded-xl p-12 text-center transition-all duration-300
          ${isDragging 
            ? 'border-indigo-500 bg-indigo-500/10 scale-[1.02]' 
            : 'border-slate-600 hover:border-slate-500 bg-slate-800/50'
          }
          ${isLoading ? 'opacity-50 cursor-wait' : 'cursor-pointer'}
        `}
      >
        <input
          type="file"
          accept=".zip"
          onChange={onFileChange}
          disabled={isLoading}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
        />
        
        <div className="flex flex-col items-center justify-center space-y-4">
          <div className={`p-4 rounded-full ${isDragging ? 'bg-indigo-500/20' : 'bg-slate-700'}`}>
            <svg 
              className={`w-8 h-8 ${isDragging ? 'text-indigo-400' : 'text-slate-300'}`} 
              fill="none" 
              viewBox="0 0 24 24" 
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
          </div>
          <div className="space-y-1">
            <p className="text-lg font-medium text-slate-200">
              {isLoading ? "Processing..." : "Upload React Frontend (.zip)"}
            </p>
            <p className="text-sm text-slate-400">
              Drag and drop or click to select<br/>
              <span className="text-xs text-slate-500">(node_modules will be automatically ignored)</span>
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="mt-4 p-4 bg-red-500/10 border border-red-500/20 rounded-lg flex items-center gap-3 text-red-400">
          <svg className="w-5 h-5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span className="text-sm">{error}</span>
        </div>
      )}
    </div>
  );
};

export default FileUploader;