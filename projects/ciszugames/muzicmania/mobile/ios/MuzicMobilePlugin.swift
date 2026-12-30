// MuzicMania Mobile — plugin nativo iOS (Tauri v2)
// Servicios del OS: Game Center, notificaciones locales, compartir, navegador
// in-app (SFSafariViewController), review de App Store, permisos y hápticos.
// La compilación requiere macOS + Xcode 16+ (ver ios/README.md).

import UIKit
import AuthenticationServices
import WebKit
import Tauri
import GameKit
import StoreKit
import SafariServices
import Security
import UserNotifications

@objc public class MuzicMobilePlugin: Plugin {
  private weak var webView: WKWebView?
  private var authSession: ASWebAuthenticationSession?

  override public func load(webview: WKWebView) {
    self.webView = webview
  }

  private func jsQuote(_ value: String) -> String {
    if let data = try? JSONSerialization.data(withJSONObject: [value], options: []),
       let json = String(data: data, encoding: .utf8), json.count >= 2 {
      return String(json.dropFirst().dropLast())
    }
    return "\"\""
  }

  private func configString(_ key: String) -> String {
    (Bundle.main.object(forInfoDictionaryKey: key) as? String)?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
  }

  @objc public func deviceInfo(_ invoke: Invoke) throws {
    let device = UIDevice.current
    let screen = UIScreen.main
    let bounds = screen.bounds
    let scale = screen.scale
    let isTablet = device.userInterfaceIdiom == .pad
    let bundle = Bundle.main
    let version = bundle.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "1.0.2-beta"
    let build = bundle.object(forInfoDictionaryKey: "CFBundleVersion") as? String ?? "1"
    invoke.resolve([
      "platform": "ios",
      "osVersion": device.systemVersion,
      "model": device.model,
      "name": device.name,
      "isTablet": isTablet,
      "screenWidthPx": Int(bounds.width * scale),
      "screenHeightPx": Int(bounds.height * scale),
      "screenWidthDp": Int(bounds.width),
      "screenHeightDp": Int(bounds.height),
      "density": scale,
      "versionName": version,
      "buildNumber": build,
      "gameCenterAvailable": GKLocalPlayer.local.isAuthenticated,
      "googleSignInConfigured": !configString("GoogleServerClientId").isEmpty,
      "notificationsEnabled": true,
      "installer": "app_store",
      "storeInstalled": true
    ])
  }

  @objc public func permissionStatus(_ invoke: Invoke) throws {
    UNUserNotificationCenter.current().getNotificationSettings { settings in
      DispatchQueue.main.async {
        invoke.resolve([
          "notifications": settings.authorizationStatus == .authorized || settings.authorizationStatus == .provisional,
          "channel": "muzicmania",
          "status": settings.authorizationStatus.rawValue
        ])
      }
    }
  }

