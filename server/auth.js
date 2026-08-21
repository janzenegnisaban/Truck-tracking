const db = require("./db");

/**
 * Middleware: require a valid Bearer token.
 * Attaches req.session = { token, userId, companyId } on success.
 */
function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return res.status(401).json({ error: "Not signed in" });

  const row = db
    .prepare(`
      SELECT s.token, s.user_id, u.company_id
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token = ?
    `)
    .get(token);

  if (!row) return res.status(401).json({ error: "Session expired. Please log in again." });

  req.session = { token: row.token, userId: row.user_id, companyId: row.company_id };
  next();
}

module.exports = { requireAuth };
