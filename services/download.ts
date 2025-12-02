import { UploadedFile, GeneratedFile } from "../types";

export const downloadProject = async (originalFiles: UploadedFile[], generatedFiles: GeneratedFile[]) => {
  if (!window.JSZip) {
    console.error("JSZip not loaded");
    return;
  }
  
  const zip = new window.JSZip();

  // 1. Add Original Files
  originalFiles.forEach(file => {
    // Clean paths
    const cleanPath = file.path.startsWith('/') ? file.path.substring(1) : file.path;
    
    // Skip if it conflicts with generated files (rare now that we use server/ dir)
    const isOverwritten = generatedFiles.some(gf => {
      const gfPath = gf.path.startsWith('/') ? gf.path.substring(1) : gf.path;
      return gfPath === cleanPath;
    });

    if (!isOverwritten) {
      if (file.content !== null) {
        zip.file(cleanPath, file.content);
      } else if (file.base64) {
        zip.file(cleanPath, file.base64, { base64: true });
      }
    }
  });

  // 2. Add Generated Files
  generatedFiles.forEach(file => {
    const cleanPath = file.path.startsWith('/') ? file.path.substring(1) : file.path;
    zip.file(cleanPath, file.code);
  });

  // 3. Add a root setup script for convenience
  const setupScript = `
#!/bin/bash
echo "Setting up Fullstack App..."

echo "1. Installing Frontend Dependencies..."
npm install

echo "2. Installing Backend Dependencies..."
cd server
npm install
cd ..

echo "3. Starting Application..."
echo "Run 'npm start' to launch both client and server (if concurrently is configured)."
echo "Otherwise, run 'npm start' in root and 'npm start' in server/ directory in separate terminals."
  `;
  zip.file("setup-fullstack.sh", setupScript);

  // 3. Generate and Download
  try {
    const blob = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = "backend-genie-project.zip";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  } catch (error) {
    console.error("Failed to generate zip", error);
    throw new Error("Failed to create download package.");
  }
};