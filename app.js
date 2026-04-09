const CONFIG = {
    gridSize: 5,
    bufferSize: 6,
    numSequences: 3,
    hexCodes: ["1C", "55", "7A", "BD", "E9", "FF"],
    minSeqLen: 2,
    maxSeqLen: 3,
    maxGraphNodes: 150 // Cap for better visual scaling and lag prevention
};

let gameState = {
    grid: [],
    sequences: [],
    buffer: [],
    bufferCoords: [],
    mode: 'first_row',
    currentRow: null,
    currentCol: null,
    matchedIndices: []
};

let network = null;

document.addEventListener("DOMContentLoaded", () => {
    initGame();
    document.getElementById("reset-btn").addEventListener("click", initGame);
    document.getElementById("solve-btn").addEventListener("click", runAI);
});

function initGame() {
    generateGrid();
    generateSequences();
    gameState.buffer = [];
    gameState.bufferCoords = [];
    gameState.mode = 'first_row';
    gameState.currentRow = null;
    gameState.currentCol = null;
    gameState.matchedIndices = [];

    document.getElementById('game-status').innerText = "";

    // Clear graph
    if (network) network.destroy();
    network = null;
    document.getElementById('graph-container').innerHTML = '';

    renderBuffer();
    renderSequences();
    renderGrid();
}

function getRandomHex() {
    return CONFIG.hexCodes[Math.floor(Math.random() * CONFIG.hexCodes.length)];
}

function generateGrid() {
    gameState.grid = [];
    for (let r = 0; r < CONFIG.gridSize; r++) {
        let row = [];
        for (let c = 0; c < CONFIG.gridSize; c++) {
            row.push(getRandomHex());
        }
        gameState.grid.push(row);
    }
}

function generateSequences() {
    gameState.sequences = [];
    for (let i = 0; i < CONFIG.numSequences; i++) {
        let len = Math.floor(Math.random() * (CONFIG.maxSeqLen - CONFIG.minSeqLen + 1)) + CONFIG.minSeqLen;
        let seq = [];
        for (let j = 0; j < len; j++) {
            seq.push(getRandomHex());
        }
        gameState.sequences.push(seq);
    }
}

function isValidMove(r, c) {
    if (gameState.buffer.length >= CONFIG.bufferSize) return false;
    for (let coord of gameState.bufferCoords) {
        if (coord.r === r && coord.c === c) return false;
    }
    if (gameState.mode === 'first_row') return r === 0;
    if (gameState.mode === 'col' && c === gameState.currentCol) return true;
    if (gameState.mode === 'row' && r === gameState.currentRow) return true;
    return false;
}

function handleCellClick(r, c) {
    if (!isValidMove(r, c)) return;

    gameState.buffer.push(gameState.grid[r][c]);
    gameState.bufferCoords.push({ r, c });
    gameState.currentRow = r;
    gameState.currentCol = c;

    if (gameState.mode === 'first_row') {
        gameState.mode = 'col';
    } else if (gameState.mode === 'col') {
        gameState.mode = 'row';
    } else {
        gameState.mode = 'col';
    }

    checkSequences();
    renderAll();

    if (gameState.buffer.length === CONFIG.bufferSize) {
        document.getElementById('game-status').innerText = "SYSTEM LOCKED - BUFFER FULL";
    }
}

function checkSequences() {
    let bufStr = gameState.buffer.join("-");
    for (let i = 0; i < gameState.sequences.length; i++) {
        if (!gameState.matchedIndices.includes(i)) {
            let seqStr = gameState.sequences[i].join("-");
            if (bufStr.includes(seqStr)) {
                gameState.matchedIndices.push(i);
            }
        }
    }
}

function renderAll() {
    renderGrid();
    renderBuffer();
    renderSequences();
}

