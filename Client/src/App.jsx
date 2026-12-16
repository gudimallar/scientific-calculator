import { useEffect, useState, useCallback } from "react";

//const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";
//const API_BASE =
//import.meta.env.VITE_API_URL ||
//"https://scientific-calculator-three-dun.vercel.app";

const API_BASE =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV ? "http://localhost:5000" : "");

const SCIENTIFIC_BUTTONS = [
  { label: "sin", insert: "sin(" },
  { label: "cos", insert: "cos(" },
  { label: "tan", insert: "tan(" },
  { label: "log", insert: "log(" },
  { label: "ln", insert: "ln(" },

  { label: "sin⁻¹", insert: "asin(" },
  { label: "cos⁻¹", insert: "acos(" },
  { label: "tan⁻¹", insert: "atan(" },
  { label: "10ˣ", insert: "10^(" },
  { label: "eˣ", insert: "exp(" },

  { label: "x²", insert: "^2" },
  { label: "xʸ", insert: "^" },
  { label: "√", insert: "√(" },
  { label: "∛", insert: "∛(" },
  { label: "n!", insert: "!" },

  { label: "π", insert: "π" },
  { label: "e", insert: "e" },
  { label: "|x|", insert: "abs(" },
  { label: "mod", insert: " mod " },
  { label: "Ans", insert: "Ans" },
];

const STANDARD_BUTTONS = [
  { label: "(", insert: "(", type: "op" },
  { label: ")", insert: ")", type: "op" },
  { label: "%", insert: "%", type: "op" },
  { label: "÷", insert: "÷", type: "op" },

  { label: "7", insert: "7", type: "num" },
  { label: "8", insert: "8", type: "num" },
  { label: "9", insert: "9", type: "num" },
  { label: "×", insert: "×", type: "op" },

  { label: "4", insert: "4", type: "num" },
  { label: "5", insert: "5", type: "num" },
  { label: "6", insert: "6", type: "num" },
  { label: "−", insert: "−", type: "op" },

  { label: "1", insert: "1", type: "num" },
  { label: "2", insert: "2", type: "num" },
  { label: "3", insert: "3", type: "num" },
  { label: "+", insert: "+", type: "op" },

  { label: "±", action: "negate", type: "op" },
  { label: "0", insert: "0", type: "num" },
  { label: ".", insert: ".", type: "num" },
  { label: "=", action: "evaluate", type: "equals" },
];

