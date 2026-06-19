const fs = require('fs');
const file = 'game.js';
const lines = fs.readFileSync(file, 'utf8').split('\n');

const injects = [
    { search: 'this.vibrate([15]);', after: `      setTimeout(() => this.validateBoard('UNDO'), 50);`, name: 'undo' },
    { search: 'this.vibrate([20, 10, 20]);', after: `      setTimeout(() => this.validateBoard('SWAP'), 50);`, name: 'doSwap' },
    { search: 'this.vibrate([40, 20, 40]);', after: `      setTimeout(() => this.validateBoard('BOMB'), 50);`, name: 'doBomb' },
    { search: 'this.vibrate([30, 10, 30]);', after: `      setTimeout(() => this.validateBoard('DOUBLE'), 50);`, name: 'doDouble' },
    { search: 'this.vibrate([30, 15, 30]);', after: `      setTimeout(() => this.validateBoard('SHUFFLE'), 50);`, name: 'shuffle' },
    { search: 'this.isStarting = false;', after: `      setTimeout(() => this.validateBoard('STARTUP'), 50);`, name: 'newGame' },
];

for (const inj of injects) {
    const idx = lines.findIndex(l => l.includes(inj.search) && !l.includes('validateBoard'));
    if (idx > -1) {
        lines.splice(idx + 1, 0, inj.after);
        console.log(`Injected for ${inj.name} after line ${idx + 1}`);
    } else {
        console.log(`Could not find hook for ${inj.name}`);
    }
}

fs.writeFileSync(file, lines.join('\n'));
