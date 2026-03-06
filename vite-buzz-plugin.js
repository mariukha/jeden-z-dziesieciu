// Vite plugin: in-memory buzz API for mobile buzzer system
export default function buzzPlugin() {
    // In-memory state
    let buzzState = {
        buzzedTeam: null,       // team index that buzzed (null = nobody)
        lockedTeams: [],        // teams that gave wrong answers this round
        active: false,          // whether buzzer is accepting input
        teams: [],              // team names (synced from game)
        round: 0,               // current round number
        roundType: '',           // 'auto', 'standard', 'accelerated'
        gameActive: false,       // whether a game is in progress
        timestamp: 0,           // when the buzz happened
    };

    // Game state for audience sync
    let gameState = null;

    return {
        name: 'buzz-api',
        configureServer(server) {
            // ═══ GAME STATE SYNC for audience ═══
            server.middlewares.use('/api/game-state', (req, res, next) => {
                res.setHeader('Access-Control-Allow-Origin', '*');
                res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, OPTIONS');
                res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

                if (req.method === 'OPTIONS') {
                    res.statusCode = 204;
                    res.end();
                    return;
                }

                // GET — audience polls this
                if (req.method === 'GET') {
                    res.setHeader('Content-Type', 'application/json');
                    res.end(gameState ? JSON.stringify(gameState) : '{}');
                    return;
                }

                // PUT — admin pushes state here
                if (req.method === 'PUT') {
                    let body = '';
                    req.on('data', chunk => body += chunk);
                    req.on('end', () => {
                        try {
                            gameState = JSON.parse(body);
                            res.setHeader('Content-Type', 'application/json');
                            res.end('{"ok":true}');
                        } catch {
                            res.statusCode = 400;
                            res.end('{"error":"bad json"}');
                        }
                    });
                    return;
                }

                next();
            });
            // GET /api/buzz — poll current state
            server.middlewares.use('/api/buzz', (req, res, next) => {
                if (req.method === 'GET') {
                    res.setHeader('Content-Type', 'application/json');
                    res.setHeader('Access-Control-Allow-Origin', '*');
                    res.end(JSON.stringify(buzzState));
                    return;
                }

                // POST /api/buzz — team buzzes in
                if (req.method === 'POST') {
                    let body = '';
                    req.on('data', chunk => body += chunk);
                    req.on('end', () => {
                        try {
                            const { teamIndex } = JSON.parse(body);
                            if (
                                buzzState.active &&
                                buzzState.buzzedTeam === null &&
                                !buzzState.lockedTeams.includes(teamIndex)
                            ) {
                                buzzState.buzzedTeam = teamIndex;
                                buzzState.timestamp = Date.now();
                            }
                            res.setHeader('Content-Type', 'application/json');
                            res.setHeader('Access-Control-Allow-Origin', '*');
                            res.end(JSON.stringify(buzzState));
                        } catch {
                            res.statusCode = 400;
                            res.end('{}');
                        }
                    });
                    return;
                }

                next();
            });

            // POST /api/buzz-control — admin controls
            server.middlewares.use('/api/buzz-control', (req, res, next) => {
                if (req.method === 'OPTIONS') {
                    res.setHeader('Access-Control-Allow-Origin', '*');
                    res.setHeader('Access-Control-Allow-Methods', 'POST');
                    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
                    res.statusCode = 204;
                    res.end();
                    return;
                }

                if (req.method !== 'POST') { next(); return; }
                let body = '';
                req.on('data', chunk => body += chunk);
                req.on('end', () => {
                    try {
                        const cmd = JSON.parse(body);

                        switch (cmd.action) {
                            case 'activate':
                                buzzState.active = true;
                                buzzState.buzzedTeam = null;
                                buzzState.lockedTeams = cmd.lockedTeams || [];
                                buzzState.teams = cmd.teams || buzzState.teams;
                                buzzState.round = cmd.round || buzzState.round;
                                buzzState.roundType = cmd.roundType || buzzState.roundType;
                                buzzState.gameActive = true;
                                break;
                            case 'deactivate':
                                buzzState.active = false;
                                buzzState.buzzedTeam = null;
                                break;
                            case 'wrong':
                                // Lock this team, clear buzz, keep inactive until admin presses Start
                                if (buzzState.buzzedTeam !== null) {
                                    buzzState.lockedTeams.push(buzzState.buzzedTeam);
                                }
                                buzzState.buzzedTeam = null;
                                buzzState.active = false;
                                break;
                            case 'correct':
                                buzzState.active = false;
                                break;
                            case 'new-round':
                                // Reset for new round but keep team names
                                buzzState.buzzedTeam = null;
                                buzzState.lockedTeams = [];
                                buzzState.active = false;
                                buzzState.round = cmd.round || 0;
                                buzzState.roundType = cmd.roundType || '';
                                buzzState.teams = cmd.teams || buzzState.teams;
                                buzzState.gameActive = true;
                                break;
                            case 'reset':
                                buzzState = {
                                    buzzedTeam: null,
                                    lockedTeams: [],
                                    active: false,
                                    teams: cmd.teams || [],
                                    round: 0,
                                    roundType: '',
                                    gameActive: false,
                                    timestamp: 0,
                                };
                                break;
                        }

                        res.setHeader('Content-Type', 'application/json');
                        res.setHeader('Access-Control-Allow-Origin', '*');
                        res.end(JSON.stringify(buzzState));
                    } catch {
                        res.statusCode = 400;
                        res.end('{}');
                    }
                });
            });
        },
        configurePreviewServer(server) {
            // Re-use the exact same middlewares for preview mode
            server.middlewares.use('/api/game-state', (req, res, next) => {
                res.setHeader('Access-Control-Allow-Origin', '*');
                res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, OPTIONS');
                res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

                if (req.method === 'OPTIONS') {
                    res.statusCode = 204;
                    res.end();
                    return;
                }

                if (req.method === 'GET') {
                    res.setHeader('Content-Type', 'application/json');
                    res.end(gameState ? JSON.stringify(gameState) : '{}');
                    return;
                }

                if (req.method === 'PUT') {
                    let body = '';
                    req.on('data', chunk => body += chunk);
                    req.on('end', () => {
                        try {
                            gameState = JSON.parse(body);
                            res.setHeader('Content-Type', 'application/json');
                            res.end('{"ok":true}');
                        } catch {
                            res.statusCode = 400;
                            res.end('{"error":"bad json"}');
                        }
                    });
                    return;
                }
                next();
            });

            server.middlewares.use('/api/buzz', (req, res, next) => {
                if (req.method === 'GET') {
                    res.setHeader('Content-Type', 'application/json');
                    res.setHeader('Access-Control-Allow-Origin', '*');
                    res.end(JSON.stringify(buzzState));
                    return;
                }

                if (req.method === 'POST') {
                    let body = '';
                    req.on('data', chunk => body += chunk);
                    req.on('end', () => {
                        try {
                            const { teamIndex } = JSON.parse(body);
                            if (buzzState.active && buzzState.buzzedTeam === null && !buzzState.lockedTeams.includes(teamIndex)) {
                                buzzState.buzzedTeam = teamIndex;
                                buzzState.timestamp = Date.now();
                            }
                            res.setHeader('Content-Type', 'application/json');
                            res.setHeader('Access-Control-Allow-Origin', '*');
                            res.end(JSON.stringify(buzzState));
                        } catch {
                            res.statusCode = 400;
                            res.end('{}');
                        }
                    });
                    return;
                }
                next();
            });

            server.middlewares.use('/api/buzz-control', (req, res, next) => {
                if (req.method === 'OPTIONS') {
                    res.setHeader('Access-Control-Allow-Origin', '*');
                    res.setHeader('Access-Control-Allow-Methods', 'POST');
                    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
                    res.statusCode = 204;
                    res.end();
                    return;
                }

                if (req.method !== 'POST') { next(); return; }
                let body = '';
                req.on('data', chunk => body += chunk);
                req.on('end', () => {
                    try {
                        const cmd = JSON.parse(body);
                        switch (cmd.action) {
                            case 'activate':
                                buzzState.active = true;
                                buzzState.buzzedTeam = null;
                                buzzState.lockedTeams = cmd.lockedTeams || [];
                                buzzState.teams = cmd.teams || buzzState.teams;
                                buzzState.round = cmd.round || buzzState.round;
                                buzzState.roundType = cmd.roundType || buzzState.roundType;
                                buzzState.gameActive = true;
                                break;
                            case 'deactivate':
                                buzzState.active = false;
                                buzzState.buzzedTeam = null;
                                break;
                            case 'wrong':
                                if (buzzState.buzzedTeam !== null) {
                                    buzzState.lockedTeams.push(buzzState.buzzedTeam);
                                }
                                buzzState.buzzedTeam = null;
                                buzzState.active = false;
                                break;
                            case 'correct':
                                buzzState.active = false;
                                break;
                            case 'new-round':
                                buzzState.buzzedTeam = null;
                                buzzState.lockedTeams = [];
                                buzzState.active = false;
                                buzzState.round = cmd.round || 0;
                                buzzState.roundType = cmd.roundType || '';
                                buzzState.teams = cmd.teams || buzzState.teams;
                                buzzState.gameActive = true;
                                break;
                            case 'reset':
                                buzzState = {
                                    buzzedTeam: null,
                                    lockedTeams: [],
                                    active: false,
                                    teams: cmd.teams || [],
                                    round: 0,
                                    roundType: '',
                                    gameActive: false,
                                    timestamp: 0,
                                };
                                break;
                        }
                        res.setHeader('Content-Type', 'application/json');
                        res.setHeader('Access-Control-Allow-Origin', '*');
                        res.end(JSON.stringify(buzzState));
                    } catch {
                        res.statusCode = 400;
                        res.end('{}');
                    }
                });
            });
        },
    };
}