export default function App() {
  const [expression, setExpression] = useState("");
  const [prevExpression, setPrevExpression] = useState("");
  const [lastAnswer, setLastAnswer] = useState(0);
  const [angleMode, setAngleMode] = useState("DEG");
  const [memory, setMemory] = useState(0);
  const [history, setHistory] = useState([]);
  const [error, setError] = useState("");
  const [justEvaluated, setJustEvaluated] = useState(false);
  const [serverOnline, setServerOnline] = useState(false);

  useEffect(() => {
    const loadInitial = async () => {
      try {
        const [healthRes, histRes] = await Promise.all([
          fetch(`${API_BASE}/api/health`),
          fetch(`${API_BASE}/api/history`),
        ]);
        if (healthRes.ok) setServerOnline(true);
        if (histRes.ok) {
          const data = await histRes.json();
          setHistory(data.history || []);
        }
      } catch {
        setServerOnline(false);
      }
    };
    loadInitial();
  }, []);

  const handleInsert = useCallback(
    (token) => {
      setError("");
      const isBinaryOp = ["+", "−", "×", "÷", "^", " mod ", "!", "%"].includes(
        token,
      );

      setExpression((prev) => {
        if (justEvaluated) {
          setJustEvaluated(false);
          return isBinaryOp ? prev + token : token;
        }
        return prev + token;
      });
    },
    [justEvaluated],
  );

  const handleClear = useCallback(() => {
    setExpression("");
    setPrevExpression("");
    setError("");
    setJustEvaluated(false);
  }, []);

  const handleBackspace = useCallback(() => {
    setError("");
    setJustEvaluated(false);
    setExpression((prev) => prev.slice(0, -1));
  }, []);

  const handleNegate = useCallback(() => {
    setError("");
    setExpression((prev) => {
      if (!prev) return "-";
      if (prev.startsWith("-(") && prev.endsWith(")")) {
        return prev.slice(2, -1);
      }
      return `-(${prev})`;
    });
  }, []);

  const handleEvaluate = useCallback(async () => {
    if (!expression.trim()) return;
    setError("");

    try {
      const res = await fetch(`${API_BASE}/api/calculate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expression, angleMode, lastAnswer }),
      });

      const data = await res.json();
      setServerOnline(true);

      if (!res.ok) {
        setError(data.error || "Calculation error");
        return;
      }

      setPrevExpression(`${expression} =`);
      setExpression(String(data.formatted));
      setLastAnswer(data.result);
      setHistory(data.history || []);
      setJustEvaluated(true);
    } catch {
      setServerOnline(false);
      setError("Cannot reach Node.js backend at " + API_BASE);
    }
  }, [expression, angleMode, lastAnswer]);

  const handleClearHistory = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/history`, { method: "DELETE" });
      if (res.ok) setHistory([]);
    } catch {
      setError("Failed to clear history");
    }
  };

  // Keyboard support
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === "Enter" || e.key === "=") {
        e.preventDefault();
        handleEvaluate();
      } else if (e.key === "Backspace") {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === "Escape") {
        e.preventDefault();
        handleClear();
      } else if (/^[0-9.()^%!]$/.test(e.key)) {
        e.preventDefault();
        handleInsert(e.key);
      } else if (e.key === "+") {
        e.preventDefault();
        handleInsert("+");
      } else if (e.key === "-") {
        e.preventDefault();
        handleInsert("−");
      } else if (e.key === "*") {
        e.preventDefault();
        handleInsert("×");
      } else if (e.key === "/") {
        e.preventDefault();
        handleInsert("÷");
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleEvaluate, handleBackspace, handleClear, handleInsert]);

  const currentNumericValue = () => {
    const parsed = Number(expression);
    return Number.isFinite(parsed) ? parsed : lastAnswer;
  };

  return (
    <div className="app-shell">
      <div className="calculator-card">
        <header className="calc-header">
          <div className="title-group">
            <h1>Scientific Calculator</h1>
            <span
              className={`status-dot ${serverOnline ? "online" : "offline"}`}
            >
              {serverOnline ? "API Online" : "API Offline"}
            </span>
          </div>

          <div className="mode-toggle" role="group" aria-label="Angle mode">
            <button
              type="button"
              className={angleMode === "DEG" ? "active" : ""}
              onClick={(e) => {
                e.currentTarget.blur();
                setAngleMode("DEG");
              }}
            >
              DEG
            </button>
            <button
              type="button"
              className={angleMode === "RAD" ? "active" : ""}
              onClick={(e) => {
                e.currentTarget.blur();
                setAngleMode("RAD");
              }}
            >
              RAD
            </button>
          </div>
        </header>

        <section className="display-panel">
          <div className="display-meta">
            <span>{memory !== 0 ? `M: ${memory}` : ""}</span>
            <span>Ans: {lastAnswer}</span>
          </div>
          <div className="prev-expr">{prevExpression || "\u00A0"}</div>
          <div className="main-expr" title={expression}>
            {expression || "0"}
          </div>
          {error && <div className="error-banner">{error}</div>}
        </section>

        <section className="memory-row">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              setMemory(0);
            }}
          >
            MC
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              handleInsert(String(memory));
            }}
          >
            MR
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              setMemory((m) => m + currentNumericValue());
            }}
          >
            M+
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              setMemory((m) => m - currentNumericValue());
            }}
          >
            M−
          </button>
          <button
            type="button"
            className="danger"
            onClick={(e) => {
              e.currentTarget.blur();
              handleClear();
            }}
          >
            AC
          </button>
          <button
            type="button"
            className="warn"
            onClick={(e) => {
              e.currentTarget.blur();
              handleBackspace();
            }}
          >
            ⌫
          </button>
        </section>

        <section className="keypad-grid">
          <div className="sci-grid">
            {SCIENTIFIC_BUTTONS.map((btn) => (
              <button
                key={btn.label}
                type="button"
                className="sci-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  handleInsert(btn.insert);
                }}
              >
                {btn.label}
              </button>
            ))}
          </div>

          <div className="std-grid">
            {STANDARD_BUTTONS.map((btn) => (
              <button
                key={btn.label}
                type="button"
                className={`std-btn ${btn.type}`}
                onClick={(e) => {
                  e.currentTarget.blur();
                  if (btn.action === "evaluate") handleEvaluate();
                  else if (btn.action === "negate") handleNegate();
                  else handleInsert(btn.insert);
                }}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </section>
      </div>

      <aside className="history-card">
        <div className="history-header">
          <h2>History</h2>
          <button
            type="button"
            onClick={handleClearHistory}
            disabled={history.length === 0}
          >
            Clear
          </button>
        </div>

        {history.length === 0 ? (
          <p className="history-empty">
            No calculations yet. Try sin(30) or 5!
          </p>
        ) : (
          <ul className="history-list">
            {history.map((item) => (
              <li
                key={item.id}
                onClick={() => {
                  setExpression(item.expression);
                  setAngleMode(item.angleMode);
                  setJustEvaluated(false);
                  setError("");
                }}
              >
                <div className="hist-expr">
                  <span>{item.expression}</span>
                  <small>{item.angleMode}</small>
                </div>
                <div className="hist-res">= {item.formatted}</div>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  );
}
