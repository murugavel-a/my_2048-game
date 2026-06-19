const fs = require('fs');

function fixSyntax() {
    let lines = fs.readFileSync('f:/2048 gaming/game.js', 'utf8').split('\n');

    let idx = lines.findIndex(l => l.includes('// ===================== GAME CLASS ====================='));
    if (idx !== -1) {
        // look backwards for the extra }
        let count = 0;
        let lastBraceIdx = -1;
        for (let i = idx - 1; i > idx - 10; i--) {
            if (lines[i].trim() === '}') {
                count++;
                if (count === 5) {
                    lastBraceIdx = i; // the 5th closing brace before the Game Class! Wait, originally it had 4 closing braces
                }
            }
        }
        
        // Count how many braces are actually there
        let braces = [];
        for (let i = idx - 6; i < idx; i++) {
            if (lines[i].trim() === '}') braces.push(i);
        }

        if (braces.length === 5) {
            lines.splice(braces[0], 1); // remove the first extra }
            fs.writeFileSync('f:/2048 gaming/game.js', lines.join('\n'));
            console.log('Fixed extra brace by splicing!');
        } else {
            console.log('Found ' + braces.length + ' braces instead of 5.');
        }
    }
}

fixSyntax();
