import 'dotenv/config';

import fs from 'fs';
import path from 'path';
import axios from 'axios';
import csv from 'csv-parser';
import FormData from 'form-data';

// Optionally bypass SSL certificate verification if set in .env
if (process.env.NODE_TLS_REJECT_UNAUTHORIZED !== undefined) {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = process.env.NODE_TLS_REJECT_UNAUTHORIZED;
}

const API_URL = process.env.API_URL || 'http://your-site/api/upload-image';
const API_KEY = process.env.API_KEY || 'your_api_key';

async function uploadRow(directory, row) {
  const filePath = path.join(directory, row.filename);
  if (!fs.existsSync(filePath)) {
    console.error('Missing file:', row.filename);
    return;
  }

  const form = new FormData();
  form.append('image', fs.createReadStream(filePath));
  Object.keys(row).forEach(k => {
    if (k !== 'filename') {
      form.append(k, row[k]);
    }
  });

  try {
    const resp = await axios.post(API_URL, form, {
      headers: {
        ...form.getHeaders(),
        'api-key': API_KEY,
      },
      maxContentLength: Infinity,
      maxBodyLength: Infinity,
    });
    console.log(`Uploaded ${row.filename}: media ID ${resp.data.media_id}`);
  } catch (err) {
    console.error(`Upload failed for ${row.filename}:`, err.response?.data || err.message);
  }
}

async function main() {
  const dir = process.argv[2] || './images';
  const csvPath = path.join(dir, 'metadata.csv');

  if (!fs.existsSync(csvPath)) {
    console.error('CSV not found:', csvPath);
    process.exit(1);
  }

  const rows = [];
  fs.createReadStream(csvPath)
    .pipe(csv())
    .on('data', data => rows.push(data))
    .on('end', async () => {
      for (const row of rows) {
        await uploadRow(dir, row);
      }
      console.log('Done.');
    });
}

main();