  @objc public func requestAppPermissions(_ invoke: Invoke) throws {
    UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .badge, .sound]) { granted, _ in
      DispatchQueue.main.async {
        UIApplication.shared.registerForRemoteNotifications()
        invoke.resolve(["notifications": granted, "requested": true])
      }
    }
  }

  @objc public func googleSignIn(_ invoke: Invoke) throws {
    // El flujo nativo de Google en iOS usa ASWebAuthenticationSession con el
    // client ID de iOS. Sin client ID configurado se devuelve configured=false
    // para que la UI use el login CISZU ID por correo/contraseña.
    let clientId = configString("GoogleIosClientId")
    if clientId.isEmpty {
      invoke.resolve(["configured": false, "cancelled": false, "idToken": ""])
      return
    }
    var components = URLComponents(string: "https://accounts.google.com/o/oauth2/v2/auth")!
    components.queryItems = [
      URLQueryItem(name: "client_id", value: clientId),
      URLQueryItem(name: "redirect_uri", value: "com.googleusercontent.apps.\(clientId.replacingOccurrences(of: ".apps.googleusercontent.com", with: "")):/oauth2redirect"),
      URLQueryItem(name: "response_type", value: "id_token"),
      URLQueryItem(name: "scope", value: "openid email profile"),
      URLQueryItem(name: "nonce", value: UUID().uuidString)
    ]
    let session = ASWebAuthenticationSession(url: components.url!, callbackURLScheme: "com.googleusercontent.apps") { callbackURL, error in
      if let error = error {
        let nsError = error as NSError
        let cancelled = nsError.code == ASWebAuthenticationSessionError.canceledLogin.rawValue
        invoke.resolve(["configured": true, "cancelled": cancelled, "idToken": "", "error": error.localizedDescription])
        return
      }
      let fragment = callbackURL?.fragment ?? ""
      var idToken = ""
      for part in fragment.split(separator: "&") {
        let pieces = part.split(separator: "=", maxSplits: 1).map(String.init)
        if pieces.count == 2 && pieces[0] == "id_token" {
          idToken = pieces[1].removingPercentEncoding ?? pieces[1]
        }
      }
      invoke.resolve(["configured": true, "cancelled": false, "idToken": idToken])
    }
    session.presentationContextProvider = self
    session.prefersEphemeralWebBrowserSession = true
    if !session.start() {
      invoke.resolve(["configured": true, "cancelled": false, "idToken": "", "error": "session_start_failed"])
    }
  }

  @objc public func playGamesSignIn(_ invoke: Invoke) throws {
    // En iOS el servicio equivalente es Game Center.
    let player = GKLocalPlayer.local
    if player.isAuthenticated {
      invoke.resolve(["configured": true, "authenticated": true, "playerId": player.gamePlayerID, "alias": player.alias])
      return
    }
    player.authenticateHandler = { viewController, error in
      DispatchQueue.main.async {
        if let viewController = viewController, let root = self.windowRootController() {
          root.present(viewController, animated: true)
        }
        invoke.resolve([
          "configured": true,
          "authenticated": player.isAuthenticated,
          "playerId": player.isAuthenticated ? player.gamePlayerID : "",
          "error": error?.localizedDescription ?? ""
        ])
      }
    }
  }

  @objc public func unlockAchievement(_ invoke: Invoke) throws {
    struct Args: Decodable { let achievementId: String }
    let args = try invoke.parseArgs(Args.self)
    guard GKLocalPlayer.local.isAuthenticated else {
      invoke.resolve(["ok": false, "configured": true, "reason": "not_authenticated"])
      return
    }
    let achievement = GKAchievement(identifier: args.achievementId)
    achievement.percentComplete = 100
    achievement.showsCompletionBanner = true
    GKAchievement.report([achievement]) { error in
      DispatchQueue.main.async {
        invoke.resolve(["ok": error == nil, "configured": true])
      }
    }
  }

  @objc public func submitScore(_ invoke: Invoke) throws {
    struct Args: Decodable { let leaderboardId: String; let score: Int64 }
    let args = try invoke.parseArgs(Args.self)
    guard GKLocalPlayer.local.isAuthenticated else {
      invoke.resolve(["ok": false, "configured": true, "reason": "not_authenticated"])
      return
    }
    GKLeaderboard.submitScore(Int(args.score), context: 0, player: GKLocalPlayer.local, leaderboardIDs: [args.leaderboardId]) { error in
      DispatchQueue.main.async {
        invoke.resolve(["ok": error == nil, "configured": true])
      }
    }
  }

  @objc public func showAchievements(_ invoke: Invoke) throws {
    guard GKLocalPlayer.local.isAuthenticated else {
      invoke.resolve(["shown": false, "configured": true, "reason": "not_authenticated"])
      return
    }
    guard let root = windowRootController() else {
      invoke.resolve(["shown": false, "configured": true])
      return
    }
    let controller = GKGameCenterViewController(state: .achievements)
    controller.gameCenterDelegate = self
    root.present(controller, animated: true)
    invoke.resolve(["shown": true, "configured": true])
  }

  @objc public func share(_ invoke: Invoke) throws {
    struct Args: Decodable { let title: String?; let text: String?; let url: String? }
    let args = try invoke.parseArgs(Args.self)
    var items: [Any] = []
    if let text = args.text, !text.isEmpty { items.append(text) }
    if let url = args.url, !url.isEmpty, let link = URL(string: url) { items.append(link) }
    guard let root = windowRootController() else {
      invoke.resolve(["shared": false])
      return
    }
    let controller = UIActivityViewController(activityItems: items, applicationActivities: nil)
    if let popover = controller.popoverPresentationController {
      popover.sourceView = root.view
      popover.sourceRect = CGRect(x: root.view.bounds.midX, y: root.view.bounds.midY, width: 1, height: 1)
    }
    root.present(controller, animated: true)
    invoke.resolve(["shared": true])
  }

  @objc public func openInAppBrowser(_ invoke: Invoke) throws {
    struct Args: Decodable { let url: String }
    let args = try invoke.parseArgs(Args.self)
    guard let url = URL(string: args.url), let root = windowRootController() else {
      invoke.resolve(["opened": false])
      return
    }
    let controller = SFSafariViewController(url: url)
    controller.modalPresentationStyle = .fullScreen
    root.present(controller, animated: true)
    invoke.resolve(["opened": true])
  }

  @objc public func requestReview(_ invoke: Invoke) throws {
    if let scene = UIApplication.shared.connectedScenes.first as? UIWindowScene {
      SKStoreReviewController.requestReview(in: scene)
      invoke.resolve(["requested": true])
    } else {
      invoke.resolve(["requested": false])
    }
  }

  @objc public func openStoreListing(_ invoke: Invoke) throws {
    let appStoreId = configString("AppStoreId")
    let urlString = appStoreId.isEmpty ? "https://apps.apple.com/app/id\(appStoreId)" : "itms-apps://apps.apple.com/app/id\(appStoreId)"
    if appStoreId.isEmpty {
      invoke.resolve(["opened": false, "target": "app_store", "reason": "not_configured"])
      return
    }
    if let url = URL(string: urlString) {
      UIApplication.shared.open(url)
      invoke.resolve(["opened": true, "target": "app_store"])
    } else {
      invoke.resolve(["opened": false, "target": "app_store"])
    }
  }

  @objc public func fcmToken(_ invoke: Invoke) throws {
    // En iOS el push remoto FCM/APNs requiere Firebase + Apple Developer Program;
    // hasta configurarlo se devuelve configured=false sin romper el shell.
    invoke.resolve(["configured": false, "token": "", "platform": "ios"])
  }

  @objc public func syncNotifications(_ invoke: Invoke) throws {
    struct Item: Decodable { let id: String; let title: String?; let body: String? }
    struct Args: Decodable { let items: [Item] }
    let args = try invoke.parseArgs(Args.self)
    let center = UNUserNotificationCenter.current()
    var posted = 0
    for item in args.items {
      let content = UNMutableNotificationContent()
      content.title = item.title ?? "MuzicMania"
      content.body = item.body ?? ""
      content.sound = .default
      let request = UNNotificationRequest(identifier: "muzicmania-\(item.id)", content: content, trigger: nil)
      center.add(request)
      posted += 1
    }
    invoke.resolve(["posted": posted, "enabled": true])
  }

  @objc public func haptic(_ invoke: Invoke) throws {
    struct Args: Decodable { let kind: String? }
    let args = try invoke.parseArgs(Args.self)
    switch args.kind ?? "light" {
    case "heavy":
      UIImpactFeedbackGenerator(style: .heavy).impactOccurred()
    case "medium":
      UIImpactFeedbackGenerator(style: .medium).impactOccurred()
    default:
      UIImpactFeedbackGenerator(style: .light).impactOccurred()
    }
    invoke.resolve()
  }


  @objc public func setSeasonIcon(_ invoke: Invoke) throws {
    struct Args: Decodable { let slug: String }
    let args = try invoke.parseArgs(Args.self)
    invoke.resolve(["supported": false, "applied": false, "slug": args.slug, "reason": "ios_static_icon"])
  }

  @objc public func openAuthBrowser(_ invoke: Invoke) throws {
    struct Args: Decodable { let url: String; let callbackScheme: String? }
    let args = try invoke.parseArgs(Args.self)
    guard let url = URL(string: args.url) else {
      invoke.resolve(["opened": false, "error": "invalid_url"])
      return
    }
    DispatchQueue.main.async {
      let session = ASWebAuthenticationSession(url: url, callbackURLScheme: args.callbackScheme ?? "muzicmania") { [weak self] callbackURL, error in
        guard let self = self else { return }
        DispatchQueue.main.async {
          if let callbackURL = callbackURL {
            let raw = callbackURL.absoluteString
            let script = "window.__muzicOAuthCallback && window.__muzicOAuthCallback(\(self.jsQuote(raw)))"
            self.webView?.evaluateJavaScript(script, completionHandler: nil)
          } else if let error = error {
            let script = "window.__muzicOAuthError && window.__muzicOAuthError(\(self.jsQuote(error.localizedDescription)))"
            self.webView?.evaluateJavaScript(script, completionHandler: nil)
          }
        }
      }
      self.authSession = session
      session.presentationContextProvider = self
      session.prefersEphemeralWebBrowserSession = false
      _ = session.start()
      invoke.resolve(["opened": true])
    }
  }

  @objc public func storeUpdate(_ invoke: Invoke) throws {
    let appStoreId = configString("AppStoreId")
    let urlString = appStoreId.isEmpty ? "https://apps.apple.com/" : "itms-apps://apps.apple.com/app/id\(appStoreId)"
    if let url = URL(string: urlString) {
      DispatchQueue.main.async {
        UIApplication.shared.open(url)
        invoke.resolve(["started": false, "via": "app_store"])
      }
    } else {
      invoke.resolve(["started": false, "via": "app_store"])
    }
  }

  @objc public func installUpdate(_ invoke: Invoke) throws {
    let appStoreId = configString("AppStoreId")
    let urlString = appStoreId.isEmpty ? "https://apps.apple.com/" : "itms-apps://apps.apple.com/app/id\(appStoreId)"
    if let url = URL(string: urlString) {
      DispatchQueue.main.async {
        UIApplication.shared.open(url)
        invoke.resolve(["started": false, "via": "app_store"])
      }
    } else {
      invoke.resolve(["started": false, "via": "app_store"])
    }
  }

  @objc public func restartApp(_ invoke: Invoke) throws {
    invoke.resolve(["restarting": false, "reason": "ios_store_update"])
  }

  private func keychainService() -> String {
    Bundle.main.bundleIdentifier ?? "com.ciszunetwork.muzicmania"
  }

  @objc public func secureStore(_ invoke: Invoke) throws {
    struct Args: Decodable { let key: String; let value: String }
    let args = try invoke.parseArgs(Args.self)
    guard !args.key.isEmpty, args.key.count <= 64, let data = args.value.data(using: .utf8) else {
      invoke.resolve(["stored": false])
      return
    }
    let base: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: keychainService(),
      kSecAttrAccount as String: args.key
    ]
    SecItemDelete(base as CFDictionary)
    if args.value.isEmpty {
      invoke.resolve(["stored": true])
      return
    }
    var add = base
    add[kSecValueData as String] = data
    add[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
    let status = SecItemAdd(add as CFDictionary, nil)
    invoke.resolve(["stored": status == errSecSuccess])
  }

  @objc public func secureLoad(_ invoke: Invoke) throws {
    struct Args: Decodable { let key: String }
    let args = try invoke.parseArgs(Args.self)
    guard !args.key.isEmpty, args.key.count <= 64 else {
      invoke.resolve(["value": ""])
      return
    }
    let query: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: keychainService(),
      kSecAttrAccount as String: args.key,
      kSecReturnData as String: true,
      kSecMatchLimit as String: kSecMatchLimitOne
    ]
    var item: CFTypeRef?
    let status = SecItemCopyMatching(query as CFDictionary, &item)
    var value = ""
    if status == errSecSuccess, let data = item as? Data {
      value = String(data: data, encoding: .utf8) ?? ""
    }
    invoke.resolve(["value": value])
  }

  @objc public func secureClear(_ invoke: Invoke) throws {
    struct Args: Decodable { let key: String }
    let args = try invoke.parseArgs(Args.self)
    if !args.key.isEmpty && args.key.count <= 64 {
      let query: [String: Any] = [
        kSecClass as String: kSecClassGenericPassword,
        kSecAttrService as String: keychainService(),
        kSecAttrAccount as String: args.key
      ]
      SecItemDelete(query as CFDictionary)
    }
    invoke.resolve(["cleared": true])
  }

  private func windowRootController() -> UIViewController? {
    let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
    let window = scenes.flatMap { $0.windows }.first { $0.isKeyWindow } ?? scenes.first?.windows.first
    return window?.rootViewController
  }
}

extension MuzicMobilePlugin: ASWebAuthenticationPresentationContextProviding {
  public func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
    return windowRootController()?.view.window ?? UIWindow()
  }
}

extension MuzicMobilePlugin: GKGameCenterControllerDelegate {
  public func gameCenterViewControllerDidFinish(_ gameCenterViewController: GKGameCenterViewController) {
    gameCenterViewController.dismiss(animated: true)
  }
}

@_cdecl("init_plugin_muzic_mobile")
public func initPlugin() -> UnsafeMutableRawPointer {
  return Unmanaged.passRetained(MuzicMobilePlugin()).toOpaque()
}
