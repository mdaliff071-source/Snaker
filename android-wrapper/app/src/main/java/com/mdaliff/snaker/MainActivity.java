package com.mdaliff.snaker;

import android.app.Activity;
import android.os.Bundle;
import android.graphics.Color;
import android.view.Gravity;
import android.view.View;
import android.webkit.ConsoleMessage;
import android.webkit.SslErrorHandler;
import android.net.http.SslError;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

public class MainActivity extends Activity {
    private static final String URL = "https://snaker.mdaliff071.workers.dev";
    private WebView web;
    private TextView diagnostics;
    private LinearLayout panel;
    private String logText = "Snaker diagnostic starting...";

    private void log(String message) {
        android.util.Log.e("SnakerWeb", message);
        logText += "\n" + message;
        String[] lines = logText.split("\n");
        StringBuilder recent = new StringBuilder();
        int start = Math.max(0, lines.length - 12);
        for (int i = start; i < lines.length; i++) recent.append(lines[i]).append("\n");
        if (diagnostics != null) diagnostics.setText(recent.toString());
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION |
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_STABLE |
            View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);

        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(5, 13, 32));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setLoadsImagesAutomatically(true);
        s.setSupportZoom(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);

        panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setPadding(10, 6, 10, 6);
        panel.setBackgroundColor(0xDD101827);
        diagnostics = new TextView(this);
        diagnostics.setTextColor(Color.WHITE);
        diagnostics.setTextSize(11);
        diagnostics.setMaxLines(8);
        panel.addView(diagnostics, new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));
        Button retry = new Button(this);
        retry.setText("RELOAD");
        retry.setTextSize(10);
        retry.setOnClickListener(v -> {
            logText = "Manual reload...";
            log("Reloading page");
            web.loadUrl(URL);
        });
        panel.addView(retry, new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT, 42));

        FrameLayout root = new FrameLayout(this);
        root.addView(web, new FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        FrameLayout.LayoutParams overlay = new FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.TOP);
        root.addView(panel, overlay);
        setContentView(root);

        web.setWebViewClient(new WebViewClient() {
            @Override public void onPageStarted(WebView view, String url, android.graphics.Bitmap icon) {
                log("Loading: " + url);
            }
            @Override public void onPageFinished(WebView view, String url) {
                log("Page finished: " + url);
                view.evaluateJavascript("(function(){var s=document.querySelector('script[src*=\\\"game-legacy.js\\\"]');return 'ready='+document.readyState+'; title='+document.title+'; bodyChars='+(document.body?document.body.innerText.length:0)+'; gameScript='+(s?'found':'missing')+'; url='+location.href;})()", value -> log("PAGE INFO: " + value));
            }
            @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) log("MAIN LOAD ERROR " + error.getErrorCode() + ": " + error.getDescription());
            }
            @Override public void onReceivedError(WebView view, int errorCode, String description, String failingUrl) {
                if (android.os.Build.VERSION.SDK_INT < 23)
                    log("LOAD ERROR " + errorCode + ": " + description + " URL=" + failingUrl);
            }
            @Override public void onReceivedHttpError(WebView view, WebResourceRequest request, android.webkit.WebResourceResponse response) {
                if (request.isForMainFrame() || request.getUrl().toString().contains("game-legacy.js"))
                    log("HTTP " + response.getStatusCode() + " for " + request.getUrl());
            }
            @Override public void onReceivedSslError(WebView view, SslErrorHandler handler, SslError error) {
                handler.cancel();
                log("SSL ERROR: " + error.toString());
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(ConsoleMessage message) {
                log("JS " + message.message() + " (line " + message.lineNumber() + ")");
                return true;
            }
        });
        log("Android API " + android.os.Build.VERSION.SDK_INT + "; WebView starting");
        web.loadUrl(URL);
    }

    @Override public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }
}
