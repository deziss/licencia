# Licencia — Integration Guide

Integrate Licencia's license validation into any application in three steps:

1. **Validate** the license key on startup (sends hardware fingerprint & MAC, activates the seat)
2. **Read** entitlements and store the signed **Lease Token**
3. **Check-in** periodically to refresh the lease
4. **Deactivate** the seat on clean shutdown (or **Reactivate** to migrate hardware)

---

## API Reference (quick)

| Action | Method + Path |
|--------|--------------|
| Validate / activate | `POST /api/v1/licenses/validate` |
| Deactivate seat | `POST /api/v1/licenses/deactivate` |
| Reactivate / Migrate | `POST /api/v1/licenses/reactivate` |

**Auth header:** `x-api-key: lic_live_<your_api_key>`

**Validate request body:**
```json
{
  "key": "LIC-XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX",
  "hardwareId": "<device-fingerprint>",
  "macAddress": "00:11:22:33:44:55",
  "deviceName": "my-server",
  "os": "linux",
  "appVersion": "1.0.0"
}
```

**Validate response:**
```json
{
  "valid": true,
  "licenseId": "uuid",
  "type": "ONLINE",
  "expiresAt": "2027-01-01T00:00:00Z",
  "entitlements": { "tier": "pro", "max_seats": 10 },
  "leaseToken": "ey...",
  "leaseExpiresAt": "2026-04-22T09:00:00Z",
  "checkInInterval": 24,
  "onlineGracePeriod": 168
}
```

**Deactivate request body:**
```json
{ "key": "LIC-...", "hardwareId": "<device-fingerprint>" }
```

---

## Hardware fingerprint strategies

| Platform | Recommended fingerprint source |
|----------|-------------------------------|
| Linux / macOS server | `SHA-256(hostname + first MAC address)` |
| Windows server | `SHA-256(HKLM\SOFTWARE\Microsoft\Cryptography\MachineGuid)` |
| Android | `SHA-256(Settings.Secure.ANDROID_ID)` |
| iOS | `SHA-256(UIDevice.current.identifierForVendor)` |
| Web SaaS | Use server-side tenant/session ID — never expose the API key to the browser |
| Community Edition | Use `localhost` as `hardwareId` for local bypass |

---

## Hybrid Offline (Lease-based) Protocol

Licencia uses a **Lease-based protocol** to support hybrid online/offline environments:

1.  **Online Check-in**: On startup, the app calls `/validate`. Licencia returns a signed `leaseToken` (Ed25519 JWT).
2.  **Local Storage**: The app stores the `leaseToken` locally (e.g., in a secure file or `localStorage`).
3.  **Local Verification**: The app can verify the `leaseToken` locally using the **Tenant Public Key** (retrieved once or bundled).
4.  **Offline Period**: If the server is unreachable, the app allows access as long as the `leaseToken` hasn't expired (`leaseExpiresAt`).
5.  **Grace Period**: If the lease expires while offline, the app may enter an `onlineGracePeriod` (e.g., 7 days) where it warns the user but continues to function.

## Community Edition (Localhost Bypass)

For projects with a **Community Edition**, set the `isCommunity` flag on the license key. 
If the application detects it's running on `localhost` (determined by `hardwareId: "localhost"`), the Licencia server will allow bypass without counting against activation limits.

## Go