function renderGrid() {
    const container = document.getElementById("grid-container");
    container.innerHTML = "";

    for (let r = 0; r < CONFIG.gridSize; r++) {
        for (let c = 0; c < CONFIG.gridSize; c++) {
            let cell = document.createElement("div");
            cell.className = "cell";
            cell.innerText = gameState.grid[r][c];

            let isSelected = gameState.bufferCoords.some(coord => coord.r === r && coord.c === c);

            if (isSelected) {
                cell.classList.add("selected");
            } else if (isValidMove(r, c) && gameState.buffer.length < CONFIG.bufferSize) {
                cell.classList.add("valid-move");
                cell.onclick = () => handleCellClick(r, c);
            }

            container.appendChild(cell);
        }
    }
}

function renderBuffer() {
    const container = document.getElementById("buffer-container");
    container.innerHTML = "";

    for (let i = 0; i < CONFIG.bufferSize; i++) {
        let slot = document.createElement("div");
        slot.className = "buffer-slot";
        slot.innerText = gameState.buffer[i] || "";
        container.appendChild(slot);
    }
}

function renderSequences() {
    const container = document.getElementById("sequences-container");
    container.innerHTML = "";

    gameState.sequences.forEach((seq, index) => {
        let div = document.createElement("div");
        div.className = "sequence";
        if (gameState.matchedIndices.includes(index)) {
            div.classList.add("matched");
        }
        seq.forEach(code => {
            let span = document.createElement("span");
            span.className = "seq-item";
            span.innerText = code;
            div.appendChild(span);
        });
        container.appendChild(div);
    });
}

// ==============
// AI SOLVER SYSTEM
// ==============

function runAI() {
    gameState.buffer = [];
    gameState.bufferCoords = [];
    gameState.mode = 'first_row';
    gameState.currentRow = null;
    gameState.currentCol = null;
    gameState.matchedIndices = [];

    if (network) network.destroy();

    const algo = document.querySelector('input[name="algorithm"]:checked').value;
    document.getElementById('game-status').innerText = `Computing using ${algo.toUpperCase()}...`;

    setTimeout(() => {
        let result = algo === 'dfs' ? solveDFS() : solveAStar();
        let bestPath = result.bestPath;

        drawGraph(result.nodes, result.edges, bestPath);

        if (bestPath.length > 0) {
            let i = 0;
            let interval = setInterval(() => {
                let move = bestPath[i];
                handleCellClick(move.r, move.c);
                i++;
                if (i >= bestPath.length) {
                    clearInterval(interval);
                    document.getElementById('game-status').innerText = "AI COMPLETE";
                }
            }, 300);
        } else {
            document.getElementById('game-status').innerText = "AI FOUND NO MORE MOVES";
            renderAll();
        }
    }, 50);
}

function getScore(buffer) {
    let bufStr = buffer.join("-");
    let score = 0;
    for (let seq of gameState.sequences) {
        let seqStr = seq.join("-");
        if (bufStr.includes(seqStr)) {
            score += seq.length; // rough heuristic score based on items
        }
    }
    return score;
}

// Create a unique hash for paths so Vis.js can have unique IDs
function makeId(path) {
    if (path.length === 0) return 'root';
    return path.map(p => `${p.r},${p.c}`).join("->");
}

function trackNode(nodes, edges, parentPath, currentPath, buffer, limitReachedObj, hScore = null) {
    if (limitReachedObj.val) return false;

    const id = makeId(currentPath);
    const parentId = makeId(parentPath);

    // Add Node
    let label = buffer[buffer.length - 1] || 'root';
    if (hScore !== null) label += `\nh=${hScore}`;

    nodes.push({
        id: id,
        label: label,
        level: currentPath.length
    });

    // Add Edge
    if (parentPath !== null) {
        edges.push({ from: parentId, to: id });
    }

    if (nodes.length >= CONFIG.maxGraphNodes) {
        limitReachedObj.val = true;
    }
    return true;
}

