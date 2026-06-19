const fs = require('fs');

function processGameJs() {
    let lines = fs.readFileSync('f:/2048 gaming/game.js', 'utf8').split('\n');

    let out = [];
    let skip = false;
    for (let i = 0; i < lines.length; i++) {
        let line = lines[i];

        if (line.includes("case 'rainbowMerge': {")) skip = true;
        if (line.includes("// ===================== RAINBOW MERGE EFFECTS =====================")) skip = true;
        
        // Break out of case 'rainbowMerge' block
        if (skip && line.includes("break;") && out.length > 0 && out[out.length-1].includes("        }")) {
             skip = false;
             continue; // skip the break line too
        }

        // Break out of RAINBOW MERGE EFFECTS block. It ends before SHUFFLE POWER-UP
        if (skip && line.includes("// ===================== SHUFFLE POWER-UP =====================")) {
             skip = false;
        }

        if (!skip) out.push(line);
    }

    fs.writeFileSync('f:/2048 gaming/game.js', out.join('\n'));
    console.log('Processed game.js Phase 4');
}

processGameJs();
