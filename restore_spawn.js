const fs = require('fs');

function restoreSpawn() {
    let content = fs.readFileSync('f:/2048 gaming/game.js', 'utf8');

    const spawnCode = `
    emptyCells() {
      const empty = [];
      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          if (!this.grid[r][c]) empty.push({ row: r, col: c });
        }
      }
      return empty;
    }

    spawn() {
      console.log('SPAWN CALLED');
      const cells = this.emptyCells();
      if (cells.length === 0) return null;

      const cell = cells[Math.floor(Math.random() * cells.length)];
      let value = 2;
      let type = 'number';
      let bombTimer = 0;
      let frozenTimer = 0;

      const r = Math.random();
      if (r < 0.03) {
        type = 'bomb';
        bombTimer = 5;
      } else if (r < 0.08) {
        type = 'multiplier';
      } else if (r < 0.13) {
        type = 'frozen';
        value = Math.random() < 0.9 ? 2 : 4;
        frozenTimer = 3;
      } else {
        value = Math.random() < 0.9 ? 2 : 4;
      }

      const tile = { id: ++this.tileId, value, type, bombTimer, frozenTimer, hasMergedThisTurn: false, consumed: false };
      this.grid[cell.row][cell.col] = tile;
      return { ...tile, row: cell.row, col: cell.col };
    }`;

    content = content.replace(/\/\/ ===================== SPAWN TILE =====================/, '// ===================== SPAWN TILE =====================\n' + spawnCode);

    fs.writeFileSync('f:/2048 gaming/game.js', content);
    console.log('Restored spawn!');
}

restoreSpawn();
