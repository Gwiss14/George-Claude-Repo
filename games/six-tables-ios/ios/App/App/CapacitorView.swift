import SwiftUI
import WebKit
import Capacitor

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        GameViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

/// Capacitor's bridge view controller plus one addition: a "haptic" message handler,
/// so the game's `window.haptic()` plays real iPhone haptics instead of doing nothing.
final class GameViewController: CAPBridgeViewController {
    private let haptics = HapticMessageHandler()

    // Runs after the web view exists and before the game page loads.
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        webView?.configuration.userContentController.add(haptics, name: "haptic")
    }
}

/// A separate object, because WebKit keeps a strong reference to its message handlers
/// and would otherwise keep the view controller alive.
final class HapticMessageHandler: NSObject, WKScriptMessageHandler {
    private let light = UIImpactFeedbackGenerator(style: .light)
    private let medium = UIImpactFeedbackGenerator(style: .medium)
    private let celebration = UINotificationFeedbackGenerator()

    // The game sends "light" for taps, "medium" for wins and streaks, "heavy" for big wins and level-ups.
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        switch message.body as? String {
        case "heavy": celebration.notificationOccurred(.success)
        case "medium": medium.impactOccurred()
        default: light.impactOccurred()
        }
    }
}
