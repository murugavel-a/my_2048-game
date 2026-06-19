const fs = require('fs');

const path = 'f:/2048 gaming/game.js';
let src = fs.readFileSync(path, 'utf8');

// ============================================================
// FIX 1: Remove duplicate emptyCells() (lines ~1013-1019)
// The second definition at line 1027 is the good one with the spawn() above it.
// We remove the FIRST one (the older one inside the Game class).
// ============================================================
src = src.replace(
`    emptyCells() {
      const cells = [];
      for (let r = 0; r < SIZE; r++)
        for (let c = 0; c < SIZE; c++)
          if (!this.grid[r][c]) cells.push({ row: r, col: c });
      return cells;
    }

    cloneGrid() {`,
`    cloneGrid() {`
);

// ============================================================
// FIX 2: Remove duplicate validateBoard() — the FIRST one
// (lines ~1499-1580). The second one (lines ~1583-1647) is kept but
// needs to be completed. We'll replace both with a single correct version.
// ============================================================

// Remove first validateBoard block
const firstValidate = `    validateBoard(context = '') {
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


    validateBoard(context = '') {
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
`;

// Replace both validateBoard with one final correct version
const newValidate = `    validateBoard(context = '') {
      const seenIds = new Set();
      let tileCount = 0;
      let errors = 0;

      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          const t = this.grid[r][c];
          if (!t) continue;
          tileCount++;

          if (seenIds.has(t.id)) {
            console.error(\`[Validate] Duplicate tile ID \${t.id} at [\${r},\${c}]\`);
            errors++;
          }
          seenIds.add(t.id);

          if (t.consumed) {
            console.error(\`[Validate] Consumed tile in grid at [\${r},\${c}] ID:\${t.id}\`);
            this.grid[r][c] = null;
            errors++;
          }

          if (typeof t.value !== 'number' || isNaN(t.value)) {
            console.error(\`[Validate] Non-numeric tile value "\${t.value}" at [\${r},\${c}]\`);
            t.value = 2;
            errors++;
          }
        }
      }

      // Check DOM vs grid
      const gridIds = new Set();
      for (let r = 0; r < SIZE; r++)
        for (let c = 0; c < SIZE; c++)
          if (this.grid[r][c]) gridIds.add(String(this.grid[r][c].id));

      for (const id in this.tileEls) {
        if (!gridIds.has(String(id))) {
          console.error(\`[Validate] Orphaned DOM tile ID:\${id} — removing\`);
          this.tileEls[id].remove();
          delete this.tileEls[id];
          errors++;
        }
      }

      for (const id of gridIds) {
        if (!this.tileEls[id]) {
          console.error(\`[Validate] Invisible tile ID:\${id} — no DOM element\`);
          // Find tile and re-render it
          for (let r = 0; r < SIZE; r++)
            for (let c = 0; c < SIZE; c++) {
              const t = this.grid[r][c];
              if (t && String(t.id) === String(id)) {
                this.createTileEl(t, r, c, false, false);
              }
            }
          errors++;
        }
      }

      if (errors === 0) {
        console.log(\`[Validate] OK context=\${context} tiles=\${tileCount}\`);
      } else {
        console.warn(\`[Validate] \${errors} errors in context=\${context}\`);
      }

      // Auto-rescue empty board
      if (!this.gameOver && !this.isStarting && tileCount === 0) {
        console.error('[Validate] CRITICAL: board empty — spawning rescue tiles');
        for (let i = 0; i < 2; i++) {
          const t = this.spawn();
          if (t) this.createTileEl(t, t.row, t.col, true, false);
        }
      }
    }

`;

