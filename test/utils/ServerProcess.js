/*
Author: Ing. Luca Gian Scaringella
GitHub: LucaCode
Copyright(c) Ing. Luca Gian Scaringella

A ziron server in a process of its own (arguments: port, ping interval),
so that a test can stop it (SIGSTOP) while its clients go on. It tells "listening" when it listens.
 */

const {Server} = require('ziron-worker');

const server = new Server({port: Number(process.argv[2]), pingInterval: Number(process.argv[3]), logLevel: 0});
server.listen().then(() => process.send('listening'));
