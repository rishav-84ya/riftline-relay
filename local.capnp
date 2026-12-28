using Workerd = import "/workerd/workerd.capnp";
const config :Workerd.Config = (
  services = [(name = "testonly", worker = (
    compatibilityDate = "2026-12-01",
    modules = [
      (name="worker.js", esModule=embed "worker.js"),
      (name="accounts.js", esModule=embed "accounts.js"),
      (name="server/GameRoom.js", esModule=embed "server/GameRoom.js"),
      (name="server/match.js", esModule=embed "server/match.js"),
      (name="web/config.js", esModule=embed "web/config.js"),
      (name="web/physics.js", esModule=embed "web/physics.js"),
      (name="web/engine.js", esModule=embed "web/engine.js"),
      (name="web/wire.js", esModule=embed "web/wire.js")
    ],
    bindings = [(name="MATCHES41",durableObjectNamespace="GameRoom41")],
    durableObjectNamespaces = [(className="GameRoom41",uniqueKey="localgame41",enableSql=true)],
    durableObjectStorage = (inMemory=void)
  ))],
  sockets = [(name = "local", address = "127.0.0.1:8741", http = (), service = "testonly")]
);
