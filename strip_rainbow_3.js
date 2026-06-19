const fs = require('fs');

function processGameJs() {
    let content = fs.readFileSync('f:/2048 gaming/game.js', 'utf8');

    // 1. Remove case 'rainbowMerge' block
    content = content.replace(/        case 'rainbowMerge': \{[\s\S]*?break;\n        \}\n/g, '');

    // 4. Remove showRainbowMerge and spawnRainbowExplosion
    content = content.replace(/    \/\/ ===================== RAINBOW MERGE EFFECTS =====================\n    showRainbowMerge\(\) \{[\s\S]*?\}\n\n    spawnRainbowExplosion\(x, y\) \{[\s\S]*?\}\n\n/g, '');

    // 5. Remove rainbow appearance in createTileEl
    content = content.replace(/          if \(tile\.type === 'rainbow'\) \{[\s\S]*?\}\n        \}\);\n/g, '        });\n');

    // 6. Remove tile-rainbow assignment in setTileAppearance
    content = content.replace(/      if \(tile\.type === 'rainbow'\) \{[\s\S]*?\} else if/g, '      if');

    fs.writeFileSync('f:/2048 gaming/game.js', content);
    console.log('Processed game.js Phase 3');
}

processGameJs();
