import { UploadedFile, GeneratedFile, GitHubConfig } from "../types";

// Helper to encode string to base64 properly for GitHub API
const toBase64 = (str: string) => {
  return btoa(unescape(encodeURIComponent(str)));
};

export const pushToGitHub = async (
  originalFiles: UploadedFile[],
  generatedFiles: GeneratedFile[],
  config: GitHubConfig
) => {
  const { token, repoName } = config;
  const headers = {
    'Authorization': `token ${token}`,
    'Accept': 'application/vnd.github.v3+json',
    'Content-Type': 'application/json',
  };

  const baseUrl = 'https://api.github.com';

  // 1. Get Authenticated User
  const userRes = await fetch(`${baseUrl}/user`, { headers });
  if (!userRes.ok) throw new Error("Invalid GitHub Token");
  const user = await userRes.json();

  // 2. Create Repository
  const createRepoRes = await fetch(`${baseUrl}/user/repos`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      name: repoName,
      private: config.private,
      auto_init: true // Initialize with README so we have a base commit
    })
  });

  if (!createRepoRes.ok) {
    const err = await createRepoRes.json();
    throw new Error(`Failed to create repo: ${err.message}`);
  }
  
  const repo = await createRepoRes.json();
  const owner = repo.owner.login;
  const repoFullName = repo.full_name;
  
  // Wait a moment for repo propagation
  await new Promise(r => setTimeout(r, 2000));

  // 3. Get the latest commit SHA (HEAD)
  const refRes = await fetch(`${baseUrl}/repos/${repoFullName}/git/ref/heads/main`, { headers });
  if (!refRes.ok) throw new Error("Could not fetch main branch reference");
  const refData = await refRes.json();
  const latestCommitSha = refData.object.sha;

  // 4. Create Blobs for all files (Original + Generated)
  // We combine them into one array. 
  // Note: For this demo, we assume originalFiles are text. 
  // If originalFiles are binary (null content), we skip them or need specific handling.
  
  const allFiles = [
    ...generatedFiles.map(f => ({ path: f.path, content: f.code })),
    ...originalFiles.filter(f => f.content !== null).map(f => ({ path: f.path, content: f.content! }))
  ];

  // We will create a Tree directly. 
  // GitHub API Limit: The tree size limit is large, but for huge projects, 
  // we might need to create blobs individually. For this demo, we send content in the tree 
  // if small, or create blobs. Let's do the robust way: Create Tree items.

  const treeItems = [];

  // Batch processing to avoid rate limits? 
  // For simplicity in a frontend demo, we'll try to constructs the tree object directly.
  // Limitation: 'content' in tree API is mostly for text.
  
  for (const file of allFiles) {
    treeItems.push({
      path: file.path.startsWith('/') ? file.path.substring(1) : file.path,
      mode: '100644',
      type: 'blob',
      content: file.content
    });
  }

  // 5. Create a Tree
  // Note: if the project is huge, this payload might fail. 
  // A production app would upload blobs individually first.
  const createTreeRes = await fetch(`${baseUrl}/repos/${repoFullName}/git/trees`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      base_tree: latestCommitSha,
      tree: treeItems
    })
  });

  if (!createTreeRes.ok) {
     throw new Error("Failed to create file tree. Project might be too large for this demo.");
  }
  const treeData = await createTreeRes.json();

  // 6. Create Commit
  const createCommitRes = await fetch(`${baseUrl}/repos/${repoFullName}/git/commits`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      message: "feat: Add BackendGenie generated backend",
      tree: treeData.sha,
      parents: [latestCommitSha]
    })
  });

  if (!createCommitRes.ok) throw new Error("Failed to create commit");
  const commitData = await createCommitRes.json();

  // 7. Update Reference (Move HEAD)
  const updateRefRes = await fetch(`${baseUrl}/repos/${repoFullName}/git/refs/heads/main`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({
      sha: commitData.sha,
      force: true
    })
  });

  if (!updateRefRes.ok) throw new Error("Failed to update branch reference");

  return repo.html_url;
};
