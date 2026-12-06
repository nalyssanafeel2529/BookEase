
const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 3000;
const folder = __dirname;

const types = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".ico": "image/x-icon"
};

const server = http.createServer((req, res) => {
    let requestedPath;

    try {
        requestedPath = decodeURIComponent(
            new URL(req.url, "http://localhost").pathname
        );
    } catch {
        res.writeHead(400);
        res.end("Invalid request");
        return;
    }

    const relativePath = requestedPath === "/"
        ? "index.html"
        : requestedPath.replace(/^\/+/, "");

    const filePath = path.resolve(folder, relativePath);

    if (filePath !== folder && !filePath.startsWith(folder + path.sep)) {
        res.writeHead(403);
        res.end("Forbidden");
        return;
    }

    fs.readFile(filePath, (error, content) => {
        if (error) {
            console.log("Missing file:", filePath);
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

server.listen(PORT, "0.0.0.0", () => {
    console.log(`BookEase running on port ${PORT}`);
});