function solveDFS() {
    let bestScore = -1;
    let bestPath = [];
    let stack = [];
    let visualNodes = [];
    let visualEdges = [];
    let limitObj = { val: false };

    visualNodes.push({ id: 'root', label: 'START', level: 0 });

    let r = 0;
    for (let c = 0; c < CONFIG.gridSize; c++) {
        stack.push({ path: [{r, c}], buffer: [gameState.grid[r][c]], mode: 'col' });
        trackNode(visualNodes, visualEdges, [], [{r,c}], [gameState.grid[r][c]], limitObj);
    }

    let iterations = 0;
    while (stack.length > 0) {
        iterations++;
        if (iterations > 50000) break;

        let current = stack.pop();
        let lastMove = current.path[current.path.length - 1];
        let currentScore = getScore(current.buffer);

        if (currentScore > bestScore) {
            bestScore = currentScore;
            bestPath = [...current.path];
        }

        if (current.path.length === CONFIG.bufferSize) continue;

        let generator = (current.mode === 'col')
            ? Array.from({ length: CONFIG.gridSize }, (_, r) => ({ r, c: lastMove.c }))
            : Array.from({ length: CONFIG.gridSize }, (_, c) => ({ r: lastMove.r, c }));

        for (let next of generator) {
            if (!current.path.some(p => p.r === next.r && p.c === next.c)) {
                let newPath = [...current.path, next];
                let newBuffer = [...current.buffer, gameState.grid[next.r][next.c]];
                stack.push({
                    path: newPath,
                    buffer: newBuffer,
                    mode: current.mode === 'col' ? 'row' : 'col'
                });
                // Track for graph
                let isTracked = trackNode(visualNodes, visualEdges, current.path, newPath, newBuffer, limitObj);
            }
        }
    }

    return { bestPath, nodes: visualNodes, edges: visualEdges };
}

// A* Implementation 
// Heuristic: MAX theoretical score missing.
class PriorityQueue {
    constructor() { this.items = []; }
    enqueue(element, priority) {
        let contain = false;
        for (let i = 0; i < this.items.length; i++) {
            if (this.items[i].priority > priority) {
                this.items.splice(i, 0, { element, priority });
                contain = true;
                break;
            }
        }
        if (!contain) this.items.push({ element, priority });
    }
    dequeue() { return this.items.shift(); }
    isEmpty() { return this.items.length === 0; }
}

function solveAStar() {
    let bestScore = -1;
    let bestPath = [];
    let pq = new PriorityQueue();

    let visualNodes = [];
    let visualEdges = [];
    let limitObj = { val: false };

    visualNodes.push({ id: 'root', label: 'START', level: 0 });

    let maxPossibleScore = gameState.sequences.reduce((sum, seq) => sum + seq.length, 0);

    let r = 0;
    for (let c = 0; c < CONFIG.gridSize; c++) {
        let buffer = [gameState.grid[r][c]];
        let score = getScore(buffer);
        let g = 1; // 1 step taken
        let h = maxPossibleScore - score; // lower is better
        let f = g + h; 

        pq.enqueue({ path: [{r, c}], buffer: buffer, mode: 'col' }, f);
        trackNode(visualNodes, visualEdges, [], [{r,c}], buffer, limitObj, f);
    }

    let iterations = 0;
    while (!pq.isEmpty()) {
        iterations++;
        // Limit iterations stricter for A* as PQ insert takes linear time in simple arr implementation
        if (iterations > 10000) break;

        let node = pq.dequeue().element;
        let lastMove = node.path[node.path.length - 1];
        let currentScore = getScore(node.buffer);

        if (currentScore > bestScore) {
            bestScore = currentScore;
            bestPath = [...node.path];
            // If achieved max possible, stop
            if (bestScore === maxPossibleScore) break;
        }

        if (node.path.length === CONFIG.bufferSize) continue;

        let generator = (node.mode === 'col')
            ? Array.from({ length: CONFIG.gridSize }, (_, r) => ({ r, c: lastMove.c }))
            : Array.from({ length: CONFIG.gridSize }, (_, c) => ({ r: lastMove.r, c }));

        for (let next of generator) {
            if (!node.path.some(p => p.r === next.r && p.c === next.c)) {
                let newPath = [...node.path, next];
                let newBuffer = [...node.buffer, gameState.grid[next.r][next.c]];
                let score = getScore(newBuffer);

                let g = newPath.length; // Cost
                let h = maxPossibleScore - score; // Heuristic
                let f = g + h; // Final priority

                pq.enqueue({
                    path: newPath,
                    buffer: newBuffer,
                    mode: node.mode === 'col' ? 'row' : 'col'
                }, f);

                trackNode(visualNodes, visualEdges, node.path, newPath, newBuffer, limitObj, f);
            }
        }
    }

    return { bestPath, nodes: visualNodes, edges: visualEdges };
}

