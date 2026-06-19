const fs = require('fs');
const file = 'game.js';
const lines = fs.readFileSync(file, 'utf8').split('\n');

const newValidate = `    validateBoard(context = '') {
      console.log(\`BOARD VALIDATION \${context ? \`(\${context})\` : ''}\`);
      let errors = 0;
      const seenIds = new Set();
      let tileCount = 0;

      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          const t = this.grid[r][c];
          if (t) {
            tileCount++;
            
            // Bounds check
            if (r < 0 || r >= SIZE || c < 0 || c >= SIZE) {
              console.error(\`[Validation Error] Tile outside grid bounds at \${r},\${c}\`);
              errors++;
            }
            
            // Duplicate reference check
            if (seenIds.has(t.id)) {
              console.error(\`[Validation Error] Duplicate tile reference found for ID: \${t.id} at \${r},\${c}\`);
              errors++;
            }
            seenIds.add(t.id);
            
            // No consumed/ghost tiles check
            if (t.consumed) {
              console.error(\`[Validation Error] Consumed tile still exists in grid at \${r},\${c}. ID: \${t.id}\`);
              errors++;
            }
          }
        }
      }

      // Validate max 1 rainbow star on board
      let rainbowCount = 0;
      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          if (this.grid[r][c] && this.grid[r][c].type === 'rainbow') rainbowCount++;
        }
      }
      if (rainbowCount > 1) {
        console.error(\`[Validation Error] \${rainbowCount} Rainbow Stars on board (max 1 allowed)\`);
        errors++;
      }

      // Rendered vs State
      const gridIds = new Set();
      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          if (this.grid[r][c]) gridIds.add(this.grid[r][c].id.toString());
        }
      }
      
      let domTileCount = Object.keys(this.tileEls).length;
      
      if (domTileCount !== tileCount) {
        console.error(\`[Validation Error] Tile count mismatch: Grid has \${tileCount}, DOM has \${domTileCount}\`);
        errors++;
      }

      for (const id in this.tileEls) {
        if (!gridIds.has(id.toString())) {
          console.error(\`[Validation Error] Orphaned tile element still exists in DOM. ID: \${id}\`);
          // Auto-correct to prevent visual ghosting
          this.tileEls[id].remove();
          delete this.tileEls[id];
          errors++;
        }
      }
      
      for (const id of gridIds) {
        if (!this.tileEls[id]) {
          console.error(\`[Validation Error] Invisible tile: Board tile has no rendered element. ID: \${id}\`);
          errors++;
        }
      }

      if (errors === 0) {
        console.log(\`[Board Validation] Passed. No errors. Tile count: \${tileCount}\`);
      } else {
        console.error(\`[Board Validation] Failed with \${errors} errors.\`);
      }

      // Auto-rescue empty board
      if (!this.gameOver && !this.isStarting && tileCount === 0) {
        console.error('[CRITICAL] Board is empty unexpectedly! Auto-spawning rescue tiles.');
        const t1 = this.spawn();
        if (t1) this.createTileEl(t1, t1.row, t1.col, true, false);
        const t2 = this.spawn();
        if (t2) this.createTileEl(t2, t2.row, t2.col, true, false);
      }
    }
`;

const insertIndex = lines.findIndex(l => l.includes('continuePlay() {'));
if (insertIndex > -1) {
    const endBrace = insertIndex + 3;
    const newLines = [
        ...lines.slice(0, endBrace + 1),
        '\n' + newValidate,
        ...lines.slice(endBrace + 1)
    ];
    fs.writeFileSync(file, newLines.join('\n'));
    console.log('Inserted validateBoard!');
} else {
    console.log('Not found.');
}