```go
package license

import (
    "bytes"
    "crypto/sha256"
    "encoding/hex"
    "encoding/json"
    "fmt"
    "io"
    "net/http"
    "net"
    "os"
    "time"
)

const licenciaURL = "https://licencia.example.com"
const apiKey      = "lic_live_your_api_key"
const licenseKey  = "LIC-XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX"

// generateFingerprint returns SHA-256(hostname + first MAC address).
func generateFingerprint() string {
    host, _ := os.Hostname()
    mac := ""
    if ifaces, err := net.Interfaces(); err == nil {
        for _, i := range ifaces {
            if len(i.HardwareAddr) > 0 {
                mac = i.HardwareAddr.String()
                break
            }
        }
    }
    sum := sha256.Sum256([]byte(host + mac))
    return hex.EncodeToString(sum[:])
}

type validateResponse struct {
    Valid        bool                   `json:"valid"`
    ExpiresAt    string                 `json:"expiresAt"`
    Entitlements map[string]interface{} `json:"entitlements"`
    NextCheckIn  int                    `json:"nextCheckIn"`
}

// Validate calls Licencia and returns the entitlements on success.
func Validate(hwID string) (*validateResponse, error) {
    body, _ := json.Marshal(map[string]interface{}{
        "key":        licenseKey,
        "hardwareId": hwID,
        "deviceName": "my-app",
        "os":         "linux",
        "appVersion": "1.0.0",
    })

    req, _ := http.NewRequest("POST", licenciaURL+"/api/v1/licenses/validate",
        bytes.NewBuffer(body))
    req.Header.Set("Content-Type", "application/json")
    req.Header.Set("x-api-key", apiKey)

    resp, err := (&http.Client{Timeout: 10 * time.Second}).Do(req)
    if err != nil {
        return nil, fmt.Errorf("network error: %w", err)
    }
    defer resp.Body.Close()

    raw, _ := io.ReadAll(resp.Body)
    var result validateResponse
    if err := json.Unmarshal(raw, &result); err != nil {
        return nil, fmt.Errorf("bad response: %w", err)
    }
    if !result.Valid {
        return nil, fmt.Errorf("license invalid")
    }
    return &result, nil
}

// Deactivate releases the seat from Licencia.
func Deactivate(hwID string) {
    body, _ := json.Marshal(map[string]interface{}{
        "key":        licenseKey,
        "hardwareId": hwID,
    })
    req, _ := http.NewRequest("POST", licenciaURL+"/api/v1/licenses/deactivate",
        bytes.NewBuffer(body))
    req.Header.Set("Content-Type", "application/json")
    req.Header.Set("x-api-key", apiKey)
    (&http.Client{Timeout: 10 * time.Second}).Do(req)
}

// Usage:
// hwID := generateFingerprint()
// result, err := Validate(hwID)
// tier := result.Entitlements["tier"]   // "pro" / "enterprise"
// defer Deactivate(hwID)
```

---

## Python

### Plain `requests`

```python
import hashlib, platform, uuid, requests, time, threading

LICENCIA_URL = "https://licencia.example.com"
API_KEY      = "lic_live_your_api_key"
LICENSE_KEY  = "LIC-XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX"

def hardware_id() -> str:
    node = hex(uuid.getnode())          # MAC address as integer
    host = platform.node()
    return hashlib.sha256(f"{host}{node}".encode()).hexdigest()

def validate(hw_id: str) -> dict:
    r = requests.post(
        f"{LICENCIA_URL}/api/v1/licenses/validate",
        json={
            "key": LICENSE_KEY,
            "hardwareId": hw_id,
            "deviceName": platform.node(),
            "os": platform.system().lower(),
            "appVersion": "1.0.0",
        },
        headers={"x-api-key": API_KEY},
        timeout=10,
    )
    r.raise_for_status()
    data = r.json()
    if not data.get("valid"):
        raise RuntimeError("License invalid or expired")
    return data

def deactivate(hw_id: str) -> None:
    try:
        requests.post(
            f"{LICENCIA_URL}/api/v1/licenses/deactivate",
            json={"key": LICENSE_KEY, "hardwareId": hw_id},
            headers={"x-api-key": API_KEY},
            timeout=10,
        )
    except Exception:
        pass

# Usage
hw = hardware_id()
info = validate(hw)
tier = info["entitlements"].get("tier")   # "pro" / "enterprise"

# Periodic re-validation every 6 hours
def revalidation_loop():
    while True:
        time.sleep(6 * 3600)
        try:
            validate(hw)
        except Exception as e:
            print(f"License re-check failed: {e}")

threading.Thread(target=revalidation_loop, daemon=True).start()
```

### Flask middleware

```python
from functools import wraps
from flask import request, jsonify, g

_license_state = {}

def require_license(feature: str = None):
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            if not _license_state.get("valid"):
                return jsonify({"error": "License required"}), 402
            if feature and feature not in _license_state.get("features", []):
                return jsonify({"error": f"Feature '{feature}' not available on your plan"}), 403
            return fn(*args, **kwargs)
        return wrapper
    return decorator

# In app startup:
# info = validate(hw)
# _license_state["valid"] = True
# _license_state["features"] = list(info["entitlements"].keys())
```

### FastAPI dependency

