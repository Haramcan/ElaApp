package expo.modules.localsync

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.BufferedInputStream
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.InputStream
import java.io.OutputStream
import java.net.Inet4Address
import java.net.InetSocketAddress
import java.net.NetworkInterface
import java.net.ServerSocket
import java.net.Socket
import java.net.URLDecoder
import kotlin.concurrent.thread

/**
 * Tiny HTTP server for syncing two phones in the same Wi-Fi / hotspot – no internet involved.
 * Only requests whose path starts with the random token (shown in the QR code) are answered.
 *
 *   GET  /<token>/ping                    -> "ok"
 *   GET  /<token>/data                    -> <root>/sync-out.json
 *   GET  /<token>/media/<folder>/<name>   -> <root>/<folder>/<name>
 *   POST /<token>/media/<folder>/<name>   -> stored as <root>/<folder>/<name> (if missing)
 *   POST /<token>/data                    -> <root>/sync-in.json, then event "onReceived"
 */
class LocalSyncModule : Module() {
  private var server: ServerSocket? = null
  private var root: File? = null
  private var token: String = ""

  override fun definition() = ModuleDefinition {
    Name("LocalSync")
    Events("onReceived", "onActivity")

    Function("getIpAddresses") { ipAddresses() }

    Function("start") { rootPath: String, port: Int, secret: String ->
      stopServer()
      root = File(rootPath.removePrefix("file://"))
      token = secret
      val socket = ServerSocket()
      socket.reuseAddress = true
      socket.bind(InetSocketAddress(port))
      server = socket
      thread(name = "2512-sync", isDaemon = true) {
        while (!socket.isClosed) {
          val client = try { socket.accept() } catch (e: Exception) { break }
          thread(isDaemon = true) { handle(client) }
        }
      }
      socket.localPort
    }

    Function("stop") { stopServer() }

    OnDestroy { stopServer() }
  }

  private fun stopServer() {
    try { server?.close() } catch (_: Exception) {}
    server = null
  }

  private fun ipAddresses(): List<Map<String, String>> {
    val out = mutableListOf<Map<String, String>>()
    try {
      for (ni in NetworkInterface.getNetworkInterfaces()) {
        if (!ni.isUp || ni.isLoopback) continue
        for (addr in ni.inetAddresses) {
          if (addr is Inet4Address && !addr.isLoopbackAddress && addr.isSiteLocalAddress) {
            out.add(mapOf("name" to ni.name, "address" to (addr.hostAddress ?: "")))
          }
        }
      }
    } catch (_: Exception) {}
    return out
  }

  private fun readLine(input: InputStream): String? {
    val buf = ByteArrayOutputStream()
    while (true) {
      val b = input.read()
      if (b == -1) return if (buf.size() == 0) null else buf.toString("UTF-8")
      if (b == '\n'.code) break
      if (b != '\r'.code) buf.write(b)
      if (buf.size() > 16384) return null
    }
    return buf.toString("UTF-8")
  }

  private fun respond(out: OutputStream, code: Int, text: String, body: ByteArray = ByteArray(0), type: String = "text/plain") {
    out.write("HTTP/1.1 $code $text\r\nContent-Type: $type\r\nContent-Length: ${body.size}\r\nConnection: close\r\n\r\n".toByteArray())
    out.write(body)
    out.flush()
  }

  private fun respondFile(out: OutputStream, file: File, type: String) {
    out.write("HTTP/1.1 200 OK\r\nContent-Type: $type\r\nContent-Length: ${file.length()}\r\nConnection: close\r\n\r\n".toByteArray())
    FileInputStream(file).use { it.copyTo(out, 64 * 1024) }
    out.flush()
  }

  private fun safeName(s: String): String? {
    val name = URLDecoder.decode(s, "UTF-8")
    if (name.isEmpty() || name.contains('/') || name.contains('\\') || name.startsWith(".")) return null
    return name
  }

  private fun handle(client: Socket) {
    client.use { sock ->
      try {
        sock.soTimeout = 60_000
        val input = BufferedInputStream(sock.getInputStream())
        val out = sock.getOutputStream()
        val requestLine = readLine(input) ?: return
        val parts = requestLine.split(" ")
        if (parts.size < 2) return respond(out, 400, "Bad Request")
        val method = parts[0]
        val path = parts[1].substringBefore('?')
        var length = 0L
        while (true) {
          val h = readLine(input) ?: break
          if (h.isEmpty()) break
          val idx = h.indexOf(':')
          if (idx > 0 && h.substring(0, idx).trim().equals("Content-Length", ignoreCase = true)) {
            length = h.substring(idx + 1).trim().toLongOrNull() ?: 0L
          }
        }
        val base = root ?: return respond(out, 503, "Not ready")
        val segs = path.trim('/').split('/')
        if (segs.isEmpty() || token.isEmpty() || segs[0] != token) return respond(out, 403, "Forbidden")
        val route = segs.drop(1)
        sendEvent("onActivity", mapOf("method" to method, "path" to route.joinToString("/")))

        when {
          method == "GET" && route == listOf("ping") -> respond(out, 200, "OK", "ok".toByteArray())
          method == "GET" && route == listOf("data") -> {
            val f = File(base, "sync-out.json")
            if (f.exists()) respondFile(out, f, "application/json") else respond(out, 404, "Not Found")
          }
          route.size == 3 && route[0] == "media" && (route[1] == "photos" || route[1] == "audio") -> {
            val name = safeName(route[2]) ?: return respond(out, 400, "Bad Name")
            val dir = File(base, route[1]).apply { mkdirs() }
            val file = File(dir, name)
            if (method == "GET") {
              if (file.exists()) respondFile(out, file, "application/octet-stream") else respond(out, 404, "Not Found")
            } else if (method == "POST") {
              val tmp = File(dir, ".$name.part")
              FileOutputStream(tmp).use { fos -> copyExactly(input, fos, length) }
              if (!file.exists()) tmp.renameTo(file) else tmp.delete()
              respond(out, 200, "OK", "ok".toByteArray())
            } else respond(out, 405, "Method Not Allowed")
          }
          method == "POST" && route == listOf("data") -> {
            val tmp = File(base, "sync-in.part")
            FileOutputStream(tmp).use { fos -> copyExactly(input, fos, length) }
            val target = File(base, "sync-in.json")
            if (target.exists()) target.delete()
            tmp.renameTo(target)
            respond(out, 200, "OK", "ok".toByteArray())
            sendEvent("onReceived", mapOf("path" to target.absolutePath))
          }
          else -> respond(out, 404, "Not Found")
        }
      } catch (_: Exception) {
        // connection dropped – the other phone retries
      }
    }
  }

  private fun copyExactly(input: InputStream, out: OutputStream, length: Long) {
    val buf = ByteArray(64 * 1024)
    var left = length
    while (left > 0) {
      val n = input.read(buf, 0, minOf(buf.size.toLong(), left).toInt())
      if (n < 0) break
      out.write(buf, 0, n)
      left -= n
    }
  }
}
