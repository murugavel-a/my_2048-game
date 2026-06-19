const fs = require('fs');
const file = 'game.js';
const lines = fs.readFileSync(file, 'utf8').split('\n');

const missingBlock = `              this.audio.play('rainbowMerge', { val: 2048 });
              const {x, y} = this.getCellCenter(mg.toR, mg.toC);
              this.spawnRainbowExplosion(x, y);
              this.showRainbowMerge();
              this.vibrate([100, 50, 100, 50, 100]);
              
              const appContainer = document.getElementById('app');
              appContainer.classList.remove('shake-light', 'shake-heavy');
              void appContainer.offsetWidth;
              appContainer.classList.add('shake-heavy');
              setTimeout(() => appContainer.classList.remove('shake-heavy'), 800);

              let currentHighest = 0;
              for (let r = 0; r < SIZE; r++) {
                for (let c = 0; c < SIZE; c++) {
                  if (this.grid[r][c] && this.grid[r][c].type === 'number' && this.grid[r][c].value > currentHighest) {
                    currentHighest = this.grid[r][c].value;
                  }
                }
              }

              if (currentHighest > 0) {
                console.log(\`[Double Rainbow] Clearing highest tiles of value \${currentHighest}\`);
                for (let r = 0; r < SIZE; r++) {
                  for (let c = 0; c < SIZE; c++) {
                    if (this.grid[r][c] && this.grid[r][c].type === 'number' && this.grid[r][c].value === currentHighest) {
                      const t = this.grid[r][c];
                      this.removeTileEl(t.id);
                      this.grid[r][c] = null;
                      
                      const cPos = this.getCellCenter(r, c);
                      this.spawnRainbowExplosion(cPos.x, cPos.y);
                    }
                  }
                }
              }
              continue;
            }
            
            const newTileObj = this.grid[mg.toR][mg.toC];
            this.createTileEl(newTileObj, mg.toR, mg.toC, false, true);

            if (mg.newVal > newHighest) newHighest = mg.newVal;

            // Score popup
            this.showPopup(mg.newVal, mg.toR, mg.toC);

            if (mg.isRainbowMerge) {
              // Rainbow Star activation effects
              this.audio.play('rainbowMerge', { val: mg.newVal });
              const {x, y} = this.getCellCenter(mg.toR, mg.toC);
              this.spawnRainbowExplosion(x, y);
              this.showRainbowMerge();
              this.vibrate([50, 30, 50, 30, 50]);

              // Screen shake
              const appContainer = document.getElementById('app');
              appContainer.classList.remove('shake-light', 'shake-heavy');
              void appContainer.offsetWidth;
              appContainer.classList.add('shake-heavy');
              setTimeout(() => appContainer.classList.remove('shake-heavy'), 400);
            } else {
              this.audio.play('merge', { val: mg.newVal });
              const {x, y} = this.getCellCenter(mg.toR, mg.toC);
              this.spawnConfetti(x, y, 10);
            }
          }

          if (newHighest > this.highestTile) {
            this.highestTile = newHighest;
            if ([512, 1024, 2048, 4096, 8192].includes(newHighest) && !this.milestones.has(newHighest)) {
              this.milestones.add(newHighest);
              this.showMilestone(newHighest);
            }
          }

          // Handle explosions
          let exploded = false;
          for (const exp of explosions) {
            this.explodeAt(exp.r, exp.c);
            exploded = true;
          }

          if (exploded) {
            this.vibrate([50, 30, 50]);
          }

          // Handle unfreezes (visual update)
          for (const u of unfreezes) {
            if (this.tileEls[u.id]) {
              this.setTileAppearance(this.tileEls[u.id], u);
            }
          }

          // Spawn new tile
          const spawned = this.spawn();
          if (spawned) {
            this.createTileEl(spawned, spawned.row, spawned.col, true, false);
            this.audio.play('spawn');
          }

          // Combo
          if (merges.length >= 2) {
            this.showCombo(merges.length);
            this.audio.play('combo', { val: merges.length });
          }

          if (merges.length > 0) {
            this.vibrate(merges.length >= 2 ? [40, 20, 40] : [25]);
          }

          // Score flash
          if (scoreGain > 0) {
            this.scoreEl.classList.remove('bump');
            void this.scoreEl.offsetWidth;
            this.scoreEl.classList.add('bump');
            this.scoreBox.classList.remove('flash');
            void this.scoreBox.offsetWidth;
            this.scoreBox.classList.add('flash');
          }

          this.updateUI();
          this.checkState();
          setTimeout(() => {
            this.validateBoard('MOVE');
          }, 50);
        } finally {
          this.animating = false;
        }
      }, ANIM_SLIDE + ANIM_POST);

      return true;
    }

    // ===================== STATE CHECK =====================
    checkState() {
      // Win?
      if (!this.hasWon && !this.keepPlaying) {
        for (let r = 0; r < SIZE; r++)
          for (let c = 0; c < SIZE; c++) {
            const t = this.grid[r][c];
            if (t && t.type === 'number' && t.value >= WIN_VALUE) {
              this.hasWon = true;
              this.showWin();
              const boardRect = this.boardEl.getBoundingClientRect();
              this.spawnConfetti(boardRect.width / 2, boardRect.height / 2, 100);
              this.vibrate([50, 30, 50, 30, 80]);
              return;
            }
          }
      }

      // Game over?
      if (this.emptyCells().length > 0) return;
      if (this.movesAvailable()) return;
      this.gameOver = true;
      this.showGameOver();
      this.vibrate([80, 40, 80]);
    }

    movesAvailable() {
      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          const t = this.grid[r][c];
          if (!t) return true;
          // Check right and down neighbours
          if (c + 1 < SIZE && this.canMerge(t, this.grid[r][c + 1])) return true;
          if (r + 1 < SIZE && this.canMerge(t, this.grid[r + 1][c])) return true;
        }
      }
      return false;
    }

    continuePlay() {
      this.keepPlaying = true;
      this.hideOverlays();
    }
`;

const insertIndex = lines.findIndex(l => l.includes('if (mg.isDoubleRainbow) {'));
if (insertIndex > -1) {
    const newLines = [
        ...lines.slice(0, insertIndex + 1),
        missingBlock,
        ...lines.slice(insertIndex + 6) // Skip the bad braces
    ];
    fs.writeFileSync(file, newLines.join('\n'));
    console.log('Recovered!');
} else {
    console.log('Not found.');
}
