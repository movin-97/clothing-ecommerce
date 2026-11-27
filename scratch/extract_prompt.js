const fs = require('fs');
const readline = require('readline');

const stream = fs.createReadStream('C:/Users/MovinD/.gemini/antigravity/brain/65746c30-9567-4696-bba1-cf890c173572/.system_generated/logs/transcript_full.jsonl');
const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });

let found = null;
rl.on('line', (line) => {
  if (line.includes('"type":"USER_INPUT"')) {
    try {
      const data = JSON.parse(line);
      if (data.content && data.content.includes('FIX ALL REPORTED STOREFRONT UI DEFECTS')) {
        found = data.content;
      }
    } catch (e) {}
  }
});

rl.on('close', () => {
  if (found) {
    fs.writeFileSync('C:/Users/MovinD/.gemini/antigravity/brain/65746c30-9567-4696-bba1-cf890c173572/scratch/user_prompt_defects.txt', found);
    console.log('Saved prompt, length:', found.length);
  } else {
    console.log('Prompt not found');
  }
});