```python
from fastapi import HTTPException, Depends

def license_required(feature: str = None):
    def dep():
        if not _license_state.get("valid"):
            raise HTTPException(402, "License required")
        if feature and feature not in _license_state.get("features", []):
            raise HTTPException(403, f"Feature '{feature}' not on your plan")
    return Depends(dep)

# Usage:
# @app.get("/api/reports", dependencies=[license_required("reports")])
```

---

## PHP

### Plain cURL

```php
<?php

define('LICENCIA_URL', 'https://licencia.example.com');
define('API_KEY',      'lic_live_your_api_key');
define('LICENSE_KEY',  'LIC-XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX');

function hardwareId(): string {
    $host = gethostname();
    $mac  = shell_exec("cat /sys/class/net/$(ls /sys/class/net | head -1)/address") ?? '';
    return hash('sha256', $host . trim($mac));
}

function validateLicense(string $hwId): array {
    $payload = json_encode([
        'key'        => LICENSE_KEY,
        'hardwareId' => $hwId,
        'deviceName' => gethostname(),
        'os'         => PHP_OS_FAMILY,
        'appVersion' => '1.0.0',
    ]);

    $ch = curl_init(LICENCIA_URL . '/api/v1/licenses/validate');
    curl_setopt_array($ch, [
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => $payload,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 10,
        CURLOPT_HTTPHEADER     => [
            'Content-Type: application/json',
            'x-api-key: ' . API_KEY,
        ],
    ]);
    $raw  = curl_exec($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($code >= 400) {
        throw new \RuntimeException("Licencia HTTP $code");
    }
    $data = json_decode($raw, true);
    if (empty($data['valid'])) {
        throw new \RuntimeException('License invalid or expired');
    }
    return $data;
}

function deactivateLicense(string $hwId): void {
    $ch = curl_init(LICENCIA_URL . '/api/v1/licenses/deactivate');
    curl_setopt_array($ch, [
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => json_encode(['key' => LICENSE_KEY, 'hardwareId' => $hwId]),
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 10,
        CURLOPT_HTTPHEADER     => [
            'Content-Type: application/json',
            'x-api-key: ' . API_KEY,
        ],
    ]);
    curl_exec($ch);
    curl_close($ch);
}

// Usage
$hwId = hardwareId();
$info = validateLicense($hwId);
$tier = $info['entitlements']['tier'] ?? 'community';
```

### Laravel — service + middleware

```php
<?php
// app/Services/LicenseService.php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

class LicenseService
{
    public function validate(): array
    {
        $response = Http::withHeaders(['x-api-key' => config('licencia.api_key')])
            ->timeout(10)
            ->post(config('licencia.url') . '/api/v1/licenses/validate', [
                'key'        => config('licencia.license_key'),
                'hardwareId' => $this->hardwareId(),
                'os'         => PHP_OS_FAMILY,
                'appVersion' => config('app.version'),
            ]);

        $data = $response->json();
        if (empty($data['valid'])) {
            throw new \RuntimeException('License invalid');
        }
        Cache::put('license', $data, now()->addHours(6));
        return $data;
    }

    public function state(): array
    {
        return Cache::get('license', ['valid' => false]);
    }

    private function hardwareId(): string
    {
        return hash('sha256', gethostname() . php_uname('n'));
    }
}

// app/Http/Middleware/RequireLicense.php
namespace App\Http\Middleware;

use App\Services\LicenseService;
use Closure;

class RequireLicense
{
    public function __construct(private LicenseService $license) {}

    public function handle($request, Closure $next, string $feature = '')
    {
        $state = $this->license->state();
        if (empty($state['valid'])) {
            return response()->json(['error' => 'License required'], 402);
        }
        if ($feature && !isset($state['entitlements'][$feature])) {
            return response()->json(['error' => "Feature '$feature' not on your plan"], 403);
        }
        return $next($request);
    }
}

// Route usage:
// Route::get('/reports', [ReportController::class, 'index'])
//     ->middleware('license:reports');
```

---

## Java

### Plain `HttpClient` (Java 11+)

