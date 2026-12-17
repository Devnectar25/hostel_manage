package com.devnectar.hostel;

import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Opens this app's page in Android Settings (or the phone's Location settings). Android stops showing a
 * permission prompt after it has been refused twice, so the app sends people there to turn it back on.
 */
@CapacitorPlugin(name = "AppSettings")
public class AppSettingsPlugin extends Plugin {

    /** { page: 'app' | 'location' } */
    @PluginMethod
    public void open(PluginCall call) {
        String page = call.getString("page", "app");
        Intent i = page.equals("location")
            ? new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS)
            : new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getContext().getPackageName(), null));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject("Could not open Settings", "NO_SETTINGS", e);
        }
    }
}
