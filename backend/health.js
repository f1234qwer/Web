const http = require("node:http");

const PORT = process.env.PORT || 3000;

const server = http.createServer((req, res) => {
  res.setHeader(
    "Content-Type",
    "application/json; charset=utf-8"
  );

  if (req.method === "GET" && req.url === "/api/health") {
    res.writeHead(200);
    res.end(JSON.stringify({ ok: true }));
    return;
  }

  res.writeHead(404);
  res.end(
    JSON.stringify({
      error: {
        code: "NOT_FOUND",
        message: "요청한 경로가 없습니다."
      }
    })
  );
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Health server running on port ${PORT}`);
});