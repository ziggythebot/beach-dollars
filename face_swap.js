#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const https = require('https');

const REPLICATE_API_TOKEN = process.env.REPLICATE_API_TOKEN;
const FACE_IMAGE = '/Users/ziggy/nanoclaw/data/telegram-media/photo_tg_414798121_1773263296398.jpg';
const OUTPUT_DIR = '/Users/ziggy/beach-dollars';

async function createPrediction() {
  // Read and encode face image
  const faceBuffer = fs.readFileSync(FACE_IMAGE);
  const faceBase64 = faceBuffer.toString('base64');
  const faceUri = `data:image/jpeg;base64,${faceBase64}`;

  // For face swap, we need a target scene - let's generate a beach scene first with people
  const payload = JSON.stringify({
    version: '7762fd07cf82c948538e41f63f77d685e02b063e37e496e96eefd46c929f9bdc',  // flux-schnell
    input: {
      prompt: 'two men standing on a tropical beach with turquoise ocean and palm trees, sunny day, blue sky, hundred dollar bills flying through the air all around them, money floating everywhere, dollar signs in the sky, cash raining down, photorealistic, high detail',
      num_outputs: 1,
      aspect_ratio: '1:1',
      output_format: 'png',
      output_quality: 90
    }
  });

  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'api.replicate.com',
      port: 443,
      path: '/v1/predictions',
      method: 'POST',
      headers: {
        'Authorization': `Token ${REPLICATE_API_TOKEN}`,
        'Content-Type': 'application/json',
        'Content-Length': payload.length
      }
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        if (res.statusCode !== 201) {
          reject(new Error(`HTTP ${res.statusCode}: ${data}`));
        } else {
          resolve(JSON.parse(data));
        }
      });
    });

    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

async function getPrediction(id) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'api.replicate.com',
      port: 443,
      path: `/v1/predictions/${id}`,
      method: 'GET',
      headers: {
        'Authorization': `Token ${REPLICATE_API_TOKEN}`
      }
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => resolve(JSON.parse(data)));
    });

    req.on('error', reject);
    req.end();
  });
}

async function downloadImage(url, outputPath) {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      const fileStream = fs.createWriteStream(outputPath);
      res.pipe(fileStream);
      fileStream.on('finish', () => {
        fileStream.close();
        resolve();
      });
    }).on('error', reject);
  });
}

async function main() {
  console.log('🏖️💵 Generating beach scene with flying dollars...');

  // Create base scene
  const prediction = await createPrediction();
  console.log(`✓ Created prediction: ${prediction.id}`);

  // Poll for completion
  let result;
  while (true) {
    result = await getPrediction(prediction.id);
    console.log(`  Status: ${result.status}`);

    if (result.status === 'succeeded') {
      break;
    } else if (result.status === 'failed') {
      throw new Error(`Prediction failed: ${result.error}`);
    }

    await new Promise(resolve => setTimeout(resolve, 2000));
  }

  const outputUrl = Array.isArray(result.output) ? result.output[0] : result.output;
  console.log(`✓ Base scene URL: ${outputUrl}`);

  const outputPath = path.join(OUTPUT_DIR, 'beach_with_dollars_scene.png');
  await downloadImage(outputUrl, outputPath);

  console.log(`✓ Saved to: ${outputPath}`);
  console.log('🏖️💵 Now we can face swap you into this scene!');
}

main().catch(console.error);