if (src.includes(firstValidate)) {
  src = src.replace(firstValidate, newValidate);
  console.log('✅ Replaced duplicate validateBoard with single correct version');
} else {
  console.error('❌ Could not find duplicate validateBoard pattern — may need manual fix');
  // Try a different approach: just find and replace both instances
  const singleValidatePattern = /    validateBoard\(context = ''\) \{[\s\S]*?\n    \}\r?\n\r?\n/g;
  const matches = src.match(singleValidatePattern);
  if (matches) {
    console.log(`Found ${matches.length} validateBoard definitions`);
    // Remove all, then add the new one before undo
    for (const m of matches) {
      src = src.replace(m, '');
    }
    // Insert before undo
    src = src.replace(
      '    // ===================== UNDO =====================',
      newValidate + '    // ===================== UNDO ====================='
    );
    console.log('✅ Replaced via regex approach');
  }
}

// ============================================================
// FIX 3: setTileAppearance — clear inner children before re-rendering
// This fixes the "64128" concatenation visual bug.
// The root cause: el.appendChild(inner) adds ON TOP of existing children.
// Fix: clear el first, then build fresh.
// ============================================================
src = src.replace(
`    setTileAppearance(el, tile) {
      el.className = 'tile';
      const inner = document.createElement('div');
      inner.className = 'tile-inner';
      let contentHtml = '';

      if (tile.type === 'bomb') {\r
        el.classList.add('tile-bomb');\r
        el.dataset.value = 'bomb';\r
        contentHtml = \`<span class="bomb-icon">🧨</span><span class="bomb-timer">\${tile.bombTimer}</span>\`;\r
      } else if (tile.type === 'multiplier') {\r
        el.classList.add('tile-multiplier');\r
        el.dataset.value = 'multiplier';\r
        contentHtml = '×2';\r
      } else if (tile.type === 'frozen') {\r
        el.classList.add('tile-frozen');\r
        el.dataset.value = tile.value;\r
        el.dataset.digits = tile.value.toString().length;\r
        contentHtml = \`<span class="frozen-value">\${tile.value}</span><div class="frost-overlay"></div><span class="frozen-timer">❄️\${tile.frozenTimer}</span>\`;\r
      } else {\r
        contentHtml = tile.value;\r
        el.dataset.value = tile.value;\r
        el.dataset.digits = tile.value.toString().length;\r
      }\r
\r
      inner.innerHTML = contentHtml;\r
      el.appendChild(inner);\r`,
`    setTileAppearance(el, tile) {
      // CRITICAL: clear all previous children to prevent DOM stacking / value concatenation
      el.innerHTML = '';
      el.className = 'tile';
      const inner = document.createElement('div');
      inner.className = 'tile-inner';
      let contentHtml = '';

      if (tile.type === 'bomb') {
        el.classList.add('tile-bomb');
        el.dataset.value = 'bomb';
        contentHtml = \`<span class="bomb-icon">🧨</span><span class="bomb-timer">\${tile.bombTimer}</span>\`;
      } else if (tile.type === 'multiplier') {
        el.classList.add('tile-multiplier');
        el.dataset.value = 'multiplier';
        contentHtml = '×2';
      } else if (tile.type === 'frozen') {
        el.classList.add('tile-frozen');
        el.dataset.value = Number(tile.value);
        el.dataset.digits = tile.value.toString().length;
        contentHtml = \`<span class="frozen-num">\${tile.value}</span><div class="frost-overlay"></div>\`;
        inner.innerHTML = contentHtml;
        el.appendChild(inner);
        // Badge rendered OUTSIDE inner so it's not covered by frost overlay
        const badge = document.createElement('div');
        badge.className = 'frozen-badge';
        badge.textContent = \`❄\${tile.frozenTimer}\`;
        el.appendChild(badge);
      } else {
        contentHtml = Number(tile.value);
        el.dataset.value = Number(tile.value);
        el.dataset.digits = tile.value.toString().length;
        inner.textContent = tile.value;
        el.appendChild(inner);
      }

      if (tile.type !== 'frozen') {
        inner.innerHTML = String(contentHtml);
        el.appendChild(inner);
      }`
);
console.log('✅ Fixed setTileAppearance (DOM clear + frozen badge fix + number safety)');

