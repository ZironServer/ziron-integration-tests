/*
Author: Ing. Luca Gian Scaringella
GitHub: LucaCode
Copyright(c) Ing. Luca Gian Scaringella
 */

import {ChildProcess, fork} from "child_process";
import {Socket} from "ziron-client";
import {waitMs} from "./utils/Wait";

jest.setTimeout(40000);

describe('Ping tests', () => {

    const PORT = 3070;
    //the default of ziron-server: it pings every 8 s and drops a client
    //that sent nothing for two intervals (the idleTimeout of uWS)
    const PING_INTERVAL = 8000;
    let server: ChildProcess;

    beforeAll(async () => {
        server = fork(require.resolve('./utils/ServerProcess.js'), [String(PORT), String(PING_INTERVAL)]);
        await new Promise((resolve, reject) => {
            server.once('message', resolve);
            server.once('exit', code => reject(new Error(`The server process exited with ${code}.`)));
        });
    });
    afterAll(() => {server.kill('SIGKILL');});

    it("Should keep the connection to a server that stands for 5 s by default and drop it with a small pingTimeoutMultiplier.", async () => {
        const lenient = new Socket({hostname: 'localhost', port: PORT, autoReconnect: {active: false}});
        //the tolerance before 9.15.0: one interval and 2 s (10 s)
        const strict = new Socket({hostname: 'localhost', port: PORT, autoReconnect: {active: false},
            pingTimeoutMultiplier: 1.25});
        try {
            await Promise.all([lenient.connect(), strict.connect()]);
            const lenientDisconnect = jest.fn(), strictDisconnect = jest.fn();
            lenient.on('disconnect', lenientDisconnect);
            strict.on('disconnect', strictDisconnect);

            //a ping renews the wall-clock deadline of the client
            const pingDeadline = () => (lenient as any)._pingDeadline as number;
            const connectDeadline = pingDeadline();
            while(pingDeadline() === connectDeadline) await waitMs(5);
            const lastPing = Date.now(), lastDeadline = pingDeadline();

            //the server stands for 5 s just before its next ping, the ping comes 12.5 s after the last one
            await waitMs(PING_INTERVAL - 500);
            server.kill('SIGSTOP');
            await waitMs(5000);
            server.kill('SIGCONT');
            while(pingDeadline() === lastDeadline && Date.now() - lastPing < 15000) await waitMs(5);
            const latePing = Date.now();
            await waitMs(1500);

            expect(lenientDisconnect).not.toHaveBeenCalled();
            expect(latePing - lastPing).toBeGreaterThanOrEqual(12000);
            expect(latePing - lastPing).toBeLessThan(14000);
            expect(lenient.isConnected()).toBe(true);
            expect(strictDisconnect).toHaveBeenCalledWith(4000,expect.anything());
            expect(strict.isConnected()).toBe(false);
        }
        finally {
            lenient.disconnect();
            strict.disconnect();
        }
    });
});
