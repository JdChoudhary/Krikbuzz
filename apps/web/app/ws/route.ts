import { upgradeWebSocket } from "@vercel/functions"
import WebSocket from "ws"

export const runtime = "nodejs"
export const maxDuration = 300

export function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const matchId = params.get("matchId")
  const since = params.get("since") ?? "0"
  if (
    !matchId ||
    matchId.includes("\0") ||
    !/^\d+$/.test(since) ||
    Number(since) > 2147483647
  ) {
    return new Response("Invalid matchId or since", { status: 400 })
  }

  // Only the configured API can be the upstream. Never proxy cookies or bearer tokens.
  const origin =
    process.env.API_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://localhost:8000"
  const target = new URL("/ws", origin)
  target.protocol = target.protocol === "https:" ? "wss:" : "ws:"
  if (target.host === new URL(request.url).host) {
    return new Response("Configure a separate API origin", { status: 503 })
  }
  target.searchParams.set("matchId", matchId)
  target.searchParams.set("since", since)
  if (params.get("stream") === "chat") target.searchParams.set("stream", "chat")

  return upgradeWebSocket(
    (client) => {
      // The gateway owns replay and ordering. A reconnect resumes from the fan's last seq.
      const source = new WebSocket(target, {
        handshakeTimeout: 15000,
        perMessageDeflate: false,
      })
      client.on("close", () => source.terminate())
      client.on("error", () => source.terminate())
      source.on("error", () => client.close(1011, "Gateway unavailable"))
      source.on("close", (code) => client.close(code === 1000 ? 1000 : 1012))
      source.on("message", (data, binary) => {
        if (client.readyState !== WebSocket.OPEN) return
        if (client.bufferedAmount > 1024 * 1024) {
          source.terminate()
          client.close(1013, "Reconnect with last sequence")
          return
        }
        client.send(data, { binary })
      })
    },
    { maxPayload: 4096 }
  )
}
