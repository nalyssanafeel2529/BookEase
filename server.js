
const http = require("http");
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");

const PORT = process.env.PORT || 3000;
const folder = __dirname;

const pool = process.env.DATABASE_URL
    ? new Pool({
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false }
    })
    : null;

let databaseReady = false;

const types = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".ico": "image/x-icon",
    ".json": "application/json; charset=utf-8",
    ".webmanifest": "application/manifest+json"
};

function sendJson(res, status, data) {
    res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8"
    });
    res.end(JSON.stringify(data));
}

function readBody(req) {
    return new Promise((resolve, reject) => {
        let body = "";

        req.on("data", chunk => {
            body += chunk;

            if (body.length > 1000000) {
                reject(new Error("Request too large"));
                req.destroy();
            }
        });

        req.on("end", () => {
            try {
                resolve(JSON.parse(body || "{}"));
            } catch {
                reject(new Error("Invalid JSON"));
            }
        });

        req.on("error", reject);
    });
}

async function handleApi(req, res, pathname) {
    if (!databaseReady || !pool) {
        sendJson(res, 503, {
            error: "The database is not connected yet."
        });
        return;
    }

    if (req.method === "GET" && pathname === "/api/bookings") {
        const result = await pool.query(`
            SELECT
                id,
                name,
                email,
                service,
                TO_CHAR(appointment_date, 'YYYY-MM-DD') AS date,
                TO_CHAR(appointment_time, 'HH24:MI') AS time,
                notes,
                payment,
                status
            FROM bookings
            ORDER BY created_at DESC
        `);

        sendJson(res, 200, result.rows);
        return;
    }

    if (req.method === "POST" && pathname === "/api/bookings") {
        const booking = await readBody(req);

        const requiredFields = [
            "name",
            "email",
            "service",
            "date",
            "time",
            "payment"
        ];

        for (const field of requiredFields) {
            if (!booking[field] || !String(booking[field]).trim()) {
                sendJson(res, 400, {
                    error: "Please provide all required booking details."
                });
                return;
            }
        }

        if (!/^\d{4}-\d{2}-\d{2}$/.test(booking.date) ||
            !/^\d{2}:\d{2}$/.test(booking.time)) {
            sendJson(res, 400, {
                error: "Invalid appointment date or time."
            });
            return;
        }

        const result = await pool.query(
            `INSERT INTO bookings
                (name, email, service, appointment_date, appointment_time, notes, payment, status)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
             RETURNING
                id,
                name,
                email,
                service,
                TO_CHAR(appointment_date, 'YYYY-MM-DD') AS date,
                TO_CHAR(appointment_time, 'HH24:MI') AS time,
                notes,
                payment,
                status`,
            [
                String(booking.name).trim(),
                String(booking.email).trim(),
                String(booking.service).trim(),
                booking.date,
                booking.time,
                booking.notes || "",
                String(booking.payment),
                "Confirmed"
            ]
        );

        sendJson(res, 201, result.rows[0]);
        return;
    }

    const deleteMatch = pathname.match(/^\/api\/bookings\/(\d+)$/);

    if (req.method === "DELETE" && deleteMatch) {
        const result = await pool.query(
            "DELETE FROM bookings WHERE id = $1 RETURNING id",
            [deleteMatch[1]]
        );

        if (result.rowCount === 0) {
            sendJson(res, 404, {
                error: "Booking not found."
            });
            return;
        }

        sendJson(res, 200, {
            message: "Booking cancelled successfully."
        });
        return;
    }

    sendJson(res, 404, {
        error: "API endpoint not found."
    });
}

const server = http.createServer(async (req, res) => {
    let pathname;

    try {
        pathname = decodeURIComponent(
            new URL(req.url, "http://localhost").pathname
        );
    } catch {
        res.writeHead(400);
        res.end("Invalid request");
        return;
    }

    if (pathname.startsWith("/api/")) {
        try {
            await handleApi(req, res, pathname);
        } catch (error) {
            console.error("API error:", error.message);

            if (!res.headersSent) {
                sendJson(res, 500, {
                    error: "Something went wrong. Please try again."
                });
            }
        }
        return;
    }

    const relativePath = pathname === "/"
        ? "index.html"
        : pathname.replace(/^\/+/, "");

    const filePath = path.resolve(folder, relativePath);

    if (filePath !== folder && !filePath.startsWith(folder + path.sep)) {
        res.writeHead(403);
        res.end("Forbidden");
        return;
    }

    fs.readFile(filePath, (error, content) => {
        if (error) {
            res.writeHead(404);
            res.end("File not found");
            return;
        }

        const extension = path.extname(filePath);

        res.writeHead(200, {
            "Content-Type": types[extension] || "application/octet-stream"
        });

        res.end(content);
    });
});

async function startServer() {
    if (!pool) {
        console.error("DATABASE_URL is not configured.");
    } else {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS bookings (
                id BIGSERIAL PRIMARY KEY,
                name TEXT NOT NULL,
                email TEXT NOT NULL,
                service TEXT NOT NULL,
                appointment_date DATE NOT NULL,
                appointment_time TIME NOT NULL,
                notes TEXT DEFAULT '',
                payment TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'Confirmed',
                created_at TIMESTAMPTZ DEFAULT NOW()
            )
        `);

        databaseReady = true;
        console.log("PostgreSQL database connected successfully.");
    }

    server.listen(PORT, "0.0.0.0", () => {
        console.log(`BookEase running on port ${PORT}`);
    });
}

startServer().catch(error => {
    console.error("Unable to start BookEase:", error.message);
    process.exit(1);
});