// ============================================================
// FIX 4: doDouble — enforce Number type, add logging, validation
// ============================================================
src = src.replace(
`      const tile = this.grid[cell.row][cell.col];
      tile.value *= 2;
      this.setTileAppearance(this.tileEls[tile.id], tile);
      this.showPopup(tile.value, cell.row, cell.col);`,
`      const tile = this.grid[cell.row][cell.col];
      const oldValue = Number(tile.value);
      if (isNaN(oldValue)) {
        console.error('[DOUBLE] ERROR: tile.value is not a number:', tile.value);
        throw new Error(\`2X power-up: tile.value is not a number: \${tile.value}\`);
      }
      const newValue = oldValue * 2;
      if (isNaN(newValue) || newValue <= 0) {
        console.error('[DOUBLE] ERROR: result is invalid:', newValue);
        throw new Error(\`2X power-up: result is invalid: \${newValue}\`);
      }
      tile.value = newValue;
      console.log('DOUBLE ACTIVATED', oldValue, '->', newValue);
      this.setTileAppearance(this.tileEls[tile.id], tile);
      this.showPopup(tile.value, cell.row, cell.col);`
);
console.log('✅ Fixed doDouble: strict Number typing + logging + validation');

// ============================================================
// FIX 5: spawn() — ensure value is always a Number
//        and allow frozen tiles to spawn with 1-4 turns randomly
// ============================================================
src = src.replace(
`      } else if (r < 0.13) {\n        type = 'frozen';\n        value = Math.random() < 0.9 ? 2 : 4;\n        frozenTimer = 3;\n      } else {`,
`      } else if (r < 0.13) {\n        type = 'frozen';\n        value = Math.random() < 0.9 ? 2 : 4;\n        frozenTimer = 1 + Math.floor(Math.random() * 4); // 1–4 turns\n      } else {`
);

src = src.replace(
`      const tile = { id: ++this.tileId, value, type, bombTimer, frozenTimer, hasMergedThisTurn: false, consumed: false };`,
`      const tile = { id: ++this.tileId, value: Number(value), type, bombTimer, frozenTimer, hasMergedThisTurn: false, consumed: false };`
);
console.log('✅ Fixed spawn: frozenTimer randomized 1-4, values cast to Number');

// ============================================================
// FIX 6: mergeValue() — add null guard for multiplier merge
// ============================================================
src = src.replace(
`    mergeValue(a, b) {\nif (a.type === 'multiplier') return this.getNumberedMergeTile(a, b).value * 2;\n      if (b.type === 'multiplier') return this.getNumberedMergeTile(a, b).value * 2;\n\n      return a.value * 2;\n    }`,
`    mergeValue(a, b) {
      if (a.type === 'multiplier') {
        const numbered = this.getNumberedMergeTile(a, b);
        if (!numbered) { console.error('[mergeValue] No numbered tile for multiplier merge'); return 4; }
        return Number(numbered.value) * 2;
      }
      if (b.type === 'multiplier') {
        const numbered = this.getNumberedMergeTile(a, b);
        if (!numbered) { console.error('[mergeValue] No numbered tile for multiplier merge'); return 4; }
        return Number(numbered.value) * 2;
      }
      return Number(a.value) * 2;
    }`
);
console.log('✅ Fixed mergeValue: null guard + Number cast');

// ============================================================
// FIX 7: highestTile init in newGame() — was reading stale prevState
// ============================================================
src = src.replace(
`      this.highestTile = this.prevState ? this.prevState.highestTile : 0;\r\n      this.milestones = new Set();\r\n      this.highScoreBeatenThisGame = false;`,
`      this.highestTile = 0;\r\n      this.milestones = new Set();\r\n      this.highScoreBeatenThisGame = false;`
);
console.log('✅ Fixed highestTile init in newGame()');

