import { useEffect, useRef, useState } from "react";
import { demoSnapshot } from "../data.js";
import { api } from "../api.js";

export function useLedgerSession(month) {
  const [snapshot, setSnapshot] = useState(null);
  const [error, setError] = useState("");
  const [generation, setGeneration] = useState(0);
  const [demo, setDemo] = useState(false),
    [loading, setLoading] = useState(true),
    [connected, setConnected] = useState(false),
    [rev, setRev] = useState(0);
  const [code, setCode] = useState(""),
    [connecting, setConnecting] = useState(false),
    [connectError, setConnectError] = useState("");

  const demos = useRef(new Map()),
    requestSerial = useRef(0),
    loadedView = useRef(""),
    identity = useRef(""),
    authGeneration = useRef(0);

  // Change the workspace key only on account changes, not monthly reloads.
  function changeIdentity(next) {
    identity.current = next;
    setGeneration(++authGeneration.current);
  }
  function clearAccount() {
    requestSerial.current++;
    changeIdentity("");
    loadedView.current = "";
    setSnapshot(null);
    setConnected(false);
  }
  function adoptIdentity(data) {
    const next = JSON.stringify([
      data.household.id,
      data.me,
      data.webSession || "demo",
    ]);
    if (identity.current !== next) changeIdentity(next);
  }
  function reload() {
    setRev((r) => r + 1);
  }
  function expire() {
    clearAccount();
    reload();
  }
  function isCurrent() {
    return generation === authGeneration.current;
  }
  useEffect(() => {
    const callback = () => setRev((r) => r + 1);
    const changed = (e) => {
      if (e.key === "ledger-auth-change") {
        clearAccount();
        setRev((r) => r + 1);
      }
    };
    window.addEventListener("focus", callback);
    window.addEventListener("storage", changed);
    return () => {
      window.removeEventListener("focus", callback);
      window.removeEventListener("storage", changed);
    };
  }, []);
  useEffect(() => {
    const serial = ++requestSerial.current,
      controller = new AbortController();
    setLoading(true);
    if (loadedView.current !== `${demo}:${month}`) setSnapshot(null);
    setError("");
    if (demo) {
      if (!demos.current.has(month))
        demos.current.set(month, demoSnapshot(month));
      adoptIdentity(demos.current.get(month));
      setSnapshot(demos.current.get(month));
      loadedView.current = `${demo}:${month}`;
      setLoading(false);
      return;
    }
    api("ledger?month=" + month, { signal: controller.signal })
      .then((data) => {
        if (serial !== requestSerial.current) return;
        adoptIdentity(data);
        setSnapshot(data);
        loadedView.current = `${demo}:${month}`;
        setConnected(true);
      })
      .catch((e) => {
        if (e.name === "AbortError" || serial !== requestSerial.current) return;
        if (e.status === 401) {
          clearAccount();
          setLoading(false);
        } else setError(e.message);
      })
      .finally(() => {
        if (serial === requestSerial.current) setLoading(false);
      });
    return () => controller.abort();
  }, [month, rev, demo]);
  function startDemo() {
    setDemo(true);
    setConnected(false);
    setError("");
  }
  async function connect(e) {
    e.preventDefault();
    if (connecting) return;
    setConnecting(true);
    setConnectError("");
    try {
      await api("session", { method: "POST", body: JSON.stringify({ code }) });
      clearAccount();
      localStorage.setItem("ledger-auth-change", crypto.randomUUID());
      setCode("");
      setDemo(false);
      setRev((r) => r + 1);
    } catch (e) {
      setConnectError(e.message);
    } finally {
      setConnecting(false);
    }
  }
  async function logout() {
    if (demo) {
      demos.current.clear();
    } else {
      await api("session", { method: "DELETE", body: "{}" });
      localStorage.setItem("ledger-auth-change", crypto.randomUUID());
    }
    clearAccount();
    setDemo(false);
    setRev((r) => r + 1);
  }

  async function addCategory(name, keywords) {
    if (demo) {
      const current = demos.current.get(month);
      const updated = {
        ...current,
        categories: [
          ...current.categories,
          {
            id: crypto.randomUUID(),
            name,
            keywords: keywords
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean),
          },
        ],
      };
      demos.current.set(month, updated);
      setSnapshot(updated);
    } else
      await api("ledger", {
        method: "POST",
        body: JSON.stringify({
          action: "category",
          webSession: snapshot.webSession,
          entry: { name, keywords },
        }),
      });

    if (!isCurrent()) throw new Error("연결이 변경됐어요. 다시 확인해 주세요.");
    reload();
  }
  return {
    snapshot,
    loading,
    error,
    setError,
    code,
    setCode,
    connecting,
    connectError,
    connected,
    connect,
    startDemo,
    logout,
    generation,
    isCurrent,
    expire,
    reload,
    demo,
    months: demos.current,
    addCategory,
  };
}
