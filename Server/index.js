import express from "express";
import cors from "cors";
import { evaluate, format } from "mathjs";

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

let history = [];

const ALLOWED_IDENTIFIERS = new Set([
  "sin",
  "cos",
  "tan",
  "asin",
  "acos",
  "atan",
  "sinh",
  "cosh",
  "tanh",
  "log",
  "ln",
  "sqrt",
  "cbrt",
  "abs",
  "exp",
  "pi",
  "e",
  "Ans",
  "mod",
]);

function normalizeExpression(expr) {
  return (
    expr
      .replace(/×/g, "*")
      .replace(/÷/g, "/")
      .replace(/−/g, "-")
      .replace(/π/g, "pi")
      .replace(/√\(/g, "sqrt(")
      .replace(/∛\(/g, "cbrt(")
      // Convert percentage syntax like "50%" or "(20+30)%" to "(50/100)"
      .replace(/(\d+(?:\.\d+)?|\))%(?![\d(])/g, "($1/100)")
  );
}

function buildScope(angleMode, lastAnswer) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const toDeg = (rad) => (rad * 180) / Math.PI;

  const baseScope = {
    Ans:
      typeof lastAnswer === "number" && Number.isFinite(lastAnswer)
        ? lastAnswer
        : 0,
    pi: Math.PI,
    e: Math.E,
    ln: (x) => {
      if (x <= 0) throw new Error("Domain error: ln requires positive input");
      return Math.log(x);
    },
    log: (x) => {
      if (x <= 0) throw new Error("Domain error: log requires positive input");
      return Math.log10(x);
    },
    sqrt: (x) => {
      if (x < 0)
        throw new Error("Domain error: sqrt requires non-negative input");
      return Math.sqrt(x);
    },
    cbrt: (x) => Math.cbrt(x),
    abs: (x) => Math.abs(x),
    exp: (x) => Math.exp(x),
  };

  if (angleMode === "DEG") {
    return {
      ...baseScope,
      sin: (x) => {
        if (((x % 180) + 180) % 180 === 0) return 0;
        return Math.sin(toRad(x));
      },
      cos: (x) => {
        if ((((x - 90) % 180) + 180) % 180 === 0) return 0;
        return Math.cos(toRad(x));
      },
      tan: (x) => {
        if ((((x - 90) % 180) + 180) % 180 === 0) {
          throw new Error("Undefined (tan at 90° + 180°k)");
        }
        if (((x % 180) + 180) % 180 === 0) return 0;
        return Math.tan(toRad(x));
      },
      asin: (x) => {
        if (x < -1 || x > 1)
          throw new Error("Domain error: asin input must be in [-1, 1]");
        return toDeg(Math.asin(x));
      },
      acos: (x) => {
        if (x < -1 || x > 1)
          throw new Error("Domain error: acos input must be in [-1, 1]");
        return toDeg(Math.acos(x));
      },
      atan: (x) => toDeg(Math.atan(x)),
    };
  }

  return {
    ...baseScope,
    sin: (x) => Math.sin(x),
    cos: (x) => Math.cos(x),
    tan: (x) => Math.tan(x),
    asin: (x) => {
      if (x < -1 || x > 1)
        throw new Error("Domain error: asin input must be in [-1, 1]");
      return Math.asin(x);
    },
    acos: (x) => {
      if (x < -1 || x > 1)
        throw new Error("Domain error: acos input must be in [-1, 1]");
      return Math.acos(x);
    },
    atan: (x) => Math.atan(x),
  };
}

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.get("/api/history", (_req, res) => {
  res.json({ history });
});

app.delete("/api/history", (_req, res) => {
  history = [];
  res.json({ history });
});

app.post("/api/calculate", (req, res) => {
  const { expression, angleMode = "DEG", lastAnswer = 0 } = req.body || {};

  if (typeof expression !== "string" || !expression.trim()) {
    return res.status(400).json({ error: "Expression cannot be empty." });
  }
  if (expression.length > 200) {
    return res
      .status(400)
      .json({ error: "Expression is too long (max 200 characters)." });
  }

  try {
    const normalized = normalizeExpression(expression.trim());

    // Validate identifiers against allowlist
    const identifiers = normalized.match(/[a-zA-Z_]+/g) || [];
    for (const id of identifiers) {
      if (!ALLOWED_IDENTIFIERS.has(id)) {
        return res
          .status(400)
          .json({ error: `Unsupported function or symbol: "${id}"` });
      }
    }

    const scope = buildScope(angleMode === "RAD" ? "RAD" : "DEG", lastAnswer);
    const rawResult = evaluate(normalized, scope);

    if (typeof rawResult !== "number" || !Number.isFinite(rawResult)) {
      return res
        .status(400)
        .json({ error: "Math error (undefined or non-real result)." });
    }

    const formatted = format(rawResult, { precision: 12 });
    const result = Number(formatted);

    const entry = {
      id: Date.now(),
      expression: expression.trim(),
      result,
      formatted,
      angleMode: angleMode === "RAD" ? "RAD" : "DEG",
    };

    history = [entry, ...history].slice(0, 50);

    return res.json({ result, formatted, entry, history });
  } catch (err) {
    return res.status(400).json({
      error:
        err instanceof Error ? err.message : "Invalid mathematical expression.",
    });
  }
});

app.listen(PORT, () => {
  console.log(`Calculator API running at http://localhost:${PORT}`);
  //console.log(
   // `Calculator API running at https://scientific-calculator-three-dun.vercel.app`,
  //);
});
