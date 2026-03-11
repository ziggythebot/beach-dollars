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

  const payload = JSON.stringify({
    version: '2e4785a4d80dadf580077b2244c8d7c05d8e3faac04a04c02d8e099dd2876789',  // instant-id
    input: {
      image: faceUri,
      prompt: 'two men standing on a tropical beach paradise, turquoise ocean behind them, palm trees, sunny blue sky, FLYING HUNDRED DOLLAR BILLS everywhere in the air around them, money floating and raining down from sky, dollar signs, cash flying, wealth, photorealistic, cinematic, high detail',
      negative_prompt: 'low quality, blurry, distorted, deformed',
      num_outputs: 1,
      controlnet_conditioning_scale: 0.8,  // High for identity preservation
      ip_adapter_scale: 0.8,
      guidance_scale: 7.5,
      num_inference_steps: 30,
      enable_safety_checker: false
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
  console.log('🏖️💵 InstantID: Beach + Flying Dollars (face-preserving)...');

  // Create prediction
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
      console.log(`Error details: ${JSON.stringify(result)}`);
      throw new Error(`Prediction failed: ${result.error}`);
    }

    await new Promise(resolve => setTimeout(resolve, 3000));
  }

  // Download result
  const outputUrl = Array.isArray(result.output) ? result.output[0] : result.output;
  console.log(`✓ Generated image URL: ${outputUrl}`);

  const outputPath = path.join(OUTPUT_DIR, 'instantid_beach_dollars.png');
  await downloadImage(outputUrl, outputPath);

  console.log(`✓ Saved to: ${outputPath}`);
  console.log('🏖️💵 DONE — InstantID with face preservation!');
}

main().catch(console.error);
