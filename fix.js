const fs = require('fs');
const path = require('path');
const file = path.join('f:', '2048 gaming', 'game.js');
const lines = fs.readFileSync(file, 'utf8').split('\n');

const badStart = lines.findIndex(l => l.includes('this.audio.play(\'rainbowMerge\', { val: 2048 });'));
if (badStart > 1000) {
    const badEnd = lines.findIndex((l, i) => i > badStart && l.includes('// ===================== STATE CHECK ====================='));
    if (badEnd > badStart) {
        const continuePlayEnd = lines.findIndex((l, i) => i > badEnd && l.includes('continuePlay() {')) + 3;
        console.log('Bad start:', badStart);
        console.log('Bad end:', continuePlayEnd);
        const newLines = [
            ...lines.slice(0, badStart),
            '      }',
            '      return false;',
            '    }',
            '',
            ...lines.slice(continuePlayEnd)
        ];
        fs.writeFileSync(file, newLines.join('\n'));
        console.log('Fixed file.');
    } else console.log('badEnd not found');
} else console.log('badStart not found');
