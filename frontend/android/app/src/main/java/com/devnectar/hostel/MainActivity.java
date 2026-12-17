package com.devnectar.hostel;

import android.os.Bundle;
import android.view.View;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import com.devnectar.hostel.printer.CaysnPrinterPlugin;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Pass slips on the Caysn 2-inch thermal printer (visitor, leave and break passes).
        registerPlugin(CaysnPrinterPlugin.class);
        // Opens the app's page in Android Settings, to turn a refused permission back on.
        registerPlugin(AppSettingsPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // The page has its own pull-to-refresh, so turn off Android's stretch effect at the edges.
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().setOverScrollMode(View.OVER_SCROLL_NEVER);
        }
    }
}
