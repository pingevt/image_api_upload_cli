// prepare-csv.js
import fs from 'fs';
import path from 'path';
import fg from 'fast-glob';
import { createObjectCsvWriter } from 'csv-writer';
import { input, select } from '@inquirer/prompts';

const METADATA_FIELDS = [
  { id: 'name', prompt: 'Media Name' },
  { id: 'alt', prompt: 'Alt text' },
  { id: 'credit', prompt: 'Credit' },
  { id: 'caption', prompt: 'Caption' },
  { id: 'media_tags', prompt: 'Tags (comma-separated)' },
  { id: 'upload_dir', prompt: 'Upload Directory' },
  // Add more fields here as needed
];

async function promptForFields(filePath) {
  const responses = {};
  console.log(`\n🔍 Image: ${filePath}`);
  for (const field of METADATA_FIELDS) {
    if (field.id === 'upload_dir') {
      // Default to the image's directory (relative)
      let defaultDir = path.dirname(filePath);
      responses[field.id] = await input({ message: `${field.prompt}:`, default: defaultDir });
      // If the value is ".", set it to empty string
      if (responses[field.id] === '.') {
        responses[field.id] = '';
      }
    } else if (field.id === 'name') {
      // Default to filename without extension
      const baseName = path.basename(filePath, path.extname(filePath));
      responses[field.id] = await input({ message: `${field.prompt}:`, default: baseName });
    } else {
      responses[field.id] = await input({ message: `${field.prompt}:` });
    }
  }
  return responses;
}

async function main() {
  const dir = process.argv[2] || './images';
  const absoluteDir = path.resolve(dir);

  // Prompt for global upload root directory (relative to cwd)
  const globalUploadRoot = await input({
    message: 'Global upload root (relative to current directory):',
    default: '',
  });

  const imagePaths = await fg([`${absoluteDir.replace(/\\/g, '/')}/**/*.{jpg,jpeg,png,gif}`]);
  if (!imagePaths.length) {
    console.error('No images found in', absoluteDir);
    process.exit(1);
  }

  console.log(`Found ${imagePaths.length} images in ${absoluteDir}.`);

  const records = [];
  for (const imagePath of imagePaths) {
    const relPath = path.relative(absoluteDir, imagePath).replace(/\\/g, '/');
    const fieldData = await promptForFields(relPath);
    // Prepend global upload root if set and upload_dir is not empty
    if (globalUploadRoot && fieldData.upload_dir) {
      fieldData.upload_dir = path.join(globalUploadRoot, fieldData.upload_dir).replace(/\\/g, '/');
    } else if (globalUploadRoot && !fieldData.upload_dir) {
      fieldData.upload_dir = globalUploadRoot;
    }
    records.push({ filename: relPath, ...fieldData });
  }

  const headers = [
    { id: 'filename', title: 'filename' },
    ...METADATA_FIELDS.map(f => ({ id: f.id, title: f.id })),
  ];

  const outPath = path.join(absoluteDir, 'metadata.csv');

  // Check if metadata.csv exists and prompt before overwriting
  if (fs.existsSync(outPath)) {
    const overwrite = await input({
      message: `metadata.csv already exists at ${outPath}. Overwrite? (y/N):`,
      default: 'N',
    });
    if (!/^y(es)?$/i.test(overwrite.trim())) {
      console.log('❌ Aborted. metadata.csv was not overwritten.');
      process.exit(0);
    }
  }

  const csvWriter = createObjectCsvWriter({ path: outPath, header: headers });
  await csvWriter.writeRecords(records);

  console.log(`\n✅ CSV saved to: ${outPath}`);
}

main();
