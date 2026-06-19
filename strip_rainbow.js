const fs = require('fs');

function processGameJs() {
    let content = fs.readFileSync('f:/2048 gaming/game.js', 'utf8');

    // 1. Remove RAINBOW_CHANCE
    content = content.replace(/const RAINBOW_CHANCE[^\n]*\n/g, '');

    // 2. Remove hasRainbowOnBoard
    content = content.replace(/    hasRainbowOnBoard\(\) \{[\s\S]*?\}\n/g, '');

    // 3. Update spawn() to remove rainbow check
    content = content.replace(/\} else if \(r < 0\.13 \+ RAINBOW_CHANCE \&\& !this\.hasRainbowOnBoard\(\)\) \{[\s\S]*?\} else \{/g, '} else {');

    // 4. tileDebugName
    content = content.replace(/      if \(tile\.type === 'rainbow'\) return 'Rainbow Star';\n/g, '');

    // 5. getMergeDecision
    content = content.replace(/      if \(a\.type === 'rainbow'\) return \{ canMerge: true, reason: 'source is rainbow' \};\n      if \(b\.type === 'rainbow'\) return \{ canMerge: true, reason: 'target is rainbow' \};\n\s+/g, '');

    // 6. mergeValue
    content = content.replace(/      if \(a\.type === 'rainbow' \&\& b\.type === 'rainbow'\) return 0;\n      if \(a\.type === 'rainbow'\) return this\.getNumberedMergeTile\(a, b\)\.value \* 2;\n      if \(b\.type === 'rainbow'\) return this\.getNumberedMergeTile\(a, b\)\.value \* 2;\n\s+/g, '');

    // 7. createMergedTile
    content = content.replace(/      const isDoubleRainbow = a\.type === 'rainbow' \&\& b\.type === 'rainbow';\n      const isRainbowMerge = a\.type === 'rainbow' \|\| b\.type === 'rainbow';\n      const resultValue = isDoubleRainbow \? 0 : this\.mergeValue\(a, b\);\n/g, '      const resultValue = this.mergeValue(a, b);\n');
    content = content.replace(/      if \(isRainbowMerge\) \{[\s\S]*?\}\n\s+if \(isDoubleRainbow\) \{[\s\S]*?\}\n/g, '');
    content = content.replace(/          isRainbowMerge,\n          isDoubleRainbow,\n/g, '');
    
    // 8. buildMovedGrid
    content = content.replace(/        isRainbowMerge,\n        isDoubleRainbow,\n/g, '');
    content = content.replace(/            isRainbowMerge: mergeResult\.isRainbowMerge,\n            isDoubleRainbow: mergeResult\.isDoubleRainbow,\n/g, '');

    // 9. calculateDoubleRainbowBurstScore
    content = content.replace(/    calculateDoubleRainbowBurstScore\(grid, merges\) \{[\s\S]*?\}\n\n/g, '');

    // 10. scoreGain += this.calculateDoubleRainbowBurstScore
    content = content.replace(/      scoreGain \+= this\.calculateDoubleRainbowBurstScore\(this\.grid, merges\);\n/g, '');

    // 11. validateRainbowMergeResult
    content = content.replace(/    validateRainbowMergeResult\(mg\) \{[\s\S]*?\}\n\n/g, '');

    // 12. runRainbowStarMoveTest
    content = content.replace(/    runRainbowStarMoveTest\(\) \{[\s\S]*?\}\n\n/g, '');

    // 13. debugBoardState - remove rainbowTiles tracking
    content = content.replace(/      const rainbowTiles = \[\];\n      for \(let r = 0; r < SIZE; r\+\+\) \{\n        for \(let c = 0; c < SIZE; c\+\+\) \{\n          const tile = this\.grid\[r\]\[c\];\n          if \(tile \&\& tile\.type === 'rainbow'\) rainbowTiles\.push\(\{ r, c, tile \}\);\n        \}\n      \}\n      console\.log\('\[Move Debug\] Rainbow tiles in board state:', rainbowTiles\);\n/g, '');

    // 14. animateMove - remove validateRainbowMergeResult
    content = content.replace(/            this\.validateRainbowMergeResult\(mg\);\n\n/g, '');
    
    // 15. animateMove - remove doubleRainbow block
    content = content.replace(/            if \(mg\.isDoubleRainbow\) \{[\s\S]*?continue;\n            \}\n\s+/g, '');

    // 16. animateMove - remove isRainbowMerge block
    content = content.replace(/            if \(mg\.isRainbowMerge\) \{[\s\S]*?\} else \{\n              this\.audio\.play\('merge', \{ val: mg\.newVal \}\);\n              const \{x, y\} = this\.getCellCenter\(mg\.toR, mg\.toC\);\n              this\.spawnConfetti\(x, y, 10\);\n            \}\n/g, `            this.audio.play('merge', { val: mg.newVal });\n            const {x, y} = this.getCellCenter(mg.toR, mg.toC);\n            this.spawnConfetti(x, y, 10);\n`);

    // 17. validateBoard - remove max 1 rainbow validation
    content = content.replace(/      \/\/ Validate max 1 rainbow star on board\n      let rainbowCount = 0;\n      for \(let r = 0; r < SIZE; r\+\+\) \{\n        for \(let c = 0; c < SIZE; c\+\+\) \{\n          if \(this\.grid\[r\]\[c\] \&\& this\.grid\[r\]\[c\]\.type === 'rainbow'\) rainbowCount\+\+;\n        \}\n      \}\n      if \(rainbowCount > 1\) \{\n        console\.error\(\`\[Validation Error\] \$\{rainbowCount\} Rainbow Stars on board \(max 1 allowed\)\`\);\n        errors\+\+;\n      \}\n/g, '');

    // 18. showRainbowMerge & spawnRainbowExplosion
    content = content.replace(/    \/\/ ===================== RAINBOW MERGE EFFECTS =====================\n    showRainbowMerge\(\) \{[\s\S]*?\}\n\n    spawnRainbowExplosion\(x, y\) \{[\s\S]*?\}\n\n/g, '');

    // 19. AudioManager - remove rainbowMerge case
    content = content.replace(/        case 'rainbowMerge': \{[\s\S]*?break;\n        \}\n/g, '');

    // 20. setTileAppearance - remove tile-rainbow
    content = content.replace(/      if \(tile\.type === 'rainbow'\) \{\n        el\.classList\.add\('tile-rainbow'\);\n        el\.dataset\.value = 'rainbow';\n        contentHtml = '.*?';\n      \} else if/g, '      if');
    content = content.replace(/          if \(tile\.type === 'rainbow'\) \{\n            this\.spawnAmbientParticles\(r, c\);\n          \}\n/g, '');

    fs.writeFileSync('f:/2048 gaming/game.js', content);
    console.log('Processed game.js');
}

function processCss() {
    let content = fs.readFileSync('f:/2048 gaming/style.css', 'utf8');

    // Remove Rainbow Star block
    content = content.replace(/\/\* ===== RAINBOW STAR TILE ===== \*\/[\s\S]*?(?=\/\*)/, '');
    
    // Rainbow ring
    content = content.replace(/\/\* Rainbow ring flash on merge \*\/[\s\S]*?(?=\/\*)/, '');
    
    // Rainbow particle
    content = content.replace(/\/\* Rainbow particle glow \*\/[\s\S]*?(?=\/\*)/, '');
    
    // Rainbow merge text
    content = content.replace(/\/\* "RAINBOW MERGE!" floating text \*\/[\s\S]*?(?=\/\*)/, '');

    // Rainbow modifier (might be at bottom)
    content = content.replace(/\/\* ===== RAINBOW STAR MODIFIER ===== \*\/[\s\S]*?$/, '');

    fs.writeFileSync('f:/2048 gaming/style.css', content);
    console.log('Processed style.css');
}

processGameJs();
processCss();