```java
import java.net.*;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.*;
import com.fasterxml.jackson.databind.ObjectMapper;

public class LicenseClient {

    private static final String LICENCIA_URL = "https://licencia.example.com";
    private static final String API_KEY       = "lic_live_your_api_key";
    private static final String LICENSE_KEY   = "LIC-XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX";

    private final HttpClient http = HttpClient.newBuilder()
        .connectTimeout(Duration.ofSeconds(10))
        .build();
    private final ObjectMapper mapper = new ObjectMapper();

    public String hardwareId() throws Exception {
        String host = InetAddress.getLocalHost().getHostName();
        Enumeration<NetworkInterface> ifaces = NetworkInterface.getNetworkInterfaces();
        String mac = "";
        while (ifaces.hasMoreElements()) {
            NetworkInterface i = ifaces.nextElement();
            byte[] hw = i.getHardwareAddress();
            if (hw != null) { mac = HexFormat.of().formatHex(hw); break; }
        }
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        byte[] hash = md.digest((host + mac).getBytes(StandardCharsets.UTF_8));
        return HexFormat.of().formatHex(hash);
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> validate(String hwId) throws Exception {
        Map<String, Object> body = Map.of(
            "key",        LICENSE_KEY,
            "hardwareId", hwId,
            "deviceName", InetAddress.getLocalHost().getHostName(),
            "os",         System.getProperty("os.name"),
            "appVersion", "1.0.0"
        );

        HttpRequest req = HttpRequest.newBuilder()
            .uri(URI.create(LICENCIA_URL + "/api/v1/licenses/validate"))
            .timeout(Duration.ofSeconds(10))
            .header("Content-Type", "application/json")
            .header("x-api-key", API_KEY)
            .POST(HttpRequest.BodyPublishers.ofString(mapper.writeValueAsString(body)))
            .build();

        HttpResponse<String> resp = http.send(req, HttpResponse.BodyHandlers.ofString());
        Map<String, Object> data = mapper.readValue(resp.body(), Map.class);

        if (!Boolean.TRUE.equals(data.get("valid"))) {
            throw new RuntimeException("License invalid or expired");
        }
        return data;
    }

    public void deactivate(String hwId) {
        try {
            Map<String, Object> body = Map.of("key", LICENSE_KEY, "hardwareId", hwId);
            HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(LICENCIA_URL + "/api/v1/licenses/deactivate"))
                .timeout(Duration.ofSeconds(10))
                .header("Content-Type", "application/json")
                .header("x-api-key", API_KEY)
                .POST(HttpRequest.BodyPublishers.ofString(mapper.writeValueAsString(body)))
                .build();
            http.send(req, HttpResponse.BodyHandlers.discarding());
        } catch (Exception ignored) {}
    }
}
```

### Spring Boot bean

```java
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;

@Component
public class LicenseManager {

    private final LicenseClient client = new LicenseClient();
    private volatile Map<String, Object> state = Map.of("valid", false);
    private String hwId;

    @PostConstruct
    public void init() throws Exception {
        hwId  = client.hardwareId();
        state = client.validate(hwId);
    }

    @Scheduled(fixedDelay = 6 * 3600 * 1000)
    public void revalidate() throws Exception {
        state = client.validate(hwId);
    }

    @PreDestroy
    public void shutdown() {
        client.deactivate(hwId);
    }

    public boolean hasFeature(String feature) {
        Map<?, ?> ent = (Map<?, ?>) state.get("entitlements");
        return ent != null && ent.containsKey(feature);
    }
}
```

---

## JavaScript / Node.js

### Plain `fetch` (Node 18+)

```js
import { createHash } from 'node:crypto';
import os from 'node:os';

const LICENCIA_URL = 'https://licencia.example.com';
const API_KEY      = 'lic_live_your_api_key';
const LICENSE_KEY  = 'LIC-XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX';

function hardwareId() {
  const hostname = os.hostname();
  const ifaces   = os.networkInterfaces();
  let mac = '';
  for (const iface of Object.values(ifaces).flat()) {
    if (iface && !iface.internal && iface.mac !== '00:00:00:00:00:00') {
      mac = iface.mac;
      break;
    }
  }
  return createHash('sha256').update(hostname + mac).digest('hex');
}

async function validate(hwId) {
  const res = await fetch(`${LICENCIA_URL}/api/v1/licenses/validate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': API_KEY },
    body: JSON.stringify({
      key: LICENSE_KEY, hardwareId: hwId,
      deviceName: os.hostname(), os: process.platform, appVersion: '1.0.0',
    }),
    signal: AbortSignal.timeout(10_000),
  });
  const data = await res.json();
  if (!data.valid) throw new Error('License invalid or expired');
  return data;
}