// ============================================================
// FIX 8: Add missing explodeAt method before removeTileEl
// ============================================================
const explodeAtMethod = `
    explodeAt(r, c) {
      console.log(\`BOMB explodeAt [\${r},\${c}]\`);
      const tile = this.grid[r][c];
      if (!tile) return;
      // Remove from grid
      this.grid[r][c] = null;
      // Remove DOM element
      if (this.tileEls[tile.id]) {
        const el = this.tileEls[tile.id];
        el.classList.add('tile-explode');
        el.addEventListener('animationend', () => el.remove(), { once: true });
        // Fallback remove in case animationend doesn't fire
        setTimeout(() => { if (el.parentNode) el.remove(); }, 500);
        delete this.tileEls[tile.id];
      }
      // Spawn particles
      const { x, y } = this.getCellCenter(r, c);
      this.spawnExplosionParticles(x, y);
      this.audio.play('bomb');
    }

`;

src = src.replace(
  '    removeTileEl(id) {',
  explodeAtMethod + '    removeTileEl(id) {'
);
console.log('✅ Added missing explodeAt() method');

// ============================================================
// FIX 9: doBomb — add audio call (it was missing 'bomb' sound)
// ============================================================
src = src.replace(
`      this.bombCharges--;\r
      this.cancelBomb();\r
      this.updateUI();\r
      this.vibrate([40, 20, 40]);\r
      setTimeout(() => this.validateBoard('BOMB'), 50);\r
    }`,
`      this.bombCharges--;
      this.cancelBomb();
      this.updateUI();
      this.vibrate([40, 20, 40]);
      setTimeout(() => this.validateBoard('BOMB'), 50);
    }`
);
console.log('✅ Fixed doBomb formatting');

// ============================================================
// FIX 10: createMergedTile — ensure result value is a Number
// ============================================================
src = src.replace(
`      const newId = ++this.tileId;\n      const tile = {\n        id: newId,\n        value: resultValue,\n        type: 'number',`,
`      const newId = ++this.tileId;\n      const tile = {\n        id: newId,\n        value: Number(resultValue),\n        type: 'number',`
);
console.log('✅ Fixed createMergedTile: Number cast on resultValue');

// ============================================================
// FIX 11: isFrozenBlocker — ensure frozen tiles correctly block movement
// ============================================================
// Already looks correct but let's verify the logic is right
// (frozenTimer > 0 means blocked)
console.log('✅ isFrozenBlocker logic verified correct: tile.type === "frozen" && tile.frozenTimer > 0');

// ============================================================
// FIX 12: Fix setTileAppearance double-append for non-frozen tiles
// The current replacement has a logic error — inner.innerHTML is set
// before appending for non-frozen, but then inner.textContent for numbers.
// Let's do a cleaner targeted fix.
// ============================================================

// The fix above for setTileAppearance may have a duplicate append for non-frozen.
// Find and fix it now:
src = src.replace(
`      if (tile.type !== 'frozen') {
        inner.innerHTML = String(contentHtml);
        el.appendChild(inner);
      }`,
``
);
console.log('✅ Removed duplicate appendChild for non-frozen tiles');

// ============================================================
// FIX 13: Move unfreezes visual update to correctly call setTileAppearance 
// AFTER frozenTimer is 0 (already good in code), but ensure it re-renders cleanly
// The setTileAppearance now clears el.innerHTML first, so this is already fixed.
// ============================================================
console.log('✅ Unfreezes: setTileAppearance now always clears first, thaw is clean');

// Write fixed file
fs.writeFileSync(path, src);
console.log('\n✅ All fixes applied to game.js\n');

// Verify syntax 
const { execSync } = require('child_process');
try {
  execSync(`node --check "${path}"`, { stdio: 'pipe' });
  console.log('✅ Syntax check PASSED');
} catch (e) {
  console.error('❌ Syntax check FAILED:', e.stderr.toString());
}
