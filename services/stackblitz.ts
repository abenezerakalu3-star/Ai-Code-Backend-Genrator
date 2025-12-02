import { UploadedFile, GeneratedFile } from "../types";

export const openInStackBlitz = (originalFiles: UploadedFile[], generatedFiles: GeneratedFile[]) => {
  const form = document.createElement('form');
  form.method = 'post';
  form.action = 'https://stackblitz.com/run/project/node';
  form.target = '_blank';

  const addInput = (name: string, value: string) => {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = name;
    input.value = value;
    form.appendChild(input);
  };

  // Maps to track file existence
  const addedPaths = new Set<string>();

  // 1. Add Generated Backend Files
  generatedFiles.forEach(file => {
    // Ensure path doesn't start with /
    const cleanPath = file.path.startsWith('/') ? file.path.substring(1) : file.path;
    addInput(`project[files][${cleanPath}]`, file.code);
    addedPaths.add(cleanPath);
  });

  // 2. Add Original Frontend Files
  let frontendPackageJson: any = null;

  originalFiles.forEach(file => {
    if (file.content) {
      const cleanPath = file.path.startsWith('/') ? file.path.substring(1) : file.path;
      
      // Don't overwrite generated files
      if (!addedPaths.has(cleanPath)) {
        addInput(`project[files][${cleanPath}]`, file.content);
        addedPaths.add(cleanPath);
      }

      // Capture frontend package.json for merging
      if (cleanPath === 'package.json') {
        try {
          frontendPackageJson = JSON.parse(file.content);
        } catch (e) {
          console.warn("Failed to parse frontend package.json");
        }
      }
    }
  });

  // 3. Create a Root package.json to run BOTH frontend and backend
  // We need to merge dependencies or use concurrently
  
  // Find server package.json to get its dependencies (simple regex or parsing)
  const serverPkgFile = generatedFiles.find(f => f.path.includes('server/package.json') || f.path.includes('server\\package.json'));
  let serverDependencies = {};
  
  if (serverPkgFile) {
    try {
      const serverPkg = JSON.parse(serverPkgFile.code);
      serverDependencies = serverPkg.dependencies || {};
    } catch (e) {}
  }

  // Synthesize a root package.json if we have a frontend one, 
  // otherwise just use the server one (handled by generated files)
  if (frontendPackageJson) {
    const combinedPackageJson = {
      ...frontendPackageJson,
      scripts: {
        ...frontendPackageJson.scripts,
        "start": "concurrently \"npm run client\" \"npm run server\"",
        "client": frontendPackageJson.scripts.start || "react-scripts start",
        "server": "cd server && npm install && npm start",
        "install-all": "npm install && cd server && npm install"
      },
      dependencies: {
        ...frontendPackageJson.dependencies,
        "concurrently": "^8.0.0" 
      },
      devDependencies: {
        ...frontendPackageJson.devDependencies
      }
    };
    
    // Overwrite the root package.json in the form payload
    addInput('project[files][package.json]', JSON.stringify(combinedPackageJson, null, 2));
    
    // Add a specific .stackblitzrc to ensure install-all runs? 
    // Usually StackBlitz runs `npm install` and then `npm start`.
    // Our combined `start` script handles the server install if we put it there, 
    // but better to rely on `postinstall` or just instructions.
    // For simplicity in SB, `npm start` triggering `concurrently` is best.
    // NOTE: 'cd server && npm install' inside start script is slow every time, but robust for SB demo.
  }

  // 4. Project Config
  addInput('project[title]', 'BackendGenie Fullstack App');
  addInput('project[description]', 'React Frontend + AI Generated Node Backend');
  addInput('project[template]', 'node'); 

  document.body.appendChild(form);
  form.submit();
  document.body.removeChild(form);
};