function drawGraph(rawNodes, rawEdges, bestPath) {
    const container = document.getElementById('graph-container');

    // Highlight best path
    let bestIds = ['root'];
    for (let i = 1; i <= bestPath.length; i++) {
        bestIds.push(makeId(bestPath.slice(0, i)));
    }

    // Force add best path nodes and edges if missing from graph 
    for (let i = 1; i <= bestPath.length; i++) {
        let pathSlice = bestPath.slice(0, i);
        let currentId = makeId(pathSlice);
        let parentId = i === 1 ? 'root' : makeId(bestPath.slice(0, i - 1));
        
        let nodeExists = rawNodes.some(n => n.id === currentId);
        if (!nodeExists) {
            let buffer = pathSlice.map(p => gameState.grid[p.r][p.c]);
            rawNodes.push({
                id: currentId,
                label: buffer[buffer.length - 1],
                level: i
            });
        }
        
        let edgeExists = rawEdges.some(e => e.from === parentId && e.to === currentId);
        if (!edgeExists) {
            rawEdges.push({ from: parentId, to: currentId });
        }
    }

    let nodesData = rawNodes.map(n => {
        if (bestIds.includes(n.id)) {
            return { ...n, color: { background: '#22c55e', border: '#22c55e', highlight: { background: '#22c55e', border: '#22c55e' } }, font: {color: '#000', size: 18, bold: true}, borderWidth: 3 };
        }
        return { ...n, color: { background: '#1f2937', border: '#374151', highlight: { background: '#374151', border: '#e5e7eb' } } };
    });

    let edgesData = rawEdges.map(e => {
        let fromIdx = bestIds.indexOf(e.from);
        let toIdx = bestIds.indexOf(e.to);
        if (fromIdx !== -1 && toIdx !== -1 && toIdx === fromIdx + 1) {
            return { ...e, color: { color: '#22c55e', highlight: '#22c55e' }, width: 3 };
        }
        return e;
    });

    let data = {
        nodes: new vis.DataSet(nodesData),
        edges: new vis.DataSet(edgesData)
    };

    let options = {
        interaction: {
            navigationButtons: true,
            keyboard: true,
            hover: true
        },
        layout: {
            hierarchical: {
                direction: 'UD',
                sortMethod: 'directed',
                nodeSpacing: 180,
                levelSeparation: 130
            }
        },
        physics: false, // Turn off physics for faster hierarchical rendering
        edges: {
            arrows: 'to',
            color: { color: '#374151', highlight: '#9ca3af' },
            width: 1.5
        },
        nodes: {
            shape: 'box',
            margin: 10,
            borderWidth: 2,
            shadow: {
                color: 'rgba(0,0,0,0.5)',
                size: 5
            },
            font: {
                face: '"JetBrains Mono", monospace',
                color: '#e5e7eb',
                size: 16,
                bold: true
            }
        }
    };

    network = new vis.Network(container, data, options);
}
