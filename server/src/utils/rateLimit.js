import { isIP } from "node:net";

export function apiRateLimit({ limit = 120, windowMs = 60_000, maxClients = 4096, now = Date.now } = {}) {
    const clients = new Map();
    let nextCleanup = 0;

    return (req, res, next) => {
        if (req.method === "OPTIONS") return next();
        const time = now();
        if (time >= nextCleanup) {
            for (const [ip, client] of clients) {
                if (client.resetAt <= time) clients.delete(ip);
            }
            nextCleanup = time + windowMs;
        }

        // Vercel overwrites this header at ingress. Other deployments use the socket.
        const forwarded = process.env.VERCEL === "1" ? req.get("x-vercel-forwarded-for") : "";
        const ip = isIP(forwarded || "") ? forwarded : req.socket.remoteAddress || "unknown";
        let client = clients.get(ip);
        if (!client || client.resetAt <= time) {
            if (!client && clients.size >= maxClients) {
                return res.set("Retry-After", String(Math.ceil(windowMs / 1000)))
                    .status(429).json({ error: "Weather service is busy. Try again shortly." });
            }
            client = { count: 0, resetAt: time + windowMs };
            clients.set(ip, client);
        }

        if (client.count >= limit) {
            return res.set("Retry-After", String(Math.ceil((client.resetAt - time) / 1000)))
                .status(429).json({ error: "Too many requests. Try again shortly." });
        }
        client.count += 1;
        next();
    };
}
