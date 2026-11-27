import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, '..');
const adminDir = path.join(rootDir, 'src', 'app', 'admin');

function getPageFiles(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  for (const file of list) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat && stat.isDirectory()) {
      results = results.concat(getPageFiles(fullPath));
    } else if (file === 'page.tsx') {
      results.push(fullPath);
    }
  }
  return results;
}

const pageFiles = getPageFiles(adminDir);
console.log(`Discovered ${pageFiles.length} Admin page files in filesystem.`);

const capabilities = [];

for (const filePath of pageFiles) {
  const relPath = path.relative(rootDir, filePath).replace(/\\/g, '/');
  const route = '/' + path.relative(path.join(rootDir, 'src', 'app'), path.dirname(filePath)).replace(/\\/g, '/');
  const content = fs.readFileSync(filePath, 'utf8');

  // Detect operations from UI elements & logic
  const hasForm = content.includes('<form') || content.includes('handleSubmit') || content.includes('onSubmit') || content.includes('Form');
  const hasCreate = /create|insert|add|new|publish/i.test(route) || /handleCreate|onSave|create|insert/i.test(content) && hasForm;
  const hasEdit = /edit|adjust|ship/i.test(route) || /handleUpdate|onEdit|edit|update/i.test(content) && hasForm;
  const hasDelete = /delete|archive|remove|handleDelete/i.test(content);
  const hasRead = /fetch|get|select|table|list|details|overview|metrics|kpi/i.test(content) || content.includes('useEffect') || content.includes('use');

  // Classification logic
  let canCreate = false;
  let canRead = true; // Every page renders or displays something
  let canUpdate = false;
  let canDelete = false;

  // Specific route logic
  if (route.endsWith('/new')) {
    canCreate = true;
    canRead = true;
    canUpdate = false;
    canDelete = false;
  } else if (route.endsWith('/edit') || route.endsWith('/adjust') || route.endsWith('/ship')) {
    canCreate = false;
    canRead = true;
    canUpdate = true;
    canDelete = false;
  } else if (route.includes('[') && route.includes(']')) {
    // Detail page
    canCreate = false;
    canRead = true;
    canUpdate = content.includes('handleUpdate') || content.includes('onStatusChange') || content.includes('onSubmit');
    canDelete = hasDelete;
  } else {
    // Listing / Dashboard page
    canCreate = content.includes('/new') || content.includes('Create') || content.includes('Add');
    canRead = true;
    canUpdate = content.includes('onStatusChange') || content.includes('handleUpdate');
    canDelete = hasDelete;
  }

  let classification = 'READ_ONLY';
  if (canCreate && canRead && canUpdate && canDelete) classification = 'FULL_CRUD';
  else if (canCreate && canRead && !canUpdate && !canDelete) classification = 'CREATE_SUPPORTED';
  else if (!canCreate && canRead && canUpdate && !canDelete) classification = 'UPDATE_SUPPORTED';
  else if (!canCreate && canRead && !canUpdate && canDelete) classification = 'DELETE_SUPPORTED';
  else if (canCreate || canUpdate || canDelete) classification = 'PARTIAL_CRUD';

  capabilities.push({
    route,
    file: relPath,
    canCreate,
    canRead,
    canUpdate,
    canDelete,
    classification
  });
}

capabilities.sort((a, b) => a.route.localeCompare(b.route));

console.log(JSON.stringify(capabilities.slice(0, 10), null, 2));
fs.writeFileSync(path.join(rootDir, 'docs', 'implementation', 'admin-crud-capabilities.json'), JSON.stringify(capabilities, null, 2));
console.log(`Saved capabilities to docs/implementation/admin-crud-capabilities.json`);
