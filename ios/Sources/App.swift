// 创作者: SUYUHUAN
// 创作灵感: 一次孤独时光的理解
// 联系方式: 18928465260@163.com

import SwiftUI
import WebKit

@main
struct OKMCatApp: App {
    var body: some Scene {
        WindowGroup {
            WebView(url: URL(string: "http://47.106.10.3/okmcat/#playground")!)
                .ignoresSafeArea()
                .background(Color.black.ignoresSafeArea())
        }
    }
}

struct WebView: UIViewRepresentable {
    let url: URL

    func makeUIView(context: Context) -> WKWebView {
        let cfg = WKWebViewConfiguration()
        cfg.allowsInlineMediaPlayback = true
        cfg.mediaTypesRequiringUserActionForPlayback = []
        let wv = WKWebView(frame: .zero, configuration: cfg)
        wv.isOpaque = false
        wv.backgroundColor = .black
        wv.scrollView.isScrollEnabled = false
        wv.scrollView.bounces = false
        wv.load(URLRequest(url: url, cachePolicy: .returnCacheDataElseLoad))
        return wv
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}
}
