package com.mdaliff.snaker;

import android.app.Activity;
import android.os.Bundle;
import android.graphics.Color;
import android.view.Gravity;
import android.view.View;
import android.webkit.ConsoleMessage;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

public class MainActivity extends Activity {
    private WebView web;
    private LinearLayout errorPanel;

    private void showError(String message) {
        if (errorPanel == null) {
            errorPanel = new LinearLayout(this);
            errorPanel.setOrientation(LinearLayout.VERTICAL);
            errorPanel.setGravity(Gravity.CENTER);
            errorPanel.setPadding(28, 28, 28, 28);
            errorPanel.setBackgroundColor(Color.rgb(5, 13, 32));
            TextView title = new TextView(this);
            title.setText("Snaker could not load");
            title.setTextColor(Color.WHITE);
            title.setTextSize(22);
            errorPanel.addView(title);
            TextView detail = new TextView(this);
            detail.setTextColor(Color.LTGRAY);
            detail.setTextSize(14);
            detail.setGravity(Gravity.CENTER);
            detail.setText(message);
            errorPanel.addView(detail);
            Button retry = new Button(this);
            retry.setText("RETRY");
            retry.setOnClickListener(v -> {
                errorPanel = null;
                setContentView(web);
                web.loadUrl("https://snaker.mdaliff071.workers.dev");
            });
            errorPanel.addView(retry);
        }
        setContentView(errorPanel);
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

        web.setWebViewClient(new WebViewClient() {
            @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) {
                    showError("Network/WebView error: " + error.getDescription() +
                        "\nError code: " + error.getErrorCode() +
                        "\nCheck internet and tap RETRY.");
                }
            }
            @Override public void onReceivedError(WebView view, int errorCode, String description, String failingUrl) {
                if (android.os.Build.VERSION.SDK_INT < 23) {
                    showError("Network/WebView error: " + description +
                        "\nError code: " + errorCode +
                        "\nCheck internet and tap RETRY.");
                }
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(ConsoleMessage message) {
                android.util.Log.e("SnakerWeb", message.message() + " -- line " +
                    message.lineNumber() + " of " + message.sourceId());
                return true;
            }
        });
        setContentView(web);
        web.loadUrl("https://snaker.mdaliff071.workers.dev");
    }

    @Override public void onBackPressed() {
        if (errorPanel != null) {
            errorPanel = null;
            setContentView(web);
            web.loadUrl("https://snaker.mdaliff071.workers.dev");
        } else if (web != null && web.canGoBack()) {
            web.goBack();
        } else {
            super.onBackPressed();
        }
    }
}