async function deactivate(hwId) {
  await fetch(`${LICENCIA_URL}/api/v1/licenses/deactivate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': API_KEY },
    body: JSON.stringify({ key: LICENSE_KEY, hardwareId: hwId }),
  }).catch(() => {});
}

// Usage
const hwId = hardwareId();
const info  = await validate(hwId);
const tier  = info.entitlements?.tier;                  // 'pro' | 'enterprise'

setInterval(() => validate(hwId).catch(console.error), 6 * 3600 * 1000);
process.on('SIGTERM', async () => { await deactivate(hwId); process.exit(0); });
```

### Express middleware

```js
// middleware/license.js
let _state = { valid: false };

export function setLicenseState(state) { _state = state; }

export function requireLicense(feature) {
  return (req, res, next) => {
    if (!_state.valid) {
      return res.status(402).json({ error: 'License required' });
    }
    if (feature && !(_state.entitlements?.[feature])) {
      return res.status(403).json({ error: `Feature '${feature}' not on your plan` });
    }
    next();
  };
}

// In app startup:
// const info = await validate(hwId);
// setLicenseState(info);
//
// Route usage:
// app.get('/api/reports', requireLicense('reports'), handler);
```

---

## Web / Browser

> **Security:** Never expose `LICENCIA_API_KEY` in browser JavaScript. The API key belongs on your **backend**. The correct pattern is a thin backend proxy.

### Backend proxy route (Node/Express)

```js
// Expose a public endpoint your frontend calls — no API key in browser
app.get('/api/license/status', (req, res) => {
  const state = licenseManager.getState();
  // Return only what the frontend needs — never the API key
  res.json({
    valid: state.valid,
    tier:  state.entitlements?.tier ?? 'community',
    features: Object.keys(state.entitlements ?? {}),
  });
});
```

### React hook (calls your backend proxy)

```tsx
import { useEffect, useState } from 'react';

interface LicenseState {
  valid: boolean;
  tier: 'community' | 'pro' | 'enterprise';
  features: string[];
}

export function useLicense(): LicenseState {
  const [state, setState] = useState<LicenseState>({ valid: false, tier: 'community', features: [] });

  useEffect(() => {
    fetch('/api/license/status')
      .then(r => r.json())
      .then(setState)
      .catch(() => {});
  }, []);

  return state;
}

// Usage:
// const { tier, features } = useLicense();
// if (!features.includes('reports')) return <UpgradePrompt />;
```

---

## Android (Kotlin)

```kotlin
// LicenseClient.kt
import android.content.Context
import android.provider.Settings
import kotlinx.coroutines.*
import okhttp3.*
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.security.MessageDigest

object LicenseClient {

    private const val LICENCIA_URL = "https://licencia.example.com"
    private const val API_KEY      = "lic_live_your_api_key"
    private const val LICENSE_KEY  = "LIC-XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX"
    private val JSON_TYPE          = "application/json".toMediaType()
    private val client             = OkHttpClient()

    fun hardwareId(context: Context): String {
        val androidId = Settings.Secure.getString(context.contentResolver, Settings.Secure.ANDROID_ID)
        return MessageDigest.getInstance("SHA-256")
            .digest(androidId.toByteArray())
            .joinToString("") { "%02x".format(it) }
    }

    suspend fun validate(hwId: String): JSONObject = withContext(Dispatchers.IO) {
        val payload = JSONObject().apply {
            put("key",        LICENSE_KEY)
            put("hardwareId", hwId)
            put("deviceName", android.os.Build.MODEL)
            put("os",         "android")
            put("appVersion", "1.0.0")
        }
        val req = Request.Builder()
            .url("$LICENCIA_URL/api/v1/licenses/validate")
            .addHeader("x-api-key", API_KEY)
            .post(payload.toString().toRequestBody(JSON_TYPE))
            .build()

        val body = client.newCall(req).execute().use { it.body!!.string() }
        val json = JSONObject(body)
        if (!json.optBoolean("valid")) error("License invalid or expired")
        json
    }

    suspend fun deactivate(hwId: String) = withContext(Dispatchers.IO) {
        runCatching {
            val payload = JSONObject().put("key", LICENSE_KEY).put("hardwareId", hwId)
            val req = Request.Builder()
                .url("$LICENCIA_URL/api/v1/licenses/deactivate")
                .addHeader("x-api-key", API_KEY)
                .post(payload.toString().toRequestBody(JSON_TYPE))
                .build()
            client.newCall(req).execute().close()
        }
    }
}

// In Application.onCreate():
// val hwId = LicenseClient.hardwareId(this)
// val scope = CoroutineScope(Dispatchers.IO + SupervisorJob())
// scope.launch { LicenseClient.validate(hwId) }
//
// Periodic re-check with WorkManager (every 6 hours):
// val work = PeriodicWorkRequestBuilder<LicenseWorker>(6, TimeUnit.HOURS).build()
// WorkManager.getInstance(this).enqueueUniquePeriodicWork("license", KEEP, work)
```

---

## iOS (Swift)

```swift
// LicenseClient.swift
import Foundation
import CryptoKit
import UIKit

actor LicenseClient {

    static let shared = LicenseClient()

    private let licenciaURL = "https://licencia.example.com"
    private let apiKey      = "lic_live_your_api_key"
    private let licenseKey  = "LIC-XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX"

    private(set) var entitlements: [String: Any] = [:]
    private(set) var valid = false

    // SHA-256 of identifierForVendor — stable per app install, resets on reinstall
    func hardwareId() -> String {
        let uuid = UIDevice.current.identifierForVendor?.uuidString ?? UUID().uuidString
        let data = Data(uuid.utf8)
        let hash = SHA256.hash(data: data)
        return hash.compactMap { String(format: "%02x", $0) }.joined()
    }

    func validate() async throws {
        let hwId = hardwareId()
        let body: [String: Any] = [
            "key":        licenseKey,
            "hardwareId": hwId,
            "deviceName": UIDevice.current.name,
            "os":         "ios",
            "appVersion": Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "1.0",
        ]

        var req = URLRequest(url: URL(string: licenciaURL + "/api/v1/licenses/validate")!)
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.setValue(apiKey, forHTTPHeaderField: "x-api-key")
        req.httpBody = try JSONSerialization.data(withJSONObject: body)
        req.timeoutInterval = 10

        let (data, _) = try await URLSession.shared.data(for: req)
        guard let json = try JSONSerialization.jsonObject(with: data) as? [String: Any],
              json["valid"] as? Bool == true
        else { throw LicenseError.invalid }

        valid        = true
        entitlements = json["entitlements"] as? [String: Any] ?? [:]
    }

    func deactivate() async {
        let hwId = hardwareId()
        var req = URLRequest(url: URL(string: licenciaURL + "/api/v1/licenses/deactivate")!)
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.setValue(apiKey, forHTTPHeaderField: "x-api-key")
        req.httpBody = try? JSONSerialization.data(withJSONObject: [
            "key": licenseKey, "hardwareId": hwId,
        ])
        try? await URLSession.shared.data(for: req)
    }

    enum LicenseError: Error { case invalid }
}

// In AppDelegate / App struct:
// Task { try await LicenseClient.shared.validate() }
//
// Periodic re-check with BackgroundTasks framework:
// BGTaskScheduler.shared.register(forTaskWithIdentifier: "com.app.license-check", ...) { task in
//     Task { try? await LicenseClient.shared.validate(); task.setTaskCompleted(success: true) }
// }
//
// Feature gate:
// guard await LicenseClient.shared.entitlements["reports"] != nil else {
//     showUpgradeSheet(); return
// }
```

---

## Grace period & offline handling

All examples above handle network failures by entering a **grace period** — keep the last valid state for up to 72 hours before reverting to the free tier. Implement this pattern:

```
on validate failure:
  if last_valid_at exists and (now - last_valid_at) < 72h:
    continue with last cached tier
  else:
    revert to community / free tier
```

Cache the response from Licencia locally (file, DB, SharedPreferences, UserDefaults) so it survives restarts during the grace window.

---

## Entitlements convention for Conman licenses

When creating Conman license keys in Licencia, use these entitlement keys:

| Key | Values | Meaning |
|-----|--------|---------|
| `tier` | `"pro"` \| `"enterprise"` | License tier |
| `max_hosts` | integer (`-1` = unlimited) | Max monitored hosts |

Example (create via `POST /api/v1/licenses`):
```json
{
  "customerId": "cust-uuid",
  "type": "ONLINE",
  "expiresAt": "2027-01-01T00:00:00Z",
  "maxActivations": 3,
  "entitlements": {
    "tier": "pro",
    "max_hosts": 10
  }
}
```
